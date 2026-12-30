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

## Seller interest form

`/sell/` collects interest from prospective founding sellers. `POST /api/sell-interest`
stores each submission as a separate private JSON object in the Vercel Blob store
`openbazaar-sell-interest`. Preview and production submissions use separate prefixes:
`sell-interest/preview/submissions/` and `sell-interest/production/submissions/`.

Read submissions with `GET /api/sell-interest` and the header
`Authorization: Bearer <SELL_INTEREST_ADMIN_TOKEN>`. The response contains the total
`count` and up to 100 `submissions`, newest first. If `nextOffset` is not null,
request `GET /api/sell-interest?offset=<nextOffset>` for the next page.
An administrator can delete one submission with
`DELETE /api/sell-interest?id=<submission id>` using the same header.

Required environment variables for Preview and Production:

- `BLOB_READ_WRITE_TOKEN`: created automatically when the private Blob store is connected.
- `SELL_INTEREST_ADMIN_TOKEN`: a random token of at least 32 characters.
- `SELL_INTEREST_IP_SALT`: a separate random secret used to hash IP addresses for rate limiting.

The form rejects submissions that fill its hidden honeypot and allows 10 valid
submissions per IP address per hour. Rate-limit records contain only a keyed hash
of the IP address, change each hour, and expire automatically after at least one day.

## Store setup simulator

/try/ lets visitors try the seller setup steps entirely in their browser.
Store details and images are not uploaded or saved. The download button uses
the same release data as the rest of the site.

The page sends only the aggregate events started, finished, and
downloadClicked to POST /api/simulator-counts. Counts are stored in one
private object, separately for each environment, in the same Vercel Blob store
as seller interest submissions. The endpoint allows 60 events per minute across
all visitors and stores no IP addresses or per-user data.

Read the counts with GET /api/simulator-counts and
Authorization: Bearer <SELL_INTEREST_ADMIN_TOKEN>.
