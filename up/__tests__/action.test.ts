import {expect, jest, test} from '@jest/globals'
import {getBooleanInput, getInput} from '@actions/core'
import {getRunnerRegistrationUrl, parseParams} from '../src/action'

jest.mock('@actions/core')

const mockedGetInput = <jest.Mock<typeof getInput>>getInput
const mockedGetBooleanInput = <jest.Mock<typeof getBooleanInput>>getBooleanInput

beforeEach(() => {
  jest.clearAllMocks()
})

test('getRunnerRegistrationUrl uses repository web URL for github.com', () => {
  expect(
    getRunnerRegistrationUrl(
      'https://api.github.com',
      'veertuinc',
      'anka-actions'
    )
  ).toEqual('https://github.com/veertuinc/anka-actions')
})

test('getRunnerRegistrationUrl uses repository web URL for GitHub Enterprise', () => {
  expect(
    getRunnerRegistrationUrl(
      'https://github.example.com/api/v3',
      'my-org',
      'my-repo'
    )
  ).toEqual('https://github.example.com/my-org/my-repo')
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
    ghOwner: 'gh-owner',
    ghRepo: 'gh-repository',
    ghBaseUrl: 'https://api.github.com',
    ghPAT: 'gh-pat',
    templateId: 'template-id',
    templateRunnerDir: 'template-runner-dir',
    baseUrl: 'controller-url',
    rootToken: 'controller-root-token',
    pollDelay: 1,
    hardTimeout: 2,
    templateTag: 'template-tag',
    httpsAgentCa: 'controller-tls-ca',
    httpsAgentCert: 'controller-auth-cert',
    httpsAgentKey: 'controller-auth-cert-key',
    httpsAgentPassphrase: 'controller-auth-cert-passphrase',
    httpsAgentSkipCertVerify: true,
    vcpu: 3,
    vram: 4,
    group_id: 'group-id',
    node_id: 'node-id'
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

test('parse vcpu throws', async () => {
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
        return '0'
    }
  })
  expect(parseParams()).rejects.toThrow('vcpu must be positive integer')
})

test('parse vram throws', async () => {
  mockedGetInput.mockImplementation((name, attr) => {
    switch (name) {
      default:
        return ''
      case 'gh-base-url':
        return 'https://api.github.com'
      case 'controller-http-poll-delay':
        return '1'
      case 'job-ttl':
        return '2'
      case 'vram':
        return '0'
    }
  })
  expect(parseParams()).rejects.toThrow('vram must be positive integer')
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

function mockMinimalUpInputs(
  inputOverrides: Record<string, string> = {}
): void {
  const defaults: Record<string, string> = {
    'gh-owner': 'veertuinc',
    'gh-repository': 'veertuinc/anka-actions-wrapper',
    'gh-base-url': 'https://api.github.com',
    'gh-pat': 'ghp_test',
    'template-id': 'tmpl-uuid',
    'template-runner-dir': '/Users/anka/actions-runner',
    'controller-url': 'http://controller.local',
    'controller-http-poll-delay': '5',
    'job-ttl': '43200',
    ...inputOverrides
  }
  mockedGetBooleanInput.mockImplementation(() => false)
  mockedGetInput.mockImplementation((name: string) => defaults[name] ?? '')
}

test('accepts job-ttl of 0', async () => {
  mockMinimalUpInputs({'job-ttl': '0'})
  const params = await parseParams()
  expect(params.hardTimeout).toEqual(0)
})

test('strips gh-owner prefix from gh-repository', async () => {
  mockMinimalUpInputs({
    'gh-owner': 'veertuinc',
    'gh-repository': 'veertuinc/anka-actions-wrapper'
  })
  const params = await parseParams()
  expect(params.ghOwner).toEqual('veertuinc')
  expect(params.ghRepo).toEqual('anka-actions-wrapper')
})

test('leaves omitted optional inputs unset', async () => {
  mockMinimalUpInputs()
  const params = await parseParams()
  expect(params).not.toHaveProperty('templateTag')
  expect(params).not.toHaveProperty('httpsAgentCa')
  expect(params).not.toHaveProperty('httpsAgentCert')
  expect(params).not.toHaveProperty('httpsAgentKey')
  expect(params).not.toHaveProperty('httpsAgentPassphrase')
  expect(params).not.toHaveProperty('httpsAgentSkipCertVerify')
  expect(params).not.toHaveProperty('vcpu')
  expect(params).not.toHaveProperty('vram')
  expect(params).not.toHaveProperty('group_id')
  expect(params).not.toHaveProperty('node_id')
})
