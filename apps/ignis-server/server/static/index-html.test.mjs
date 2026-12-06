import { describe, it, expect, beforeAll, afterAll, vi } from "vitest";
import { createRequire } from "module";
import fs from "fs";
import os from "os";
import path from "path";

const require = createRequire(import.meta.url);
const INDEX_HTML_ID = require.resolve("./index-html.js");
const repoRoot = path.resolve(path.dirname(INDEX_HTML_ID), "../../../..");
const bundleFixtures = new Map([
  [path.join(repoRoot, "packages/ui/dist/ignis-ui.js"), Buffer.from("// UI fixture")],
  [path.join(repoRoot, "packages/shim/dist/shim-loader.js"), Buffer.from("// shim fixture")],
]);

const tempDirs = [];

let config;
let bundleReads;

function makeTempDir(prefix) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  tempDirs.push(dir);

  return dir;
}

beforeAll(() => {
  process.env.VAULT_ROOT = makeTempDir("index-html-vaults-");
  process.env.DATA_ROOT = makeTempDir("index-html-data-");
  process.env.OBSIDIAN_TERMS_STRING = "terms";
  config = require("../config");
  // Script discovery must work in the test suite before the build step in CI.
  // Keep the template and Obsidian fixture reads real; only supply bundle bytes.
  const readFileSync = fs.readFileSync;
  bundleReads = vi.spyOn(fs, "readFileSync").mockImplementation((file, ...args) => {
    if (bundleFixtures.has(file)) return bundleFixtures.get(file);
    return readFileSync(file, ...args);
  });
});

afterAll(() => {
  bundleReads?.mockRestore();
  delete require.cache[INDEX_HTML_ID];
  for (const dir of tempDirs) {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

function servedScripts(obsidianIndexHtml) {
  const dir = makeTempDir("index-html-assets-");
  fs.writeFileSync(path.join(dir, "index.html"), obsidianIndexHtml);
  config.obsidianAssetsPath = dir;
  delete require.cache[INDEX_HTML_ID];

  const html = require("./index-html.js").buildIndexHtml();
  const match = /var scripts = (\[.*?\]);/.exec(html);

  return JSON.parse(match[1]);
}

describe("the Obsidian scripts in the served page", () => {
  it("keeps app.js once when Obsidian's page loads it with a script tag", () => {
    const scripts = servedScripts(
      '<script defer src="enhance.js"></script>' +
        '<script defer src="app.js"></script>',
    );

    expect(scripts).toEqual(["enhance.js", "app.js"]);
  });

  it("adds app.js last when Obsidian's page has no script tag for it", () => {
    const scripts = servedScripts(
      '<link href="app.js" rel="preload" as="script"/>' +
        '<script defer src="enhance.js"></script>' +
        '<script defer src="i18n.js"></script>',
    );

    expect(scripts).toEqual(["enhance.js", "i18n.js", "app.js"]);
  });
});
