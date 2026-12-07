#!/usr/bin/env python3
"""Check Erdetek's public, pre-rendered site in an artifact or over HTTP."""

import argparse
from datetime import date, datetime
from html.parser import HTMLParser
import json
from pathlib import Path
import re
from urllib.error import HTTPError, URLError
from urllib.parse import urlsplit
from urllib.request import HTTPRedirectHandler, Request, build_opener
import xml.etree.ElementTree as ET

ORIGIN = "https://erdetek.eu"
LANGUAGES = ("en", "pl", "uk", "ru", "de", "fr", "es")
SECTIONS = ("about", "products", "terms", "faq")
DIRECTION_PAGES = tuple(f"kierunki/{n:02}" for n in range(1, 6))
BRANDBOOK_PAGES = ("kierunki", *DIRECTION_PAGES, "zasieg", "analizy", "kontakt")
BRANDBOOK_CSS = "/brandbook-assets/brandbook.css"
HERO_IMAGE = ORIGIN + "/brandbook-assets/illustrations/erdetek-hero-main.png"
SITEMAP = ORIGIN + "/sitemap.xml"
SITEMAP_NS = "{http://www.sitemaps.org/schemas/sitemap/0.9}"
COMPANY_FIELDS = ("name", "address", "vat", "krs", "regon", "eori", "email")
VOID = set("area base br col embed hr img input link meta param source track wbr".split())
INVISIBLE = set("script style template noscript iframe object embed svg math".split())
BLOCK = set("address article aside blockquote br dd div dl dt figcaption figure footer "
            "form h1 h2 h3 h4 h5 h6 header hr li main nav ol p pre section table td "
            "th tr ul".split())
ARTICLE_ID = re.compile(r"[a-z0-9][a-z0-9_-]*", re.I | re.ASCII)
PUBLIC_DOCS = {f"/{section}.md" for section in SECTIONS}
MARKDOWN_LINK = re.compile(r"\[[^\]\n]+\]\(<?([^\s)>]+)>?\)")
MAX_DOCUMENT = 8 * 1024 * 1024


def normalized(value):
    return " ".join(value.split()) if isinstance(value, str) else ""


def website_url(value):
    if not isinstance(value, str) or re.search(r"[\s\\\x00-\x1f\x7f]", value):
        return False
    try:
        parts = urlsplit(value)
        return bool(parts.scheme in {"http", "https"} and parts.hostname
                    and parts.username is None and parts.password is None)
    except ValueError:
        return False


