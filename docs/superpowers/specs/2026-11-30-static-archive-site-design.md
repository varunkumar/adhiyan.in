# Design: serve the first adhiyan.in site from Cloudflare Workers

## Intent

The personal server is down (`https://adhiyan.in` returns error 521).
Serve the site again from Cloudflare Workers.
This site becomes an archive. A new site, built later with Adhiyan, takes `adhiyan.in`.

## Goals

- Serve the site at `2015.adhiyan.in`.
- Keep the visual design.
- Keep it an installable PWA that works offline.
- Remove the Node backend.
- Upgrade the other parts.

## Non-goals

- A redesign or new content.
- The new site.
- A rewrite of Git history.

## Approaches

| Option | Description | Trade-off |
|---|---|---|
| A (chosen) | Subdomain now. The apex redirects temporarily. | One move, no path changes. The address bar shows the subdomain. |
| B | Apex now, subdomain later. | Installed apps and search results must move later. |
| C | `adhiyan.in/archive/`. | All paths change. Two service workers share one host. |

## Design

### Workers

1. `adhiyan-2015`: static assets only, from `public/`. Custom domain `2015.adhiyan.in`. Unknown paths return 404.
2. `adhiyan-apex`: in `apex/`. Custom domains `adhiyan.in` and `www.adhiyan.in`.
   - `/sw.js`: returns a service worker that deletes all caches, unregisters itself and reloads open pages.
   - `/robots.txt`: returns its own file, with `Allow: /`.
   - All other paths: 302 to the same path and query on `2015.adhiyan.in`.
   - No sitemap, because the apex has no indexable page.

### Removal

- `app.js`, `router.js`, `views/`, MongoDB, login, push notifications.
- All current npm dependencies, `gruntfile.js`, `.jscsrc`.
- `index-src.html`, the minified bundles, the source map, the cache polyfill.

There is no build step. `index.html` loads the files directly, in the current order.
`package.json` has only Wrangler, with scripts to run and deploy.

### Upgrades

| Part | Change |
|---|---|
| jQuery | Latest 3.x |
| Bootstrap JavaScript | 3.4.1 |
| Bootstrap theme CSS, Font Awesome | No change, to keep the design |
| Fonts | No web fonts. The served page never loaded Montserrat or Lato, so the current look stays |
| A-Frame (`/one/`) | Latest 1.x. Replace `a-animation`, `look-at` and the layout component with current equivalents |
| Music on `/one/` | Browsers block autoplay. Start it at the first tap or key press, with no visible change |
| Links | Use `https` |
| Google Analytics | Replace the Universal Analytics code with the GA4 tag, on both pages. Measurement ID: `G-M0Q3R0M9Y4` |

If the A-Frame upgrade cannot keep the scene's look and behaviour, stop and ask the owner.

### PWA

- Service worker:
  - Pages: network first, then cache.
  - Other same-origin files: serve from cache, then update the cache.
  - Precache the home page and its files. Cache `/one/` files on the first visit.
  - Use a versioned cache name. Delete old caches on activation.
- Register it on both pages. When a new worker replaces an old one, reload the open page once.
- Answer media range requests with 206 from the full file.
- `_headers`: browsers must revalidate `sw.js`.
- Manifest (`2015.adhiyan.in` only), per the current W3C Web Application Manifest:
  - Serve it as `manifest.webmanifest` with type `application/manifest+json`.
  - Remove `gcm_sender_id` and the `density` fields.
  - Set `id`, `start_url` and `scope` to `/`. Add `description` and `lang`.
  - Provide 192 px and 512 px icons, and a maskable icon, from the best source in the repo.
  - Add `screenshots` for the install dialog.
- Service workers use current APIs (`async`/`await`, no polyfill).

### Search files

- `robots.txt`: allow all, with the `Sitemap:` line.
- `sitemap.xml`: `/` and `/one/`.
- Canonical links point to `2015.adhiyan.in`.

## Effects to accept

- `/one/` is open to all visitors. The photos are already public in the GitHub repository.
- The contact form still posts to the same Google Form.

## Verification

1. Take screenshots of both pages before any change. Compare them after the change, on desktop and mobile widths.
2. Run locally with `wrangler dev`. Check the console, navigation, form validation, install and offline use.
3. Deploy only after the owner confirms. Deployment replaces the apex and `www` DNS records that point to the old server. Do not change mail records.
4. On the live hosts, check status codes, content types of `robots.txt` and `sitemap.xml`, and the redirects.

## Left to the builder

File layout inside `public/`, exact library versions, and cache details.
