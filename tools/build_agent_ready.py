#!/usr/bin/env python3
"""Build a static, crawlable Erdetek site from the public CMS and browser renderer."""

import argparse
from datetime import date
import hashlib
import json
from pathlib import Path
import re
import shutil
import subprocess
from urllib.parse import urlsplit
import xml.etree.ElementTree as ET

from playwright.sync_api import sync_playwright


REPO = Path(__file__).resolve().parents[1]
CMS = REPO / "content/site.json"
ORIGIN = "https://erdetek.eu"
RENDER_ORIGIN = "https://renderer.invalid"
SECTIONS = {
    "about": ["about", "contact"],
    "products": ["capabilities", "coverage", "contact"],
    "terms": ["methodology", "coverage", "contact"],
    "faq": ["contact"],
}
BRANDBOOK_PAGES = ("kierunki", *(f"kierunki/{n:02}" for n in range(1, 6)), "zasieg", "analizy", "kontakt")
HERO_IMAGE = ORIGIN + "/brandbook-assets/illustrations/erdetek-hero-main.png"
# Page headings, product-table headers and FAQ questions. Answers come from the CMS.
LABELS = {
    "en": ("About Erdetek", "Product categories", "Trading terms", "FAQ", "Category", "Scope",
           "What materials does Erdetek trade?", "How does Erdetek assess transactions?", "Where is Erdetek based?"),
    "pl": ("O Erdetek", "Kategorie produktów", "Warunki handlowe", "FAQ", "Kategoria", "Zakres",
           "Jakimi surowcami handluje Erdetek?", "Jak Erdetek ocenia transakcje?", "Gdzie znajduje się siedziba Erdetek?"),
    "uk": ("Про Erdetek", "Категорії продукції", "Умови торгівлі", "Запитання та відповіді", "Категорія", "Асортимент",
           "Якою сировиною торгує Erdetek?", "Як Erdetek оцінює угоди?", "Де розташована компанія Erdetek?"),
    "ru": ("О компании Erdetek", "Категории продукции", "Условия торговли", "Вопросы и ответы", "Категория", "Ассортимент",
           "Каким сырьём торгует Erdetek?", "Как Erdetek оценивает сделки?", "Где находится Erdetek?"),
    "de": ("Über Erdetek", "Produktkategorien", "Handelsbedingungen", "Häufige Fragen", "Kategorie", "Sortiment",
           "Mit welchen Rohstoffen handelt Erdetek?", "Wie prüft Erdetek Geschäfte?", "Wo hat Erdetek seinen Sitz?"),
    "fr": ("À propos d’Erdetek", "Catégories de produits", "Conditions commerciales", "Questions fréquentes", "Catégorie", "Gamme",
           "Quelles matières premières Erdetek commercialise-t-elle ?", "Comment Erdetek évalue-t-elle les transactions ?", "Où se trouve le siège d’Erdetek ?"),
    "es": ("Acerca de Erdetek", "Categorías de productos", "Condiciones comerciales", "Preguntas frecuentes", "Categoría", "Gama",
           "¿Qué materias primas comercializa Erdetek?", "¿Cómo evalúa Erdetek las operaciones?", "¿Dónde tiene su sede Erdetek?"),
}
PRODUCT_IDS = (
    "agricultural-bio-based-feedstocks",
    "tall-oil-oleochemicals",
    "fertilisers-industrial-chemicals",
    "mineral-ceramic-raw-materials",
    "energy-technical-oils",
)


def iso_date(value):
    parsed = date.fromisoformat(value)
    if parsed.isoformat() != value:
        raise ValueError(f"Expected YYYY-MM-DD, got {value!r}")
    return value


def article_dates(article):
    return {
        name: iso_date(value)
        for name, value in {
            "datePublished": article.get("date"),
            "dateModified": (article.get("metadata") or {}).get("editorial_date"),
        }.items()
        if value
    }


