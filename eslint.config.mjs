import { isAbsolute, relative, resolve } from 'node:path'

import js from '@eslint/js'
import reactHooks from 'eslint-plugin-react-hooks'
import { defineConfig, globalIgnores } from 'eslint/config'
import globals from 'globals'
import tseslint from 'typescript-eslint'

import { noComments, noEmoji } from './eslint.rules.mjs'

const MODULES = resolve(import.meta.dirname, 'modules')

const ownFilesOnly = {
  create(context) {
    const [id] = relative(MODULES, context.filename).split('/')
    function check(node) {
      const source = node.source?.value
      if (typeof source !== 'string' || !source.startsWith('.')) return
      const path = relative(resolve(MODULES, id), resolve(context.filename, '..', source))
      if (path.startsWith('..') || isAbsolute(path)) {
        context.report({ node, message: '메뉴는 자기 폴더 밖의 파일을 상대 경로로 가져오지 않는다.' })
      }
    }
    return {
      ImportDeclaration: check,
      ImportExpression: check,
      ExportNamedDeclaration: check,
      ExportAllDeclaration: check,
    }
  },
}

export default defineConfig([
  globalIgnores([
    '**/.output/**',
    '**/.vercel/**',
    '**/dist/**',
    '**/.nitro/**',
    '**/.tanstack/**',
    'apps/web/src/app/route-tree.gen.ts',
    'seed-private/**',
    'test-results/**',
  ]),
  js.configs.recommended,
  ...tseslint.configs.recommended,
  reactHooks.configs.flat['recommended-latest'],
  {
    languageOptions: { globals: { ...globals.browser, ...globals.node } },
    plugins: {
      durein: { rules: { 'no-comments': noComments, 'no-emoji': noEmoji, 'own-files-only': ownFilesOnly } },
    },
    rules: {
      'durein/no-comments': 'error',
      'durein/no-emoji': 'error',
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
    },
  },
  {
    files: ['packages/**'],
    rules: {
      'no-restricted-imports': ['error', { patterns: ['@/*', '@durein/web*', '**/apps/**'] }],
    },
  },
  {
    files: ['modules/**'],
    rules: {
      'durein/own-files-only': 'error',
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['@/*', '@durein/web*', '@durein/module-*'],
              message: '메뉴는 앱이나 다른 메뉴를 가져오지 않는다.',
            },
            {
              group: ['@supabase/*', '@durein/platform/supabase/*', '@durein/platform/viewer.server'],
              message: 'DB는 @durein/platform/module.server의 guardModule과 requireModule로만 연결한다.',
            },
            { group: ['*.css', '!*.module.css'], message: '전역 CSS 대신 Tailwind나 CSS Modules를 쓴다.' },
          ],
        },
      ],
      'no-restricted-syntax': [
        'error',
        {
          selector: "MemberExpression[object.name='process'][property.name='env']",
          message: '메뉴는 환경 변수를 직접 읽지 않는다.',
        },
        {
          selector: "MemberExpression[object.type='MetaProperty'][property.name='env']",
          message: '메뉴는 환경 변수를 직접 읽지 않는다.',
        },
      ],
    },
  },
  {
    files: ['modules/*/module.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              regex: '^(?!@durein/platform/module$|lucide-react$)',
              message: 'module.ts는 모든 화면에 실리므로 @durein/platform/module과 lucide-react만 가져온다.',
            },
          ],
        },
      ],
    },
  },
])
