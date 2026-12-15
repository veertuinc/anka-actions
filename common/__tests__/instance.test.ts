import * as crypto from 'crypto'
import * as http from 'http'
import * as https from 'https'
import * as net from 'net'
import * as fs from 'fs'
import {StartVMRequest, VM, vmClientConfig} from '../src/instance'
import {expect, test} from '@jest/globals'

test('starts VM successfully', async () => {
  const body: StartVMRequest = {
    vmid: 'templateid'
  }

  const server = http.createServer(function (req, res) {
    const chunks: Array<Uint8Array> = []
    req.on('data', chunk => {
      chunks.push(chunk)
    })
    req.on('end', () => {
      const data = Buffer.concat(chunks)
      expect(req.method).toEqual('POST')
      expect(req.url).toEqual(`/api/v1/vm`)
      expect(data.toString()).toEqual('{"vmid":"templateid"}')
    })

    res.setHeader('Content-Type', 'application/json')
    res.setHeader('Connection', 'close')
    res.end(Buffer.from(fs.readFileSync('__tests__/fixtures/start-vm-ok.json')))
  })

  return new Promise((resolve, reject) => {
    server.listen(4444, () => {
      const vm = new VM('http://127.0.0.1:4444')
      expect(
        vm.start(
          crypto.randomUUID(),
          'veertu/anka-actions-common',
          'ABC123',
          '/Users/anka/actions-runner',
          body
        )
      )
        .resolves.toBeTruthy()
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
})

test('fails to start VM', async () => {
  const body: StartVMRequest = {
    vmid: 'templateid'
  }

  const server = http.createServer(function (req, res) {
    const chunks: Array<Uint8Array> = []
    req.on('data', chunk => {
      chunks.push(chunk)
    })
    req.on('end', () => {
      const data = Buffer.concat(chunks)
      expect(req.method).toEqual('POST')
      expect(req.url).toEqual(`/api/v1/vm`)
      expect(data.toString()).toEqual('{"vmid":"templateid"}')
    })

    res.setHeader('Content-Type', 'application/json')
    res.setHeader('Connection', 'close')
    res.end(
      Buffer.from(fs.readFileSync('__tests__/fixtures/start-vm-error.json'))
    )
  })

  return new Promise((resolve, reject) => {
    server.listen(4444, () => {
      const vm = new VM('http://127.0.0.1:4444')
      expect(
        vm.start(
          crypto.randomUUID(),
          'veertu/anka-actions-common',
          'ABC123',
          '/Users/anka/actions-runner',
          body
        )
      )
        .rejects.toThrow(new Error('API response status:FAIL'))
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
})

test('get VM state successful', async () => {
  const server = http.createServer(function (req, res) {
    const chunks: Array<Uint8Array> = []
    req.on('data', chunk => {
      chunks.push(chunk)
    })
    req.on('end', () => {
      const data = Buffer.concat(chunks)
      expect(req.method).toEqual('GET')
      expect(req.url).toEqual(`/api/v1/vm?id=vmid`)
    })

    res.setHeader('Content-Type', 'application/json')
    res.setHeader('Connection', 'close')
    res.end(
      Buffer.from(
        fs.readFileSync(
          '__tests__/fixtures/list-vm-single-state-scheduling.json'
        )
      )
    )
  })

  return new Promise((resolve, reject) => {
    server.listen(4444, () => {
      const vm = new VM('http://127.0.0.1:4444')
      expect(vm.getState('vmid'))
        .resolves.toEqual({instanceState: 'Scheduling', progress: 0})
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
})

test('get VM state pulling includes progress', async () => {
  const server = http.createServer(function (req, res) {
    const chunks: Array<Uint8Array> = []
    req.on('data', chunk => {
      chunks.push(chunk)
    })
    req.on('end', () => {
      expect(req.method).toEqual('GET')
      expect(req.url).toEqual(`/api/v1/vm?id=vmid`)
    })

    res.setHeader('Content-Type', 'application/json')
    res.setHeader('Connection', 'close')
    res.end(
      Buffer.from(
        fs.readFileSync('__tests__/fixtures/list-vm-single-state-pulling.json')
      )
    )
  })

  return new Promise((resolve, reject) => {
    server.listen(4444, () => {
      const vm = new VM('http://127.0.0.1:4444')
      expect(vm.getState('vmid'))
        .resolves.toEqual({instanceState: 'Pulling', progress: 0.42})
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
})

test('get VM state terminated fails', async () => {
  const server = http.createServer(function (req, res) {
    res.setHeader('Content-Type', 'application/json')
    res.setHeader('Connection', 'close')
    res.end(
      Buffer.from(
        fs.readFileSync(
          '__tests__/fixtures/list-vm-single-state-terminated.json'
        )
      )
    )
  })

  return new Promise((resolve, reject) => {
    server.listen(4444, () => {
      const vm = new VM('http://127.0.0.1:4444')
      expect(vm.getState('vmid'))
        .rejects.toThrow(
          new Error(
            'VM failed to start: instance entered Terminated state: instance terminated by controller'
          )
        )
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
})

test('get VM state error', async () => {
  const server = http.createServer(function (req, res) {
    const chunks: Array<Uint8Array> = []
    req.on('data', chunk => {
      chunks.push(chunk)
    })
    req.on('end', () => {
      const data = Buffer.concat(chunks)
      expect(req.method).toEqual('GET')
      expect(req.url).toEqual(`/api/v1/vm?id=vmid`)
    })

    res.setHeader('Content-Type', 'application/json')
    res.setHeader('Connection', 'close')
    res.end(
      Buffer.from(
        fs.readFileSync(
          '__tests__/fixtures/list-vm-single-startup-script-error.json'
        )
      )
    )
  })

  return new Promise((resolve, reject) => {
    server.listen(4444, () => {
      const vm = new VM('http://127.0.0.1:4444')
      expect(vm.getState('vmid'))
        .rejects.toThrow(
          new Error(
            `VM failed to start: startup script exit code 127: sh: line 1: asdadfasdflakdsmnflaksdnfaklsdnf!@#$: command not found`
          )
        )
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
})

test('get instance id', async () => {
  const server = http.createServer(function (req, res) {
    const chunks: Array<Uint8Array> = []
    req.on('data', chunk => {
      chunks.push(chunk)
    })
    req.on('end', () => {
      const data = Buffer.concat(chunks)
      expect(req.method).toEqual('GET')
      expect(req.url).toEqual(`/api/v1/vm`)
    })

    res.setHeader('Content-Type', 'application/json')
    res.setHeader('Connection', 'close')
    res.end(
      Buffer.from(fs.readFileSync('__tests__/fixtures/list-vm-multiple.json'))
    )
  })

  return new Promise((resolve, reject) => {
    server.listen(4444, () => {
      const vm = new VM('http://127.0.0.1:4444')
      expect(vm.getInstanceId('0651d321-bf5a-4d8f-b926-1c2cf27744d5'))
        .resolves.toEqual('cd1937fd-68e7-4d5b-6b75-5ac3260b40f7')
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
})

test('terminate instance', async () => {
  const server = http.createServer(function (req, res) {
    const chunks: Array<Uint8Array> = []
    req.on('data', chunk => {
      chunks.push(chunk)
    })
    req.on('end', () => {
      const data = Buffer.concat(chunks)
      expect(req.method).toEqual('DELETE')
      expect(req.url).toEqual(`/api/v1/vm`)
      expect(JSON.parse(data.toString()).id).toEqual(
        `0651d321-bf5a-4d8f-b926-1c2cf27744d5`
      )
    })

    res.setHeader('Content-Type', 'application/json')
    res.setHeader('Connection', 'close')
    res.end(
      Buffer.from(fs.readFileSync('__tests__/fixtures/terminate-vm.json'))
    )
  })

  return new Promise((resolve, reject) => {
    server.listen(4444, () => {
      const vm = new VM('http://127.0.0.1:4444')
      expect(vm.terminate('0651d321-bf5a-4d8f-b926-1c2cf27744d5'))
        .resolves.toBeUndefined()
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
})

test('vmClientConfig omits auth and httpsAgent by default', () => {
  const config = vmClientConfig('http://controller.local')
  expect(config).toEqual({baseURL: 'http://controller.local'})
  expect(config.auth).toBeUndefined()
  expect(config.httpsAgent).toBeUndefined()
})

test('vmClientConfig maps root token and TLS options onto axios config', () => {
  const config = vmClientConfig(
    'https://controller.local',
    'root-secret',
    'ca-pem',
    'client-cert-pem',
    'client-key-pem',
    'cert-passphrase',
    true
  )

  expect(config.baseURL).toEqual('https://controller.local')
  expect(config.auth).toEqual({
    username: '',
    password: 'root-secret'
  })
  expect(config.httpsAgent).toBeInstanceOf(https.Agent)
  const agent = config.httpsAgent as https.Agent
  expect(agent.options.ca).toEqual('ca-pem')
  expect(agent.options.cert).toEqual('client-cert-pem')
  expect(agent.options.key).toEqual('client-key-pem')
  expect(agent.options.passphrase).toEqual('cert-passphrase')
  expect(agent.options.rejectUnauthorized).toBe(false)
})

test('sends root token as HTTP basic auth header', async () => {
  let receivedAuthorization: string | string[] | undefined

  await new Promise<void>((resolve, reject) => {
    const server = http.createServer((req, res) => {
      receivedAuthorization = req.headers.authorization
      res.setHeader('Content-Type', 'application/json')
      res.setHeader('Connection', 'close')
      res.end(fs.readFileSync('__tests__/fixtures/start-vm-ok.json'))
    })

    server.listen(0, '127.0.0.1', () => {
      const address = server.address() as net.AddressInfo
      const vm = new VM(`http://127.0.0.1:${address.port}`, 'root-secret')
      vm.start(
        crypto.randomUUID(),
        'https://github.com/veertuinc/anka-actions',
        'runner-token',
        '/Users/anka/actions-runner',
        {vmid: 'templateid'}
      )
        .then(() => {
          server.close()
          resolve()
        })
        .catch(err => {
          server.close()
          reject(err)
        })
    })
  })

  expect(receivedAuthorization).toEqual(
    `Basic ${Buffer.from(':root-secret').toString('base64')}`
  )
})
