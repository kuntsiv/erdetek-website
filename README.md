# Erdetek Website

Open-source static website for ERDETEK SP. Z O.O.

## Languages

The public site ships with seven language packs:

- Polish (`pl`)
- Ukrainian (`uk`)
- Russian (`ru`)
- English (`en`)
- German (`de`)
- French (`fr`)
- Spanish (`es`)

## Structure

- `index.html` - browser entrypoint.
- `src/app.js` - renderer and language routing.
- `content/site.json` - source-of-truth content edited by CMS.
- `brandbook-assets/` - Brandbook 2.0 stylesheet, logo masters, illustrations and licensed fonts.
- `admin/` - Decap CMS GUI.
- `LICENSE` - MIT license.

The source entry point supports local CMS previews. Production serves the checked static release generated from the same CMS content.

## Editing Content

Business copy is kept in `content/site.json`. Edit it through `/admin/` or
directly in Git. Each language pack in `site.i18n` is stored as a JSON string
because the CMS uses a `safe-code` widget. Update the decoded language object
and keep the same meaning across the other languages. Company requisites should
remain:

- ERDETEK SP. Z O.O.
- ul. Reymonta 19/7, 45-065 Opole, Poland
- EU VAT: PL7543075388
- KRS: 0000475884
- REGON: 161551933
- EORI: PL754307538800000

Bank account details are intentionally not published on the public website.

## CMS

The site includes Decap CMS in `admin/`.

For local editing:

```sh
npx decap-server
python3 -m http.server 8080
```

Then open `http://localhost:8080/admin/`.

For production editing, set the real GitHub repository in `admin/config.yml`:

```yaml
backend:
  name: github
  repo: OWNER/REPOSITORY
  branch: main
  base_url: https://example.com
  auth_endpoint: admin/auth
```

Production editing uses a small same-origin auth proxy at `/admin/auth`.
The proxy token and HTTP Basic Auth credentials are stored only on the server,
not in this repository.

## Required Agent-Ready release

These checks apply to every maintainer and automated publisher. They cover frontend changes, CMS-only publications and rollback releases.

The site must serve meaningful initial HTML in seven languages at separate HTTP URLs. Each language version uses a self-canonical URL and reciprocal `hreflang` links. The release includes a complete sitemap with truthful significant-update dates, a permissive crawl policy for public search routes, `llms.txt`, `llms-full.txt`, Markdown mirrors and `/data/catalog.json`. Company, product or service, FAQ and article JSON-LD match the visible page. Publish verified commercial details, product specifications and certificates from the approved public data. Use semantic tables for specifications and text summaries for company PDFs. Interactive agent APIs are optional.

Run from the repository root with Python and the pinned Playwright Chromium environment available. Pass a new output directory and the actual date of the approved content release.

```sh
tools/prepare_geo_release.sh content/site.json build/agent-ready YYYY-MM-DD
```

Preparation checks the SHA-256 of the approved input before and after the build and compares it with the candidate's `content/site.json`. It runs `tools/check_agent_ready.py --site-dir` on the generated artifact. CI additionally runs `npm run check` and the same checker against a loopback HTTP server. The checker reads the initial HTML, checks response types on HTTP, and requires a real HTTP 404 for an absent route. CI runs the transport check against the same server with `--smoke`, which requires cache revalidation and reports latency.

### Brandbook 2.0 preview

Build the checked artifact with the command above. Serve that output on loopback with `python3 -m http.server 8080 --bind 127.0.0.1 --directory build/agent-ready`. The source directory entry point is for an interactive CMS preview. The prepared artifact contains the locale paths and complete initial HTML.

The English landing page remains at `/` and Polish at `/pl/`. Each locale has `kierunki/`, five `kierunki/01/` through `kierunki/05/` detail pages, `zasieg/`, `analizy/` and `kontakt/`. Analysis detail keeps the existing `/<locale>/articles/<content-id>/` canonical URL. The theme and language settings work across the static pages. Older article and section fragments resolve to the matching locale URL.

Existing CMS values and article bodies are reused. Decap offers optional product chips and illustrations, article illustration assignment by content ID, and an explicit coverage region per desk. Uploaded illustrations use the existing `/assets/uploads/` path. Bundled engravings have WebP sources and PNG fallbacks. Fonts are self-hosted under their included licenses.

## Deployment

Deploy a complete checked version under the site's release directory. Keep the approved `/assets/` mapping, existing TLS and CMS authentication. Serve `/brandbook-assets/` from the checked release through the existing immutable asset prefix, including the CSS, fonts, SVG and both image formats. Switch back to the previous checked release if live verification fails. When adopting `deploy/apache-agent-ready.conf`, replace the existing site document root and remove the parent directory's SPA fallback. The active Apache document root must resolve to one complete release. The activation step switches the active release reference atomically and preserves the previous checked version for recovery.

```sh
python3 tools/check_agent_ready.py --base-url https://erdetek.eu
python3 tools/check_agent_ready_transport.py --base-url https://erdetek.eu
```

Verify the live CMS SHA-256 and the live gate against the approved release. From the monitoring location, the transport check requires HTTP 200 on three normal GETs per route, a median time to response headers of at most 500 ms, and HTTP 304 on a conditional GET using ETag or Last-Modified. Treat a failed check as a failed release and restore the previous checked release. Record a publication after the live checks pass.

ATELIER continues to write only `content/site.json` in GitHub. Its release path builds and validates the whole public bundle from those same bytes before activation. Adoption requires wiring the CMS publication path into this release step and applying the site-specific Apache configuration. Serve the prepared output for production deployments.
