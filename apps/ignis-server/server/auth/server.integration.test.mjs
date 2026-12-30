import { it, expect } from "vitest";
import { createRequire } from "node:module";
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import http from "node:http";
const require = createRequire(import.meta.url);
const { openDatabase } = require("../platform/persistence/database");
const { bootstrapAdmin } = require("../features/identity/adapters/store.js");
const { hashPassword } = require("../features/identity/adapters/password.js");

async function launch(root, env = {}) {
  const child = spawn(
    process.execPath,
    [path.resolve("apps/ignis-server/server/index.js")],
    {
      env: {
        ...process.env,
        PORT: "0",
        DATA_ROOT: path.join(root, "data"),
        VAULT_ROOT: path.join(root, "vaults"),
        OBSIDIAN_ASSETS_PATH: path.join(root, "assets"),
        IGNIS_PUBLIC_ORIGIN: "http://localhost:8080",
        IGNIS_ALLOW_HTTP_LOOPBACK: "true",
        IGNIS_TRUSTED_PROXIES: "[]",
        ...env,
      },
      stdio: ["ignore", "pipe", "pipe"],
    },
  );
  let log = "";
  const ready = new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      child.kill("SIGKILL");
      reject(new Error("Server startup timed out"));
    }, 8000);
    child.stdout.on("data", (chunk) => {
      log += chunk;
      const match = log.match(/"event":"server.started"[^\n]*"port":(\d+)/);
      if (match) {
        clearTimeout(timer);
        resolve(Number(match[1]));
      }
    });
    child.stderr.on("data", (chunk) => {
      log += chunk;
    });
    child.once("exit", (code) => {
      clearTimeout(timer);
      reject(new Error(`Server exited (${code})`));
    });
  });
  return { child, ready, logs: () => log };
}
function request(port, route, jar = {}, options = {}) {
  return new Promise((resolve, reject) => {
    const req = http.request(
      {
        hostname: "127.0.0.1",
        port,
        path: route,
        method: options.method || "GET",
        headers: {
          host: "localhost:8080",
          origin: "http://localhost:8080",
          cookie: Object.entries(jar)
            .map(([k, v]) => `${k}=${v}`)
            .join("; "),
          "content-type": "application/json",
          ...options.headers,
        },
      },
      (res) => {
        let text = "";
        res.on("data", (chunk) => {
          text += chunk;
        });
        res.on("end", () => {
          for (const cookie of res.headers["set-cookie"] || []) {
            const [k, v] = cookie.split(";")[0].split("=");
            jar[k] = v;
          }
          resolve({ status: res.statusCode, text, headers: res.headers });
        });
      },
    );
    req.on("error", reject);
    if (options.body) req.write(JSON.stringify(options.body));
    req.end();
  });
}
async function stop(child) {
  if (child.exitCode !== null) return;
  await new Promise((resolve) => {
    const timer = setTimeout(() => child.kill("SIGKILL"), 3000);
    child.once("exit", () => {
      clearTimeout(timer);
      resolve();
    });
    child.kill("SIGTERM");
  });
}
it("protects real server routes, persists auth and does not log request secrets", async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "ignis-real-auth-"));
  fs.mkdirSync(path.join(root, "vaults", "Team"), { recursive: true });
  fs.mkdirSync(path.join(root, "assets"));
  fs.writeFileSync(
    path.join(root, "assets", "index.html"),
    '<script src="app.js"></script>',
  );
  fs.writeFileSync(
    path.join(root, "vaults", "Team", "note.md"),
    "private-note-marker",
  );
  for (const filename of ["active.html", "active.js", "active.svg", "image.png"]) {
    fs.writeFileSync(path.join(root, "vaults", "Team", filename), "<script>window.evil = true</script>");
  }
  const password = "synthetic-real-server-password";
  const db = openDatabase(path.join(root, "data"));
  bootstrapAdmin(db, "admin", await hashPassword(password));
  db.exec("INSERT INTO users(id,login,role,created_at) VALUES ('normal-owner','normal-owner','user',0)");
  db.exec("INSERT INTO local_credentials SELECT 'normal-owner', password_hash, updated_at FROM local_credentials LIMIT 1");
  db.exec("INSERT INTO vaults(id,name,directory,status,created_at) VALUES ('interrupted','Interrupted','Interrupted','pending',0)");
  fs.mkdirSync(path.join(root, "vaults", "Interrupted", ".obsidian", "plugins", "ignis-bridge"), { recursive: true });
  fs.writeFileSync(path.join(root, "vaults", "Interrupted", ".obsidian", "plugins", "ignis-bridge", "keep"), "preserve");
  fs.symlinkSync(path.join(root, "vaults", "Interrupted"), path.join(root, "vaults", "Alias"));
  fs.mkdirSync(path.join(root, "vaults", ".ignis-trash", "preserved"), { recursive: true });
  fs.writeFileSync(path.join(root, "vaults", ".ignis-trash", "preserved", "keep"), "staged-private-marker");
  fs.symlinkSync(path.join(root, "vaults", ".ignis-trash", "preserved"), path.join(root, "vaults", "TrashAlias"));
  db.close();
  const processState = await launch(root, {
    ALLOWED_HOSTS: "localhost,alias.example",
    EXPERIMENTAL_UNSAFE_CHILD_PROCESS: "i-accept-remote-code-execution",
    EXPERIMENTAL_UNSAFE_CHILD_PROCESS_ENV_IGNIS_PROBE: "must-not-be-exported",
  });
  try {
    const port = await processState.ready;
    const rejected = await request(port, "/api/auth/status", {}, { headers: { host: "other.example" } });
    expect(rejected.status).toBe(403);
    expect(JSON.parse(rejected.text).code).toBe("HOST_NOT_ALLOWED");
    // The optional allowlist cannot broaden the canonical public origin.
    const alias = await request(port, "/api/auth/status", {}, { headers: { host: "alias.example" } });
    expect(alias.status).toBe(403);
    expect(alias.text).not.toContain("HOST_NOT_ALLOWED");
    for (const route of [
      "/api/vault/list",
      "/api/vault/registration",
      "/api/bootstrap?vault=Team",
      "/api/fs/readFile?vault=Team&path=note.md",
      "/vault-files/Team/note.md",
      "/api/ext/headless-sync/status",
    ]) {
      const res = await request(port, route);
      expect(res.status).toBe(401);
      expect(res.text).not.toContain("private-note-marker");
    }
    const jar = {};
    const challenge = JSON.parse(
      (await request(port, "/api/auth/csrf", jar)).text,
    ).csrfToken;
    const login = await request(
      port,
      "/api/auth/login?code=SECRET_CALLBACK_MARKER",
      jar,
      {
        method: "POST",
        headers: { "x-ignis-csrf": challenge },
        body: { login: "admin", password },
      },
    );
    expect(login.status).toBe(200);
    const appPage = await request(port, "/", jar);
    // A clean source checkout may run npm test before building the browser bundles.
    if (
      fs.existsSync("packages/ui/dist/ignis-ui.js") &&
      fs.existsSync("packages/shim/dist/shim-loader.js")
    ) {
      expect(appPage.status).toBe(200);
      expect(appPage.text).toContain("/auth/client.js");
      expect(appPage.text).toMatch(/ignis-ui\.js\?v=[^" ]+-[a-f0-9]{16}/);
      expect(appPage.text).toMatch(/shim-loader\.js\?v=[^" ]+-[a-f0-9]{16}/);
      expect(appPage.text).not.toContain("__IGNIS_UI_SRC__");
    } else {
      expect(appPage.status).toBe(500);
    }
    // Unregistered folders confer no content access, including to administrators.
    for (const route of ["/api/fs/readFile?vault=Team&path=note.md", "/vault-files/Team/note.md", "/api/bootstrap?vault=Team"])
      expect((await request(port, route, jar)).status).toBe(404);
    expect((await request(port, "/api/vault/list", jar)).status).toBe(200);
    const visibleVaults = JSON.parse((await request(port, "/api/vault/list", jar)).text);
    expect(visibleVaults).toEqual([]);
    expect(visibleVaults.some(vault => ["Interrupted", "Alias", ".ignis-trash", "TrashAlias"].includes(vault.id))).toBe(false);
    expect((await request(port, "/vault-files/Alias/.obsidian/plugins/ignis-bridge/keep", jar)).status).toBe(404);
    expect((await request(port, "/api/vault/info?vault=Interrupted", jar)).status).toBe(404);
    expect((await request(port, "/vault-files/Interrupted/.obsidian/plugins/ignis-bridge/keep", jar)).status).toBe(404);
    expect(fs.readFileSync(path.join(root, "vaults", "Interrupted", ".obsidian", "plugins", "ignis-bridge", "keep"), "utf8")).toBe("preserve");
    expect((await request(port, "/vault-files/TrashAlias/keep", jar)).status).toBe(404);
    expect((await request(port, "/vault-files/.ignis-trash/preserved/keep", jar)).status).toBe(404);
    expect((await request(port, "/api/fs/readFile?vault=TrashAlias&path=keep", jar)).status).toBe(404);
    expect(fs.readFileSync(path.join(root, "vaults", ".ignis-trash", "preserved", "keep"), "utf8")).toBe("staged-private-marker");
    const createCsrf = JSON.parse((await request(port, "/api/auth/csrf", jar)).text).csrfToken;
    expect((await request(port, "/api/exec", jar, {
      method: "POST", headers: { "x-ignis-csrf": createCsrf }, body: {},
    })).status).toBe(404);
    expect((await request(port, "/api/vault/rename", jar, { method: "POST", headers: { "x-ignis-csrf": createCsrf }, body: { vault: "Team", name: "Moved" } })).status).toBe(404);
    expect((await request(port, "/api/vault/remove?vault=Team", jar, { method: "DELETE", headers: { "x-ignis-csrf": createCsrf } })).status).toBe(404);
    expect((await request(port,"/api/vault/registration",jar)).status).toBe(404);
    const registerBody={directory:"Team",ownerId:"normal-owner",identity:"0".repeat(64)};
    expect((await request(port,"/api/vault/register",jar,{method:"POST",headers:{"x-ignis-csrf":createCsrf},body:registerBody})).status).toBe(404);
    // Test setup emulates a completed import; no HTTP or CLI registration exists.
    const fixtureDb=openDatabase(path.join(root,"data"));
    const fixture=require("./fixtures/vault.cjs").registerExistingVault(fixtureDb,path.join(root,"vaults"),"Team","normal-owner");fixtureDb.close();
    const registered={text:JSON.stringify({ok:true,id:fixture.directory,uuid:fixture.id})};
    const teamId=fixture.id;
    // Registration for someone else does not grant the administrator membership.
    expect((await request(port, "/api/fs/readFile?vault=normal-owner%2FTeam&path=note.md", jar)).status).toBe(404);
    expect(JSON.parse((await request(port, "/api/vault/list", jar)).text)).toEqual([]);
    for (const route of ["/api/vault/info?vault=normal-owner%2FTeam", "/api/bootstrap?vault=normal-owner%2FTeam", "/api/fs/tree?vault=normal-owner%2FTeam", "/api/fs/batch-read?vault=normal-owner%2FTeam", "/api/fs/download-zip?vault=normal-owner%2FTeam&path=", "/vault-files/"+teamId+"/note.md"]) {
      const options = route.includes("batch-read") ? {method:"POST",headers:{"x-ignis-csrf":createCsrf},body:{paths:["note.md"]}} : {};
      expect((await request(port,route,jar,options)).status).toBe(404);
    }
    for (const [route,method,body] of [
      ["/api/fs/writeFile?vault=normal-owner%2FTeam","POST",{path:"note.md",content:"forbidden"}],
      ["/api/vault/refresh","POST",{vault:"Team"}],
      ["/api/plugins/headless-sync/enable","POST",{vault:"Team"}],
      ["/api/ext/headless-sync/start","POST",{vaultId:"Team"}],
    ]) expect((await request(port,route,jar,{method,body,headers:{"x-ignis-csrf":createCsrf}})).status).toBe(404);
    expect((await request(port,"/api/auth/users",jar)).status).toBe(200);

    const grants = openDatabase(path.join(root,"data"));
    grants.prepare("INSERT INTO memberships SELECT ?,id,'editor' FROM users WHERE login='admin'").run(JSON.parse(registered.text).uuid);
    grants.prepare("UPDATE memberships SET role='reader' WHERE user_id IN (SELECT id FROM users WHERE login='admin')").run();
    expect((await request(port,"/api/fs/readFile?vault=normal-owner%2FTeam&path=note.md",jar)).status).toBe(200);
    expect((await request(port,"/api/fs/writeFile?vault=normal-owner%2FTeam",jar,{method:"POST",headers:{"x-ignis-csrf":createCsrf},body:{path:"note.md",content:"forbidden"}})).status).toBe(404);
    expect(fs.readFileSync(path.join(root,"vaults/normal-owner/Team/note.md"),"utf8")).toBe("private-note-marker");
    grants.prepare("UPDATE memberships SET role='editor' WHERE user_id IN (SELECT id FROM users WHERE login='admin')").run();
    grants.close();
    expect(
      (await request(port, "/api/fs/readFile?vault=normal-owner%2FTeam&path=note.md", jar))
        .text,
    ).toBe("private-note-marker");
    expect((await request(port, "/vault-files/"+teamId+"/note.md", jar)).text).toBe(
      "private-note-marker",
    );
    for (const filename of ["active.html", "active.js", "active.svg", "image.png"]) {
      const media = await request(port, `/vault-files/${teamId}/${filename}`, jar);
      expect(media.status).toBe(200);
      expect(media.headers["content-type"]).toBe(filename === "image.png" ? "image/png" : "application/octet-stream");
      expect(media.headers["content-disposition"]).toBe(filename === "image.png" ? "inline" : "attachment");
      expect(media.headers["content-security-policy"]).toContain("sandbox;");
      expect(media.headers["x-content-type-options"]).toBe("nosniff");
      expect(media.headers["cache-control"]).toBe("no-store");
    }
    expect((await request(port, "/vault-files/"+teamId+"/", jar)).status).toBe(404);
    expect((await request(port, "/vault-files/"+teamId+"/index.html", jar)).status).toBe(404);
    expect((await request(port, "/api/bootstrap?vault=normal-owner%2FTeam", jar)).status).toBe(
      200,
    );

    for (const route of ["/api/fs/rm?vault=normal-owner%2FTeam&path=.&recursive=true", "/api/fs/rmdir?vault=normal-owner%2FTeam&path="]) {
      expect((await request(port, route, jar, { method: "DELETE", headers: { "x-ignis-csrf": createCsrf } })).status).toBe(403);
    }
    expect((await request(port, "/api/fs/rename", jar, { method: "POST", headers: { "x-ignis-csrf": createCsrf }, body: { vault: "normal-owner/Team", oldPath: ".", newPath: "moved" } })).status).toBe(403);
    expect((await request(port, "/api/fs/stat?vault=normal-owner%2FTeam&path=", jar)).status).toBe(200);

    const ownerJar = {};
    const ownerChallenge = JSON.parse((await request(port, "/api/auth/csrf", ownerJar)).text).csrfToken;
    expect((await request(port, "/api/auth/login", ownerJar, { method: "POST", headers: { "x-ignis-csrf": ownerChallenge }, body: { login: "normal-owner", password } })).status).toBe(200);
    expect((await request(port, "/api/vault/registration", ownerJar)).status).toBe(403);
    expect((await request(port, "/api/vault/register", ownerJar, { method: "POST", body: registerBody })).status).toBe(403);
    expect((await request(port, "/api/fs/readFile?vault=normal-owner%2FTeam&path=note.md", ownerJar)).status).toBe(200);

    const ownerCsrf = JSON.parse((await request(port, "/api/auth/csrf", ownerJar)).text).csrfToken;
    const ownUuid = JSON.parse(registered.text).uuid;
    const ownerList = JSON.parse((await request(port, "/api/vault/list", ownerJar)).text);
    expect(ownerList.map(v => v.id)).toEqual(["normal-owner/Team"]);
    expect(ownerList[0].path).toBe(path.join(root, "vaults/normal-owner/Team"));
    const ownBoot = await request(port, `/api/bootstrap?vault=${ownUuid}`, ownerJar);
    expect(ownBoot.status).toBe(200);
    expect(ownBoot.text).not.toMatch(/childProcessEnabled|childProcessEnv|must-not-be-exported/);
    expect(JSON.parse(ownBoot.text)).toMatchObject({ plugins: [], virtualPlugins: [] });
    expect((await request(port, `/api/fs/writeFile?vault=${ownUuid}`, ownerJar, {
      method: "POST", headers: { "x-ignis-csrf": ownerCsrf }, body: { path: "owner-note.md", content: "owner-write", expectedHash: null },
    })).status).toBe(200);
    expect((await request(port, `/api/fs/readFile?vault=${ownUuid}&path=owner-note.md`, ownerJar)).text).toBe("owner-write");
    expect((await request(port, `/api/fs/writeFile?vault=${ownUuid}`, ownerJar, {
      method: "POST", body: { path: "no-csrf.md", content: "forbidden" },
    })).status).toBe(403);
    expect((await request(port, `/api/fs/readFile?vault=${ownUuid}&path=.obsidian/app.json`, ownerJar)).status).toBe(404);
    for (const route of ["/api/settings", "/api/plugins", "/api/ext/headless-sync/status"]) {
      expect((await request(port, route, ownerJar)).status).toBe(403);
    }
    expect((await request(port, "/api/fs/writeFile", ownerJar, {
      method: "POST", headers: { "x-ignis-csrf": ownerCsrf }, body: { path: "implicit.md", content: "forbidden" },
    })).status).toBe(404);
    expect(JSON.parse(registered.text)).toMatchObject({ id: "normal-owner/Team", ok: true });
    // Editing notes does not grant code administration; admin alone has no content access.
    const pluginHeaders = { "x-ignis-csrf": ownerCsrf };
    const adminHeaders = { "x-ignis-csrf": createCsrf };
    const pluginDirectory={path:".obsidian/plugins/demo",recursive:true};
    expect((await request(port, `/api/fs/mkdir?vault=${ownUuid}`, ownerJar, {method:"POST",headers:pluginHeaders,body:pluginDirectory})).status).toBe(404);
    const permissionsDb = openDatabase(path.join(root,"data"));
    try {
      const adminId=permissionsDb.prepare("SELECT id FROM users WHERE role='admin'").get().id;
      permissionsDb.prepare("DELETE FROM memberships WHERE vault_id=? AND user_id=?").run(ownUuid,adminId);
      expect((await request(port, `/api/fs/mkdir?vault=${ownUuid}`, jar, {method:"POST",headers:adminHeaders,body:pluginDirectory})).status).toBe(404);
      permissionsDb.prepare("INSERT INTO memberships VALUES (?,?,'editor')").run(ownUuid,adminId);
      expect((await request(port, `/api/fs/mkdir?vault=${ownUuid}`, jar, {method:"POST",headers:adminHeaders,body:pluginDirectory})).status).toBe(404);
      permissionsDb.prepare("UPDATE users SET community_plugins_allowed=1 WHERE id='normal-owner'").run();
      expect((await request(port, `/api/fs/mkdir?vault=${ownUuid}`, ownerJar, {method:"POST",headers:pluginHeaders,body:pluginDirectory})).status).toBe(200);
      for (const [file,content] of [["plugins/demo/main.js","module.exports = class Demo {};"],["plugins/demo/manifest.json",'{"id":"demo","name":"Demo","version":"1.0.0"}'],["community-plugins.json",'["demo"]']]) {
        expect((await request(port, `/api/fs/writeFile?vault=${ownUuid}`, ownerJar, {method:"POST",headers:pluginHeaders,body:{path:".obsidian/"+file,content}})).status).toBe(200);
        expect((await request(port, `/api/fs/readFile?vault=${ownUuid}&path=.obsidian/${file}`, ownerJar)).text).toBe(content);
        expect((await request(port, `/api/fs/readFile?vault=${ownUuid}&path=.obsidian/${file}`, jar)).status).toBe(404);
      }
      for(const role of ['reader','editor']){
        permissionsDb.prepare("UPDATE memberships SET role=? WHERE vault_id=? AND user_id='normal-owner'").run(role,ownUuid);
        expect((await request(port, `/api/fs/readFile?vault=${ownUuid}&path=.obsidian/plugins/demo/main.js`, ownerJar)).status).toBe(404);
        expect((await request(port, `/api/fs/rm?vault=${ownUuid}&path=.obsidian/plugins/demo&recursive=true`, ownerJar, {method:"DELETE",headers:pluginHeaders})).status).toBe(404);
      }
      permissionsDb.prepare("UPDATE memberships SET role='owner' WHERE vault_id=? AND user_id='normal-owner'").run(ownUuid);
      expect((await request(port, `/api/fs/rm?vault=${ownUuid}&path=.obsidian/plugins/demo&recursive=true`, ownerJar, {method:"DELETE",headers:pluginHeaders})).status).toBe(200);

    } finally { permissionsDb.close(); }
    expect(fs.existsSync(path.join(root,"vaults","normal-owner","Team",".obsidian","plugins","demo"))).toBe(false);
    const registrationDb = openDatabase(path.join(root, "data"));
    try {
      expect(registrationDb.prepare("SELECT user_id,role FROM memberships WHERE vault_id=? AND role='owner'").get(JSON.parse(registered.text).uuid)).toEqual({ user_id: "normal-owner", role: "owner" });
    } finally { registrationDb.close(); }
    expect((await request(port, "/api/vault/register", jar, { method: "POST", headers: { "x-ignis-csrf": createCsrf }, body: registerBody })).status).toBe(404);
    expect(fs.readFileSync(path.join(root, "vaults", "normal-owner", "Team", "note.md"), "utf8")).toBe("private-note-marker");

    expect((await request(port, "/api/vault/create", jar, { method: "POST", body: { name: "Created" } })).status).toBe(403);
    expect((await request(port, "/api/vault/create", jar, { method: "POST", headers: { "x-ignis-csrf": createCsrf }, body: { name: "Created", ownerId: "other" } })).status).toBe(400);
    const ownerOptions = JSON.parse((await request(port, "/api/vault/owners", jar)).text);
    expect(ownerOptions.owners.some(user => user.id === "normal-owner")).toBe(true);
    expect((await request(port, "/api/vault/owners", ownerJar)).status).toBe(403);
    expect((await request(port, "/api/vault/create", ownerJar, { method: "POST", body: { name: "Unauthorized", ownerId: "normal-owner" } })).status).toBe(403);
    for (const ownerId of [null, "", [], {}]) {
      expect((await request(port, "/api/vault/create", jar, { method: "POST", headers: { "x-ignis-csrf": createCsrf }, body: { name: "InvalidOwner", ownerId } })).status).toBe(400);
    }
    const owned = await request(port, "/api/vault/create", jar, { method: "POST", headers: { "x-ignis-csrf": createCsrf }, body: { name: "Owned", ownerId: "normal-owner" } });
    expect(owned.status).toBe(400);
    const created = await request(port, "/api/vault/create", jar, { method: "POST", headers: { "x-ignis-csrf": createCsrf }, body: { name: "Created" } });
    expect(created.status).toBe(200);
    const result = JSON.parse(created.text);
    expect(result.id).toBe("admin/Created"); expect(result.uuid).toMatch(/^[a-f0-9-]{36}$/);
    expect((await request(port, `/api/fs/readFile?vault=${result.uuid}&path=.obsidian/plugins/demo/main.js`, ownerJar)).status).toBe(404);
    expect((await request(port, `/api/fs/writeFile?vault=${result.uuid}`, ownerJar, {method:"POST",headers:pluginHeaders,body:{path:".obsidian/plugins/demo/main.js",content:"forbidden"}})).status).toBe(404);
    const mixedDir = path.join(root, "vaults", "admin", "Created", "Mixed");
    fs.mkdirSync(path.join(mixedDir, ".ignis-secret"), { recursive: true });
    fs.writeFileSync(path.join(mixedDir, "public.md"), "public data");
    fs.writeFileSync(path.join(mixedDir, ".ignis-secret", "unique-private.md"), "secret data");

    const checkDb = openDatabase(path.join(root, "data"));
    try {
      expect(checkDb.prepare("SELECT v.status,u.login,m.role FROM vaults v JOIN memberships m ON m.vault_id=v.id JOIN users u ON u.id=m.user_id WHERE v.id=?").get(result.uuid))
        .toEqual({ status: "active", login: "admin", role: "owner" });
    } finally { checkDb.close(); }
    expect(fs.existsSync(path.join(root, "vaults", "admin", "Created", ".obsidian"))).toBe(true);
    expect((await request(port, `/api/vault/info?vault=${result.uuid}`, jar)).status).toBe(200);
    const uuidBootstrap = await request(port, `/api/bootstrap?vault=${result.uuid}`, jar);
    expect(uuidBootstrap.status).toBe(200);
    expect(JSON.parse(uuidBootstrap.text).vault).toMatchObject({ id: "admin/Created", uuid: result.uuid });
    expect(JSON.parse(uuidBootstrap.text).vaultList.find(v => v.id === "admin/Created").uuid).toBe(result.uuid);
    expect(JSON.parse(uuidBootstrap.text).tree).toHaveProperty("Mixed/public.md");
    expect(Object.keys(JSON.parse(uuidBootstrap.text).tree).some(p => p.includes(".ignis-secret"))).toBe(false);
    const treeResult = await request(port, `/api/fs/tree?vault=${result.uuid}`, jar);
    expect(treeResult.status).toBe(200);
    expect(treeResult.text).not.toContain("unique-private.md");
    const batch = await request(port, `/api/fs/batch-read?vault=${result.uuid}`, jar, {
      method: "POST", headers: { "x-ignis-csrf": createCsrf }, body: { paths: ["Mixed/public.md", "Mixed/.ignis-secret/unique-private.md"] },
    });
    expect(JSON.parse(batch.text).files).toEqual({ "Mixed/public.md": "public data" });
    const zip = await request(port, `/api/fs/download-zip?vault=${result.uuid}&path=Mixed`, jar);
    expect(zip.status).toBe(200);
    expect(zip.text).toContain("public.md");
    expect(zip.text).not.toContain("unique-private.md");
    const recursiveDelete = await request(port, `/api/fs/rm?vault=${result.uuid}&path=Mixed&recursive=true`, jar, { method: "DELETE", headers: { "x-ignis-csrf": createCsrf } });
    expect(recursiveDelete.status).toBe(404);
    const move = await request(port, `/api/fs/rename?vault=${result.uuid}`, jar, { method: "POST", headers: { "x-ignis-csrf": createCsrf }, body: { oldPath: "Mixed", newPath: "Moved" } });
    expect(move.status).toBe(404);
    expect(fs.readFileSync(path.join(mixedDir, "public.md"), "utf8")).toBe("public data");
    expect(fs.existsSync(path.join(root, "vaults", "admin", "Created", "Moved"))).toBe(false);

    // Registered file routes run the capability evaluator, including admin requests.
    for (const endpoint of ["writeFile", "appendFile", "utimes"]) {
      const deniedFile = await request(port, `/api/fs/${endpoint}?vault=${result.uuid}`, jar, {
        method: "POST", headers: { "x-ignis-csrf": createCsrf },
        body: { path: ".ignis-private/secret.md", content: "must not write", atime: 0, mtime: 0 },
      });
      expect(deniedFile.status).toBe(404);
    }
    expect(fs.existsSync(path.join(root, "vaults", "admin", "Created", ".ignis-private"))).toBe(false);
    for (const endpoint of ["readFile", "download"])
      expect((await request(port, `/api/fs/${endpoint}?vault=${result.uuid}&path=.ignis-private/secret.md`, jar)).status).toBe(404);

    expect((await request(port, `/api/fs/tree?vault=${result.uuid}`, ownerJar)).status).toBe(404);
    expect((await request(port, `/api/fs/writeFile?vault=${result.uuid}`, jar, {
      method: "POST", headers: { "x-ignis-csrf": createCsrf },
      body: { vault: "admin/Created", path: "identity.md", content: "stable identity", expectedHash: null },
    })).status).toBe(200);
    expect((await request(port, `/api/fs/writeFile?vault=${result.uuid}`, jar, {
      method: "POST", headers: { "x-ignis-csrf": createCsrf },
      body: { vault: "normal-owner/Team", path: "conflict.md", content: "must not write" },
    })).status).toBe(400);
    expect(fs.existsSync(path.join(root, "vaults", "normal-owner", "Team", "conflict.md"))).toBe(false);

    expect((await request(port, "/api/vault/create", jar, { method: "POST", headers: { "x-ignis-csrf": createCsrf }, body: { name: "Created" } })).status).toBe(409);
    expect((await request(port, "/api/vault/rename", jar, { method: "POST", body: { vault: "admin/Created", name: "Renamed" } })).status).toBe(403);
    const renamed = await request(port, "/api/vault/rename", jar, { method: "POST", headers: { "x-ignis-csrf": createCsrf }, body: { vault: "admin/Created", name: "Renamed" } });
    expect(renamed.status).toBe(200);
    expect(JSON.parse(renamed.text)).toMatchObject({ id: "admin/Renamed", uuid: result.uuid });
    expect(fs.existsSync(path.join(root, "vaults", "admin", "Renamed", ".obsidian"))).toBe(true);
    expect(fs.existsSync(path.join(root, "vaults", "admin", "Created"))).toBe(false);
    const byUuid = await request(port, `/api/fs/readFile?vault=${result.uuid}&path=identity.md`, jar);
    expect(byUuid.status).toBe(200);
    expect(byUuid.text).toContain("stable identity");
    const attachment = await request(port, `/vault-files/${result.uuid}/identity.md`, jar);
    expect(attachment.status).toBe(200);
    expect(attachment.text).toBe("stable identity");
    expect(attachment.headers["content-type"]).toBe("application/octet-stream");
    expect(attachment.headers["content-disposition"]).toBe("attachment");
    expect(attachment.headers["content-security-policy"]).toContain("sandbox;");
    expect((await request(port, "/api/fs/tree?vault=Created", jar)).status).toBe(404);

    expect((await request(port, "/api/vault/remove?vault=admin%2FRenamed", jar, { method: "DELETE", headers: { "x-ignis-csrf": createCsrf } })).status).toBe(409);
    const listed = JSON.parse((await request(port, "/api/vault/list", jar)).text);
    expect(listed.find(vault => vault.id === "admin/Renamed").uuid).toBe(result.uuid);
    const removeUrl = "/api/vault/remove?vault=" + result.uuid;
    expect((await request(port, removeUrl, jar, { method: "DELETE" })).status).toBe(403);
    const removed = await request(port, removeUrl, jar, { method: "DELETE", headers: { "x-ignis-csrf": createCsrf } });
    expect(removed.status).toBe(200);
    expect(JSON.parse(removed.text)).toMatchObject({ uuid: result.uuid, cleanupPending: false });
    expect(fs.existsSync(path.join(root, "vaults", "admin", "Renamed"))).toBe(false);
    const replacement = await request(port, "/api/vault/create", jar, { method: "POST", headers: { "x-ignis-csrf": createCsrf }, body: { name: "Renamed" } });
    expect(replacement.status).toBe(200);
    expect(JSON.parse(replacement.text).uuid).not.toBe(result.uuid);
    expect((await request(port, `/api/fs/tree?vault=${result.uuid}`, jar)).status).toBe(404);
    expect((await request(port, `/api/bootstrap?vault=${result.uuid}`, jar)).status).toBe(404);
    expect((await request(port, `/api/fs/writeFile?vault=${result.uuid}`, jar, {
      method: "POST", headers: { "x-ignis-csrf": createCsrf }, body: { path: "old.md", content: "must not write" },
    })).status).toBe(404);
    expect(fs.existsSync(path.join(root, "vaults", "admin", "Renamed", "old.md"))).toBe(false);
    expect((await request(port, `/vault-files/${result.uuid}/identity.md`, jar)).status).toBe(404);

    expect((await request(port, removeUrl, jar, { method: "DELETE", headers: { "x-ignis-csrf": createCsrf } })).status).toBe(410);
    expect(fs.existsSync(path.join(root, "vaults", "admin", "Renamed"))).toBe(true);


    const csrf = JSON.parse(
      (await request(port, "/api/auth/csrf", jar)).text,
    ).csrfToken;
    const write = await request(port, "/api/fs/writeFile", jar, {
      method: "POST",
      headers: { "x-ignis-csrf": csrf },
      body: { vault: "normal-owner/Team", path: "new.md", content: "authorized", expectedHash: null },
    });
    expect(write.status).toBe(200);
    expect(fs.readFileSync(path.join(root, "vaults/normal-owner/Team/new.md"), "utf8")).toBe(
      "authorized",
    );
    const logout = await request(port, "/api/auth/logout", jar, {
      method: "POST",
      headers: { "x-ignis-csrf": csrf },
      body: {},
    });
    expect(logout.status).toBe(204);
    expect((await request(port, "/api/vault/list", jar)).status).toBe(401);
    expect(processState.logs()).not.toContain(password);
    expect(processState.logs()).not.toContain("SECRET_CALLBACK_MARKER");
    expect(processState.logs()).not.toContain(challenge);
    await stop(processState.child);
    const persisted = fs.readFileSync(path.join(root, "data/logs/ignis.jsonl"), "utf8");
    expect(persisted).toContain('"event":"server.started"');
    expect(persisted).toContain('"event":"http.request"');
    const logRecords = persisted.trim().split("\n").map(JSON.parse);
    const loggedStartup = logRecords.find(record => record.event === "server.started");
    const identityDb = openDatabase(path.join(root,"data"));
    try {
      expect(loggedStartup.schemaVersion).toBe(identityDb.prepare("SELECT version FROM schema_info WHERE singleton=1").get().version);
    } finally { identityDb.close(); }

    expect(logRecords.some(r => r.operation === "auth.login" && r.status === 200 && r.username === "admin")).toBe(true);
    expect(logRecords.every(r => !Object.hasOwn(r, "userId"))).toBe(true);
    expect(logRecords.some(r => r.operation === "auth.logout" && r.status === 204 && r.username === "admin")).toBe(true);
    for (const secret of [password, "SECRET_CALLBACK_MARKER", challenge]) expect(persisted).not.toContain(secret);
    for (const line of persisted.trim().split("\n")) expect(() => JSON.parse(line)).not.toThrow();
  } finally {
    await stop(processState.child);
    fs.rmSync(root, { recursive: true, force: true });
  }
}, 15000);
it("does not listen when security configuration or identity storage is invalid", async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "ignis-closed-start-"));
  try {
    for (const env of [
      { IGNIS_PUBLIC_ORIGIN: "" },
      {
        IGNIS_PUBLIC_ORIGIN: "http://public.example",
        IGNIS_ALLOW_HTTP_LOOPBACK: "false",
      },
    ]) {
      const state = await launch(root, env);
      await expect(state.ready).rejects.toThrow(/exited/);
      expect(state.logs()).not.toContain('"event":"server.started"');
      await stop(state.child);
    }
    fs.mkdirSync(path.join(root, "data/auth"), { recursive: true });
    fs.writeFileSync(
      path.join(root, "data/auth/identity.sqlite"),
      "corrupt database",
    );
    const state = await launch(root);
    await expect(state.ready).rejects.toThrow(/exited/);
    expect(state.logs()).not.toContain('"event":"server.started"');
    await stop(state.child);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
}, 15000);
