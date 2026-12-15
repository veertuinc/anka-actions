import {expect, jest, test} from '@jest/globals'
import {getBooleanInput, getInput} from '@actions/core'
import {parseParams} from '../src/action'

jest.mock('@actions/core')

const mockedGetInput = <jest.Mock<typeof getInput>>getInput
const mockedGetBooleanInput = <jest.Mock<typeof getBooleanInput>>getBooleanInput

beforeEach(() => {
  jest.clearAllMocks()
})

test('parse all parameters', async () => {
  mockedGetBooleanInput.mockImplementation((name: string, attr) => {
    switch (name) {
      default:
        return false
      case 'controller-https-skip-cert-verify':
        return true
    }
  })

  mockedGetInput.mockImplementation((name, attr) => {
    switch (name) {
      default:
        return name
      case 'gh-base-url':
        return 'https://api.github.com'
      case 'controller-http-poll-delay':
        return '1'
      case 'job-ttl':
        return '2'
      case 'vcpu':
        return '3'
      case 'vram':
        return '4'
    }
  })
  const params = await parseParams()
  expect(params).toEqual({
    actionId: 'action-id',
    ghOwner: 'gh-owner',
    ghRepo: 'gh-repository',
    ghBaseUrl: 'https://api.github.com',
    ghPAT: 'gh-pat',
    baseUrl: 'controller-url',
    rootToken: 'controller-root-token',
    pollDelay: 1,
    hardTimeout: 2,
    httpsAgentCa: 'controller-tls-ca',
    httpsAgentCert: 'controller-auth-cert',
    httpsAgentKey: 'controller-auth-cert-key',
    httpsAgentPassphrase: 'controller-auth-cert-passphrase',
    httpsAgentSkipCertVerify: true
  })
})

test('parse pollDelay throws', async () => {
  mockedGetInput.mockImplementation((name, attr) => {
    switch (name) {
      default:
        return name
      case 'gh-base-url':
        return 'https://api.github.com'
      case 'job-ttl':
        return '2'
    }
  })
  expect(parseParams()).rejects.toThrow(
    'controller-http-poll-delay must be positive integer'
  )
})

test('parse hardTimeout throws', async () => {
  mockedGetInput.mockImplementation((name, attr) => {
    switch (name) {
      default:
        return name
      case 'gh-base-url':
        return 'https://api.github.com'
      case 'controller-http-poll-delay':
        return '1'
    }
  })
  expect(parseParams()).rejects.toThrow(
    'job-ttl must be greater then or equal to 0'
  )
})

test('parse gh-base-url throws', async () => {
  mockedGetInput.mockImplementation((name, attr) => {
    switch (name) {
      default:
        return name
      case 'gh-base-url':
        return 'https://fake-url.com'
      case 'controller-http-poll-delay':
        return '1'
      case 'job-ttl':
        return '2'
      case 'vram':
        return '0'
    }
  })
  expect(parseParams()).rejects.toThrow('gh-base-urls must include /api/v3')
})

function mockMinimalDownInputs(
  inputOverrides: Record<string, string> = {}
): void {
  const defaults: Record<string, string> = {
    'gh-owner': 'veertuinc',
    'gh-repository': 'veertuinc/anka-actions-wrapper',
    'gh-base-url': 'https://api.github.com',
    'gh-pat': 'ghp_test',
    'action-id': 'action-uuid-1',
    'controller-url': 'http://controller.local',
    'controller-http-poll-delay': '5',
    'job-ttl': '300',
    ...inputOverrides
  }
  mockedGetBooleanInput.mockImplementation(() => false)
  mockedGetInput.mockImplementation((name: string) => defaults[name] ?? '')
}

test('accepts job-ttl of 0', async () => {
  mockMinimalDownInputs({'job-ttl': '0'})
  const params = await parseParams()
  expect(params.hardTimeout).toEqual(0)
})

test('strips gh-owner prefix from gh-repository', async () => {
  mockMinimalDownInputs({
    'gh-owner': 'veertuinc',
    'gh-repository': 'veertuinc/anka-actions-wrapper'
  })
  const params = await parseParams()
  expect(params.ghOwner).toEqual('veertuinc')
  expect(params.ghRepo).toEqual('anka-actions-wrapper')
})

test('leaves omitted optional cert inputs unset', async () => {
  mockMinimalDownInputs()
  const params = await parseParams()
  expect(params).not.toHaveProperty('httpsAgentCa')
  expect(params).not.toHaveProperty('httpsAgentCert')
  expect(params).not.toHaveProperty('httpsAgentKey')
  expect(params).not.toHaveProperty('httpsAgentPassphrase')
  expect(params).not.toHaveProperty('httpsAgentSkipCertVerify')
})