class Page(HTMLParser):
    def __init__(self, source):
        super().__init__(convert_charrefs=True)
        self.stack = []
        self.language = []
        self.canonicals = []
        self.alternates = []
        self.redirect = False
        self.noindex = False
        self.schema = []
        self.invalid_schema = False
        self.anchors = set()
        self.page_links = set()
        self.stylesheets = set()
        self.open_graph = {}
        self.description = []
        self.images = []
        self.sources = set()
        self.captures = {tag: [] for tag in ("title", "main", "h1", "body")}
        self.captures["fragment"] = [[]]
        self.feed(source)
        self.close()

    def inside(self, tag):
        return any(frame[0] == tag for frame in self.stack)

    def visible(self):
        return not any(frame[1] for frame in self.stack)

    def add_text(self, text):
        self.captures["fragment"][0].append(text)
        for tag, _, capture, _ in self.stack:
            if capture is not None and tag != "script":
                capture.append(text)

    def handle_starttag(self, tag, raw_attrs):
        attrs = dict(raw_attrs)
        hidden = (tag in INVISIBLE or "hidden" in attrs or not self.visible()
                  or bool(re.search(r"(?:^|;)\s*(?:display\s*:\s*none|visibility\s*:\s*hidden)\b",
                                    attrs.get("style") or "", re.I)))
        if not hidden and tag in BLOCK:
            self.add_text(" ")
        capture = None
        if not hidden:
            if tag == "html":
                self.language.append(attrs.get("lang"))
            if tag == "link" and self.inside("head"):
                rel = (attrs.get("rel") or "").lower().split()
                if "stylesheet" in rel:
                    self.stylesheets.add(attrs.get("href"))
                if "canonical" in rel:
                    self.canonicals.append(attrs.get("href"))
                if "alternate" in rel and "hreflang" in attrs:
                    self.alternates.append((attrs["hreflang"], attrs.get("href")))
            if tag == "meta" and self.inside("head"):
                if (attrs.get("http-equiv") or "").lower() == "refresh":
                    self.redirect = True
                name = (attrs.get("name") or "").lower()
                value = attrs.get("content") or ""
                content = value.lower()
                if name == "description":
                    self.description.append(value)
                if (prop := attrs.get("property", "")).startswith("og:"):
                    self.open_graph.setdefault(prop, []).append(value)
                if name in {"robots", "googlebot", "bingbot"} and re.search(r"\b(noindex|none)\b", content):
                    self.noindex = True
            is_heading = tag == "h1" and self.inside("main")
            is_title = tag == "title" and self.inside("head")
            if tag in {"main", "body"} or is_title or is_heading:
                capture = []
                self.captures[tag].append(capture)
            if tag == "a":
                self.page_links.add(attrs.get("href"))
                if self.inside("main"):
                    capture = []
            if tag == "img":
                self.images.append(attrs)
            if tag == "source" and self.inside("picture") and attrs.get("type") == "image/webp":
                self.sources.add(attrs.get("srcset"))
        if tag == "script" and self.visible() and (attrs.get("type") or "").lower() == "application/ld+json":
            capture = []
        if tag not in VOID:
            self.stack.append((tag, hidden, capture, attrs))

    def handle_startendtag(self, tag, attrs):
        self.handle_starttag(tag, attrs)
        if tag not in VOID:
            self.handle_endtag(tag)

    def handle_endtag(self, tag):
        for index in range(len(self.stack) - 1, -1, -1):
            if self.stack[index][0] != tag:
                continue
            _, hidden, capture, attrs = self.stack[index]
            del self.stack[index:]
            if not hidden and tag in BLOCK:
                self.add_text(" ")
            if tag == "script" and capture is not None:
                try:
                    self.schema.extend(schema_nodes(json.loads("".join(capture))))
                except (ValueError, RecursionError):
                    self.invalid_schema = True
            if tag == "a" and capture is not None and normalized("".join(capture)):
                href = attrs.get("href")
                if website_url(href):
                    self.anchors.add(href)
            break

    def handle_data(self, data):
        if self.stack and self.stack[-1][0] == "script":
            capture = self.stack[-1][2]
            if capture is not None:
                capture.append(data)
        elif self.visible():
            self.add_text(data)

    def texts(self, tag):
        return [normalized("".join(chunks)) for chunks in self.captures[tag]]

    def text(self, tag):
        return " ".join(self.texts(tag))

    def typed(self, kind):
        return [node for node in self.schema if has_type(node, kind)]


def schema_nodes(value):
    if isinstance(value, list):
        for item in value:
            yield from schema_nodes(item)
    elif isinstance(value, dict):
        yield value
        yield from schema_nodes(value.get("@graph"))


def has_type(value, kind):
    if not isinstance(value, dict):
        return False
    types = value.get("@type")
    types = types if isinstance(types, list) else [types]
    return any(item in (kind, "https://schema.org/" + kind, "http://schema.org/" + kind)
               for item in types)


def route(language, resource=""):
    if not resource:
        return "/" if language == "en" else f"/{language}/"
    return f"/{language}/{resource}/"


def source_urls(article):
    sources = set()
    for source in article.get("evidence_ids") or []:
        href = (source.get("url") or source.get("href")) if isinstance(source, dict) else source
        if website_url(href):
            sources.add(href)
    metadata = article.get("metadata")
    if isinstance(metadata, dict):
        source = metadata.get("source")
        if isinstance(source, str):
            sources.update(url for url in re.findall(r"https?://[^\s<>]+", source, re.I)
                           if website_url(url))
    body = article.get("body")
    if isinstance(body, str):
        sources.update(Page("<main>" + body + "</main>").anchors)
    return sources


def meaningful_html(value):
    return Page(value).text("fragment") if isinstance(value, str) else ""


def valid_lastmod(value):
    try:
        if re.fullmatch(r"\d{4}-\d{2}-\d{2}", value):
            date.fromisoformat(value)
            return True
        if re.fullmatch(r"\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})", value):
            datetime.fromisoformat(value.replace("Z", "+00:00"))
            return True
    except ValueError:
        pass
    return False


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


