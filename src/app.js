import {brandbook} from "./erdetek-brandbook.js";
import {initControls, storeLanguage} from "./erdetek-controls.js";
import {aliasRoute, localPath, pathRoute} from "./erdetek-routes.js";

const root = document.getElementById("root");
let site;
let validLanguages = new Set();
const SUPPORTED_LANGUAGES = ["pl", "uk", "ru", "en", "de", "fr", "es"];
const DEFAULT_DESCRIPTION = document.querySelector('meta[name="description"]')?.getAttribute("content") || "";
const ARTICLE_UI = {
  pl: {
    back: "Wróć do analiz",
    read: "Czytaj artykuł",
    details: "Szczegóły",
    sources: "Źródła",
    labels: "Etykiety",
    unavailableTitle: "Ten artykuł nie jest dostępny w wybranym języku",
    unavailableBody: "Wybierz inny język lub wróć do listy analiz.",
  },
  uk: {
    back: "Повернутися до оглядів",
    read: "Читати статтю",
    details: "Деталі",
    sources: "Джерела",
    labels: "Мітки",
    unavailableTitle: "Ця стаття недоступна обраною мовою",
    unavailableBody: "Виберіть іншу мову або поверніться до списку оглядів.",
  },
  ru: {
    back: "Вернуться к обзорам",
    read: "Читать статью",
    details: "Детали",
    sources: "Источники",
    labels: "Метки",
    unavailableTitle: "Эта статья недоступна на выбранном языке",
    unavailableBody: "Выберите другой язык или вернитесь к списку обзоров.",
  },
  en: {
    back: "Back to insights",
    read: "Read article",
    details: "Details",
    sources: "Sources",
    labels: "Labels",
    unavailableTitle: "This article is not available in the selected language",
    unavailableBody: "Choose another language or return to the insights index.",
  },
  de: {
    back: "Zurück zu den Analysen",
    read: "Artikel lesen",
    details: "Details",
    sources: "Quellen",
    labels: "Labels",
    unavailableTitle: "Dieser Artikel ist in der gewählten Sprache nicht verfügbar",
    unavailableBody: "Wählen Sie eine andere Sprache oder kehren Sie zur Übersicht zurück.",
  },
  fr: {
    back: "Retour aux analyses",
    read: "Lire l’article",
    details: "Détails",
    sources: "Sources",
    labels: "Libellés",
    unavailableTitle: "Cet article n’est pas disponible dans la langue sélectionnée",
    unavailableBody: "Choisissez une autre langue ou revenez à l’index des analyses.",
  },
  es: {
    back: "Volver a los análisis",
    read: "Leer el artículo",
    details: "Detalles",
    sources: "Fuentes",
    labels: "Etiquetas",
    unavailableTitle: "Este artículo no está disponible en el idioma seleccionado",
    unavailableBody: "Elija otro idioma o vuelva al índice de análisis.",
  },
};

const DANGEROUS_TAGS = new Set([
  "script", "style", "form", "iframe", "frame", "frameset", "object", "embed",
  "applet", "svg", "math", "template", "img", "picture", "source", "video",
  "audio", "track", "canvas", "map", "area", "input", "button", "select",
  "option", "optgroup", "textarea", "link", "meta", "base", "title", "head",
  "noscript", "portal", "param",
]);

const ALLOWED_TAGS = new Set([
  "p", "br", "hr", "h1", "h2", "h3", "h4", "h5", "h6", "ul", "ol", "li",
  "strong", "b", "em", "i", "u", "s", "sub", "sup", "a", "blockquote",
  "code", "pre", "span", "figure", "figcaption", "dl", "dt", "dd",
]);

