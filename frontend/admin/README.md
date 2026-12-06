# Royalty Admin (back office)

Run locally:

```sh
npm install
npx vite --host 127.0.0.1 --port 5174   # 5173 is the customer site
```

Verify: `npm test` and `npm run build` (runs `tsc` first).

The UI talks to `VITE_API_URL` (default `http://localhost:3000`); there
is no built-in mock adapter in this app — point it at the real backend
or any server implementing [`docs/API.md`](../../docs/API.md).

Architecture and file map: [`docs/ARCHITECTURE.md`](../../docs/ARCHITECTURE.md).
Backend setup: [`docs/BACKEND.md`](../../docs/BACKEND.md).
