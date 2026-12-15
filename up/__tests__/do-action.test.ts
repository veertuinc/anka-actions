import {beforeEach, expect, jest, test} from '@jest/globals'
import * as core from '@actions/core'
import {
  INSTANCE_STATE_PULLING,
  INSTANCE_STATE_STARTED,
  InstanceStatus,
  Runner,
  StartVMRequest,
  VM,
  sleep
} from 'anka-actions-common'
import {ActionParams, doAction} from '../src/action'

jest.mock('@actions/core')
jest.mock('anka-actions-common', () => {
  const actual = jest.requireActual<typeof import('anka-actions-common')>(
    'anka-actions-common'
  )
  return {
    ...actual,
    sleep: jest.fn(async () => Promise.resolve())
  }
})

const mockedSleep = sleep as jest.MockedFunction<typeof sleep>
const mockedSetOutput = core.setOutput as jest.MockedFunction<
  typeof core.setOutput
>

interface RecordedStartCall {
  actionId: string
  repoUrl: string
  runnerToken: string
  templateRunnerDir: string
  body: StartVMRequest
}

function createFakes(options?: {
  token?: string
  instanceId?: string
  vmStates?: InstanceStatus[]
  runnerMatches?: (number | null)[]
}): {
  runner: Runner
  vm: VM
  startCalls: RecordedStartCall[]
  stateQueries: string[]
  runnerQueries: string[]
} {
  const token = options?.token ?? 'reg-token-abc'
  const instanceId = options?.instanceId ?? 'instance-uuid-1'
  const vmStates = [
    ...(options?.vmStates ?? [{instanceState: INSTANCE_STATE_STARTED}])
  ]
  const runnerMatches = [...(options?.runnerMatches ?? [77])]

  const startCalls: RecordedStartCall[] = []
  const stateQueries: string[] = []
  const runnerQueries: string[] = []

  const runnerFake: Pick<Runner, 'createToken' | 'getRunnerByName'> = {
    async createToken(): Promise<string> {
      return token
    },
    async getRunnerByName(name: string): Promise<number | null> {
      runnerQueries.push(name)
      const next = runnerMatches.shift()
      return next === undefined ? 77 : next
    }
  }

  const vmFake: Pick<VM, 'start' | 'getState'> = {
    async start(
      actionId: string,
      repoUrl: string,
      runnerToken: string,
      templateRunnerDir: string,
      body: StartVMRequest
    ): Promise<string> {
      startCalls.push({actionId, repoUrl, runnerToken, templateRunnerDir, body})
      return instanceId
    },
    async getState(queriedId: string): Promise<InstanceStatus> {
      stateQueries.push(queriedId)
      const next = vmStates.shift()
      return next ?? {instanceState: INSTANCE_STATE_STARTED}
    }
  }

  return {
    runner: runnerFake as Runner,
    vm: vmFake as VM,
    startCalls,
    stateQueries,
    runnerQueries
  }
}

function baseParams(overrides: Partial<ActionParams> = {}): ActionParams {
  return {
    ghOwner: 'veertuinc',
    ghRepo: 'anka-actions',
    ghBaseUrl: 'https://api.github.com',
    ghPAT: 'ghp_test',
    templateId: 'tmpl-uuid-1',
    templateRunnerDir: '/opt/custom/actions-runner',
    baseUrl: 'http://controller.local',
    pollDelay: 7,
    hardTimeout: 300,
    ...overrides
  }
}

beforeEach(() => {
  jest.clearAllMocks()
})

test('doAction passes placement, sizing, custom runner dir, startup script, output, and poll delays', async () => {
  const {runner, vm, startCalls, stateQueries, runnerQueries} = createFakes({
    token: 'reg-token-999',
    instanceId: 'vm-instance-42',
    vmStates: [
      {instanceState: 'Scheduling'},
      {instanceState: INSTANCE_STATE_PULLING, progress: 0.4},
      {instanceState: INSTANCE_STATE_STARTED}
    ],
    runnerMatches: [null, 88]
  })

  const params = baseParams({
    templateTag: 'v1-runner',
    vcpu: 6,
    vram: 16384,
    group_id: 'group-uuid-9',
    node_id: 'node-uuid-3'
  })

  await doAction('action-uuid-55', runner, vm, params)

  expect(startCalls).toHaveLength(1)
  const call = startCalls[0]
  expect(call.actionId).toEqual('action-uuid-55')
  expect(call.repoUrl).toEqual('https://github.com/veertuinc/anka-actions')
  expect(call.runnerToken).toEqual('reg-token-999')
  expect(call.templateRunnerDir).toEqual('/opt/custom/actions-runner')

  expect(call.body).toMatchObject({
    count: 1,
    vmid: 'tmpl-uuid-1',
    tag: 'v1-runner',
    vcpu: 6,
    vram: 16384,
    group_id: 'group-uuid-9',
    node_id: 'node-uuid-3',
    external_id: 'action-uuid-55',
    script_monitoring: true,
    script_fail_handler: 1
  })

  const decodedScript = Buffer.from(
    call.body.startup_script ?? '',
    'base64'
  ).toString('utf8')
  expect(decodedScript).toContain('cd /opt/custom/actions-runner;')
  expect(decodedScript).toContain(
    './config.sh --url "https://github.com/veertuinc/anka-actions" --token "reg-token-999" --labels "action-uuid-55" --runnergroup "Default" --name "action-uuid-55" --work "_work" --unattended --ephemeral --replace;'
  )
  expect(decodedScript).toContain('./svc.sh install;')
  expect(decodedScript).toContain('./svc.sh start;')

  expect(mockedSetOutput).toHaveBeenCalledWith('action-id', 'action-uuid-55')
  expect(stateQueries).toEqual([
    'vm-instance-42',
    'vm-instance-42',
    'vm-instance-42'
  ])
  expect(runnerQueries).toEqual(['action-uuid-55', 'action-uuid-55'])
  // 2 sleeps while VM transitions Scheduling -> Pulling -> Started, plus 1 sleep after initial null runner lookup
  expect(mockedSleep).toHaveBeenCalledTimes(3)
  expect(mockedSleep).toHaveBeenNthCalledWith(1, 7000)
  expect(mockedSleep).toHaveBeenNthCalledWith(2, 7000)
  expect(mockedSleep).toHaveBeenNthCalledWith(3, 7000)
})

test('doAction omits optional template and placement fields from start body when unset', async () => {
  const {runner, vm, startCalls} = createFakes()

  await doAction('action-uuid-minimal', runner, vm, baseParams())

  expect(startCalls).toHaveLength(1)
  const startBody = startCalls[0].body
  expect(startBody).not.toHaveProperty('tag')
  expect(startBody).not.toHaveProperty('vcpu')
  expect(startBody).not.toHaveProperty('vram')
  expect(startBody).not.toHaveProperty('group_id')
  expect(startBody).not.toHaveProperty('node_id')
  expect(mockedSleep).not.toHaveBeenCalled()
})
