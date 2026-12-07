import {initControls, storeLanguage} from "./erdetek-controls.js";
import {aliasRoute, localPath} from "./erdetek-routes.js";

const lang = document.documentElement.lang;
const inventory = JSON.parse(document.getElementById("root").dataset.legacyArticles || "{}");

function redirectAlias() {
  const match = aliasRoute(location.hash, lang, inventory);
  if (match) location.replace(localPath(match.lang, match.resource) + location.search);
  return Boolean(match);
}

if (!redirectAlias()) {
  storeLanguage(lang);
  initControls();
  window.addEventListener("hashchange", redirectAlias);
}
