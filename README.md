# adhiyan.in (2015)

The first site for Adhiyan. It is a static PWA on Cloudflare Workers.

| Host | Worker | Source |
|---|---|---|
| `2015.adhiyan.in` | `adhiyan-2015` | `public/` |
| `adhiyan.in`, `www.adhiyan.in` | `adhiyan-apex` (temporary redirect) | `apex/` |

## Commands

| Command | Result |
|---|---|
| `npm test` | Run the tests. |
| `npm run dev` | Serve the site at `http://localhost:8787`. |
| `npm run deploy` | Deploy the site. |
| `npm run deploy:apex` | Deploy the apex Worker. |

There is no build step. When you change a file in `public/`, change `CACHE` in `public/sw.js`.
