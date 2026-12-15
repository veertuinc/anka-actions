export class HardTimeoutError extends Error {}

export const sleep = async (waitTimeInMs: number): Promise<void> =>
  new Promise(resolve => setTimeout(resolve, waitTimeInMs))

export const timeout = async (ms: number, message: string): Promise<never> =>
  new Promise((_, reject) => {
    const id = setTimeout(() => {
      reject(new HardTimeoutError(message))
    }, ms)
    // let timer to not block Nodejs process to exit naturally
    id.unref()
  })

export async function runWithJobTtl<T>(
  hardTimeoutSec: number,
  action: () => Promise<T>
): Promise<T> {
  if (hardTimeoutSec > 0) {
    return Promise.race([
      timeout(hardTimeoutSec * 1000, 'job-ttl exceeded'),
      action()
    ])
  }
  return action()
}
