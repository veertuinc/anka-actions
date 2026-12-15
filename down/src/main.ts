import * as core from '@actions/core'
import {parseParams, doAction} from './action'
import {Runner, runWithJobTtl, HardTimeoutError, VM} from 'anka-actions-common'
;(async function main(): Promise<void> {
  try {
    const params = await parseParams()
    const runner = new Runner(
      params.ghPAT,
      params.ghBaseUrl,
      params.ghOwner,
      params.ghRepo
    )
    const vm = new VM(
      params.baseUrl,
      params.rootToken,
      params.httpsAgentCa,
      params.httpsAgentCert,
      params.httpsAgentKey,
      params.httpsAgentPassphrase,
      params.httpsAgentSkipCertVerify
    )

    await runWithJobTtl(params.hardTimeout, async () =>
      doAction(runner, vm, params)
    )
  } catch (error) {
    let message
    if (error instanceof Error) message = error.message
    else message = String(error)

    core.setFailed(message)

    if (error instanceof HardTimeoutError) {
      process.exit(1)
    }
  }
})()
