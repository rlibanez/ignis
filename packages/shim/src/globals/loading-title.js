export function installLoadingTitle() {
  const loadingTitle = window.IgnisI18n?.appName || "Ignis";
  document.title = loadingTitle;

  Object.defineProperty(document, "title", {
    configurable: true,
    get: () => loadingTitle,
    set: () => {},
  });

  window.__ignis.removeLoadingTitle = () => {
    delete document.title;
  };
}
