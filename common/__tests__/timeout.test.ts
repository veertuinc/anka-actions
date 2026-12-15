import {sleep, timeout, runWithJobTtl, HardTimeoutError} from '../src/timeout'
import {expect, jest, test} from '@jest/globals'

test('sleep 500 ms', async () => {
  const start = new Date()
  await sleep(500)
  const end = new Date()
  const delta = Math.abs(end.getTime() - start.getTime())
  expect(delta).toBeGreaterThan(450)
})

test('timeout 500 ms', async () => {
  const start = new Date()
  await expect(timeout(500, 'hard-timeout!')).rejects.toThrow(
    new HardTimeoutError('hard-timeout!')
  )
  const end = new Date()
  const delta = Math.abs(end.getTime() - start.getTime())
  expect(delta).toBeGreaterThan(450)
})

test('runWithJobTtl with 0 runs action without starting a timer', async () => {
  const setTimeoutSpy = jest.spyOn(global, 'setTimeout')
  try {
    const result = await runWithJobTtl(0, async () => 'done-without-ttl')
    expect(result).toEqual('done-without-ttl')
    expect(setTimeoutSpy).not.toHaveBeenCalled()
  } finally {
    setTimeoutSpy.mockRestore()
  }
})

test('runWithJobTtl with positive ttl rejects with HardTimeoutError when action never finishes', async () => {
  jest.useFakeTimers()
  try {
    const pending = runWithJobTtl(
      5,
      async () => new Promise<string>(() => undefined)
    )
    const assertion = expect(pending).rejects.toThrow(
      new HardTimeoutError('job-ttl exceeded')
    )
    jest.advanceTimersByTime(5000)
    await assertion
  } finally {
    jest.clearAllTimers()
    jest.useRealTimers()
  }
})

test('runWithJobTtl with positive ttl resolves when action finishes first', async () => {
  jest.useFakeTimers()
  try {
    const result = await runWithJobTtl(10, async () => 'completed-early')
    expect(result).toEqual('completed-early')
    expect(jest.getTimerCount()).toEqual(1)
    jest.clearAllTimers()
  } finally {
    jest.clearAllTimers()
    jest.useRealTimers()
  }
})
