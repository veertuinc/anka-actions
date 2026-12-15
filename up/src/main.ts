import * as core from '@actions/core'
import crypto from 'crypto'
import {parseParams, doAction} from './action'
import {
  Runner,
  runWithJobTtl,
  HardTimeoutError,
  VM,
  logDebug
} from 'anka-actions-common'
;(async function main(): Promise<void> {
  try {
    const actionId = crypto.randomUUID()
    const params = await parseParams()
    const runner = new Runner(
      params.ghPAT,
      params.ghBaseUrl,
      params.ghOwner,
      params.ghRepo
    )
    logDebug(`runner: ${JSON.stringify(runner)}`)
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
      doAction(actionId, runner, vm, params)
    )
  } catch (error) {
    let message
    if (error instanceof Error) message = error.message
    else message = String(error)
    logDebug(`${JSON.stringify(error)}`)

    core.setFailed(message)

    if (error instanceof HardTimeoutError) {
      process.exit(1)
    }
  }
})()
