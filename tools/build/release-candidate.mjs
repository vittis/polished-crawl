import { execFileSync } from 'node:child_process'
import { pathToFileURL } from 'node:url'

/** @param {string} path */
const getGitHub = path => JSON.parse(execFileSync('gh', ['api', path], { encoding: 'utf8' }))

/**
 * @param {string} repository
 * @param {string} runId
 */
export function checkedPreviewSha(repository, runId, get = getGitHub) {
  if (!/^[1-9][0-9]*$/.test(runId)) throw new Error('Enter a numeric Deploy preview run ID.')
  const path = `repos/${repository}/actions/runs/${runId}`
  const run = get(path)
  if (run.path !== '.github/workflows/preview.yml' || !['push', 'workflow_dispatch'].includes(run.event) ||
      run.head_branch !== 'preview' || run.head_repository?.full_name !== repository || run.conclusion !== 'success') {
    throw new Error('Choose a successful Deploy preview run for this repository.')
  }
  /** @type {{ jobs: { name: string, steps?: { name: string, conclusion: string }[] }[] }} */
  const attempt = get(`${path}/attempts/${run.run_attempt}/jobs`)
  if (!attempt.jobs.some(job => job.name === 'deploy' && job.steps?.some(step =>
    step.name === 'Confirm hosted preview and app entry module' && step.conclusion === 'success'))) {
    throw new Error('Choose a Deploy preview run that verified the hosted deployment.')
  }
  return run.head_sha
}

/** @param {string} tested */
export function checkCandidate(tested, cwd = process.cwd()) {
  if (!/^[0-9a-f]{40}$/.test(tested)) throw new Error('Choose a successful Deploy preview push run for this repository.')
  /** @param {...string} args */
  const git = (...args) => execFileSync('git', args, { cwd, encoding: 'utf8' }).trim()
  const parents = git('show', '-s', '--format=%P', 'HEAD').split(' ')
  if (parents.length !== 2 || parents[1] !== tested) throw new Error('Main must be a merge commit of the tested preview SHA.')
  if (git('rev-parse', 'HEAD^{tree}') !== git('rev-parse', tested + '^{tree}')) {
    throw new Error('The merge changed the tested tree. Integrate main into preview and test again.')
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [mode, runId] = process.argv.slice(2)
  if (mode === '--preview-run') {
    const tested = checkedPreviewSha(process.env.GITHUB_REPOSITORY ?? '', runId)
    checkCandidate(tested)
    console.log(tested)
  } else {
    checkCandidate(mode)
  }
}
