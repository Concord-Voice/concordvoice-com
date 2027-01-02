# concordvoice.com

<a href="https://sonarcloud.io/summary/new_code?id=Concord-Voice_concordvoice-com"><img align="right" src="https://sonarcloud.io/api/project_badges/quality_gate?project=Concord-Voice_concordvoice-com" alt="Quality gate" /></a>

[![Lines of Code](https://sonarcloud.io/api/project_badges/measure?project=Concord-Voice_concordvoice-com&metric=ncloc)](https://sonarcloud.io/summary/new_code?id=Concord-Voice_concordvoice-com)
[![Security Rating](https://sonarcloud.io/api/project_badges/measure?project=Concord-Voice_concordvoice-com&metric=security_rating)](https://sonarcloud.io/summary/new_code?id=Concord-Voice_concordvoice-com)
[![Reliability Rating](https://sonarcloud.io/api/project_badges/measure?project=Concord-Voice_concordvoice-com&metric=reliability_rating)](https://sonarcloud.io/summary/new_code?id=Concord-Voice_concordvoice-com)
[![Maintainability Rating](https://sonarcloud.io/api/project_badges/measure?project=Concord-Voice_concordvoice-com&metric=sqale_rating)](https://sonarcloud.io/summary/new_code?id=Concord-Voice_concordvoice-com)

[![AI Code Assurance](https://sonarcloud.io/api/project_badges/ai_code_assurance?project=Concord-Voice_concordvoice-com)](https://sonarcloud.io/summary/new_code?id=Concord-Voice_concordvoice-com)
[![trackers](https://img.shields.io/badge/trackers-zero-success)](#technical-overview)
[![hosting](https://img.shields.io/badge/hosting-Cloudflare%20Pages-orange?logo=cloudflare)](#deploy-cloudflare-pages)
[![built with](https://img.shields.io/badge/built%20with-Astro-blueviolet?logo=astro)](https://astro.build)
[![SonarQube Cloud](https://sonarcloud.io/images/project_badges/sonarcloud-dark.svg)](https://sonarcloud.io/summary/new_code?id=Concord-Voice_concordvoice-com)

The source of the public Concord Voice website.

**Website:** [concordvoice.com](https://concordvoice.com) | **User documentation:** [concordvoice.com/docs](https://concordvoice.com/docs/) | **Project wiki:** [concordvoice-com wiki](https://github.com/Concord-Voice/concordvoice-com/wiki) | **Security:** security@concordvoice.com

---

## Introduction

Concord Voice is a privacy-first place to talk with your friends, your community, or your team. It gives you voice calls, video, screen sharing, and chat. Your device encrypts each message before it leaves, so our servers store your messages only as scrambled data that we cannot read. You can use our hosted service, or you can run the same software on your own hardware.

This repository builds the website at [concordvoice.com](https://concordvoice.com).
The site is static, and it has no third-party trackers, so a visit stays between you and us.

The terms of service and the privacy policy on the site come from the same Markdown files that we keep in source control.
What you read on the site is what we wrote, word for word.

Read product guides in the [Documentation portal](https://concordvoice.com/docs/). It mirrors the
public [Self-Hosted](https://github.com/Concord-Voice/Self-Hosted/wiki),
[Desktop](https://github.com/Concord-Voice/Desktop/wiki), and
[Mobile](https://github.com/Concord-Voice/Mobile/wiki) wikis. Edit those wikis to update a guide;
the portal rebuilds from their current revisions. See [the operational runbook](docs/wiki-portal.md)
for publication and recovery checks.

---

## Technical overview

The public site for [concordvoice.com](https://concordvoice.com). Static, privacy-first,
self-hosted brand assets, **zero third-party trackers**. Built to replace the Squarespace
site and fold the public face into the same Git/CI discipline as the rest of Concord.

### Stack

- **[Astro](https://astro.build)** — static site generator (no server adapter)
- **One Pages Function** — `functions/api/privacy-request.ts`, the backend of the `/privacy-request` form (logic in `src/lib/privacy-request.ts`)
- **[Tailwind CSS v4](https://tailwindcss.com)** — utility styling + bespoke design tokens
- **Cloudflare Pages** — edge hosting (free tier; unlimited bandwidth)
- **Documentation portal** — static Astro pages generated from the three public product wikis;
  its search index and copied guide images are built locally with the pages

### Develop

```bash
npm install
npm run dev        # http://localhost:4321
```

### Build & preview

```bash
npm run build      # → ./dist (static)
npm run preview    # serve the build locally
```

`npm run dev` and `npm run build` prepare `.wiki-portal/` first. It is generated input that
contains the current public wiki snapshot and local guide images. Do not edit or commit it.
The build stops when it cannot make one complete, validated documentation snapshot, leaving the
last successful Pages deployment in place.

### Deploy (Cloudflare Pages)

Pushes to `main` build and deploy automatically (Cloudflare Pages Git integration; build
command `npm run build`, output directory `dist`). Pull requests get their own preview URL.

The privacy request form needs these settings on the Pages project. Keep the secrets in
Infisical and sync them; do not set them by hand:

| Name | Kind | Purpose |
|---|---|---|
| `PUBLIC_TURNSTILE_SITE_KEY` | Build variable (optional) | Overrides the production Turnstile site key in `src/pages/privacy-request.astro`; set Cloudflare's test key `1x00000000000000000000AA` for local runs |
| `TURNSTILE_SECRET_KEY` | Secret | Turnstile token check in the function |
| `RESEND_API_KEY` | Secret | Sends the request to the privacy inbox and the acknowledgement |
| `PRIVACY_INBOX`, `PRIVACY_FROM` | Optional variables | Override `privacy@concordvoice.com` as recipient or sender |

Without the two secrets the endpoint answers 503 and sends nothing.

### Documentation portal updates

The portal publishes `/docs/` from the Self-Hosted, Desktop, and Mobile wikis. Wiki content is
the source of truth. The website reads it anonymously during its build and hosts allowed guide
images locally, so readers do not need a GitHub request to use the portal.

A normal wiki create or edit starts that product's `gollum` workflow. The workflow compares the
wiki revision to the production manifest at
`https://concordvoice-preview.pages.dev/docs/manifest.json` and requests a rebuild only when
the portal is behind. The Pages hostname serves the same production build as the public site
and allows automated readers to fetch JSON without a browser challenge. Each product repository uses its own
`CF_PAGES_WIKI_DEPLOY_HOOK` secret. The URL is a secret and never belongs in source, output,
logs, or a pull request.

The site workflow `.github/workflows/wiki-portal.yml` also compares the three wiki heads every
15 minutes, plus on a manual dispatch from `main`. It is enabled only when the repository variable
`WIKI_PORTAL_REPAIR_ENABLED` is `true`. This repair path catches renames, deletions, direct wiki
Git pushes, and missed `gollum` deliveries. It makes one additional request after 30 minutes for
the same difference, then reports persistent drift. A requested build is not proof that a revision
reached production.

See [docs/wiki-portal.md](docs/wiki-portal.md) for setup, live verification, failure handling,
and the protected workflow review requirements.

Manual deploy (fallback):

```bash
npx wrangler login              # one-time OAuth — use Chrome (Safari HTTPS-Only blocks the localhost callback)
npm run build
npx wrangler pages deploy dist
```

### Legal docs are rendered from canonical Markdown

The legal pages (`/terms`, `/community-policy`, `/privacy-policy`, `/license`, `/contributor-agreement`,
`/add-on-permission`, `/mobile-terms`, `/report-abuse` and `/transparency`) are
generated from
`src/legal/*.md`, and `/license` from `src/legal/license.txt`. In the canonical
setup these are the same Markdown files maintained in the Concord repo (synced or
symlinked), so the published pages can never drift from source — no copy-paste, no Termly.

### Layout

```
src/
  layouts/Layout.astro      # <head>, atmosphere (aurora/grain/stars), scroll-reveal
  components/Header.astro    # symbol + wordmark + CTA
  components/Footer.astro    # contact, legal, social row + WebGL "dusk fog" canvas
  pages/index.astro          # the landing page
  pages/docs/                # static Documentation hub, product indexes and guides
  pages/terms.astro          # renders src/legal/terms-of-service.md
  pages/privacy-policy.astro # renders src/legal/privacy-policy.md
  pages/<legal page>.astro   # one per legal page, each renders its src/legal file
  legal/*.md, license.txt    # canonical legal source
  styles/global.css          # design system (brand tokens, components, motion)
  scripts/wiki-portal.mjs    # prepares the three-wiki snapshot before development and builds
public/brand/                # logos + moon-and-two-stars symbol
public/fonts/Droidiga.otf    # display font (freeware, commercial-OK)
```

---

## Security

Report a vulnerability by email to security@concordvoice.com. Do not open a public issue for it. The [security policy](https://github.com/Concord-Voice/.github/blob/main/SECURITY.md) describes the disclosure process.

---

## Contributing

We welcome help. Read the [contributing guide](https://github.com/Concord-Voice/.github/blob/main/CONTRIBUTING.md) and the [code of conduct](https://github.com/Concord-Voice/.github/blob/main/CODE_OF_CONDUCT.md) before you open a pull request. Report bugs and request features in our [feedback repository](https://github.com/Concord-Voice/Concord-Voice/issues).

---

## License

This repository has no license file yet. Concord Voice LLC keeps all rights to its content and brand assets. Third-party fonts and libraries keep their own licenses.

---

## Contact

- **Website:** [concordvoice.com](https://concordvoice.com)
- **Security:** security@concordvoice.com
- **Privacy:** privacy@concordvoice.com
- **General:** contact-us@concordvoice.com
