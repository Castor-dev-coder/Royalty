# Royalty Hair and Nails Studio — user frontend

## Run locally

From this directory:

```sh
npm install
npm run dev
```

Use `npm run lint` to check the code and `npm run build` to create a production
build. Google Fonts are loaded from Google Fonts at runtime.

## Photos

Brand photos live under `public/images/`. Service and gallery photos come from
the backend catalogue and reviews.

Sign-in and sign-up use the live salon API. Booking buttons open the sign-in
overlay for visitors who are not signed in.

## Empty-state illustrations

Empty states load replaceable placeholder art from `public/images/empty-states/`
by stable filename — replace the file, keep the name, and the new artwork is
picked up automatically. See `public/images/empty-states/ASSET-INDEX.md` for the
filename-to-state map and recommended dimensions.
