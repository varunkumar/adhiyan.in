# adhiyan.in (2015)

The first site for Adhiyan. It is a static PWA on Cloudflare Workers.

| Host | Worker | Source |
|---|---|---|
| `2015.adhiyan.in` | `adhiyan-2015` | `public/` |
| `adhiyan.in`, `www.adhiyan.in` | `adhiyan-apex` (temporary redirect) | `apex/` |

## Deployment

Cloudflare Workers Builds deploys both Workers on each push to `main`.

| Setting | `adhiyan-2015` | `adhiyan-apex` |
|---|---|---|
| Build command | `npm test` | `npm test` |
| Deploy command | `npm run deploy` | `npm run deploy:apex` |
| Root directory | `/` | `/` |
| Non-production branch builds | Off | Off |

A failed test stops the deployment.

## Commands

| Command | Result |
|---|---|
| `npm test` | Run the tests. |
| `npm run dev` | Serve the site at `http://localhost:8787`. |
| `npm run deploy` | Deploy the site. |
| `npm run deploy:apex` | Deploy the apex Worker. |

There is no build step. When you change a file in `public/`, change `CACHE` in `public/sw.js`.
