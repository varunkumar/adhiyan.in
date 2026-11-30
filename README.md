# adhiyan.in (2015)

The first site for Adhiyan. It is a static PWA on Cloudflare Workers.

| Host | Worker | Source |
|---|---|---|
| `2015.adhiyan.in` | `adhiyan-2015` | `public/` |
| `adhiyan.in`, `www.adhiyan.in` | `adhiyan-apex` (temporary redirect) | `apex/` |

## Deployment

Cloudflare Workers Builds deploys `adhiyan-2015` on each push to `main`.

| Setting | Value |
|---|---|
| Build command | `npm test` |
| Deploy command | `npm run deploy` |
| Root directory | `/` |
| Non-production branch builds | Off |

A failed test stops the deployment.

`adhiyan-apex` is temporary and has no automatic deployment. If you change `apex/`, run `npm run deploy:apex`.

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
