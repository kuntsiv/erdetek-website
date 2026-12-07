import {brandLabels, brandProductItems} from "./erdetek-labels.js";
import {directions, localPath, sections} from "./erdetek-routes.js";

const assetRoot = "/brandbook-assets";
const illustrations = {
  "hero-main": [1600, 1848], "zasieg-map": [2400, 1050], "kontakt-office": [2000, 1500],
  ...Object.fromEntries(directions.map((id) => [`kier-${id}`, [1200, 1386]])),
  ...Object.fromEntries([0, 1, 2].map((id) => [`art-${id}`, [2400, 1350]])),
};
const turn = [[166,176,-21,8,.114], [179,185,-6,11,.121], [189,200,10,14,.138],
  [191,223,25,20,.151], [176,250,45,27,1], [145,269,64,30,.112], [103,270,80,27,.096]];
const regions = ["pl", "north", "baltic", "south"];
const deskRegions = ["pl", "pl", "pl", "north", "south", "baltic", "baltic", "south", "north", "baltic"];
const themeIcons = {
  auto: '<rect x="2.5" y="3.5" width="19" height="13" rx="2"/><path d="M8 21h8m-4-4.5V21"/>',
  light: '<circle cx="12" cy="12" r="4"/><path d="M12 1v3m0 16v3M1 12h3m16 0h3M4.2 4.2l2.1 2.1m11.4 11.4 2.1 2.1m0-15.6-2.1 2.1M6.3 17.7l-2.1 2.1"/>',
  dark: '<path d="M21 15A9.5 9.5 0 0 1 9 3a9.5 9.5 0 1 0 12 12Z"/>',
};

function image(name, className = "", {eager = false, override} = {}) {
  const [width, height] = illustrations[name];
  const base = `${assetRoot}/illustrations/erdetek-${name}`;
  const approvedUpload = typeof override === "string" && /^\/assets\/uploads\/[\w./-]+\.(?:png|webp|jpe?g|avif)$/i.test(override)
    && !override.includes("..");
  const png = approvedUpload ? override : base + ".png";
  return `<picture class="book-image ${className}">
    ${approvedUpload ? "" : `<source type="image/webp" srcset="${base}.webp">`}
    <img src="${png}" width="${width}" height="${height}" alt="" ${eager ? 'fetchpriority="high"' : 'loading="lazy" decoding="async"'}></picture>`;
}

function mark(kind, className = "", style = "") {
  const path = `${assetRoot}/brand/erdetek-symbol-`;
  return `<span aria-hidden="true" class="book-mark ${className}"${style ? ` style="${style}"` : ""}>
    <img class="brand-light" src="${path}${kind}.svg" alt="">
    <img class="brand-dark" src="${path}white.svg" alt=""></span>`;
}

function logo(white = false) {
  const path = `${assetRoot}/brand/erdetek-logo-`;
  const image = (color, classname) => `<img class="${classname}" src="${path}${color}.svg" alt="ERDETEK" width="140">`;
  return white ? image("white", "") : image("warm", "brand-light") + image("white", "brand-dark");
}

