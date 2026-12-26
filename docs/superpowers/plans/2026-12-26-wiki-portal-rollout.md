# Three-wiki portal implementation and verification plan

The [design](../specs/2026-12-26-wiki-portal-design.md) defines the reader experience, allowed sources, and publication contract. Implement the website first. Review each product workflow in its own repository. Routine wiki edits require no website commit or PR.

## 1. Build a reproducible wiki snapshot

**Owner** — build tooling and test authors. Start with synthetic local Git fixtures. Use no production credentials.

- [ ] Add fixtures for three distinct histories, a sidebar with nested heading links, an unlisted page, a notice, a cross-product link, a Unicode settings filename, a local image and an inline attachment. Test creation, edits, renames, deletion, direct Git updates, missing sidebar, incomplete input, conflicting paths and an unavailable source.
- [ ] Implement the three-source reader under `scripts/`. Resolve the public Git heads from literal remotes, read the captured trees and assemble a clean generated directory outside tracked source. Isolate test input injection from production. Add narrowly scoped ignores and use a fresh snapshot on each build.
- [ ] Map slugs, relative and absolute wiki links, headings and assets before rendering. Test regular-file constraints, allowed markup, preserved code samples and heading targets with inert fixtures. Process approved images with bounded reads and the existing image library. Confirm there are no visitor requests to image hosts.
- [ ] Integrate with `package.json` and the Astro build. Keep `scripts/resolve-release.mjs` and draft stripping intact. Verify local development loads guides. Generate the manifest and search data from the same inputs. Ensure neither source Markdown nor generated artifacts enter the commit.

**Evidence** — focused tests, a fixture rebuild showing removal of obsolete paths, and a live-source inventory matching page counts and full revisions. An interrupted build must not promote a partial snapshot.

## 2. Publish readable static guides

**Owner** — website frontend and test authors. Start after the snapshot format is agreed.

- [ ] Add the shared **Docs** entry in `src/components/Header.astro`. Build the hub, product homes and guide routes under `src/pages/docs/` using Astro static paths. Share navigation, breadcrumbs, local search and article styles. Use the source sidebar and a complete product index. Keep the hub and article links useful with JavaScript disabled.
- [ ] Generate the docs-only missing-page response at the exact path expected by Pages. Verify a removed guide returns HTTP 404 on a Pages preview and unrelated paths keep their existing behavior.
- [ ] Check a real Desktop settings page with a Unicode name, nested fragments and all seven screenshots. Follow a link between products. Search for a heading, a phrase within a guide and an absent phrase. Verify that search text stays in the browser.
- [ ] Capture wide and narrow layouts. Check keyboard focus, native menu operation, current-page indication, reduced motion, table and code scrolling, and no page overflow at 320 and 390 CSS pixels. Check the shared header around the existing breakpoint.

**Evidence** — generated-route and link report, keyboard and network checks, desktop and phone captures, and a preview showing source attribution and usable search.

## 3. Detect missed updates

**Owner** — website automation and test authors. Depends on the deployed manifest format from step 1.

- [ ] Add a website workflow in `.github/workflows/` for scheduled comparison and default-branch manual repair. Keep it inactive until enabled for the verified production origin. Limit job permissions, use pinned actions where needed and avoid writing repository content.
- [ ] Test a current snapshot, one changed head, several changed heads, invalid or missing manifest, failed public read, failed hook request, duplicate trigger, concurrent edit and older deployment finishing last. Mock hook calls in all tests. Neither a failed read nor a matching snapshot should spend a rebuild.
- [ ] Limit repeat repair attempts for the same difference. Record attempts separately from served revisions, suppress duplicates during the cooldown and fail visibly after the retry limit. Document artifact expiry and manual recovery.
- [ ] Update `docs/threat-model.md`, the website README and a portal runbook. Cover editor permissions, public input validation, hook ownership, schedule health, quotas, loss of an upstream, recovery and rollback.

**Website PR checks** — use the repository's pinned Node version. Run `npm ci`, `npm test`, `npm run build` and the CI coverage command. Verify the rendered documentation, draft exclusion, download version resolution and changed paths. Obtain independent code, frontend, documentation, scope and security reviews at the applicable checkpoints. Use the existing quality gates.

## 4. Connect the three wiki event sources

**Owner** — each product repository's workflow maintainers. Use a separate worktree and ordinary protected-path review in each repository. Keep application and release code unchanged.

| Repository | One-time change | Proof |
| --- | --- | --- |
| Self-Hosted | Add the wiki update workflow for Self-Hosted | Compares the Self-Hosted wiki head and uses only its own hook |
| Desktop | Add the wiki update workflow for Desktop | Operates independently of the download release hook |
| Mobile | Add the wiki update workflow for Mobile | Requires no mobile build, signing step or app credentials |

- [ ] Verify the website PR's deployed manifest and ownership of the website project. Confirm public wiki editing is restricted, verify available hook capacity and review usage before activation.
- [ ] Provision separate hooks for these three sources and the site repair workflow, all targeting the website's `main`. Keep URLs in the corresponding secret stores. Never copy them into documentation, test output or PR bodies.
- [ ] Use checkout-free `gollum` trigger jobs with `permissions: {}`. Test the compare-and-trigger decision using synthetic responses. Validate the workflow files and required checks independently. Preserve the merge approval for each PR.
- [ ] Enable repair only after the manifest and hook are verified. Verify the three event workflows on their respective default branches. Record hook availability and outcome without exposing URLs.

## 5. Prove publication and recovery

**Owner** — website and product maintainers. Observe an intended public change or use an explicitly authorized acceptance edit. Use fixtures or an isolated preview for failure injection.

| Scenario | Required observation |
| --- | --- |
| Routine edit in each wiki | Record source commit, event, build and live page. Compare visible text and revision. The website Git head remains unchanged. |
| New guide or sidebar change | See the new page in navigation or the complete index and in search. |
| Rename or delete without a signal | Observe the next successful comparison request a rebuild. Verify old route, sidebar and search entries disappear. |
| Upstream failure | The incomplete build fails and the previous published manifest and guide remain readable. After recovery, check the new revisions. |
| No change or repeated failure | Matching heads request no build. Repeated drift reaches the retry limit and gives a visible failure. |

If publication misbehaves, disable the affected trigger and scheduled repair, revoke the affected hook if necessary, and restore the last known good Pages deployment. Correct content in the source wiki. Fix renderer or workflow defects through the owning repository. Re-enable publication after the served manifest and pages have been checked.
