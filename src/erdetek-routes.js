export const directions = ["01", "02", "03", "04", "05"];
export const sections = ["kierunki", "zasieg", "analizy", "kontakt"];
const legacySections = {capabilities: "kierunki", coverage: "zasieg", methodology: "terms",
  insights: "analizy", about: "about", contact: "kontakt"};

export function localPath(lang, resource = "") {
  return resource ? `/${lang}/${resource}/` : lang === "en" ? "/" : `/${lang}/`;
}

export function pathRoute(pathname) {
  const [, lang, ...parts] = pathname.replace(/index\.html$/, "").replace(/\/$/, "").split("/");
  return {lang: lang || "en", resource: parts.join("/")};
}

export function aliasRoute(hash, lang, inventory) {
  if (!hash || hash === "#") return null;
  const value = hash.slice(1);
  if (/^(article|lang)=/.test(value)) {
    const params = new URLSearchParams(value);
    const article = params.get("article");
    const language = params.get("lang") || lang;
    if (!Object.hasOwn(inventory, language)) return null;
    if (!article) return {lang: language, resource: ""};
    if (inventory[language].includes(article)) return {lang: language, resource: `articles/${article}`};
    return null;
  }
  const resource = value.replace(/^\//, "").replace(/\/$/, "");
  if (!resource || sections.includes(resource) || directions.some((id) => resource === `kierunki/${id}`)) {
    return {lang, resource};
  }
  if (Object.hasOwn(legacySections, resource)) return {lang, resource: legacySections[resource]};
  const article = resource.match(/^(?:analizy|articles)\/([a-z0-9_-]+)$/i)?.[1];
  if (article && inventory[lang]?.includes(article)) return {lang, resource: `articles/${article}`};
  return null;
}