export function brandbook({site, pack, lang, resource, escape, text, items, articles, languages}) {
  const l = brandLabels(lang);
  const company = site.company;
  const href = (part = "") => localPath(lang, part);
  const arrow = '<span aria-hidden="true">→</span>';
  const link = (label, destination, className = "book-link") =>
    `<a class="${className}" href="${escape(destination)}">${escape(label)} ${arrow}</a>`;
  const mailto = `mailto:${company.email}`;
  const email = (label = l.write, destination = mailto, className = "btn--solid") => link(label, destination, className);
  const kicker = (label) => `<p class="kicker">${escape(label)}</p>`;
  const heading = (level, label) => `<h${level} class="book-heading">${escape(label)}</h${level}>`;
  const lead = (value) => `<p class="book-lead">${escape(value)}</p>`;
  const articlePath = (a) => href(`articles/${encodeURIComponent(a.content_id)}`);
  const directionPath = (id) => href(`kierunki/${id}`);
  const groupImage = (g, className = "") => image(`kier-${g.n}`, className, {override: g.image});
  const address = company.address.map(escape).join(", ");
  const activeSection = resource.startsWith("articles/") ? "analizy" : resource.split("/")[0];
  const nav = () => sections.map((section, index) => {
    const current = activeSection === section;
    const state = resource === section ? "page" : "location";
    return `<a href="${href(section)}"${current ? ` aria-current="${state}"` : ""}>${escape(l.nav[index])}</a>`;
  }).join("");

  function header() {
    return `<header class="topbar"><div class="container topbar__inner">
      <a class="brand" href="${href()}" aria-label="ERDETEK">${logo()}</a>
      <button class="nav-toggle" type="button" aria-expanded="false" aria-controls="primary-nav">
        <span class="nav-toggle__bars" aria-hidden="true"></span><span>${escape(l.menu)}</span>
      </button>
      <div class="nav book-nav" id="primary-nav">
        <nav class="book-primary" aria-label="${escape(l.primary)}">${nav()}</nav>
        <div class="lang-switch" aria-label="${escape(l.language)}" role="group">${languages.map(({code, name, label}) =>
          `<a data-lang="${code}" href="${localPath(code, resource)}" hreflang="${code}" lang="${code}" title="${escape(name)}"${code === lang ? ' aria-current="page"' : ""}>${escape(label)}</a>`).join("")}</div>
        <div class="theme-switch" role="group" aria-label="${escape(l.theme[0])}">${Object.entries(themeIcons).map(([mode, icon], index) =>
          `<button type="button" data-theme-mode="${mode}" aria-label="${escape(l.theme[index + 1])}" title="${escape(l.theme[index + 1])}" aria-pressed="false"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true">${icon}</svg></button>`).join("")}</div>
      </div>
      <a class="topbar__cta" href="${escape(mailto)}">${escape(l.write)}</a>
    </div></header>`;
  }

  function footer() {
    return `<footer class="footer"><div class="container book-footer">
      <div class="book-footer-row"><a class="brand-footer" href="${href()}">${logo(true)}</a>
        <nav aria-label="${escape(l.primary)}">${nav()}</nav></div>
      <div class="book-footer-row book-footer-legal"><span>${escape(company.name)} · ${address} · VAT ${escape(company.vat)} · KRS ${escape(company.krs)}</span><span>© 2026 ERDETEK</span></div>
    </div></footer>`;
  }

  function intro(index, description, className = "") {
    return `<div class="book-intro ${className}"><div>${kicker(l.nav[index])}${heading(1, l.headings[index])}</div>${lead(description)}</div>`;
  }

  function sectionHead(index, title = l.headings[index]) {
    const label = index === 2 ? l.all : l.more;
    return `<div class="book-section-head"><div>${kicker(`0${index + 1} · ${l.nav[index]}`)}${heading(2, title)}</div>
      ${link(label, href(sections[index]))}</div>`;
  }

  function hero() {
    const marks = turn.map(([x, y, angle, height, opacity], index) => mark(
      index === 4 ? "warm" : "watermark", `turn-mark${index === 4 ? " turn-mark-featured" : ""}`,
      `--x:${(x - 86) / 1.2}%;--y:${(y - 160) / 1.28}%;--w:${height * .984 / 1.2}%;--r:${angle}deg;--o:${opacity * (index === 4 ? 1 : 1.6)}`,
    )).join("");
    return `<section class="hero"><div class="container hero__grid">
      <div class="hero-copy">${kicker(pack.heroKicker)}<h1 class="hero__title">${escape(l.home)}</h1>${lead(pack.heroLede)}
        <div class="book-actions">${email()}${link(l.nav[0], href("kierunki"))}</div></div>
      <div class="hero-art" aria-hidden="true">${image("hero-main", "hero-engraving", {eager: true})}${marks}</div>
    </div></section>`;
  }

  function groupRows() {
    return `<div class="group-rows">${items.map((g) =>
      `<a href="${directionPath(g.n)}">${groupImage(g, "group-thumbnail")}<span class="group-index">${escape(g.n)}</span>
        <span class="group-name">${escape(g.title)}</span>${arrow}</a>`).join("")}</div>`;
  }

  function direction(g, detail = false) {
    const products = Array.isArray(g.items) ? g.items : brandProductItems(lang, g.n);
    const tags = products.length
      ? `<ul class="book-chips">${products.map((item) => `<li>${escape(item)}</li>`).join("")}</ul>` : "";
    const title = detail ? heading(1, g.title)
      : `<h2 class="book-heading"><a href="${directionPath(g.n)}">${escape(g.title)}</a></h2>`;
    return `<section class="direction-block" id="kier-${g.n}-sec">
      ${groupImage(g, "direction-image")}
      <div class="direction-copy"><div class="direction-number">${escape(g.n)}</div>${title}
        <p>${escape(g.body)}</p>${tags}
        <div class="book-actions">${email(l.ask, mailto + "?subject=" + encodeURIComponent(`ERDETEK — ${g.title}`), "book-outline")}
        ${detail ? "" : link(l.more, directionPath(g.n))}</div></div>
    </section>`;
  }

  const coverageRegions = regions.map((id, i) => ({
    name: l.regions[i],
    desks: site.shared.desks.map((desk, index) => ({...desk, hq: index === 0, region: desk.region || deskRegions[index]}))
      .filter((desk) => desk.region === id),
  }));

  function coverage(short = false) {
    const regionList = coverageRegions.map(({name, desks}) => short
      ? `<div class="region-summary"><h3>${escape(name)}</h3><p>${desks.map((desk) => escape(desk.city)).join(" · ")}</p></div>`
      : `<section class="region-detail"><header><h2>${escape(name)}</h2><span>${desks.length} ${escape(l.hubs)}</span></header>
         ${desks.map(({hq, city, focus, tz}) => `<div class="coverage-hub">${mark(hq ? "warm" : "watermark", hq ? "" : "muted-mark")}
          <div><div class="hub-meta"><h3>${escape(city)}</h3><span>${escape(tz)}</span></div><p>${escape(focus)}</p></div></div>`).join("")}</section>`).join("");
    return `<section class="book-band"><div class="container book-section book-stack">
      ${short ? sectionHead(1) : intro(1, pack.coverageDesc || l.coverageLead, "coverage-intro")}
      ${image("zasieg-map", short ? "home-map" : "coverage-map")}
      ${short ? `<div class="coverage-summary-grid">${regionList}</div>` : ""}
    </div></section>${short ? "" : `<div class="container book-section coverage-region-grid">${regionList}</div>`}`;
  }

  const articleImage = (a, className = "") => image(`art-${articles.indexOf(a) % 3}`, className, {
    override: a.image || site.shared.insights?.find((item) => item.content_id === a.content_id)?.image,
  });
  const articleMeta = (a) => {
    const date = a.date || a.datePublished;
    const value = date && /^\d{4}-\d{2}-\d{2}$/.test(date) ? `<time datetime="${date}">${date}</time>` : escape(date || "");
    return `<div class="book-article-meta"><span>${escape(text(a.kicker))}</span>${value}</div>`;
  };

  function card(a, type) {
    const prominent = type === "featured";
    const tag = prominent ? "h2" : "h3";
    const className = prominent ? "article-feature" : type === "compact" ? "article-list-row" : "article-tile";
    return `<article class="${className}">
      ${articleImage(a)}<div class="article-tile-copy">${articleMeta(a)}
      <${tag}><a href="${articlePath(a)}">${escape(text(a.title))}</a></${tag}>
      ${type === "home" ? "" : `<p>${escape(text(a.summary))}</p>`}
      ${type === "compact" ? "" : link(l.read, articlePath(a))}</div></article>`;
  }

  function insights(short = false) {
    return `<section class="container book-section book-stack ${short ? "" : "insights-index"}">
      ${short ? sectionHead(2) : intro(2, pack.insightsDesc || l.insightsLead)}
      ${short ? `<div class="book-cards">${articles.slice(0, 3).map((a) => card(a, "home")).join("")}</div>`
      : (articles.length ? card(articles[0], "featured") : "") +
        `<div class="article-list">${articles.slice(1).map((a) => card(a, "compact")).join("")}</div>`}
    </section>`;
  }

  function related(article) {
    const other = articles.filter((item) => item !== article).slice(0, 2);
    return `<section class="related-articles"><h2>${escape(l.other)}</h2><div>${other.map((item) =>
      `<a href="${articlePath(item)}">${articleMeta(item)}<strong>${escape(text(item.title))}</strong></a>`).join("")}</div></section>`;
  }

  function team(short) {
    return company.contacts.map((person, index) => {
      const role = l.contactRoles?.[index] || person.role;
      return `<div class="${short ? "team-card" : "team-row"}"><div><h3>${escape(person.name)}</h3><p>${escape(role)}</p></div><div class="team-links">
        <a href="mailto:${escape(person.email)}">${escape(person.email)}</a>
        ${person.phone ? `<a href="tel:${escape(person.phone.replace(/\s/g, ""))}">${escape(person.phone)}</a>` : ""}
      </div></div>`;
    }).join("");
  }

  function registry() {
    const registryNumbers = [["NIP / VAT UE", company.vat], ["KRS", company.krs], ["REGON", company.regon], ["EORI", company.eori]];
    return `<section class="container book-registry"><div class="registry-grid">
      <div><h2 class="kicker">${escape(l.registry)}</h2><strong>${escape(company.name)}</strong><address>${address}</address></div>
      <dl>${registryNumbers.map(([label, code]) => `<div><dt>${label}</dt><dd>${escape(code)}</dd></div>`).join("")}</dl>
    </div></section>`;
  }

  function contact(short = false) {
    return short ? `<section class="container book-section book-stack">${sectionHead(3)}
      <div class="book-cards">${team(true)}
        <div class="office-panel">${image("kontakt-office")}<div class="office-copy"><h3>${escape(l.office)}</h3>
          <address>${address}</address>${email(company.email)}</div></div>
      </div></section>${registry()}` : `<section class="container book-section contact-grid">
      <div class="book-stack">${kicker(l.nav[3])}${heading(1, l.contact)}${lead(pack.contactBody)}
        <div>${email(company.email)}</div><div class="team-list">${team(false)}</div></div>
      <div class="office-detail">${image("kontakt-office")}<h2>${escape(l.office)}</h2><address>${address}</address></div>
    </section>${registry()}`;
  }

  function renderBody() {
    if (!resource) return hero() + `<section class="container book-section">${sectionHead(0)}${groupRows()}</section>`
      + coverage(true) + insights(true) + contact(true);
    if (resource === "kierunki") return `<div class="container book-section book-stack directions-index">
      ${intro(0, pack.capsDesc, "directions-intro")}${items.map((item) => direction(item)).join("")}</div>`;
    if (resource.startsWith("kierunki/")) {
      const g = items.find((item) => resource === `kierunki/${item.n}`);
      if (g) return `<div class="container book-section direction-page">${link(l.nav[0], href("kierunki"))}${direction(g, true)}</div>`;
    }
    if (resource === "zasieg") return coverage();
    if (resource === "analizy") return insights();
    if (resource === "kontakt") return contact();
    return null;
  }

  return {header, footer, renderBody, articleImage, articleMeta, related, mark, labels: l};
}