function html(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function canonicalUrl(contentId, lang) {
  return `https://erdetek.eu${localPath(lang, `articles/${encodeURIComponent(contentId)}`)}`;
}

function articleUi(lang) {
  return ARTICLE_UI[lang] || ARTICLE_UI.en;
}

function textWithEm(parts) {
  return `${html(parts[0])}<em>${html(parts[1])}</em>${parts[2] !== undefined ? html(parts[2]) : ''}`;
}

function parseLanguagePack(value) {
  if (typeof value === "string") {
    try {
      return JSON.parse(value);
    } catch {
      return {};
    }
  }
  return value || {};
}

function getContent(lang) {
  return parseLanguagePack(site.i18n[lang] || site.i18n.en);
}

function getLocalePack(lang) {
  if (!site || !site.i18n || !Object.prototype.hasOwnProperty.call(site.i18n, lang)) return null;
  const pack = parseLanguagePack(site.i18n[lang]);
  return pack && typeof pack === "object" && !Array.isArray(pack) ? pack : null;
}

function isArticleObject(value) {
  return Boolean(value)
    && typeof value === "object"
    && !Array.isArray(value)
    && typeof value.content_id === "string"
    && value.content_id.length > 0
    && typeof value.title === "string"
    && value.title.length > 0;
}

function getArticles(lang) {
  const pack = getLocalePack(lang);
  if (!pack || !Array.isArray(pack.articles)) return [];
  const seen = new Set();
  const articles = [];
  for (const item of pack.articles) {
    if (!isArticleObject(item) || seen.has(item.content_id)) continue;
    seen.add(item.content_id);
    articles.push(item);
  }
  return articles;
}

function findArticle(lang, contentId) {
  return getArticles(lang).find((article) => article.content_id === contentId);
}

function plainTextFrom(value) {
  if (typeof value !== "string") return "";
  const template = document.createElement("template");
  template.innerHTML = value;
  template.content.querySelectorAll("script, style, template, noscript, iframe, object, embed, svg, math").forEach((node) => node.remove());
  return (template.content.textContent || "").replace(/\s+/g, " ").trim();
}

function scalarText(value) {
  return ["string", "number", "boolean"].includes(typeof value) ? String(value).trim() : "";
}

function displayTitle(article) {
  return plainTextFrom(article.title) || article.content_id;
}

function safeHref(raw) {
  if (typeof raw !== "string") return null;
  const value = raw.trim();
  if (!value) return null;
  if (value.startsWith("#")) return value;
  try {
    const url = new URL(value, location.href);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    return url.href;
  } catch {
    return null;
  }
}

function appendSanitizedChildren(source, target, depth) {
  if (depth > 100) return;
  source.childNodes.forEach((node) => {
    if (node.nodeType === Node.TEXT_NODE) {
      target.appendChild(document.createTextNode(node.nodeValue));
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return;
    const tag = node.tagName.toLowerCase();
    if (DANGEROUS_TAGS.has(tag)) return;
    if (!ALLOWED_TAGS.has(tag)) {
      appendSanitizedChildren(node, target, depth + 1);
      return;
    }
    if (tag === "br" || tag === "hr") {
      target.appendChild(document.createElement(tag));
      return;
    }
    if (tag === "a") {
      const href = safeHref(node.getAttribute("href"));
      if (!href) {
        appendSanitizedChildren(node, target, depth + 1);
        return;
      }
      const link = document.createElement("a");
      link.setAttribute("href", href);
      link.setAttribute("rel", "noopener noreferrer");
      const title = node.getAttribute("title");
      if (title) link.setAttribute("title", title);
      appendSanitizedChildren(node, link, depth + 1);
      target.appendChild(link);
      return;
    }
    const element = document.createElement(tag);
    appendSanitizedChildren(node, element, depth + 1);
    target.appendChild(element);
  });
}

function appendPlainText(container, text) {
  const normalized = String(text).replace(/\r\n?/g, "\n");
  const paragraphs = normalized.split(/\n{2,}/);
  paragraphs.forEach((block) => {
    const paragraph = document.createElement("p");
    block.split("\n").forEach((line, index) => {
      if (index > 0) paragraph.appendChild(document.createElement("br"));
      paragraph.appendChild(document.createTextNode(line));
    });
    if (!paragraph.childNodes.length) paragraph.appendChild(document.createElement("br"));
    container.appendChild(paragraph);
  });
}

function appendSafeBody(container, body) {
  if (typeof body !== "string" || !body.trim()) return;
  const template = document.createElement("template");
  template.innerHTML = body;
  if (!template.content.querySelector("*")) {
    appendPlainText(container, template.content.textContent || "");
    return;
  }
  appendSanitizedChildren(template.content, container, 0);
}

function textElement(tag, className, value) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (value !== undefined && value !== null) element.textContent = String(value);
  return element;
}

function labelTexts(labels) {
  const out = [];
  if (Array.isArray(labels)) {
    labels.forEach((value) => {
      const text = scalarText(value);
      if (text) out.push(text);
    });
    return out;
  }
  if (!labels || typeof labels !== "object") return out;
  Object.entries(labels).forEach(([key, value]) => {
    const normalizedKey = String(key).trim().toLowerCase();
    if (normalizedKey === "audience" || normalizedKey === "finding" || normalizedKey === "topic") return;
    const text = scalarText(value);
    if (text) {
      out.push(`${key}: ${text}`);
      return;
    }
    if (Array.isArray(value)) {
      const parts = value.map((item) => scalarText(item)).filter(Boolean);
      if (parts.length) out.push(`${key}: ${parts.join(", ")}`);
    }
  });
  return out;
}

function appendMetaValue(parent, value) {
  if (value === null || value === undefined) return false;
  if (["string", "number", "boolean"].includes(typeof value)) {
    const text = String(value).trim();
    if (!text) return false;
    if (/^https?:\/\//i.test(text)) {
      const href = safeHref(text);
      if (href) {
        const link = document.createElement("a");
        link.setAttribute("href", href);
        link.setAttribute("rel", "noopener noreferrer");
        link.textContent = text;
        parent.appendChild(link);
        return true;
      }
    }
    parent.appendChild(document.createTextNode(text));
    return true;
  }
  if (Array.isArray(value)) {
    let appended = false;
    value.forEach((item, index) => {
      if (!appended) {
        appended = appendMetaValue(parent, item);
        return;
      }
      const probe = document.createElement("span");
      if (appendMetaValue(probe, item)) {
        parent.appendChild(document.createTextNode(", "));
        parent.appendChild(probe);
        appended = true;
      }
    });
    return appended;
  }
  if (typeof value !== "object") return false;
  const label = [value.title, value.name, value.label, value.text]
    .find((item) => typeof item === "string" && item.trim());
  const href = safeHref(value.url ?? value.href);
  if (href && label) {
    const link = document.createElement("a");
    link.setAttribute("href", href);
    link.setAttribute("rel", "noopener noreferrer");
    link.textContent = label;
    parent.appendChild(link);
    return true;
  }
  let appended = false;
  Object.entries(value).forEach(([key, item]) => {
    if (item === null || item === undefined || typeof item === "object") return;
    const text = scalarText(item);
    if (!text) return;
    if (appended) parent.appendChild(document.createTextNode(" · "));
    const part = document.createElement("span");
    part.textContent = `${key}: ${text}`;
    parent.appendChild(part);
    appended = true;
  });
  return appended;
}

function buildCta(cta, ui) {
  const container = document.createElement("div");
  container.className = "article-detail__cta";
  if (typeof cta === "string" && cta.trim()) {
    const label = plainTextFrom(cta) || cta;
    const email = site && site.company && typeof site.company.email === "string" ? site.company.email.trim() : "";
    if (email) {
      const link = document.createElement("a");
      link.className = "btn btn--solid";
      link.setAttribute("href", `mailto:${email}`);
      link.setAttribute("rel", "noopener noreferrer");
      link.textContent = label;
      const arrow = document.createElement("span");
      arrow.className = "arrow";
      arrow.textContent = "→";
      link.appendChild(document.createTextNode(" "));
      link.appendChild(arrow);
      container.appendChild(link);
    } else {
      container.appendChild(textElement("p", "", label));
    }
    return container;
  }
  if (!cta || typeof cta !== "object" || Array.isArray(cta)) {
    if (appendMetaValue(container, cta)) return container;
    return null;
  }
  const label = [cta.label, cta.title, cta.text, cta.name]
    .find((item) => typeof item === "string" && item.trim());
  const href = safeHref(cta.url ?? cta.href);
  if (label && href) {
    const link = document.createElement("a");
    link.className = "btn btn--solid";
    link.setAttribute("href", href);
    link.setAttribute("rel", "noopener noreferrer");
    link.textContent = label;
    const arrow = document.createElement("span");
    arrow.className = "arrow";
    arrow.textContent = "→";
    link.appendChild(document.createTextNode(" "));
    link.appendChild(arrow);
    container.appendChild(link);
    return container;
  }
  if (label) {
    container.appendChild(textElement("p", "", label));
    return container;
  }
  if (appendMetaValue(container, cta)) return container;
  return null;
}

function buildArticleDetail(article, lang, ui, view) {
  const wrapper = document.createElement("article");
  wrapper.className = "article-detail__content";

  const back = document.createElement("a");
  back.className = "btn btn--ghost article-detail__back";
  back.setAttribute("href", localPath(lang, "analizy"));
  back.textContent = `← ${view.labels.all}`;
  wrapper.appendChild(back);

  wrapper.insertAdjacentHTML("beforeend", view.articleMeta(article));
  wrapper.appendChild(textElement("h1", "article-detail__title", plainTextFrom(article.title) || article.title));
  wrapper.insertAdjacentHTML("beforeend", view.articleImage(article, "article-engraving"));

  const summary = plainTextFrom(article.summary);
  if (summary) wrapper.appendChild(textElement("p", "article-detail__summary", summary));

  const labels = labelTexts(article.labels);
  if (labels.length) {
    const labelSection = document.createElement("div");
    labelSection.className = "article-detail__labels";
    const labelHead = textElement("span", "article-detail__label-head", ui.labels);
    labelSection.appendChild(labelHead);
    labels.forEach((label) => labelSection.appendChild(textElement("span", "article-detail__label", label)));
    wrapper.appendChild(labelSection);
  }

  const body = document.createElement("div");
  body.className = "article-detail__body";
  if (typeof article.body === "string" && article.body.trim()) {
    appendSafeBody(body, article.body);
  }
  if (body.childNodes.length) wrapper.appendChild(body);

  const altText = plainTextFrom(article.alt_text);
  if (altText) wrapper.appendChild(textElement("p", "article-detail__alt", altText));

  const cta = buildCta(article.cta, ui);
  if (cta) {
    cta.insertAdjacentHTML("afterbegin", view.mark("warm"));
    wrapper.appendChild(cta);
  } else {
    const contact = textElement("div", "article-detail__cta", "");
    contact.insertAdjacentHTML("afterbegin", view.mark("warm"));
    const link = textElement("a", "btn--solid", view.labels.write);
    link.href = `mailto:${site.company.email}`;
    contact.append(link);
    wrapper.append(contact);
  }

  const metadata = article.metadata && typeof article.metadata === "object" && !Array.isArray(article.metadata)
    ? article.metadata
    : null;
  const sourceText = metadata && typeof metadata.source === "string" ? metadata.source.trim() : "";
  const sourceEvidence = Array.isArray(article.evidence_ids) ? article.evidence_ids : [];
  if (sourceText || sourceEvidence.length) {
    const sources = document.createElement("section");
    sources.className = "article-detail__sources";
    sources.appendChild(textElement("h2", "article-detail__section-title", ui.sources));
    const list = document.createElement("ul");
    const seenUrls = new Set();
    const markUrl = (href) => {
      const key = String(href);
      if (seenUrls.has(key)) return false;
      seenUrls.add(key);
      return true;
    };
    if (sourceText) {
      const item = document.createElement("li");
      const urlMatch = sourceText.match(/https?:\/\/[^\s]+/i);
      const url = urlMatch ? safeHref(urlMatch[0]) : null;
      if (url) {
        item.appendChild(document.createTextNode(sourceText.replace(urlMatch[0], "")));
        const link = document.createElement("a");
        link.setAttribute("href", url);
        link.setAttribute("rel", "noopener noreferrer");
        link.textContent = urlMatch[0];
        item.appendChild(link);
        markUrl(url);
      } else {
        item.textContent = sourceText;
      }
      if (item.childNodes.length) list.appendChild(item);
      sourceEvidence.forEach((evidence) => {
        const href = evidence && typeof evidence === "object" && !Array.isArray(evidence)
          ? safeHref(evidence.url ?? evidence.href)
          : null;
        if (href && markUrl(href)) {
          const evidenceItem = document.createElement("li");
          if (appendMetaValue(evidenceItem, evidence)) list.appendChild(evidenceItem);
        }
      });
    } else {
      sourceEvidence.forEach((evidence) => {
        const item = document.createElement("li");
        if (appendMetaValue(item, evidence)) list.appendChild(item);
      });
    }
    if (list.childNodes.length) {
      sources.appendChild(list);
      wrapper.appendChild(sources);
    }
  }

  wrapper.insertAdjacentHTML("beforeend", view.related(article));
  return wrapper;
}

function buildUnavailable(ui, lang) {
  const wrapper = document.createElement("article");
  wrapper.className = "article-detail__content article-detail__unavailable";
  const back = document.createElement("a");
  back.className = "btn btn--ghost article-detail__back";
  back.setAttribute("href", localPath(lang, "analizy"));
  back.textContent = ui.back;
  wrapper.appendChild(back);
  wrapper.appendChild(textElement("h1", "article-detail__title", ui.unavailableTitle));
  wrapper.appendChild(textElement("p", "article-detail__summary", ui.unavailableBody));
  return wrapper;
}

function ensureDescriptionMeta() {
  let meta = document.querySelector('meta[name="description"]');
  if (!meta) {
    meta = document.createElement("meta");
    meta.setAttribute("name", "description");
    document.head.appendChild(meta);
  }
  return meta;
}

function setCanonical(href) {
  let link = document.querySelector('link[data-atelier-canonical]');
  if (!link) {
    link = document.createElement("link");
    link.setAttribute("rel", "canonical");
    link.setAttribute("data-atelier-canonical", "");
    document.head.appendChild(link);
  }
  link.setAttribute("href", href);
}

function setJsonLd(value) {
  let script = document.querySelector('script[data-atelier-jsonld]');
  if (!script) {
    script = document.createElement("script");
    script.setAttribute("type", "application/ld+json");
    script.setAttribute("data-atelier-jsonld", "");
    document.head.appendChild(script);
  }
  script.textContent = JSON.stringify(value);
}

function clearArticleMeta() {
  document.querySelector('link[data-atelier-canonical]')?.remove();
  document.querySelector('script[data-atelier-jsonld]')?.remove();
}

function suppliedJsonLd(value) {
  if (value && typeof value === "object") return value;
  if (typeof value !== "string" || !value.trim()) return null;
  try {
    const parsed = JSON.parse(value);
    return parsed && typeof parsed === "object" ? parsed : null;
  } catch {
    return null;
  }
}

function articleDescription(article) {
  return plainTextFrom(article.summary).slice(0, 300)
    || plainTextFrom(article.body).slice(0, 300);
}

function articleMetadataText(article, key) {
  const metadata = article && article.metadata;
  if (!metadata || typeof metadata !== "object" || Array.isArray(metadata)) return "";
  return plainTextFrom(metadata[key]);
}

function buildJsonLd(article, canonical, lang) {
  const supplied = suppliedJsonLd(article.jsonld);
  if (supplied) return supplied;
  const data = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: plainTextFrom(article.title) || article.title,
    identifier: article.content_id,
    inLanguage: lang,
    url: canonical,
  };
  const description = articleDescription(article);
  if (description) data.description = description;
  if (typeof article.date === "string" && article.date.trim()) data.datePublished = article.date;
  if (typeof article.content_type === "string" && article.content_type.trim()) data.articleSection = article.content_type;
  const labels = labelTexts(article.labels);
  if (labels.length) data.keywords = labels.join(", ");
  return data;
}