def apply_article_history_dates(articles, cms_bytes, verified_lastmod):
    """Use the CMS row's actual Git change date as a lower bound for dateModified."""
    head_bytes = subprocess.check_output(["git", "show", "HEAD:content/site.json"], cwd=REPO)
    tracked_cms = cms_bytes == head_bytes
    commits = subprocess.check_output(
        ["git", "log", "--format=%H %as", "--reverse", "--", "content/site.json"],
        cwd=REPO, text=True,
    ).splitlines() if tracked_cms else []
    current_rows = {
        (lang, article_id): json.dumps(article, ensure_ascii=False, sort_keys=True)
        for lang, items in articles.items() for article_id, article in items.items()
    }
    prior_rows, changed_on = {}, {}
    if tracked_cms:
        history = commits
    else:
        snapshot = json.loads(head_bytes)
        for lang, value in snapshot["i18n"].items():
            if lang not in articles:
                continue
            pack = json.loads(value) if isinstance(value, str) else value
            for item in pack.get("articles", []):
                if isinstance(item, dict) and item.get("content_id"):
                    key = (lang, item["content_id"])
                    prior_rows[key] = json.dumps(item, ensure_ascii=False, sort_keys=True)
        history = []
        for key, row in current_rows.items():
            if prior_rows.get(key) != row:
                changed_on[key] = verified_lastmod
    for entry in history:
        commit, commit_date = entry.split()
        snapshot = json.loads(subprocess.check_output(
            ["git", "show", f"{commit}:content/site.json"], cwd=REPO,
        ))
        for lang, value in snapshot["i18n"].items():
            if lang not in articles:
                continue
            pack = json.loads(value) if isinstance(value, str) else value
            for item in pack.get("articles", []):
                if not isinstance(item, dict) or not item.get("content_id"):
                    continue
                key = (lang, item.get("content_id"))
                row = json.dumps(item, ensure_ascii=False, sort_keys=True)
                if key in current_rows and row != prior_rows.get(key):
                    changed_on[key] = commit_date
                prior_rows[key] = row
    for (lang, article_id), current_row in current_rows.items():
        history_date = changed_on.get((lang, article_id))
        if history_date:
            article = articles[lang][article_id]
            metadata = article.setdefault("metadata", {})
            metadata["editorial_date"] = max(filter(
                None, (metadata.get("editorial_date"), history_date),
            ))


def discover(site):
    packs = {}
    articles = {}
    for language in site["languages"]:
        lang = language["code"]
        if lang not in LABELS:
            continue
        pack = site["i18n"][lang]
        packs[lang] = json.loads(pack) if isinstance(pack, str) else pack
        articles[lang] = {}
        for item in packs[lang]["articles"]:
            if not isinstance(item, dict) or not item.get("content_id") or not item.get("title"):
                continue
            content_id = item["content_id"]
            if not re.fullmatch(r"[a-zA-Z0-9_-]+", content_id):
                raise ValueError(f"Unsafe article ID: {content_id!r}")
            articles[lang].setdefault(content_id, item)
    if "en" not in packs:
        raise ValueError("The CMS must include English")
    return packs, articles


def route_path(lang, section, article_id=None):
    if section == "home":
        return "/" if lang == "en" else f"/{lang}/"
    if section == "article":
        return f"/{lang}/articles/{article_id}/"
    return f"/{lang}/{section}/"


def organization(company):
    return {
        "@type": "Organization", "@id": ORIGIN + "/#organization",
        "name": company["shortName"], "legalName": company["name"],
        "url": ORIGIN, "email": company["email"], "vatID": company["vat"],
        "identifier": [
            {"@type": "PropertyValue", "propertyID": key.upper(), "value": company[key]}
            for key in ("krs", "regon", "eori")
        ],
        "address": {
            "@type": "PostalAddress", "streetAddress": company["address"][0],
            "postalCode": "45-065", "addressLocality": "Opole", "addressCountry": "PL",
        },
        "contactPoint": [
            {"@type": "ContactPoint", "name": person["name"],
             "contactType": person["role"], "email": person["email"], "telephone": person["phone"]}
            for person in company["contacts"]
        ],
    }


