import { it, expect, vi, afterEach } from "vitest";
import { createRequire } from "node:module";
import { EventEmitter } from "node:events";
import { PassThrough, Writable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { gzipSync } from "node:zlib";
const require=createRequire(import.meta.url);
const dns=require("node:dns"),https=require("node:https");
const {publicLookup,memberTarget,memberRelay}=require("./member-network");
const {relayOnce,openRelayStream}=require("./relay");
afterEach(()=>vi.restoreAllMocks());
it("allows public plugin downloads and APIs while rejecting local endpoints and credentials in URLs",()=>{
 for(const target of ["https://github.com/a","https://api.example.com/items"])
  expect(memberTarget(new URL(target),"any",[])).toBe(true);
 for(const target of ["https://127.0.0.1/","https://192.168.2.2/","https://[::1]/","https://[::ffff:127.0.0.1]/","http://github.com/","https://a:b@github.com/","https://github.com:8443/"])
  expect(memberTarget(new URL(target),"any",[])).toBe(false);
 expect(memberTarget(new URL("https://github.com/"),"allowlist",["api.example.com"])).toBe(false);
});
it("pins public DNS answers independently of administrator LAN exceptions",async()=>{
 for(const addresses of [["127.0.0.1"],["::ffff:127.0.0.1"],["192.168.2.9"],["1.1.1.1","10.0.0.1"]]){
  vi.spyOn(dns,"lookup").mockImplementation((_host,_options,cb)=>cb(null,addresses.map(address=>({address,family:address.includes(":")?6:4}))));
  await expect(new Promise((resolve,reject)=>publicLookup("github.com",{},(err,a)=>err?reject(err):resolve(a)))).rejects.toThrow();vi.restoreAllMocks();
 }
});
it.each([relayOnce,openRelayStream])("rechecks the configured allowlist after redirects through buffered and streaming relays",async relay=>{
 const request=vi.spyOn(https,"request").mockImplementation((_url,options,callback)=>{
  expect(options.lookup).toBe(publicLookup);
  const req=new EventEmitter();req.end=()=>{const res=new PassThrough();res.statusCode=302;res.headers={location:"https://other.example/"};callback(res);res.end();};return req;
 });
 await expect(memberRelay({url:"https://github.com/a",method:"GET",headers:{}},relay,"allowlist",["github.com"])).rejects.toThrow();
 expect(request).toHaveBeenCalledTimes(1);
});
it("bounds concurrency and preserves plugin-supplied API requests without adding server credentials",async()=>{
 const releases=[];const args={url:"https://api.example.com/a",method:"POST",body:"payload",headers:{Authorization:"user-supplied"}};
 const relay=vi.fn(input=>{expect(input).toMatchObject({...args,maxBytes:10485760,timeoutMs:15000});return new Promise(resolve=>releases.push(resolve));});
 const pending=Array.from({length:8},()=>memberRelay(args,relay,"any",[]));
 await expect(memberRelay(args,relay,"any",[])).rejects.toThrow("capacity");
 releases.forEach(release=>release({}));await Promise.all(pending);
 await expect(memberRelay(args,async()=>({ok:true}),"any",[])).resolves.toEqual({ok:true});
});

function upstreamResponse(headers,body) {
 const response=new PassThrough();response.req={method:"GET"};response.statusCode=200;response.headers=headers;
 vi.spyOn(https,"request").mockImplementation((_url,options,callback)=>{
  expect(options.lookup).toBe(publicLookup);
  const req=new EventEmitter();req.destroy=error=>req.emit("error",error);
  req.end=()=>{callback(response);queueMicrotask(()=>{response.end(body);});};return req;
 });
 return response;
}
it.each([false,true])("caps streamed member responses after decompression (gzip=%s)",async compressed=>{
 const raw=Buffer.alloc(10*1024*1024+1,65);
 const response=upstreamResponse(compressed?{"content-encoding":"gzip"}:{},compressed?gzipSync(raw):raw);
 await expect(memberRelay({url:"https://github.com/a",method:"GET",headers:{}},async args=>{
  const result=await openRelayStream(args);
  await pipeline(...result.bodyStreams,new Writable({write(_chunk,_encoding,callback){callback();}}));
 },"any",[])).rejects.toThrow("too large");
 expect(response.destroyed).toBe(true);
});
it("rejects declared oversized streams before returning headers",async()=>{
 const response=upstreamResponse({"content-length":String(10*1024*1024+1)},Buffer.alloc(0));
 await expect(memberRelay({url:"https://github.com/a",method:"GET",headers:{}},openRelayStream,"any",[])).rejects.toThrow("too large");
 expect(response.destroyed).toBe(true);
});
it("holds the member slot while a streamed body remains open, releasing it on abort",async()=>{
 const releases=[];
 const forward=async args=>{
  const result=await openRelayStream(args);
  const sink=new Writable({write(_chunk,_encoding,callback){callback();}});
  releases.push(()=>result.bodyStreams[0].destroy(new Error("client disconnected")));
  await pipeline(...result.bodyStreams,sink);
 };
 vi.spyOn(https,"request").mockImplementation((_url,_options,callback)=>{
  const req=new EventEmitter();req.destroy=error=>req.emit("error",error);
  req.end=()=>{const res=new PassThrough();res.req={method:"GET"};res.statusCode=200;res.headers={};callback(res);};return req;
 });
 const args={url:"https://github.com/a",method:"GET",headers:{}};
 const pending=Array.from({length:8},()=>memberRelay(args,forward,"any",[]).catch(error=>error.message));
 await vi.waitFor(()=>expect(releases).toHaveLength(8));
 await expect(memberRelay(args,forward,"any",[])).rejects.toThrow("capacity");
 releases.forEach(release=>release());expect(await Promise.all(pending)).toEqual(Array(8).fill("client disconnected"));
 await expect(memberRelay(args,async()=>true,"any",[])).resolves.toBe(true);
});
it("enforces the member deadline even when a streaming server keeps sending data",async()=>{
 vi.useFakeTimers();
 try {
  const response=new PassThrough();response.req={method:"GET"};response.statusCode=200;response.headers={};
  vi.spyOn(https,"request").mockImplementation((_url,_options,callback)=>{
   const req=new EventEmitter();req.destroy=error=>req.emit("error",error);
   req.end=()=>callback(response);return req;
  });
  const result=await memberRelay({url:"https://github.com/a",method:"GET",headers:{}},async args=>{
   const result=await openRelayStream(args);
   const consumed=pipeline(...result.bodyStreams,new Writable({write(_chunk,_encoding,callback){callback();}}));
   const failed=expect(consumed).rejects.toThrow("timed out");
   response.write("still active");await vi.advanceTimersByTimeAsync(15000);await failed;
   return response.destroyed;
  },"any",[]);
  expect(result).toBe(true);
 }finally{vi.useRealTimers();}
});