function updateArticleMeta(article, contentId, lang) {
  const canonical = canonicalUrl(contentId, lang);
  const legacyTitle = `${plainTextFrom(article.title) || article.title} - ${site.company.shortName}`;
  const title = articleMetadataText(article, "meta_title") || legacyTitle;
  const description = articleMetadataText(article, "meta_description") || articleDescription(article);
  document.title = title;
  ensureDescriptionMeta().setAttribute("content", description || DEFAULT_DESCRIPTION);
  setCanonical(canonical);
  setJsonLd(buildJsonLd(article, canonical, lang));
}

function updateUnavailableMeta(lang) {
  const ui = articleUi(lang);
  document.title = `${ui.unavailableTitle} - ${site.company.shortName}`;
  ensureDescriptionMeta().setAttribute("content", ui.unavailableBody || DEFAULT_DESCRIPTION);
  clearArticleMeta();
}

function capabilitiesItems(t, lang) {
  if (lang === "en") return site.shared.capabilities;
  const items = Array.isArray(t.capabilities) ? t.capabilities : [];
  return items.slice(0, 5);
}

function renderCapabilities(t, lang) {
  return `
    <section id="capabilities" class="caps">
      <div class="container">
        <div class="section-head">
          <div><span class="kicker">${html(t.nav[0])}</span><h2 class="section-head__title">${textWithEm(t.capsTitle)}</h2></div>
          <p class="section-head__desc">${html(t.capsDesc)}</p>
        </div>
        <div class="caps__list">
          ${capabilitiesItems(t, lang).map(({ n, title, body, tag }) => `
            <article class="cap">
              <div class="cap__n">${n}</div>
              <h3 class="cap__title">${html(title)}</h3>
              <p class="cap__body">${html(body)}</p>
              <div class="cap__tag">${html(tag)}</div>
            </article>
          `).join("")}
        </div>
      </div>
    </section>
  `;
}

