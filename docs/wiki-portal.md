# Operate the documentation portal

The public Documentation portal at `/docs/` mirrors the Self-Hosted, Desktop, and Mobile
GitHub wikis. The wikis are the editable source. The repository stores the renderer and tests. The build generates
`.wiki-portal/` and `public/docs/` locally and excludes both from Git.

## Production manifest

Readers use [concordvoice.com/docs/](https://concordvoice.com/docs/). The workflows read
[the production manifest](https://concordvoice-preview.pages.dev/docs/manifest.json)
from the stable hostname of the `concordvoice-preview` Pages project. Despite the project
name, this hostname serves the active production deployment of `main`. Both domains must
remain on the same project. Never use an individual preview URL for synchronization.

Bot Fight Mode can challenge automation on the custom domain. Keep it enabled. Validate the
JSON on the stable Pages hostname and check the rendered guides separately on the public site.

## What publishes a wiki change

Each product repository has a protected `.github/workflows/wiki-portal.yml` workflow. A GitHub
`gollum` event starts it for a created or edited wiki page. It reads that product's public wiki
revision and the deployed `/docs/manifest.json`. When the revisions differ, it requests a Pages
build through that repository's `CF_PAGES_WIKI_DEPLOY_HOOK` secret.

The workflow has no checkout and no GitHub token permissions. It does not send wiki content to
the hook. Its hook targets the website's reviewed `main` branch, which reads every allowed wiki
again during the build. Each product receives a separate hook. Do not reuse the Desktop release
hook or copy any hook URL into source, a log, an issue, or a pull request.

`gollum` does not provide a complete delivery contract for renamed pages, deleted pages, or direct
pushes to a wiki Git repository. The website's `.github/workflows/wiki-portal.yml`
checks all three public wiki heads every 15 minutes. It also supports `workflow_dispatch` from
`main`. The job runs only after the repository variable `WIKI_PORTAL_REPAIR_ENABLED` is `true`.
It makes one additional request after 30 minutes for the same difference, then reports persistent
drift. Its workflow artifacts expire after seven days.

GitHub may delay scheduled jobs and can disable schedules after 60 days without repository
activity. Treat the repair job as recovery. Do not treat it as evidence that a normal edit has
published.

## Set up and enable

1. Merge and deploy the website portal first. Confirm `/docs/manifest.json` lists exactly
   `self-hosted`, `desktop`, and `mobile`, each with a full commit ID and page count.
2. In Cloudflare Pages, create four dedicated deploy hooks that build the website `main` branch:
   one for each product and one for repair. Record ownership and revocation location outside this
   public repository.
3. Add each product hook URL only to that product repository's
   `CF_PAGES_WIKI_DEPLOY_HOOK` secret. Add the repair hook URL only to the website repository's
   secret of the same name. Confirm the secret is present without displaying its value.
4. Confirm wiki editing is restricted to approved collaborators. Then merge each product's
   workflow through normal review and required checks. Merging activates its trigger.
5. Set `WIKI_PORTAL_REPAIR_ENABLED=true` in the website repository after the manifest and all
   hook secrets exist. Confirm the scheduled workflow is enabled and its manual dispatch is
   available from `main`.

The product workflows require protected-path approval. Keep all four workflows under normal
review and validation. From a GitHub-hosted runner, confirm the public manifest returns a
successful JSON response before activation. A redirect, a challenge page or HTTP 403 must
be resolved by the site owner before enabling publication.

## Verify a live update

Use an explicitly authorized public wiki change. Do not create a test edit merely to exercise the
automation.

1. Record the wiki commit after the intended edit.
2. Check the product workflow run. A successful hook request only means Pages accepted a build
   request.
3. Wait for the Pages deployment and fetch `/docs/manifest.json`. Confirm that product's full
   commit ID matches the recorded wiki commit.
4. Open the changed guide and verify the text, navigation, source link, search result, and any
   image. Use browser network tools to confirm guide images load from the website, not a third
   party.
5. Record the source commit, workflow run, Pages deployment, manifest revision, and visible page
   separately. They establish different facts.

For a rename, deletion, direct wiki Git push, or missed event, dispatch the website repair
workflow from `main`. Confirm the next manifest and rendered routes converge on the current wiki
heads. A deleted guide should disappear from the index and search and use the docs-specific 404
response when requested by its old path.

## Recover or roll back

If a product trigger repeatedly requests builds, disable that product workflow and revoke its
dedicated hook if exposure is suspected. If repair repeats, set
`WIKI_PORTAL_REPAIR_ENABLED=false` and inspect the compared revisions and workflow artifacts.
Do not disable the existing Desktop release hook while doing so.

A failed wiki fetch, validation failure, or required image failure must fail the new build. The
previous Pages deployment remains the reader-facing portal. Correct content in the source wiki or
repair the importer through the website repository. Once the manifest and pages match the public
wiki revisions, restore the affected secret or enable the trigger and verify one controlled,
authorized update.

To roll back a portal regression, restore the last known-good Pages deployment using the
maintainer's normal Cloudflare procedure, disable the affected trigger or repair variable, and
open a website fix through the normal review process. A rollback does not rewrite the source
wikis.

## Local checks

Run these from the website checkout after the Node version in `.nvmrc` is available:

```sh
npm test
npm run build
```

Tests use local fixtures and must not rely on current public wiki content. The production build
reads current public wikis and fails closed for an incomplete snapshot. Keep generated
`.wiki-portal/` files out of version control.
