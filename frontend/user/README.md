# Royalty Hair & Nails Studio — customer frontend

Run locally:

```sh
npm install
npm run dev        # http://127.0.0.1:5173
npm run lint       # eslint
npm test           # vitest
npm run build      # production build (+ service-worker stamp)
```

Google Fonts load from Google Fonts at runtime. Brand photography lives
under `public/images/`; service photos lead with the back-office
`imageUrl` and fall back to the local category sets in
`src/lib/serviceGallery.js`. Empty-state art: `public/images/empty-states/`
(see its `ASSET-INDEX.md`).

Accounts and online booking are not offered yet — the nav button explains
booking is coming soon. Existing sessions still restore silently.

Architecture and file map: [`docs/ARCHITECTURE.md`](../../docs/ARCHITECTURE.md).
API contracts: [`docs/API.md`](../../docs/API.md).
