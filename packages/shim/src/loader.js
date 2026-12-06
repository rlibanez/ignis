
const translateIgnis = (message, values = {}) => globalThis.IgnisI18n?.t(message, values) ?? message.replace(/\{(p\d+)\}/g, (match, key) => Object.hasOwn(values, key) ? String(values[key]) : match);
import { installVaultAccountMenu } from "./vault-account-menu.js";
import { installEditorSaves } from "./integration/obsidian/editor-saves.js";
import { installSharedIcons } from "./shared-icons.js";
import { installSharedPanel } from "./shared-panel.js";
import { installAccountStorage } from "./account-storage.js";
import { snapshotBuffered, suspendCoalescer } from "./fs/write-coalescer.js";
import { installRequire } from "./require.js";
import { installGlobals } from "./globals/index.js";
import { installCssOverrides } from "./css-overrides.js";
import { installEmulateMobile } from "./emulate-mobile.js";
import { installMobileVaultSwitcher } from "./integrations/mobile-vault-switcher.js";
import { installOpenFileParam } from "./integrations/open-file-param.js";
import { installBackNavigation } from "./integrations/back-navigation/back-navigation.js";
import { installThemeColor } from "./integrations/theme-color.js";
import { installPopoutOverrides } from "./guards/popout-guard.js";
import { installExternalFilesOverrides } from "./guards/external-files-guard.js";
import { installSystemTrashGuard } from "./guards/system-trash-guard.js";
import { initialize, getBootstrapVirtualPlugins } from "./init.js";
import { fsShim } from "./fs/index.js";
import { registerUI } from "./ui-registry.js";
import {
  extractObsidianModule,
  loadVirtualPlugin,
  reportLoadFailure,
  watchPluginToggles,
} from "./virtual-plugin-loader.js";
import { wsClient } from "./ws-client.js";
import { installIgnisApi } from "./ignis-api.js";
import {
  getState,
  onStateChange,
  onFailure,
  onFailureChange,
  listPending,
  listFailed,
  listRetryableFailed,
  retryAll,
  getDetail,
  snapshotPending,
  suspendWrites,
} from "./fs/write-durability.js";

// __IGNIS_VERSION__ (semver) and __IGNIS_BUILD__ are replaced at build time.
window.__ignis = { version: __IGNIS_VERSION__, build: __IGNIS_BUILD__, upstream: __IGNIS_UPSTREAM__ };
window.__ignis_registerUI = registerUI;

let editorSaves;
installIgnisApi(wsClient, {
  getState,
  onStateChange,
  onFailure,
  onFailureChange,
  listPending,
  listFailed,
  listRetryableFailed,
  retryAll,
  getDetail,
  snapshotPending: () => [...snapshotPending(), ...snapshotBuffered(), ...(editorSaves?.snapshotPending() || [])],
}, fsShim._sharedFiles);
window.addEventListener("ignis:auth-lost", () => {
  suspendWrites();
  suspendCoalescer();
});

const BRIDGE_MANIFEST = {
  id: "ignis-bridge",
  name: "Ignis Bridge",
  version: __IGNIS_VERSION__,
  minAppVersion: "1.13.0",
  description:
    translateIgnis("Additional Ignis specific functionality and ignis plugin management."),
  author: "Nystik",
  authorUrl: "https://github.com/Nystik-gh/ignis",
  isDesktopOnly: false,
};

installAccountStorage();

installGlobals(); // process, Buffer, window overrides (before require so Buffer is available)
installRequire(); // shim registry, window.require
installCssOverrides(); // browser-specific CSS fixes
installEmulateMobile();
installBackNavigation(); // Load before app.js so our popstate runs before Obsidian's

// Fallback that ends the boot window if layout-ready never fires.
setTimeout(() => {
  window.__ignisBooting = false;
}, 20000);

initialize(); // vault config, metadata cache, plugin prompt

function onLayoutReady() {
  fsShim._sharedFiles.start();
  window.__ignisBooting = false;
}

// Connect the shared WebSocket after everything is initialized; watcher and live-toggle subscribers attach to the same client.
if (window.__currentVaultId) {
  fsShim._watcherClient.connect(window.__currentVaultUuid || window.__currentVaultId);
  watchPluginToggles(wsClient);
}

wsClient.subscribe("write-giveup", (msg) => {
  // evict the lost write from the content cache.
  fsShim.invalidate(msg.path);

  window.dispatchEvent(
    new CustomEvent("ignis:write-giveup", { detail: { path: msg.path } }),
  );
});

extractObsidianModule()
  .then(async (obsidian) => {
    window.IgnisI18n?.fromObsidian(obsidian);
    // Fail closed if an upstream change prevents installation of editor guards.
    try {
      editorSaves=installEditorSaves(obsidian,window.app,fsShim._writeEditorFile,fsShim._editorContext,fsShim._recoverEditor,{version:window.__obsidianVersion});
    } catch(error) {
      const message=document.createElement("p");
      message.textContent=translateIgnis("Editor protection could not initialize. Reload or contact your administrator. Editing is unavailable.");
      document.body.replaceChildren(message);
      throw error;
    }
    // window.app exists once Obsidian's module is extracted.
    if (
      window.app &&
      window.app.workspace &&
      window.app.workspace.onLayoutReady
    ) {
      window.app.workspace.onLayoutReady(onLayoutReady);
    }

    if (obsidian) {
      installVaultAccountMenu(obsidian);
      installPopoutOverrides(obsidian);
      installSystemTrashGuard(obsidian);
      installExternalFilesOverrides(obsidian, window.app);
    }

    fsShim._sharedFiles.installAdapter(window.app,obsidian);
    if(obsidian){installSharedPanel(obsidian,window.app,fsShim._sharedFiles);installSharedIcons(obsidian,fsShim._sharedFiles);}
    installMobileVaultSwitcher(window.app, obsidian);
    installOpenFileParam(window.app);
    installThemeColor(window.app);

    // Dynamic import so the bridge's top-level obsidian import resolves after installRequire + extractObsidianModule.
    const mod = await import("@ignis/bridge");
    const IgnisBridgePlugin = mod.default || mod;
    const bridge = new IgnisBridgePlugin(window.app, BRIDGE_MANIFEST);
    await bridge.onload();
    console.log("[ignis] bridge loaded");

    for (const vp of getBootstrapVirtualPlugins()) {
      try {
        await loadVirtualPlugin(vp);
        console.log(`[ignis] virtual plugin loaded: ${vp.id}`);
      } catch (e) {
        reportLoadFailure(vp.id, e);
      }
    }
  })
  .catch((e) => console.error("[ignis] bridge load failed:", e));

console.log("[ignis] Shim loader initialized");
