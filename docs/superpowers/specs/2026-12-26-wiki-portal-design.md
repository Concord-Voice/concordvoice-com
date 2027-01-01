# Documentation portal for the three product wikis

## Reader and author contract

A reader opens **Docs** at `/docs/`, chooses a product or searches for a task, and can read the guide without going to GitHub. An author edits the existing GitHub wiki once. The next successful publication updates the page, navigation, images and search together. The website repository stores the renderer and tests. The wiki text and screenshots stay out of its Git history.

Only the three public [wiki Git repositories](https://docs.github.com/en/communities/documenting-your-project-with-wikis/adding-or-editing-wiki-pages) below can supply guides. The inspection on 2026-12-26 found 58 pages including the three home pages and two notices. Each wiki also has a sidebar. These figures describe the sample. Derive counts and paths on every build.

| Source | Observed wiki revision | Pages | Product home |
| --- | --- | ---: | --- |
| [Self-Hosted](https://github.com/Concord-Voice/Self-Hosted/wiki) | `165af7bb077e` | 18 | `/docs/self-hosted/` |
| [Desktop](https://github.com/Concord-Voice/Desktop/wiki) | `9ed4f06e4b5c` | 31 | `/docs/desktop/` |
| [Mobile](https://github.com/Concord-Voice/Mobile/wiki) | `eca09d5a278d` | 9 | `/docs/mobile/` |

## Reading and searching

- Add **Docs** to the shared desktop and mobile navigation. Use the existing header, footer, night palette, focus styles and fonts. The hub has a **Documentation** heading, labeled search, three product choices with short task descriptions, and links to the three source wikis. Keep the article text in Source Sans 3.
- Render `Home.md` at the product root. Add an alphabetical index there so a new page is discoverable before the author updates navigation. Use `_Sidebar.md` for ordered, nested navigation. If it is absent, use the index. Do not publish the sidebar as an article.
- Show breadcrumbs, a product switcher, a visible **View original on GitHub** link and the current page in the sidebar. Use a sticky column alongside a readable article on wide screens. On phones, put the guide menu in a closed native disclosure. Long tables and code scroll within their own region. Preserve headings, anchors, lists, code, tables, notices and image descriptions.
- Search titles, headings and text in a local index generated from the same pages. Rank title matches first. Show product, title and a matching excerpt. Announce results on submission, provide a clear action for an empty result and keep queries in the browser. With scripts disabled or the index unavailable, all articles remain reachable through ordinary links.
- Follow links between these three wikis inside the portal, including fragments. Keep other allowed destinations external. If a target cannot be resolved, retain a safe source link and report it in the build summary. Never manufacture a local link to a missing page.

## Static publishing

Use the existing Astro and Cloudflare Pages build. Keep the release resolver and draft removal in place. A visitor reads static files from the website. There is no new request handler, database, editing interface or visitor-time dependency on GitHub.

1. Fetch the three fixed HTTPS `.wiki.git` remotes anonymously in a temporary directory. Use shallow bare Git reads of each default branch and capture its full commit ID. Bound time, retries and resource use. Read only supported regular files from those commits. Do not execute, import as source modules, or check out code from the wikis.
2. Map every page before rendering. Scope each slug to its product. Decode links once, normalize Unicode and separators consistently, and reject ambiguous or reserved paths. The sample includes ten Desktop filenames with a Unicode hyphen and five links between wikis. Map heading fragments separately from page names. A rename follows the new name. Omit deleted pages, old search hits and stale assets on every clean build.
3. Render GitHub-style Markdown as data with a constrained HTML allowlist and a final sanitizer. Keep only safe link schemes, local image references and supported markup. Reconcile heading levels to a single page title. Raw wiki text must never become Astro code or unsanitized HTML. [Astro combines build-time routing](https://docs.astro.build/en/reference/routing-reference/) with [explicit precautions for raw HTML](https://docs.astro.build/en/guides/cms/hackmd/).
4. Serve validated images locally. Support wiki-local raster assets and the existing seven inline GitHub PNG attachments. Fetch only recognized attachment URLs using bounded GETs, validating every redirect host, size, type, decoded dimensions and file content. Ignore active content and represent unsupported external media with safe links. Preserve alt text and omit temporary signed URLs from output and logs. The seven attachments returned valid PNG response headers on ranged GET requests, while HEAD requests failed.
5. Generate routes, sidebar links, local images, a versioned search index and `/docs/manifest.json` from those exact commits. The public manifest contains a schema version, generation time and the three repository identities, full revisions and page counts. Keep it free of credentials and author information. Emit a [docs-only 404 file](https://developers.cloudflare.com/pages/configuration/serving-pages/) at `dist/docs/404.html` with links back to the portal. No sitewide fallback change or manually maintained redirect history.
6. Require a complete validated snapshot for publication. A failed source read, required image retrieval, ambiguous route or render stops the build after bounded retries. The last good deployment stays online. This also means a prolonged wiki outage could delay unrelated site or download updates. Preserve the existing release checks and surface the failing stage. Use isolated fixtures for deterministic unit tests. Verify real snapshots on a production-equivalent preview.

## Automatic updates

Use one small workflow in each product repository. GitHub's [gollum event](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#gollum) covers wiki creation and edits. It starts the update without waiting for a poll. GitHub and Cloudflare queue and build time determine when readers see it. A direct push, rename or deletion may need the repair path.

- Run the trigger from the product default branch with no checkout, no token permissions and no wiki text in commands. Compare its fixed public wiki HEAD with the corresponding entry in the deployed manifest. The source repository's code SHA is unrelated to the wiki revision. Skip an already published revision. Coalesce pending events per product and allow an in-flight request to finish.
- On a difference, POST to a dedicated [Cloudflare Pages deploy hook](https://developers.cloudflare.com/pages/configuration/deploy-hooks/) bound to the site's reviewed `main` branch. Each product holds only its own hook secret. Keep the existing download release hook separate. The hook carries no page data. Every build reads all three wikis afresh.
- The website owns a [scheduled check](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule) at minutes 07, 22, 37 and 52 of each hour, plus manual recovery on `main`. Compare the three anonymous Git heads to the served, revalidated manifest. If they match, do nothing. If they differ, use a separate repair hook. Serialize checks and record a successful **request** for that source and published revision combination in a short-lived workflow artifact. Suppress immediate duplicates, allow one retry after a cooldown and report persistent drift instead of looping. A transport error must never mark the content published. An unreadable manifest or source is a visible check failure, never a reason to build blindly.
- Only the live manifest plus the rendered page establish publication. This covers overlapping builds and missed signals. GitHub may delay scheduled jobs and disables public-repository schedules after 60 days of inactivity. Document how to check and restore the schedule. Confirm build capacity before enabling hooks. No paid capacity change is included.

## Rollout and acceptance

One website PR owns the portal and recovery check. Three independent workflow PRs connect the public wikis. This keeps deploy credentials out of the website runtime and avoids exposing a new webhook endpoint. Make the recovery check opt-in until the first manifest and hooks are ready. Confirm that only approved collaborators can edit each [public wiki](https://docs.github.com/en/communities/documenting-your-project-with-wikis/changing-access-permissions-for-wikis). Wiki editors will be able to publish guide content on the website.

Verify portal coverage, search, navigation, source links, local screenshots and missing pages on a preview. After rollout, match each served revision to the public wiki HEAD. Time an authorized wiki edit through to the visible change, and prove recovery when the ordinary signal is absent. Keep local fixture evidence, preview evidence and production evidence separate. No test edit to public documentation is implied.

See the [implementation and verification plan](../plans/2026-12-26-wiki-portal-rollout.md).