def page_facts(site, pack, lang):
    labels = LABELS[lang]
    categories = site["shared"]["capabilities"] if lang == "en" else pack["capabilities"][:5]
    company = site["company"]
    answers = (
        " ".join((pack["capsDesc"], ", ".join(item["title"] for item in categories) + ".")),
        pack["methodDesc"],
        ", ".join(company["address"]) + ". " + company["email"],
    )
    return categories, list(zip(labels[6:], answers))


def article_schema(article, canonical, lang):
    return {
        "@type": "Article", "identifier": article["content_id"], "inLanguage": lang,
        "url": canonical, "mainEntityOfPage": canonical, "publisher": {"@id": ORIGIN + "/#organization"},
        "headline": article["title"], "description": article["summary"], **article_dates(article),
    }


def schema_for(site, article, section, canonical, lang, categories, questions):
    graph = [organization(site["company"])]
    if article:
        graph.append(article_schema(article, canonical, lang))
    if section == "products":
        graph.extend({
            "@type": "Service", "serviceType": item["title"], "name": item["title"],
            "description": item["body"], "provider": {"@id": ORIGIN + "/#organization"},
        } for item in categories)
    if section == "faq":
        graph.append({
            "@type": "FAQPage", "inLanguage": lang, "url": canonical,
            "mainEntity": [{
                "@type": "Question", "name": question,
                "acceptedAnswer": {"@type": "Answer", "text": answer},
            } for question, answer in questions],
        })
    return {"@context": "https://schema.org", "@graph": graph}


CAPTURE = r"""
(options) => {
  const {lang, section, labels, links, title, description, canonical, alternates,
         categories, questions, schema, css, missing} = options;
  const root = document.getElementById("root");
  const create = (tag, text, attrs = {}) => {
    const node = document.createElement(tag);
    if (text) node.textContent = text;
    for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
    return node;
  };
  if (options.insertHeading) {
    const main = root.querySelector("main");
    const intro = create("div", "", {class: "container agent-page-heading"});
    intro.append(create("h1", title));
    if (missing) intro.append(create("p", description));
    main.prepend(intro);
    if (section === "faq") {
      const faq = create("section", "", {class: "container agent-faq"});
      for (const [question, answer] of questions) {
        faq.append(create("h2", question), create("p", answer));
      }
      intro.after(faq);
    }
    if (section === "products") {
      const table = create("table", "", {class: "agent-catalog"});
      table.append(create("caption", title));
      const head = table.createTHead().insertRow();
      for (const label of labels.slice(4, 6)) head.append(create("th", label, {scope: "col"}));
      const body = table.createTBody();
      for (const category of categories) {
        const row = body.insertRow();
        row.append(create("th", category.title, {scope: "row"}), create("td", category.body));
      }
      main.querySelector(".caps__list").replaceWith(table);
    }
  }

  const companyNav = create("nav", "", {class: "agent-page-links", "aria-label": "Erdetek"});
  for (const [label, href] of links) companyNav.append(create("a", label, {href}));
  root.querySelector("footer .container").append(companyNav);

  for (const anchor of root.querySelectorAll("a[data-lang]")) {
    const path = alternates[anchor.dataset.lang];
    if (path) anchor.href = path;
    else if (!missing) anchor.remove();
  }
  if (missing) {
    for (const anchor of root.querySelectorAll("a[data-lang]")) {
      anchor.href = anchor.dataset.lang === "en" ? "/" : "/" + anchor.dataset.lang + "/";
    }
  }

  document.querySelectorAll("script:not(#erdetek-theme-bootstrap), link[rel=canonical], link[rel=alternate]").forEach(node => node.remove());
  if (title) document.title = title + " | Erdetek";
  const meta = document.querySelector('meta[name="description"]');
  if (description) meta.content = description;
  if (canonical) document.head.append(create("link", "", {rel: "canonical", href: canonical}));
  if (missing) document.head.append(create("meta", "", {name: "robots", content: "noindex"}));
  for (const [code, href] of Object.entries(alternates)) {
    document.head.append(create("link", "", {rel: "alternate", hreflang: code, href: options.origin + href}));
  }
  if (canonical) {
    const properties = {
      "og:title": document.title,
      "og:description": meta.content,
      "og:type": section === "article" ? "article" : "website",
      "og:url": canonical,
      "og:image": options.heroImage,
    };
    for (const [property, content] of Object.entries(properties)) {
      document.head.append(create("meta", "", {property, content}));
    }
  }
  document.head.append(create("style", css));
  if (schema) {
    const script = create("script", "", {type: "application/ld+json"});
    script.textContent = JSON.stringify(schema).replaceAll("<", "\\u003c");
    document.head.append(script);
  }
  document.documentElement.removeAttribute("data-theme");
  document.documentElement.removeAttribute("data-theme-mode");
  document.body.append(create("script", "", {src: "/src/agent-ready-legacy.js?v=20261207", type: "module"}));
  return "<!doctype html>\n" + document.documentElement.outerHTML + "\n";
}
"""

