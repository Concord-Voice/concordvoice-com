# Solidify Live Group & Bundled Pricing Notices — Design Spec

## Summary

All paid Concord Voice plans displayed on the marketing site are now live:

- **Personal:** Supersonic, Wing (with or without a Mach 1–3 boost add-on), Hypersonic (Mach 1–3)
- **Groups & Communities:** Mach 1–3 hosted server subscriptions, Squadron 4 / 8 / 12 (Mach 1–3), Afterburner crowd-funded server boosts (Mach 2 / 3)

This change removes all temporary, pending, "coming later", "preview estimate", and "not final" notices and availability badges from the pricing components, pages, comparison table, FAQs, and styles.

## Pricing & Fee Rules

- **Founders-50:** Applies to every paid plan through July 1, 2027. Discounted prices are rounded down to a whole cent to match live checkout billing.
- **Afterburner card processing fees:** Standard US card processing fees (`2.9% + $0.30` per contributor, rounded half-up) are passed through on top of each contributor's net pledge. Minimum net pledge is `$5.00` regular (`$2.50` Founders).
  - Pool totals are computed from the live net target (`Mach 2`: `$14.99` regular / `$7.49` Founders; `Mach 3`: `$34.99` regular / `$17.49` Founders) divided across contributors with `afterburnerGrossCharge` applied per share rather than halving a gross pool that already includes fixed per-contributor card fees.
  - Uneven splits may cause individual shares to differ by 1¢.

## Non-Goals

- Do not modify `src/legal/terms-of-service.md` (canonical versioned legal document with general forward-looking language).
- Do not modify historical body text of `src/pages/blog/_posts/founders-pricing.md`.
- Do not touch draft pages under `src/pages/drafts/` or local symlinked guidelines.
