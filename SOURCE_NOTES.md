# Homepage evidence and asset provenance

Updated December 20, 2026 for the `v0.1.0-alpha.24` tag
(`4a354d9335ce1788c0b15f9d4270cf410238ebef`, OpenBazaar/openbazaar-rs). Every
download link on the homepage and howto was HEAD-checked (200 after redirects),
and the release's `release` and `mobile` runs finished green, including the
home node image (`ghcr.io/openbazaar/ob-node:0.1.0-alpha.24`) and the Android
APK. Sizes are the asset bytes divided by 1,000,000, rounded. Since alpha.21
the site skipped alpha.22 and alpha.23; notable additions in this build include
the decentralized Tor catalog discovery mesh with no central directory
(#297–#301), Monero XMR escrow core (#291), and discovery/checkout latency cuts
(#302: ~45% faster multi-hop Tor discovery, ~63% faster Tor checkout, ~222 ms
live catalog updates), plus mobile UX fixes (#303). The Android APK
(`OpenBazaar_0.1.0-alpha.24_android.apk`, 85,637,092 bytes) landed after the
first site update; 86 MB was already the rounded size, so the homepage figure
is unchanged.

Signing was last checked on the alpha.15 `.dmg` (Developer ID Application team
`4ZLQY6D8U5`, `spctl` `Notarized Developer ID`, stapler validate). The release
notes for alpha.24 still say the Mac app is signed and notarized and the
Windows installer is not signed with a developer certificate; those claims are
unchanged on the homepage. The copy says nothing about auto-updates, since
those rest on the release notes only.

Updated November 26, 2026 for the `v0.1.0-alpha.21` tag
(`566f01a0d1b64d5e04b57ed1eddba99e984a7996`, OpenBazaar/openbazaar-rs). Every
download link on the homepage and howto was HEAD-checked (200 after redirects),
and the release's `release` and `mobile` runs finished green, including the
home node image (`ghcr.io/openbazaar/ob-node:0.1.0-alpha.21`) and the Android
APK. Sizes are the asset bytes divided by 1,000,000, rounded. Since alpha.15
the site skipped alpha.16 to alpha.20; notable fixes in this build include the
Windows node stdin-watchdog hang (#231), payment broadcast when no filter peer
takes the transaction (#237), and payment-toggle scroll (#238).

Signing was last checked on the alpha.15 `.dmg` (Developer ID Application team
`4ZLQY6D8U5`, `spctl` `Notarized Developer ID`, stapler validate). The release
notes for alpha.21 still say the Mac app is signed and notarized and the
Windows installer is not signed with a developer certificate; those claims are
unchanged on the homepage. The copy says nothing about auto-updates, since
those rest on the release notes only.

Updated November 24, 2026 for the `v0.1.0-alpha.15` tag
(`c10834086144ba4b31d81574e03c070bb4a72a98`, OpenBazaar/openbazaar-rs). Every
download link on the homepage and howto was HEAD-checked (200 after redirects),
and the release's `release` run finished green, including the home node image
(`ghcr.io/openbazaar/ob-node:0.1.0-alpha.15`). Sizes are the asset bytes divided
by 1,000,000, rounded. The `.dmg`, `.app.zip` and `-setup.exe` were downloaded
and their SHA-256 matched `SHA256SUMS`.

Signing, checked on the downloaded `.dmg` by mounting it at an explicit path:
`OpenBazaar.app` is signed with `Developer ID Application` (team `4ZLQY6D8U5`),
`spctl` accepts it as `Notarized Developer ID`, and `xcrun stapler validate`
passes. The macOS `ob-node` binary is Developer ID signed; its notarization
ticket was not checked, since a bare binary cannot carry a stapled ticket. The
Windows installer's signature was not checked, so the homepage says only that it
is not signed with a developer certificate, which the release notes state. The
copy says nothing about auto-updates, since those rest on the release notes only.

Earlier note: a first check of the `.dmg` at a shared mount path inspected the
wrong volume and reported ad-hoc signing. The explicit-mount check above is the
one that stands.

Updated November 19, 2026 for the `v0.1.0-alpha.10` tag
(`8a5a9f791777cea9205385833151efedad4a9137`, the merge of PR #187), which
is what every download button now ships. Since alpha.6 the site skipped
alpha.7 to alpha.9; the copy changed for: the escrow v5 dispute filing fee,
paid to the moderator outside the escrow (#162); unconfirmed incoming Monero
shown but never counted as balance or payment (#183); and on macOS the app
waiting for an unanswered Keychain prompt after an update (#184). The
alpha.10 app is still ad-hoc signed (`codesign -dv` reports
`Signature=adhoc`), so the unsigned-build notes stand. Sizes are the release
asset bytes divided by 1,000,000.

Reviewed November 18, 2026 against the `v0.1.0-alpha.6` tag
(`28d10e9c51a068b5e45c697a6fce9625fe96c4a3`) of OpenBazaar/openbazaar-rs.
That commit is the merge of PR #155. Since alpha.5 the tag also contains PRs #143, #144 and #145
(send Bitcoin, Monero, and Lightning out of the wallet), #151 (mainnet
Lightning only when it is dialed over Tor; the desktop app still defaults
to Mutinynet), #152 (pay a Zcash order from the node wallet), #153 (a
store can turn those rails on), #154 (a security policy) and #155 (signed
dispute outcomes, the macOS damaged-dialog note, and two design docs).
The claims table below was written at alpha.4 and rechecked at alpha.5;
rows that changed for alpha.6 are the ones called out here.

The page speaks to buyers and sellers, so each claim below is the plain
version of a mechanism in the code. If a mechanism changes, change the
sentence, not just the link.

## Verified claims

| Homepage claim | Evidence at the tag |
| --- | --- |
| No platform fees; payment goes to a fresh address in the seller's wallet | No fee output anywhere in checkout or payment; BIP 21 per-order address in `crates/node` payment code |
| No company account; the shop belongs to recovery words | BIP 39 seed with role paths, store key derived from the seed (`crates/node/src/seed.rs`, store record v3) |
| Storefront name, logo, banner, about, shipping and returns policies | `GET`/`PUT /store/profile` and the storefront editor (`docs/STATUS.md`, "Storefront editor and role") |
| Physical and digital goods, up to 8 photos, variants, prices in USD/EUR/GBP/JPY, shipping, coupons | Listing v6+ and `docs/listing-parity.md`; coupons and the sales screen in the shop (`Sales.tsx`, Coupons nav) |
| Mark shipped with carrier, tracking number and a note; buyer sees it on the order | `Sales.tsx` fulfillment form; "shipped" reply carries tracking (`docs/STATUS.md`, "Order delivery") |
| Escrow holds payment until the buyer confirms; silent seller means refund after the agreed time; either side can dispute; the moderator only picks between two presigned payouts and cannot redirect funds; fee set in advance | `crates/escrow/src/lib.rs` module docs (spend table and timeline), vendor dispute route, moderator record in signed terms |
| Escrow only when the shop offers it, test network only, off for real bitcoin pending outside review; direct pay has no protection | `Commerce.tsx` (`p.moderated`), `crates/protocol/src/reputation.rs` (`MAINNET_BOND_REFUSAL`) |
| Address goes to the seller only | Orders sealed with HPKE to the mailbox key in the seller's signed record |
| Reviews only from buyers, sellers can reply but not edit | `crates/protocol/src/review.rs` (verified-purchase receipts, one signed reply) |
| Three demo shops | `docs/STATUS.md`, "Catalog served to client" (Marlow Goods, Hale Paper, North Kitchen) |
| Onboarding: wallet password, then Shop or Sell | `apps/mobile/src/marketplace/Onboarding.tsx` |
| Test coins from a testnet4 faucet | The app's wallet screen ("Send testnet4 coins from a faucet") |
| Buyers search the in-app marketplace and can follow a shop directly | On-device search and follows (`docs/STATUS.md`, "Discovery" and "Following stores") |
| Home node keeps a shop open; Android app manages a shop on a home computer | `docs/home-node.md`, `docs/home-node-mobile.md` |
| Buyers and sellers can message each other inside an order | `apps/mobile/src/marketplace/MessageThread.tsx` at the tag (PR #136, merged before this release) |
| The app connects through Tor on its own; you don't install Tor | Desktop sidecar always passes `--tor` (`apps/desktop/src-tauri/src/node.rs`); home node does too (`Dockerfile` CMD, `packaging/systemd/ob-node.service`, `packaging/macos/app.openbazaar.home-node.plist`). PR #146 |
| No iPhone app | iOS checked only on the simulator (`docs/STATUS.md`); the release attaches an Android APK, not an App Store build |
| Mac app signed and notarized from alpha 15; the Windows installer is not signed with a developer certificate | Alpha 15: the mounted `.dmg`'s app is Developer ID signed, `spctl` says `Notarized Developer ID`, and `stapler validate` passes (see the header). Windows: release notes only, not checked. Earlier builds: ad-hoc signed, so the damaged dialog is quarantine, cleared with `xattr -cr /Applications/OpenBazaar.app` |
| MIT license | Root `LICENSE` |

## Ways to pay

Sources: PR #141 (Monero and Lightning on in the desktop app), PR #146 (built-in
Tor for the desktop app and home-node packages, and the same Monero and
Lightning flags on those packages), PR #142 (fiat estimates), PR #140 (wallet
sync recovers when the saved filter tip was reorged away).

| Currency | Page status | Evidence |
| --- | --- | --- |
| Display prices in USD, EUR, GBP, JPY; buyer pays the matching coin amount at order time | Shipped | Listing v6 fiat price, converted by the seller's node when the order arrives (`docs/STATUS.md`, "Listing v6") |
| Wallet balances show USD/EUR/GBP/JPY beside Bitcoin, Lightning and Monero, labelled "at mainnet price · test coins, no value" | Shipped | `fiatView` in `apps/mobile/src/walletFiat.ts` (that exact label when the coins are test coins and the rate is not a fixed test rate); `FiatEstimate.tsx`. PR #142. Mainnet rates on test coins; not a claim that the coins have value |
| Bitcoin on-chain, from the app wallet or any wallet, Bitcoin testnet4; the only escrow coin; first scan can take a while | In the app | Checkout "Pay the seller directly" and "Moderated escrow" (`apps/mobile/src/marketplace/Commerce.tsx`); escrow is bitcoin-only (`docs/zcash.md`, "Escrow is refused"). Compact-filter peers over Tor are scarce on testnet4, so the page does not say the first scan is fast. PR #140: sync restarts from the checkpoint when the saved tip is not on the peers' chain (`crates/node/src/chain_filters/`) |
| Zcash, direct pay only, Zcash testnet, buyer pays the order QR from any Zcash wallet; the app can pay an order from its wallet; sending to an address you choose is not in yet | In the app, experimental | Desktop app passes `--zec-indexer https://testnet.zec.rocks` by default (`node.rs`); store opt-in under Settings → Zcash; `docs/zcash.md` phase 3 pays an order from the node (PR #152, `ShieldedPay`). No route sends Zcash to an address the user names. No escrow |
| Monero, direct pay only, stagenet, no manual server, first sync can take a while | In the app | Desktop and home node pass `--xmr-daemon default` (the node's stagenet onion daemons, overridable by an `xmr-daemon` file) plus `--tor` (`node.rs`, systemd, launchd, Docker). PR #141 and PR #146. No escrow (`docs/STATUS.md`, Monero "Escrow: refused"). A hand-run stagenet payment is recorded in `docs/STATUS.md` and is not claimed on the page |
| Lightning, direct pay only, Mutinynet (not Bitcoin testnet4), channel opens when someone pays | In the app | Desktop and home node pass `--lightning` (`node.rs`, systemd, launchd, Docker). Default network is Mutinynet signet with the Megalith LSP, separate from the testnet4 Bitcoin wallet (`docs/lightning.md`, "Networks"). No escrow. No completed live Lightning payment is claimed (`docs/STATUS.md` still records that none has been made) |
| No card, PayPal or bank transfer | Shipped (absence) | No such rail in checkout |

Sending coins out is claimed, in the new "Can I send coins to another wallet?"
answer. Bitcoin and Monero use Send (`apps/mobile/src/marketplace/BitcoinSend.tsx`,
`MoneroSend.tsx`, PRs #143 and #144). Lightning uses Pay invoice and Withdraw
(`LightningSend.tsx`, PR #145); the on-chain Lightning balance is Mutinynet,
not the testnet4 Bitcoin wallet (`docs/lightning.md`). Zcash pays an order
from the app (PR #152) and still has no send-to-an-address-you-name. A send
asks for the wallet password again (`docs/wallet-lock.md`).

Deliberately not claimed: real-money use, a completed live Lightning payment
(the Mutinynet faucet still requires a GitHub login; `docs/STATUS.md`), the
one stagenet Monero payment recorded in that same file, fast Bitcoin sync
over Tor, user or shop counts, testimonials, card payments, automatic
tracking updates (seller-side AfterShip setup over Tor only), real
independent moderators (still a test stand-in), and automatic admission of
new shops to the shared directory.

## Visual assets

- `ob-market-logo-256.png` is the brand mark, used at logo size in the header
  and footer only.
- `assets/marketplace.jpg` (hero, 1600 × 900 progressive JPEG) and
  `assets/sales.jpg` (For sellers section, 1600 × 900 progressive JPEG) were
  replaced on Dec 20, 2026 with studio UI mockups of the OpenBazaar desktop
  app. They are designed product illustrations rendered in headless Chrome at
  2x from HTML/CSS, not captures of a running app.
- The marketplace mockup shows the mainnet marketplace grid with the Capsule
  01 merch (real product photos) and other goods priced in sats and dollars,
  plus a persistent chat panel with encrypted peer threads over Tor. The
  sales mockup shows the seller's Sales dashboard with revenue, fulfillment
  and direct-to-wallet settlement metrics, an order list, and an order detail
  panel with an on-chain Bitcoin confirmation and encrypted buyer chat.
- The listings, orders, buyers, addresses and revenue figures in both mockups
  are illustrative sample data, not records of real trades.
- Fonts, all SIL Open Font License 1.1 and self-hosted: Bricolage Grotesque
  (condensed headlines, Fontsource Latin subset), Instrument Sans (body),
  IBM Plex Mono 400/500 (labels and figures, Fontsource Latin subset).
  `newsreader-*.woff2` predates this page and is not referenced.
- Developer doc links point at the release commit
  `28d10e9c51a068b5e45c697a6fce9625fe96c4a3`.

## Howto page

`howto/` speaks to someone running the app, so its claims are about the
machine in front of them. Evidence at the same tag:

| Howto claim | Evidence at the tag |
| --- | --- |
| Install steps per OS, including the macOS damaged dialog | Same as the homepage's troubleshooting block. The release notes say the builds are not signed with a developer certificate, and that a damaged dialog (usual on Apple silicon) is cleared with `xattr -cr /Applications/OpenBazaar.app` (PR #155, `.github/workflows/release.yml`) |
| The app runs its own Tor client (Arti) inside the node; no install, no off switch; clear-web shops refused, no fallback | Desktop sidecar always passes `--tor`, which starts Arti in-process (`crates/node`, PR #146); routing is fail-closed by construction, clearnet shop addresses are refused |
| Alpha 3 and earlier wanted a system Tor at `127.0.0.1:9050` and stayed offline without it | Pre-#146 `node.rs` pointed `--proxy` at 127.0.0.1:9050; no bundled Tor in those tags |
| Monero on by default, stagenet, public daemons through Tor; `xmr-daemon` file overrides; `zec-indexer` likewise for Zcash | `--xmr-daemon default` resolves to the node's stagenet onion daemons unless an `xmr-daemon` file exists in the data dir (PRs #141, #146, #148); `--zec-indexer` default in `node.rs` |
| Data folder paths per OS | Tauri identifier `app.openbazaar.desktop`; Tauri's `app_data_dir` on each OS |
| Key lives in the OS keyring (Keychain, Credential Manager, Secret Service); up to alpha 4 a missing Secret Service meant quitting at startup with the reason only in the log | `crates/node/src/vault_key.rs` (keyring crate, `async-secret-service` on Linux); desktop showed a generic "stopped during startup" before PR #150 |
| From alpha 5 the app explains the failure and offers to keep the key in a file, readable only by your user, and remembers the choice | PR #150: `apps/desktop/src-tauri/src/lib.rs` consent dialog on the keystore-unavailable error, `node.rs` `file-vault` marker, retry with `--vault file`; the node writes the key file with owner-only permissions |
| The startup "why" is the last `ob-node:` line of `testnet4/node.log`; nothing is reported anywhere | PR #150 quotes that line in the error dialog; the page's no-analytics claim covers the site, the node has no telemetry |

## Verification

HEAD-check every release URL (`curl -sI`, then the redirect). On November 18,
2026 each alpha.6 asset returned 302 and then 200: the macOS dmg and app.zip,
Windows setup.exe, Linux AppImage and deb, Android apk and apk.sha256, the
three home-node tarballs, and SHA256SUMS. The release tag page, the repository,
the issues page, the MIT license, and the two doc links pinned to
`28d10e9c51a068b5e45c697a6fce9625fe96c4a3` returned 200. SHA256SUMS lists the
desktop and home-node files and not the APK; the APK has its own `.sha256`,
same as alpha.5. File sizes on the page are the whole megabytes of the GitHub
asset size (`bytes // 1_000_000`): dmg 82, Windows setup 30, AppImage 123,
home-node Linux x86_64 37, Linux arm64 37, macOS 62, APK 88.
The Docker image `ghcr.io/openbazaar/ob-node:0.1.0-alpha.6` was pushed by the
release workflow (manifest `sha256:1f0b7f964c92b4d6bc62471db5746c7de5c10c711c2662eddc77ba45e2c0f814`,
from the workflow's push log, run 44216282880).
`node --check site.js` passed. The pages make no third-party requests.

## Design paper (`paper/`)

Updated November 23, 2026 and verified against `v0.1.0-alpha.13`
(`6ae830b`) of OpenBazaar/openbazaar-rs. Rebuilt `paper/openbazaar.pdf`
(53 pages, via `tectonic` from `paper/src/main.tex`), regenerated
`paper/preview.png` (`qlmanage` + `sips`), and synced `paper/index.html`.

| Paper addition / update | Status in `v0.1.0-alpha.13` (`6ae830b`) | Evidence |
| --- | --- | --- |
| Read-only two-layer public browsing (`--web-dir`, `/?store=`, public market page at `/` loading admitted stores directly from seller onions in Tor Browser, unpaired phone store view) | Shipped | PRs #199, #206, #207, #212 (`crates/node/src/public_http.rs`, `sale_gate.rs`, `remote/web.rs`, `apps/mobile/src/directStore.ts`, `publicMarket.ts`, `HomeNodeApp.tsx`) |
| Why web/Tor Browser stays read-only (seller-served JS never holds keys, runs checkout, or derives payment/MuSig2 escrow keys) | Architectural invariant | `crates/node/src/remote/web.rs` (`bare_page`), `apps/mobile/src/directStore.ts` (`PAYMENT_NOTE`), `publicMarket.ts` (`NODE_REQUIRED`) |
| Buyer-only light mode (signed desktop/mobile app without 24/7 node, deterministic BIP 39 buyer/escrow keys, local verification, QR/built-in funding, pull-based updates, local contract retention for unilateral disputes) | Planned extension (explicitly labeled as not yet shipped in the paper) | Documented in `paper/src/sections/architecture.tex` (`\S\ref{sec:light-buyer}`) and `limitations.tex` |
| Directory admission snapshots (`OBAX`, `ob/admission-index/v1`) and per-store signed catalog indexes (`OBCX`, `ob/catalog-index/v1`) dropping unnamed/mis-signed listings; chain check still governs admissions | Shipped | PRs #201, #206 (`crates/protocol/src/catalog_index.rs`, `crates/node/src/directory.rs`, `crates/tormail/src/transport.rs`) |
| Closed 15-category signed taxonomy, `plain_text` control/bidi check on both sign and verify across listings, commerce fields, and filters, ISO country ships-from, GTIN/UPC/EAN/ISBN check-digit validation, verified reviews surfaced before purchase, signed condition/price/specifics search filters | Shipped | PRs #189, #193, #198, #202 (`crates/protocol/src/taxonomy.rs`, `plain_text.rs`, `commerce.rs`, `apps/mobile/src/countries.ts`, `listingFields.ts`, `search.ts`, `marketplace/Reviews.tsx`) |
| Post-purchase return cases (`requested`, `accepted`, `declined`, `shipped` with return tracking) over the sealed order channel, frozen to order-time policy, decoupled from escrow | Shipped | PR #200 (`crates/node/src/return_case.rs`, `remote_orders.rs`, `apps/mobile/src/returnCase.ts`) |
| Multi-rail payments (Bitcoin on-chain + RBF, Lightning over Tor, Monero, Zcash including testnet wallet send from confirmed Ironwood notes with mainnet send off; phone Monero/Zcash view & pay) | Shipped | PRs #191, #192, #208 (`crates/node/src/zec/send.rs`, `apps/mobile/src/NativePayments.tsx`, `WalletPage.tsx`, `ZcashSend.tsx`) |
| Bitcoin-only escrow refused on mainnet pending external cryptographic review, independent moderator, and TRUC (v3) assessment; Tor escrow mail delivery and proxied broadcast implemented | Shipped (testnet4) / mainnet refused | `crates/node/src/instructions.rs` (`ESCROW_MAINNET_REFUSAL`), `crates/node/src/escrow_outbox.rs`, `docs/escrow-review-packet.md` |
| Portable `ob-node` binaries (static `liblzma` on macOS, `rustls` without OpenSSL on Linux, static MSVC CRT on Windows) | Shipped | PRs #214, #215 (`.github/workflows/release.yml`, `scripts/check-macos-dylibs.py`, `check-linux-so.py`, `check-pe-imports.py`, `docs/STATUS.md`) |
