import {beforeEach, expect, jest, test} from '@jest/globals'
import {Runner, VM} from 'anka-actions-common'
import {ActionParams, doAction} from '../src/action'

jest.mock('@actions/core')

function createDownFakes(options: {
  runnerId: number | null
  instanceId: string | null
}): {
  runner: Runner
  vm: VM
  events: string[]
  deletedRunnerIds: number[]
  terminatedInstanceIds: string[]
} {
  const events: string[] = []
  const deletedRunnerIds: number[] = []
  const terminatedInstanceIds: string[] = []

  const runnerFake: Pick<Runner, 'getRunnerByName' | 'delete'> = {
    async getRunnerByName(name: string): Promise<number | null> {
      events.push(`lookup-runner:${name}`)
      return options.runnerId
    },
    async delete(id: number): Promise<void> {
      events.push(`delete-runner:${id}`)
      deletedRunnerIds.push(id)
    }
  }

  const vmFake: Pick<VM, 'getInstanceId' | 'terminate'> = {
    async getInstanceId(actionId: string): Promise<string | null> {
      events.push(`lookup-vm:${actionId}`)
      return options.instanceId
    },
    async terminate(id: string): Promise<void> {
      events.push(`terminate-vm:${id}`)
      terminatedInstanceIds.push(id)
    }
  }

  return {
    runner: runnerFake as Runner,
    vm: vmFake as VM,
    events,
    deletedRunnerIds,
    terminatedInstanceIds
  }
}

function baseDownParams(): ActionParams {
  return {
    ghOwner: 'veertuinc',
    ghRepo: 'anka-actions',
    ghBaseUrl: 'https://api.github.com',
    ghPAT: 'ghp_test',
    actionId: 'action-uuid-77',
    baseUrl: 'http://controller.local',
    pollDelay: 5,
    hardTimeout: 300
  }
}

beforeEach(() => {
  jest.clearAllMocks()
})

test('deletes runner then terminates VM when both exist', async () => {
  const {runner, vm, events, deletedRunnerIds, terminatedInstanceIds} =
    createDownFakes({
      runnerId: 44,
      instanceId: 'vm-instance-88'
    })

  await doAction(runner, vm, baseDownParams())

  expect(deletedRunnerIds).toEqual([44])
  expect(terminatedInstanceIds).toEqual(['vm-instance-88'])
  expect(events).toEqual([
    'lookup-runner:action-uuid-77',
    'delete-runner:44',
    'lookup-vm:action-uuid-77',
    'terminate-vm:vm-instance-88'
  ])
})

test('skips runner delete and terminates VM when ephemeral runner already exited', async () => {
  const {runner, vm, deletedRunnerIds, terminatedInstanceIds} = createDownFakes(
    {
      runnerId: null,
      instanceId: 'vm-instance-88'
    }
  )

  await doAction(runner, vm, baseDownParams())

  expect(deletedRunnerIds).toEqual([])
  expect(terminatedInstanceIds).toEqual(['vm-instance-88'])
})

test('deletes runner and skips VM terminate when VM is already absent', async () => {
  const {runner, vm, deletedRunnerIds, terminatedInstanceIds} = createDownFakes(
    {
      runnerId: 44,
      instanceId: null
    }
  )

  await doAction(runner, vm, baseDownParams())

  expect(deletedRunnerIds).toEqual([44])
  expect(terminatedInstanceIds).toEqual([])
})

test('skips both delete and terminate when neither runner nor VM exists', async () => {
  const {runner, vm, deletedRunnerIds, terminatedInstanceIds} = createDownFakes(
    {
      runnerId: null,
      instanceId: null
    }
  )

  await doAction(runner, vm, baseDownParams())

  expect(deletedRunnerIds).toEqual([])
  expect(terminatedInstanceIds).toEqual([])
})
