# openbazaar-site

The static marketing site for [openbazaar.org](https://openbazaar.org).
Plain HTML, CSS, and a small JavaScript module. The Vercel build looks up the
newest published `openbazaar-rs` release, including prereleases, and writes
matching download links and version labels. Drafts are skipped. If GitHub is
unreachable or a release is missing a platform file, the build keeps the
known-good `v0.1.0-alpha.25` fallback.

## Preview

```sh
npm run build
python3 -m http.server 4173 --bind 127.0.0.1 --directory dist
```

Open http://127.0.0.1:4173. All fonts, illustrations, and app captures are
served locally. There are no analytics. After the page loads, the browser asks
this site for the current release so download links can move forward without a
manual version bump.

## Structure

- `index.html`: homepage written for buyers and sellers (selling, buying,
  how an order works and what happens when it goes wrong, questions,
  downloads), with one small developer strip near the bottom.
- `styles.css`: near-black cyberpunk palette (electric cyan, magenta for
  cautions), fine grid and scanline textures, HUD-framed screenshots, and
  responsive layout.
- `site.js`: the small-screen navigation menu, plus a refresh of download links
  from `/api/release` or the built `release.json`.
- `lib/release.js`: picks the newest published release that has every platform
  file, including prereleases, and falls back to alpha.25.
- `api/release.js`: Vercel function that returns that release payload.
- `assets/`: real testnet4 app captures (buyer marketplace, seller sales screen).
- `fonts/`: self-hosted Bricolage Grotesque (headlines), Instrument Sans (text)
  and IBM Plex Mono (labels).
- `paper/`: published technical paper (`paper/index.html`, `paper/openbazaar.pdf`, `paper/preview.png`) and its LaTeX source (`paper/src/`).
- `SOURCE_NOTES.md`: claim verification and asset provenance.

The page works without JavaScript; the script adds the mobile menu and can
refresh release links after load. Built HTML already contains the resolved
download URLs, so a visitor without JavaScript still gets a complete set of
links from the last deploy.
There are no animations, and smooth scrolling is off under the system's
reduced-motion preference.

## Deployment

It is deployed to the Vercel project
`openbazaar-org-hqje` (Hallucination Engineering team), which holds the
`openbazaar.org` domain.

**Deploys:** push to `main` auto-deploys to
[openbazaar.org](https://openbazaar.org) via Vercel (Git-connected to this
repo).

The paper under `paper/` is built from the LaTeX source in `paper/src/`
with `tectonic main.tex` (mirrored from `docs/paper/` in
OpenBazaar/openbazaar-rs); rebuild `paper/openbazaar.pdf`,
`paper/preview.png`, and `paper/index.html` from source rather than editing
the PDF by hand.
