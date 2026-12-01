# SWAG THEORY — Streetwear Storefront & Studio Console

**SWAG THEORY — WHERE STYLE MEETS ATTITUDE.**

## Architecture

- `server/` — Express + Node.js (`node:sqlite`) persistent API, salted `scrypt` authentication, HMAC-SHA256 bearer session tokens, and local disk upload storage (`server/uploads/`).
- `web/src/store/` — Public streetwear storefront (`dist-store/`). Contains **zero** admin links, routes, or credentials.
- `web/src/admin/` — Standalone private studio admin console (`dist-admin/`). Can run either on an unadvertised private route on the main host (`/vault` by default) or on a completely separate domain (e.g. `admin.swagtheory.com`).

## Quick Start (Combined Single Host)

1. Install dependencies (already installed if bootstrapped):
   ```bash
   npm --prefix server install
   npm --prefix web install
   ```
2. Build storefront and admin bundles:
   ```bash
   npm run build
   ```
3. Start the server:
   ```bash
   npm start
   ```
   - Public Storefront: `http://localhost:5000`
   - Private Admin Console: `http://localhost:5000/vault`

## Development Mode (Hot Reload)

Run API server and Vite dev server in two terminals:
```bash
npm run dev:server
npm run dev:web
```
- Dev Storefront: `http://localhost:5173`
- Dev Admin Console: `http://localhost:5173/admin.html`

## Hosting Store & Admin on Separate Domains

For example:
- API Server: `https://api.swagtheory.com`
- Public Store: `https://shop.swagtheory.com`
- Admin Console: `https://admin.swagtheory.com`

1. On the API server (`server/`), configure `.env` / environment variables:
   - `ALLOWED_ORIGINS=https://shop.swagtheory.com,https://admin.swagtheory.com`
   - `ADMIN_TOKEN_SECRET=<long-random-hex-string>`
2. Build `dist-store` and `dist-admin` with `VITE_API_BASE_URL=https://api.swagtheory.com`:
   ```bash
   VITE_API_BASE_URL=https://api.swagtheory.com npm run build:store
   VITE_API_BASE_URL=https://api.swagtheory.com npm run build:admin
   ```
3. Deploy `web/dist-store/` to `shop.swagtheory.com` (`index.html` SPA fallback).
4. Deploy `web/dist-admin/` to `admin.swagtheory.com` (`admin.html` SPA fallback).
