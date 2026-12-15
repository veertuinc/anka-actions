import github from 'eslint-plugin-github'
import tsParser from '@typescript-eslint/parser'
import tsPlugin from '@typescript-eslint/eslint-plugin'
import jestPlugin from 'eslint-plugin-jest'
import globals from 'globals'

const parser = tsParser.default ?? tsParser
const typescriptPlugin = tsPlugin.default ?? tsPlugin

function asFlatGlobals(source) {
  return Object.fromEntries(
    Object.entries(source).map(([name, value]) => {
      if (value === true || value === 'writable' || value === 'writeable') {
        return [name, 'writable']
      }
      if (value === false || value === 'readonly' || value === 'readable') {
        return [name, 'readonly']
      }
      return [name, value]
    })
  )
}

const typescriptRules = {
  'i18n-text/no-en': 'off',
  'eslint-comments/no-use': 'off',
  'import/namespace': 'warn',
  'import/no-namespace': 'off',
  'no-unused-vars': 'off',
  '@typescript-eslint/no-unused-vars': 'error',
  '@typescript-eslint/explicit-member-accessibility': [
    'error',
    {accessibility: 'no-public'}
  ],
  '@typescript-eslint/no-require-imports': 'error',
  '@typescript-eslint/array-type': 'error',
  '@typescript-eslint/await-thenable': 'error',
  '@typescript-eslint/ban-ts-comment': 'error',
  camelcase: 'off',
  '@typescript-eslint/consistent-type-assertions': 'error',
  '@typescript-eslint/explicit-function-return-type': [
    'error',
    {allowExpressions: true}
  ],
  '@typescript-eslint/func-call-spacing': ['error', 'never'],
  '@typescript-eslint/no-array-constructor': 'error',
  '@typescript-eslint/no-empty-interface': 'error',
  '@typescript-eslint/no-explicit-any': 'warn',
  '@typescript-eslint/no-extraneous-class': 'error',
  '@typescript-eslint/no-for-in-array': 'error',
  '@typescript-eslint/no-inferrable-types': 'error',
  '@typescript-eslint/no-misused-new': 'error',
  '@typescript-eslint/no-namespace': 'error',
  '@typescript-eslint/no-non-null-assertion': 'warn',
  '@typescript-eslint/no-unnecessary-qualifier': 'error',
  '@typescript-eslint/no-unnecessary-type-assertion': 'error',
  '@typescript-eslint/no-useless-constructor': 'error',
  '@typescript-eslint/no-var-requires': 'error',
  '@typescript-eslint/prefer-for-of': 'warn',
  '@typescript-eslint/prefer-function-type': 'warn',
  '@typescript-eslint/prefer-includes': 'error',
  '@typescript-eslint/prefer-string-starts-ends-with': 'error',
  '@typescript-eslint/promise-function-async': 'error',
  '@typescript-eslint/require-array-sort-compare': 'error',
  '@typescript-eslint/restrict-plus-operands': 'error',
  semi: 'off',
  '@typescript-eslint/semi': ['error', 'never'],
  '@typescript-eslint/type-annotation-spacing': 'error',
  '@typescript-eslint/unbound-method': 'error'
}

export default [
  {
    ignores: [
      '**/lib/**',
      '**/dist/**',
      '**/node_modules/**',
      '**/jest.config.js'
    ]
  },
  github.getFlatConfigs().recommended,
  {
    files: ['**/*.ts'],
    languageOptions: {
      ecmaVersion: 9,
      sourceType: 'module',
      parser,
      parserOptions: {
        project: [
          './common/tsconfig.json',
          './up/tsconfig.json',
          './down/tsconfig.json'
        ],
        tsconfigRootDir: import.meta.dirname
      },
      globals: {
        ...asFlatGlobals(globals.node),
        ...asFlatGlobals(jestPlugin.environments.globals.globals),
        NodeJS: 'writable'
      }
    },
    plugins: {
      '@typescript-eslint': typescriptPlugin
    },
    rules: typescriptRules
  }
]