function renderCoverage(t) {
  return `
    <section id="coverage" class="coverage">
      <div class="container">
        <div class="section-head">
          <div><span class="kicker">${html(t.nav[1])}</span><h2 class="section-head__title">${textWithEm(t.coverageTitle || [t.trust, "", ""])}</h2></div>
          <p class="section-head__desc">${html(t.coverageDesc || t.methodDesc)}</p>
        </div>
        <div class="coverage__grid">
          ${site.shared.desks.map(({ city, tz, focus }) => `<article class="desk"><h3 class="desk__city">${html(city)}</h3><div class="desk__tz">${html(tz)}</div><p class="desk__focus">${html(focus)}</p></article>`).join("")}
        </div>
      </div>
    </section>
  `;
}

function renderMethod(t) {
  return `
    <section id="methodology" class="method">
      <div class="container">
        <div class="section-head">
          <div><span class="kicker">${html(t.nav[2])}</span><h2 class="section-head__title">${textWithEm(t.methodTitle)}</h2></div>
          <p class="section-head__desc">${html(t.methodDesc)}</p>
        </div>
        <div class="method__grid">
          ${site.shared.steps.map(({ n, title, tag, body }) => `<article class="step"><div class="step__tag">${html(tag)}</div><div class="step__n">${html(n)}</div><h3 class="step__title">${html(title)}</h3><p class="step__body">${html(body)}</p></article>`).join("")}
        </div>
      </div>
    </section>
  `;
}