class Gate:
    def __init__(self, root=None, base=None):
        self.root = Path(root).resolve() if root else None
        self.base = base
        self.errors = []
        self.http = build_opener(NoRedirect())
        self.page_count = 0
        self.main_content = {}

    def bad(self, path, detail):
        self.errors.append(f"{path}: {detail}")

    def get(self, path, mime, *, status=200):
        if self.root is not None:
            filename = self.root / path.lstrip("/")
            if path.endswith("/"):
                filename /= "index.html"
            try:
                if not filename.resolve().is_relative_to(self.root):
                    raise ValueError("file escapes artifact root")
                with filename.open("rb") as stream:
                    data = stream.read(MAX_DOCUMENT + 1)
            except (OSError, ValueError, RuntimeError) as error:
                self.bad(path, f"unreadable artifact ({error})")
                return ""
        else:
            request = Request(self.base + path, headers={"User-Agent": "erdetek-agent-ready-check/1"})
            try:
                try:
                    response = self.http.open(request, timeout=8)
                except HTTPError as error:
                    response = error
                with response:
                    if response.code != status:
                        self.bad(path, f"HTTP {response.code}, expected {status}")
                        return ""
                    actual_type = response.headers.get_content_type()
                    if not response.headers.get("Content-Type") or actual_type not in mime:
                        self.bad(path, f"HTTP Content-Type {actual_type!r}, expected {' or '.join(mime)}")
                    if re.search(r"\b(noindex|none)\b", response.headers.get("X-Robots-Tag", ""), re.I) and status == 200:
                        self.bad(path, "HTTP X-Robots-Tag blocks indexing")
                    data = response.read(MAX_DOCUMENT + 1)
            except (OSError, ValueError, URLError) as error:
                self.bad(path, f"request failed ({error})")
                return ""
        if not data.strip() or len(data) > MAX_DOCUMENT:
            self.bad(path, "empty document or size exceeds limit")
            return ""
        try:
            return data.decode("utf-8-sig")
        except UnicodeDecodeError:
            self.bad(path, "invalid UTF-8")
            return ""

    def json_document(self, path):
        raw = self.get(path, ("application/json",))
        if raw:
            try:
                value = json.loads(raw)
                if isinstance(value, dict):
                    return value
            except (ValueError, RecursionError):
                pass
            self.bad(path, "expected a JSON object")
        return {}

    def cms(self):
        path = "/content/site.json"
        cms = self.json_document(path)
        # Bind the release to the checkout when this checker runs from its repository.
        reference = Path(__file__).resolve().parents[1] / "content" / "site.json"
        if reference.is_file():
            try:
                expected = json.loads(reference.read_text(encoding="utf-8-sig"))
            except (OSError, ValueError, RecursionError):
                self.bad(path, "cannot read trusted checkout CMS")
            else:
                if cms != expected:
                    self.bad(path, "CMS differs from the checkout")
        packs = cms.get("i18n")
        articles = {lang: {} for lang in LANGUAGES}
        for lang, entries in articles.items():
            pack = packs.get(lang) if isinstance(packs, dict) else None
            if isinstance(pack, str):
                try:
                    pack = json.loads(pack)
                except (ValueError, RecursionError):
                    pack = None
            rows = pack.get("articles") if isinstance(pack, dict) else None
            if not isinstance(rows, list):
                self.bad(path, f"{lang} has no CMS article list")
                continue
            for row in rows:
                if isinstance(row, list):
                    continue
                key = row.get("content_id") if isinstance(row, dict) else None
                if not isinstance(key, str) or not ARTICLE_ID.fullmatch(key):
                    self.bad(path, f"{lang} has an invalid keyed article")
                    continue
                if key in entries or not meaningful_html(row.get("title")):
                    self.bad(path, f"{lang}/{key} has a duplicate ID or missing title")
                    continue
                if not isinstance(row.get("evidence_ids") or [], list):
                    self.bad(path, f"{lang}/{key} has malformed evidence IDs")
                    continue
                entries[key] = row
            if len(entries) < 9:
                self.bad(path, f"{lang} has {len(entries)} keyed articles, below the current release baseline of 9")
        keys = set().union(*(entries.keys() for entries in articles.values()))
        for lang, entries in articles.items():
            if missing := sorted(keys - entries.keys()):
                self.bad(path, f"{lang} is missing translations for {', '.join(missing)}")
        return cms, articles, keys

    def page(self, lang, resource, article):
        path = route(lang, resource)
        raw = self.get(path, ("text/html",))
        if not raw:
            return
        page = Page(raw)
        self.page_count += 1
        main = page.text("main")
        title = page.text("title")
        heading = page.text("h1")
        if (len(page.texts("main")) != 1 or len(page.texts("title")) != 1
                or len(page.texts("h1")) != 1 or not title or not heading
                or len(main) < len(heading) + 35):
            self.bad(path, "expected one title, one main H1, and substantive initial content")
        if main and heading:
            content = main.replace(heading, "", 1).strip()
            if content and content in self.main_content:
                self.bad(path, f"duplicates main content at {self.main_content[content]}")
            elif content:
                self.main_content[content] = path
        if page.redirect or page.noindex or page.language != [lang]:
            self.bad(path, f"expected indexable initial HTML with exact lang={lang!r}")
        if page.canonicals != [ORIGIN + path]:
            self.bad(path, "expected one public canonical for this route")
        expected = {(code, ORIGIN + route(code, resource)) for code in LANGUAGES}
        expected.add(("x-default", ORIGIN + route("en", resource)))
        if len(page.alternates) != len(expected) or set(page.alternates) != expected:
            self.bad(path, "expected reciprocal, same-resource hreflang links and English x-default")
        if page.invalid_schema:
            self.bad(path, "malformed JSON-LD script")
        self.brandbook_page(page, lang, resource, path, title, article)
        if resource in {"", "about"} and not any(normalized(node.get("name")) for node in page.typed("Organization")):
            self.bad(path, "missing named Organization schema")
        if resource == "products" and not any(normalized(node.get("name")) for node in page.typed("Service") + page.typed("Product")):
            self.bad(path, "missing named Service or Product schema")
        if resource == "faq" and not self.valid_faq(page, main):
            self.bad(path, "FAQPage must describe multiple distinct, visible questions and substantive answers")
        if article is not None:
            expected_title = meaningful_html(article["title"])
            if heading != expected_title or expected_title not in title:
                self.bad(path, "HTML heading/title does not match the localized CMS article title")
            if not any(node.get("inLanguage") == lang and normalized(node.get("headline")) == expected_title
                       for node in page.typed("Article")):
                self.bad(path, "Article schema lacks the localized CMS headline or exact inLanguage")
            for field in ("summary", "body"):
                expected_text = meaningful_html(article.get(field))
                if expected_text and expected_text not in main:
                    self.bad(path, f"visible article {field} differs from CMS")
            if missing := sorted(source_urls(article) - page.anchors):
                self.bad(path, f"missing visible source anchor(s) {', '.join(missing)}")

    def brandbook_page(self, page, lang, resource, path, title, article):
        if not any((href or "").partition("?")[0] == BRANDBOOK_CSS for href in page.stylesheets):
            self.bad(path, "missing immutable Brandbook stylesheet")
        logos = {image.get("src") for image in page.images}
        for color in ("warm", "white"):
            if f"/brandbook-assets/brand/erdetek-logo-{color}.svg" not in logos:
                self.bad(path, f"missing original {color} logo")
        if len(page.description) != 1 or not normalized(page.description[0]):
            self.bad(path, "expected one nonempty meta description")
        graph = {
            "og:title": title, "og:url": ORIGIN + path, "og:image": HERO_IMAGE,
            "og:description": page.description[0] if page.description else "",
            "og:type": "article" if article is not None else "website",
        }
        if any(page.open_graph.get(key) != [value] for key, value in graph.items()):
            self.bad(path, "Open Graph metadata differs from the canonical page metadata")
        required = {route(lang, name) for name in ("kierunki", "zasieg", "analizy", "kontakt")}
        if resource in {"", "kierunki"}:
            required.update(route(lang, name) for name in DIRECTION_PAGES)
        if missing := sorted(required - page.page_links):
            self.bad(path, f"missing direct locale link to {missing[0]}")
        engravings = [image for image in page.images
                      if (image.get("src") or "").startswith("/brandbook-assets/illustrations/")]
        if resource in {"", *BRANDBOOK_PAGES} or article is not None:
            if not engravings and not any((item.get("src") or "").startswith("/assets/uploads/") for item in page.images):
                self.bad(path, "missing page engraving")
            for image in engravings:
                src = image["src"]
                if not all(re.fullmatch(r"[1-9]\d*", image.get(key, "")) for key in ("width", "height")):
                    self.bad(path, f"missing image dimensions for {src}")
                if src.removesuffix(".png") + ".webp" not in page.sources:
                    self.bad(path, f"missing WebP source for {src}")
        if resource in {"", "kontakt"}:
            main = page.text("main")
            if not all(token in main for token in ("NIP / VAT UE", "KRS", "REGON", "EORI")):
                self.bad(path, "missing visible company registry")

    @staticmethod
    def valid_faq(page, main):
        for schema in page.typed("FAQPage"):
            questions = schema.get("mainEntity")
            if not isinstance(questions, list) or len(questions) < 2:
                continue
            pairs = []
            for question in questions:
                if not has_type(question, "Question"):
                    break
                answer = question.get("acceptedAnswer")
                if not has_type(answer, "Answer"):
                    break
                name = meaningful_html(question.get("name"))
                content = meaningful_html(answer.get("text"))
                if not name or len(content) < 25 or name not in main or content not in main:
                    break
                pairs.append((name, content))
            else:
                if len({name for name, _ in pairs}) == len(pairs) and len({answer for _, answer in pairs}) == len(pairs):
                    return True
        return False

    def sitemap(self, expected):
        path = "/sitemap.xml"
        xml = self.get(path, ("application/xml", "text/xml"))
        if not xml:
            return
        try:
            if re.search(r"<!\s*(DOCTYPE|ENTITY)\b", xml, re.I):
                raise ValueError("document type declarations are disallowed")
            root = ET.fromstring(xml)
            if root.tag != SITEMAP_NS + "urlset":
                raise ValueError("expected a sitemap namespace urlset")
        except (ET.ParseError, ValueError) as error:
            self.bad(path, str(error))
            return
        seen = set()
        for row in root:
            locations = row.findall(SITEMAP_NS + "loc")
            dates = row.findall(SITEMAP_NS + "lastmod")
            if row.tag != SITEMAP_NS + "url" or len(locations) != 1:
                self.bad(path, "URL entry lacks a unique loc")
                continue
            url = normalized(locations[0].text)
            if url in seen:
                self.bad(path, f"duplicate URL {url!r}")
            seen.add(url)
            if len(dates) != 1 or not valid_lastmod(normalized(dates[0].text)):
                self.bad(path, f"invalid ISO lastmod for {url!r}")
        if missing := sorted(expected - seen):
            self.bad(path, f"{len(missing)} missing canonical URLs, first {missing[0]!r}")
        if extra := sorted(seen - expected):
            self.bad(path, f"{len(extra)} unexpected URLs, first {extra[0]!r}")

    def robots(self, paths):
        path = "/robots.txt"
        raw = self.get(path, ("text/plain",))
        if not raw:
            return
        agents = set()
        groups = {}
        maps = []
        rules_seen = False
        for line in raw.splitlines():
            directive, separator, value = line.split("#", 1)[0].partition(":")
            if not separator:
                continue
            key, value = directive.strip().lower(), value.strip()
            if key == "sitemap":
                maps.append(value)
            if key == "user-agent" and value:
                if rules_seen:
                    agents = set()
                agents.add(value.lower())
                groups.setdefault(value.lower(), [])
                rules_seen = False
            if key in {"allow", "disallow"} and agents:
                rules_seen = True
                if value:
                    for agent in agents:
                        groups[agent].append((key == "allow", value))
        if "*" not in groups or SITEMAP not in maps:
            self.bad(path, "expected a public wildcard group and the canonical sitemap URL")
        for agent, rules in groups.items():
            patterns = []
            for allow, rule in rules:
                route_pattern = rule.removesuffix("$")
                pattern = re.escape(route_pattern).replace(r"\*", ".*")
                if rule.endswith("$"):
                    pattern += "$"
                patterns.append((re.compile(pattern), len(route_pattern.replace("*", "")), allow))
            for public_path in paths:
                matches = [(length, allow) for pattern, length, allow in patterns if pattern.match(public_path)]
                if matches and not max(matches)[1]:
                    self.bad(path, f"public route {public_path} blocked for {agent}")
                    break

    def text_documents(self):
        for path in ("/llms.txt", "/llms-full.txt", *sorted(PUBLIC_DOCS)):
            is_markdown = path in PUBLIC_DOCS
            mime = ("text/markdown", "text/plain") if is_markdown else ("text/plain",)
            content = self.get(path, mime)
            if not content:
                continue
            if (not re.match(r"\s*#\s+\S", content)
                    or re.search(r"<\s*(?:!doctype|html|head|body|script)\b", content, re.I)):
                self.bad(path, "expected Markdown heading and text, without an HTML fallback")
            if is_markdown:
                prose = re.sub(r"(?m)^\s*#+ .*?$", "", content)
                if len(normalized(prose)) < 100:
                    self.bad(path, "Markdown lacks substantive content")
            else:
                links = {link.removeprefix(ORIGIN) for link in MARKDOWN_LINK.findall(content)}
                if missing := sorted(PUBLIC_DOCS - links):
                    self.bad(path, f"missing links to {', '.join(missing)}")

    def catalog(self, cms):
        path = "/data/catalog.json"
        catalog = self.json_document(path)
        expected_company = cms.get("company")
        company = catalog.get("company")
        if not isinstance(company, dict) or not isinstance(expected_company, dict):
            self.bad(path, "missing company or CMS company reference")
        else:
            for field in COMPANY_FIELDS:
                if not expected_company.get(field) or company.get(field) != expected_company[field]:
                    self.bad(path, f"company {field!r} does not match CMS")
        shared = cms.get("shared")
        capabilities = shared.get("capabilities") if isinstance(shared, dict) else None
        expected_products = {
            normalized(item.get("title")) for item in capabilities if isinstance(item, dict)
        } if isinstance(capabilities, list) else set()
        products = catalog.get("products")
        if not isinstance(products, list) or not all(isinstance(item, dict) for item in products):
            self.bad(path, "expected a structured products array")
            return
        names = [normalized(item.get("name")) for item in products]
        if not names or "" in names or len(names) != len(set(names)) or set(names) != expected_products:
            self.bad(path, "product names must match the unique public CMS capabilities")

    def missing_page(self):
        path = "/404.html" if self.root is not None else "/__erdetek_agent_ready_missing__/unknown/"
        raw = self.get(path, ("text/html",), status=404)
        if not raw:
            return
        page = Page(raw)
        body = page.text("body")
        error_label = re.search(r"\b404\b|not found", page.text("title") + " " + body, re.I)
        if (page.redirect or not page.text("title") or not error_label or len(body) < 30
                or (self.root is not None and (not page.text("h1") or "404" not in body))):
            self.bad(path, "expected a usable, non-redirecting HTML error page")

    def run(self):
        cms, articles, keys = self.cms()
        resources = ("", *BRANDBOOK_PAGES, *SECTIONS, *(f"articles/{key}" for key in sorted(keys)))
        paths = {route(lang, resource) for resource in resources for lang in LANGUAGES}
        for resource in resources:
            for lang in LANGUAGES:
                key = resource.removeprefix("articles/")
                self.page(lang, resource, articles[lang].get(key))
        self.sitemap({ORIGIN + path for path in paths})
        self.robots(sorted(paths | PUBLIC_DOCS | {"/llms.txt", "/llms-full.txt", "/data/catalog.json"}))
        self.text_documents()
        self.catalog(cms)
        self.missing_page()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    source = parser.add_mutually_exclusive_group(required=True)
    source.add_argument("--site-dir", metavar="EXTRACTED_DIST")
    source.add_argument("--base-url", metavar="HTTP_ORIGIN")
    args = parser.parse_args()
    base = args.base_url
    if base is not None:
        if not website_url(base):
            parser.error("--base-url must be an HTTP(S) origin")
        parsed = urlsplit(base)
        try:
            valid_port = parsed.port is None or parsed.port > 0
        except ValueError:
            valid_port = False
        if parsed.path not in ("", "/") or parsed.query or parsed.fragment or not valid_port:
            parser.error("--base-url must be an HTTP(S) origin with no path, query or fragment")
        base = f"{parsed.scheme}://{parsed.netloc}"
    gate = Gate(args.site_dir, base)
    gate.run()
    for error in gate.errors[:60]:
        print("FAIL", error)
    print(f"RESULT {'FAIL' if gate.errors else 'PASS'} pages={gate.page_count} failures={len(gate.errors)}")
    return 1 if gate.errors else 0


if __name__ == "__main__":
    raise SystemExit(main())