EXTRA_CSS = """
.lang-switch a { display: inline-flex; padding: .3em .45em; text-decoration: none; }
.lang-switch a:is(:hover, [aria-current="page"]) { text-decoration: underline; }
.agent-page-heading { padding-top: 2rem; }
.agent-page-links { display: flex; gap: 1rem; flex-wrap: wrap; padding-block: 1rem; }
.agent-catalog { width: 100%; border-collapse: collapse; text-align: start; }
.agent-catalog caption { text-align: start; padding-block: 1rem; }
.agent-catalog :is(th, td) { text-align: start; padding: .75rem; border-bottom: 1px solid currentColor; vertical-align: top; }
.agent-faq { padding-block: 1rem 2rem; }
"""


def render_pages(output, site, packs, articles, cms_bytes, lastmod):
    resources = {
        "/": (REPO / "index.html", "text/html"),
        "/index.html": (REPO / "index.html", "text/html"),
        "/brandbook-assets/brandbook.css": (REPO / "brandbook-assets/brandbook.css", "text/css"),
        **{f"/src/{path.name}": (path, "text/javascript") for path in (REPO / "src").glob("*.js")},
    }
    sources = {path: (file.read_bytes(), mime) for path, (file, mime) in resources.items()}
    sources["/content/site.json"] = (cms_bytes, "application/json")

    def intercept(route):
        url = urlsplit(route.request.url)
        resource = sources.get(url.path) or (sources["/"] if url.path.endswith("/") else None)
        if url.scheme == "https" and url.netloc == "renderer.invalid" and resource:
            body, content_type = resource
            route.fulfill(body=body, content_type=content_type + "; charset=utf-8")
        else:
            route.abort()

    sitemap = {}
    with sync_playwright() as playwright, playwright.chromium.launch() as browser:
        context = browser.new_context(service_workers="block")
        context.route("**/*", intercept)
        page = context.new_page()
        page.set_default_timeout(8_000)

        def capture(lang, section, article_id=None):
            pack = packs[lang]
            article = articles[lang].get(article_id)
            path = route_path(lang, section, article_id)
            canonical = ORIGIN + path
            missing = section == "missing"
            alternate_paths = {} if missing else {
                code: route_path(code, section, article_id)
                for code in packs if article_id is None or article_id in articles[code]
            }
            if "en" in alternate_paths:
                alternate_paths["x-default"] = alternate_paths["en"]
            labels = LABELS[lang]
            categories, questions = page_facts(site, pack, lang)
            descriptions = {
                "home": pack["heroLede"], "about": pack.get("aboutDesc") or pack["aboutBody"][0], "products": pack["capsDesc"],
                "terms": pack["methodDesc"], "faq": questions[0][1],
                "missing": "The requested page could not be found. Use the site navigation to find product categories, trading terms or contact details.",
            }
            title = labels[list(SECTIONS).index(section)] if section in SECTIONS else None
            if missing:
                title = "404 — Page not found"

            page.goto(RENDER_ORIGIN + path, wait_until="domcontentloaded")
            selector = "#root main h1" if section == "article" or section in BRANDBOOK_PAGES or section == "home" else "#root main h2"
            page.wait_for_function(
                """([selector, lang]) => document.documentElement.lang === lang &&
                Boolean(document.querySelector(selector)?.textContent.trim())""",
                arg=[selector, lang],
            )

            if article:
                title = page.locator(selector).text_content()
                expected_title = page.evaluate(r"""raw => {
                  const template = document.createElement('template');
                  template.innerHTML = raw;
                  template.content.querySelectorAll('script,style,template,noscript,iframe,object,embed,svg,math').forEach(node => node.remove());
                  return template.content.textContent.replace(/\s+/g, ' ').trim() || raw;
                }""", article["title"])
                if title != expected_title:
                    raise RuntimeError(f"Unexpected article title at {path}: {title!r}")
            description = descriptions.get(section) or page.locator('meta[name="description"]').get_attribute("content")
            schema = None if missing else schema_for(site, article, section, canonical, lang, categories, questions)
            if article:
                schema["@graph"][-1].update(headline=title, description=description)
            html = page.evaluate(CAPTURE, {
                "lang": lang, "section": section, "insertHeading": section in SECTIONS or missing,
                "labels": labels, "heroImage": HERO_IMAGE,
                "links": [[label, route_path(lang, name)] for label, name in zip(labels, SECTIONS)],
                "title": title, "description": description, "canonical": None if missing else canonical,
                "alternates": alternate_paths, "categories": categories, "questions": questions,
                "schema": schema, "css": EXTRA_CSS, "missing": missing, "origin": ORIGIN,
            })
            target = output / "404.html" if missing else output / path.lstrip("/") / "index.html"
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_text(html, encoding="utf-8")
            if not missing:
                dates = article_dates(article) if article else {}
                sitemap[path] = max(dates.values(), default=lastmod)

        for lang in packs:
            for section in ("home", *BRANDBOOK_PAGES, *SECTIONS):
                capture(lang, section)
            for article_id in articles[lang]:
                capture(lang, "article", article_id)
        capture("en", "missing")
    return sitemap


