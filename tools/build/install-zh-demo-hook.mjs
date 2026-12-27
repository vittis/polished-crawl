// Install a local hook; never overwrite an existing hook or switch branches.
import { execFileSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const cwd = fileURLToPath(new URL('../../', import.meta.url))
const git = (...args) => execFileSync('git', args, { cwd, encoding: 'utf8' }).trim()
const root = git('rev-parse', '--show-toplevel')
const branch = 'codex/zh-sync'
if (git('branch', '--show-current') !== branch) throw new Error(`Install from the dedicated ${branch} worktree.`)
const archive = resolve(process.argv[2] ?? resolve(root, 'engine/dist'))
const hook = git('rev-parse', '--path-format=absolute', '--git-path', 'hooks/post-commit')
const quote = (value) => "'" + value.replaceAll("'", "'\"'\"'") + "'"
const portable = (path) => process.platform === 'win32' ? path.replaceAll('\\', '/') : path
const script = `#!/bin/sh
set -eu
[ "$(git rev-parse --show-toplevel)" = ${quote(root)} ] || exit 0
[ "$(git branch --show-current)" = ${quote(branch)} ] || exit 0
if [ -n "$(git status --porcelain --untracked-files=normal -- apps/orbrun packages engine tools/build package.json package-lock.json)" ]; then
  echo 'zh-demo: skipped; commit the remaining app/build changes or explicitly publish the working copy with npm run deploy:zh-demo.' >&2
  exit 0
fi
if ! npm run deploy:zh-demo -- ${quote(portable(archive))}; then
  echo 'zh-demo: commit saved, but automatic publication or its verification failed. Check the output above.' >&2
  exit 1
fi
`
mkdirSync(dirname(hook), { recursive: true })
writeFileSync(hook, script, { flag: 'wx', mode: 0o755 })
console.log(`Installed local zh-demo post-commit deployment at ${hook}`)
