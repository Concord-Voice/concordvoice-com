# Solidify Live Group & Bundled Pricing Notices — Implementation Plan

1. **Pricing helpers (`src/lib/founders-pricing.ts`)**
   - Clean up the rounding comment to remove stale pending-estimate and internal references.
   - Add `afterburnerGrossCharge` and `afterburnerSplit` helpers matching standard US card processing fees (`2.9% + $0.30`, rounded half-up).
   - Remove the `[data-availability]` update logic from `updateFoundersPrice`.
2. **Shared pricing components (`src/components/FoundersOffer.astro`, `src/components/FoundersPrice.astro`)**
   - Update `FoundersOffer.astro` to state that Founders-50 applies to every paid plan.
   - Remove `pending` prop, `data-pending`, and availability badge from `FoundersPrice.astro`; drop `(coming later)` from Wing boost copy and include the selected Mach tier name.
3. **Marketing pages & styles (`src/pages/pricing.astro`, `src/pages/teams.astro`, `src/pages/compare.astro`, `src/styles/marketing.css`)**
   - Remove all `.plan-status` banners, `pending` props, and non-final/coming-later notices across Hypersonic, Wing, Mach, Squadron, Afterburner, and FAQs.
   - Reconcile extra-server notes so they describe boosting additional servers at standard Mach pricing.
   - Drive Afterburner cards from `afterburnerSplit` and gate Founders display on `foundersOffer.enabled`.
   - Remove unused `.plan-status` and `.founders-price__status` CSS rules.
4. **Unit tests (`src/lib/founders-pricing.test.ts`)**
   - Update Wing + Mach interaction test to remove `[data-availability]` assertions.
   - Add tests for live bundled/group Founders-50 parity, `afterburnerGrossCharge`, and `afterburnerSplit`.
5. **Validation**
   - Run `npm ci && npm test && npm run build`.
   - Verify zero stale pending/non-final notices in `dist/pricing/index.html`, `dist/teams/index.html`, and `dist/compare/index.html`, and no `dist/drafts`.
   - Visually inspect `/pricing`, `/teams`, and `/compare` in the browser and verify interactive toggles.
