# Standalone Chinese demo

Only deploy to the Cloudflare Pages project `polished-crawl-zh-demo` and its
live branch `zh-demo`. This path does not publish the official site or preview.

Run `npm run deploy:zh-demo -- <engine-archive>` to publish the current working
copy with both channels. The archive must contain complete, unsplit Stable and
Trunk builds (the default is `engine/dist`). The command checks types and runs
focused tests, verifies each engine checksum before upload, and checks the
public home page, service worker and both manifests after publishing.

On this machine, `node tools/build/install-zh-demo-hook.mjs <engine-archive>`
enables the same pipeline after commits in the `codex/zh-sync` worktree only.
The hook skips a dirty application/build tree rather than publishing work in
progress. This installation is local to the machine and does not travel with a
git commit. It uses the existing local Wrangler login and needs no credentials
in Git. This is local automation, not a hosted workflow: other clones and pushes
do not trigger it. If Wrangler authorization expires, reauthorize via
`wrangler login` in the browser.

The online homepage and service worker are revalidated on ordinary refresh.
Hashed bundles remain cacheable and the service worker still falls back to the
installed shell when offline. Deploys do not force-reload an active game.