function renderAbout(t) {
  return `
    <section id="about" class="about">
      <div class="container">
        <div class="about__intro">
          <h2 class="about__lede">${Array.isArray(t.aboutLede) ? textWithEm(t.aboutLede) : html(t.aboutTitle[0])}</h2>
          <div class="about__paragraph">${t.aboutBody.map((p) => `<p>${html(p)}</p>`).join("")}</div>
        </div>
        <div class="leaders">
          ${site.company.contacts.map((person) => `<article class="leader"><h3 class="leader__name">${html(person.name)}</h3><div class="leader__role">${html(person.role)}</div><p class="leader__bio">${html(person.bio || person.phone || "")}</p><a class="leader__email" href="mailto:${html(person.email)}">${html(person.email)}</a></article>`).join("")}
        </div>
      </div>
    </section>
  `;
}

function renderContact(t) {
  return `
    <section id="contact" class="cta">
      <div class="container cta__grid">
        <div><span class="kicker">${html(t.contactKicker || t.nav[5])}</span><h2 class="cta__title">${textWithEm(t.contactTitle)}</h2></div>
        <div>
          <p class="cta__body">${html(t.contactBody)}</p>
          <div class="btn-row">
            <a class="btn btn--solid" href="mailto:${site.company.email}">${html(t.contactCta?.[0] || site.company.email)} <span class="arrow">→</span></a>
            <a class="btn btn--ghost" href="${localPath(document.documentElement.lang, "about")}">${html(t.contactCta?.[1] || "README")} <span class="arrow">→</span></a>
          </div>
        </div>
      </div>
    </section>
  `;
}

