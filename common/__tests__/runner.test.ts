import * as http from 'http'
import * as net from 'net'
import {expect, test} from '@jest/globals'
import {Runner} from '../src/runner'

interface CapturedRequest {
  method?: string
  url?: string
  authorization?: string | string[]
}

type ServerResponseSpec =
  | string
  | ((
      requestIndex: number,
      req: http.IncomingMessage
    ) => {statusCode?: number; body: string})

// Spins up a throwaway HTTP server that replies with `responseSpec`
// (and default `statusCode`), captures incoming requests for later
// assertions, runs `fn` against a Runner pointed at it, and always closes the
// server afterwards. Assertions are done in `fn` (after the response is sent)
// so a mismatch never leaves the socket hanging.
function withServer<T>(
  responseSpec: ServerResponseSpec,
  statusCode: number,
  fn: (
    runner: Runner,
    captured: CapturedRequest,
    requests: CapturedRequest[]
  ) => Promise<T>
): Promise<T> {
  const captured: CapturedRequest = {}
  const requests: CapturedRequest[] = []
  return new Promise<T>((resolve, reject) => {
    const server = http.createServer((req, res) => {
      const entry: CapturedRequest = {
        method: req.method,
        url: req.url,
        authorization: req.headers.authorization
      }
      captured.method = entry.method
      captured.url = entry.url
      captured.authorization = entry.authorization
      const requestIndex = requests.length
      requests.push(entry)

      const resolved =
        typeof responseSpec === 'function'
          ? responseSpec(requestIndex, req)
          : {statusCode, body: responseSpec}
      res.statusCode = resolved.statusCode ?? statusCode
      res.setHeader('Content-Type', 'application/json')
      // Disable keep-alive so the client never reuses a pooled socket from a
      // previous (now-closed) server instance on the same port.
      res.setHeader('Connection', 'close')
      res.end(resolved.body)
    })
    server.listen(0, '127.0.0.1', () => {
      const address = server.address() as net.AddressInfo
      const runner = new Runner(
        'pat',
        `http://127.0.0.1:${address.port}`,
        'owner',
        'repo'
      )
      fn(runner, captured, requests)
        .then(result => {
          server.close()
          resolve(result)
        })
        .catch(reason => {
          server.close()
          reject(reason)
        })
    })
  })
}

test('create token reports full HTTP details on failure', async () => {
  await withServer(
    JSON.stringify({
      message: 'Resource not accessible by integration'
    }),
    403,
    async runner => {
      let message = ''
      try {
        await runner.createToken()
      } catch (error) {
        message = (error as Error).message
      }

      expect(message).toContain('HTTP request failed:')
      expect(message).toMatch(/"status": 403/)
      expect(message).toContain('Resource not accessible by integration')
      expect(message).toContain('"Authorization": "[REDACTED]"')
    }
  )
})

test('create token', async () => {
  await withServer(
    JSON.stringify({
      token: 'token',
      expires_at: '2020-01-29T12:13:35.123-08:00'
    }),
    201,
    async (runner, captured) => {
      expect(await runner.createToken()).toEqual('token')
      expect(captured.method).toEqual('POST')
      expect(captured.url).toEqual(
        '/repos/owner/repo/actions/runners/registration-token'
      )
      expect(captured.authorization).toEqual('token pat')
    }
  )
})

test('get runner by name', async () => {
  await withServer(
    JSON.stringify({
      total_count: 2,
      runners: [
        {id: 23, name: 'linux_runner'},
        {id: 24, name: 'mac_runner'}
      ]
    }),
    200,
    async (runner, captured) => {
      expect(await runner.getRunnerByName('linux_runner')).toEqual(23)
      expect(captured.method).toEqual('GET')
      expect(captured.url).toEqual(
        '/repos/owner/repo/actions/runners?per_page=100&page=1'
      )
    }
  )
})

test('get runner by name returns null when not found', async () => {
  await withServer(
    JSON.stringify({total_count: 1, runners: [{id: 24, name: 'mac_runner'}]}),
    200,
    async runner =>
      expect(await runner.getRunnerByName('linux_runner')).toBeNull()
  )
})

test('get runner by name paginates past page 1', async () => {
  const firstPageRunners = Array.from({length: 100}, (_, index) => ({
    id: index + 1,
    name: `other_runner_${index + 1}`
  }))
  const secondPageRunners = [
    {id: 101, name: 'other_runner_101'},
    {id: 102, name: 'target_runner'}
  ]

  await withServer(
    requestIndex => ({
      body: JSON.stringify({
        total_count: 102,
        runners: requestIndex === 0 ? firstPageRunners : secondPageRunners
      })
    }),
    200,
    async (runner, _captured, requests) => {
      expect(await runner.getRunnerByName('target_runner')).toEqual(102)
      expect(requests).toHaveLength(2)
      expect(requests[0].url).toEqual(
        '/repos/owner/repo/actions/runners?per_page=100&page=1'
      )
      expect(requests[1].url).toEqual(
        '/repos/owner/repo/actions/runners?per_page=100&page=2'
      )
    }
  )
})

test('delete', async () => {
  await withServer('', 204, async (runner, captured) => {
    expect(await runner.delete(7)).toBeUndefined()
    expect(captured.method).toEqual('DELETE')
    expect(captured.url).toEqual('/repos/owner/repo/actions/runners/7')
  })
})
