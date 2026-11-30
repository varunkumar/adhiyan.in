# adhiyan.in (2015)

The first site for Adhiyan. It is a static PWA on Cloudflare Workers.

| Host | Worker | Source |
|---|---|---|
| `2015.adhiyan.in` | `adhiyan-2015` | `public/` |
| `adhiyan.in`, `www.adhiyan.in` | `adhiyan-apex` (temporary redirect) | `apex/` |

## Archive

The tag `2015-archive` marks the archived site (commit `da3707b`).

To see that code, run `git switch --detach 2015-archive`.

## Deployment

There is no automatic deployment. A push to `main` does not change the live site.

To deploy `adhiyan-2015`:

1. Run `npm test`.
2. Run `npm run deploy`.

`adhiyan-apex` is temporary. If you change `apex/`, run `npm run deploy:apex`.

When the new site takes `adhiyan.in`:

1. Remove the `adhiyan.in` and `www` domains from `adhiyan-apex`.
2. Keep the cleanup service worker at `/sw.js`, or give the new service worker that file name.

## Commands

| Command | Result |
|---|---|
| `npm test` | Run the tests. |
| `npm run dev` | Serve the site at `http://localhost:8787`. |
| `npm run deploy` | Deploy the site. |
| `npm run deploy:apex` | Deploy the apex Worker. |

There is no build step. When you change a file in `public/`, change `CACHE` in `public/sw.js`.