function renderRoute() {
  const path = pathRoute(location.pathname);
  const lang = validLanguages.has(path.lang) ? path.lang : "en";
  const languages = site.languages.filter(({code}) => validLanguages.has(code));
  const inventory = Object.fromEntries(languages.map(({code}) =>
    [code, getArticles(code).map(({content_id}) => content_id)]));
  const alias = aliasRoute(location.hash, lang, inventory);
  const resource = alias?.resource || (alias ? "" : path.resource);
  const locale = alias?.lang || lang;
  const pack = getContent(locale);
  const articles = getArticles(locale);
  const sharedByNumber = new Map(site.shared.capabilities.map((group) => [group.n, group]));
  const items = capabilitiesItems(pack, locale).map((group) => {
    const shared = sharedByNumber.get(group.n);
    return {...group, image: group.image || shared?.image, items: group.items || shared?.items};
  });
  const view = brandbook({site, pack, lang: locale, resource, escape: html, text: plainTextFrom, items, articles, languages});
  const isArticle = resource.startsWith("articles/");
  const article = isArticle ? findArticle(locale, resource.slice("articles/".length)) : null;
  document.documentElement.lang = locale;
  root.dataset.legacyArticles = JSON.stringify(inventory);
  const body = isArticle ? "" : view.renderBody() ?? ({
    about: () => renderAbout(pack) + renderContact(pack),
    products: () => renderCapabilities(pack, locale) + renderCoverage(pack) + renderContact(pack),
    terms: () => renderMethod(pack) + renderCoverage(pack) + renderContact(pack),
    faq: () => renderContact(pack),
    missing: () => renderContact(pack),
  }[resource]?.() ?? "");
  root.innerHTML = view.header() + `<main${isArticle ? ' id="article" class="article-detail container"' : ""}>${body}</main>` + view.footer();
  if (isArticle) {
    const ui = articleUi(locale);
    const main = root.querySelector("main");
    if (article) {
      main.append(buildArticleDetail(article, locale, ui, view));
      updateArticleMeta(article, article.content_id, locale);
    } else {
      main.append(buildUnavailable(ui, locale));
      updateUnavailableMeta(locale);
    }
  } else {
    clearArticleMeta();
    const heading = root.querySelector("h1");
    const description = root.querySelector("main .book-lead, .direction-page .direction-copy > p")?.textContent
      || pack.heroLede || DEFAULT_DESCRIPTION;
    document.title = `${heading?.textContent || site.company.shortName} | Erdetek`;
    ensureDescriptionMeta().setAttribute("content", description);
    setCanonical(`https://erdetek.eu${localPath(locale, resource)}`);
  }
  initControls();
}

window.addEventListener("hashchange", () => { renderRoute(); window.scrollTo(0, 0); });
window.addEventListener("popstate", () => renderRoute());
root.addEventListener("click", (event) => {
  const anchor = event.target.closest("a[href]");
  if (!anchor || event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  const url = new URL(anchor.href);
  if (url.origin !== location.origin || url.hash || !url.pathname.endsWith("/")) return;
  event.preventDefault();
  history.pushState(null, "", url.pathname + url.search);
  const lang = anchor.dataset.lang;
  if (lang) storeLanguage(lang);
  renderRoute();
  window.scrollTo(0, 0);
});

async function boot() {
  const response = await fetch("/content/site.json", { cache: "no-cache" });
  if (!response.ok) throw new Error(`Unable to load content: ${response.status}`);
  site = await response.json();
  const siteLanguages = new Set(site.languages.map((language) => language.code));
  validLanguages = new Set(SUPPORTED_LANGUAGES.filter((code) => siteLanguages.has(code)));
  renderRoute();
}

boot().catch((error) => {
  root.innerHTML = `<main class="container" style="padding: 80px 32px"><h1>Content unavailable</h1><p>${html(error.message)}</p></main>`;
});