def write_sitemap(output, routes):
    sitemap = ET.Element("urlset", xmlns="http://www.sitemaps.org/schemas/sitemap/0.9")
    for path, lastmod in sorted(routes.items()):
        node = ET.SubElement(sitemap, "url")
        ET.SubElement(node, "loc").text = ORIGIN + path
        ET.SubElement(node, "lastmod").text = lastmod
    ET.ElementTree(sitemap).write(output / "sitemap.xml", encoding="utf-8", xml_declaration=True)


def write_mirrors(output, site, pack, articles):
    company = site["company"]
    categories, questions = page_facts(site, pack, "en")
    category_lines = [f"- **{item['title']}** — {item['body']}" for item in categories]
    identifiers = [f"- {key.upper()}: {company[key]}" for key in ("vat", "krs", "regon", "eori")]
    contact = ", ".join(company["address"]) + " · " + company["email"]
    terms = [f"- **{step['title']}** — {step['body']}" for step in site["shared"]["steps"]]
    docs = {
        "about": [" ".join(pack["aboutLede"]), *pack["aboutBody"], company["name"], contact, *identifiers],
        "products": [pack["capsDesc"], *category_lines],
        "terms": [pack["methodDesc"], *terms, pack["coverageDesc"], pack["contactBody"], contact],
        "faq": [f"## {question}\n\n{answer}" for question, answer in questions],
    }
    mirror_links = []
    summaries = [f"> {pack['heroLede']}", f"{company['name']} · {contact}", *identifiers]
    for (name, paragraphs), title in zip(docs.items(), LABELS["en"]):
        canonical = ORIGIN + route_path("en", name)
        text = "\n\n".join([f"# {title}", *paragraphs, f"[HTML version]({canonical})"]) + "\n"
        (output / f"{name}.md").write_text(text, encoding="utf-8")
        mirror_links.append(f"- [{title}]({ORIGIN}/{name}.md) · [HTML]({canonical})")
        summaries.append(f"## {title}\n\n" + "\n\n".join(paragraphs))

    head = ["# Erdetek", f"> {pack['heroLede']}", contact, "## Company and trading information", *mirror_links]
    head.append(f"- [Structured product catalog]({ORIGIN}/data/catalog.json)")
    head.append(f"- [Sitemap]({ORIGIN}/sitemap.xml)")
    (output / "llms.txt").write_text("\n\n".join(head) + "\n", encoding="utf-8")
    article_links = [
        f"- [{item['title']}]({ORIGIN}{route_path('en', 'article', article_id)}) — {item['summary']}"
        for article_id, item in articles["en"].items()
    ]
    full = [*head, *summaries, "## Buyer guides", *article_links]
    (output / "llms-full.txt").write_text("\n\n".join(full) + "\n", encoding="utf-8")

    catalog = {
        "company": company,
        "products": [
            {"id": product_id, "name": item["title"], "description": item["body"]}
            for product_id, item in zip(PRODUCT_IDS, categories, strict=True)
        ],
    }
    (output / "data").mkdir()
    (output / "data/catalog.json").write_text(
        json.dumps(catalog, indent=2, ensure_ascii=False) + "\n", encoding="utf-8",
    )


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, required=True, help="New directory for the static site")
    parser.add_argument("--site-json", type=Path, default=CMS, help="CMS document to build")
    parser.add_argument("--lastmod", type=iso_date, help="CMS modification date (YYYY-MM-DD)")
    args = parser.parse_args()
    output = args.output.absolute()
    if output.exists() or output.is_symlink():
        parser.error(f"Output directory already exists: {output}")
    lastmod = args.lastmod
    if not lastmod:
        if args.site_json.resolve() != CMS.resolve():
            parser.error("--lastmod is required for a custom CMS document")
        if subprocess.run(["git", "diff", "--quiet", "HEAD", "--", "content/site.json"], cwd=REPO).returncode:
            parser.error("--lastmod is required for an uncommitted CMS document")
        lastmod = iso_date(subprocess.check_output(
            ["git", "log", "-1", "--format=%as", "--", "content/site.json"], cwd=REPO, text=True,
        ).strip())

    cms_bytes = args.site_json.read_bytes()
    site = json.loads(cms_bytes)
    packs, articles = discover(site)
    apply_article_history_dates(articles, cms_bytes, lastmod)
    output.mkdir()
    for path in ("admin", "assets", "brandbook-assets"):
        if (REPO / path).is_dir():
            shutil.copytree(REPO / path, output / path)
    static_modules = ("agent-ready-legacy.js", "erdetek-controls.js", "erdetek-routes.js")
    for path in ("README.md", "LICENSE", *(f"src/{name}" for name in static_modules)):
        target = output / path
        target.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(REPO / path, target)
    (output / "content").mkdir()
    (output / "content/site.json").write_bytes(cms_bytes)

    routes = render_pages(output, site, packs, articles, cms_bytes, lastmod)
    write_sitemap(output, routes)
    write_mirrors(output, site, packs["en"], articles)
    (output / "robots.txt").write_text(
        "\n\n".join(f"User-agent: {agent}\nAllow: /" for agent in ("*", "Googlebot", "bingbot", "OAI-SearchBot")) +
        f"\n\nSitemap: {ORIGIN}/sitemap.xml\n", encoding="utf-8",
    )
    print(f"Built {len(routes)} canonical pages ({sum(map(len, articles.values()))} articles) in {output}")
    print(f"CMS SHA-256: {hashlib.sha256(cms_bytes).hexdigest()}")


if __name__ == "__main__":
    main()
