import assert from 'node:assert/strict'
import { test } from 'node:test'

import { ESLint } from 'eslint'

const RULES = ['durein/no-comments', 'durein/no-emoji']
const checker = new ESLint()
const fixer = new ESLint({ fix: ({ ruleId }) => RULES.includes(ruleId) })

async function lint(code, filePath = 'x.tsx') {
  const [{ messages }] = await checker.lintText(code, { filePath })
  assert.deepEqual(
    messages.filter((m) => m.fatal),
    [],
    code,
  )
  return messages.filter((m) => RULES.includes(m.ruleId)).map((m) => `${m.ruleId}:${m.line}:${m.severity}`)
}

async function fix(code, filePath = 'x.tsx') {
  const [{ output }] = await fixer.lintText(code, { filePath })
  return output ?? code
}

test('금지한 주석을 모든 파일 종류에서 잡는다', async () => {
  for (const file of [
    'x.js',
    'x.mjs',
    'x.cjs',
    'x.ts',
    'x.mts',
    'x.cts',
    'x.tsx',
    'modules/a/x.ts',
    'packages/a/x.ts',
  ]) {
    assert.deepEqual(await lint('let a // 글\n/* 글\n글 */\n', file), [
      'durein/no-comments:1:2',
      'durein/no-comments:2:2',
    ])
  }
  for (const code of ['// eslint-disabled 글', '// eslint-disable', '// @vite-ignore', '// @ts-nocheck', '/** 글 */']) {
    assert.deepEqual(await lint(code), ['durein/no-comments:1:2'], code)
  }
})

test('지시 주석과 주석처럼 생긴 글자는 통과하고 지우지 않는다', async () => {
  for (const code of [
    '#!/usr/bin/env node\nlet a',
    '// eslint-disable-next-line no-var -- 이유\nvar a',
    'var a // eslint-disable-line no-var',
    '/* eslint-disable no-var */\nvar a\n/* eslint-enable no-var */',
    '// @ts-expect-error 이유\nlet a',
    'let a = <p>{/* @ts-expect-error 이유 */}</p>',
    '/// <reference types="node" />\nlet a',
    'import(/* @vite-ignore */ a)',
    "let a = 'https://a /* b */'",
    'let a = `// ${1} /* b */`',
    'let a = /^https?:\\/\\/[/*]/',
    'let a = <p title="// a">https://a /* b */</p>',
  ]) {
    assert.deepEqual(await lint(code), [], code)
    assert.equal(await fix(code), code)
  }
})

test('주석을 지워도 줄, 공백, 동작이 그대로다', async () => {
  for (const [code, expected] of [
    ['a()\n  // 글\nb()\n', 'a()\nb()\n'],
    ['// 글\r\na()\r\n', 'a()\r\n'],
    ['a()\n// 글', 'a()\n'],
    ['a() // 글\nb()\n', 'a()\nb()\n'],
    ['a() /* 글 */ // 글\nb()\n', 'a()\nb()\n'],
    ['  /* 글 */ a()\n', '  a()\n'],
    ['function f() { return /* 글\n글 */ 1 }', 'function f() { return\n1 }'],
    ['function f() { return /* 글 */ 1 }', 'function f() { return 1 }'],
    ['function f() { return/* 글 */1 }', 'function f() { return 1 }'],
    ['let a = b /*글*//*글\n*/ ++c', 'let a = b\n++c'],
    ['a +/* 글 */+b', 'a + +b'],
    ['f(/* 글 */ a, b /* 글 */)', 'f(a, b)'],
    ['f(/* 글 */ /* @vite-ignore */ a)', 'f(/* @vite-ignore */ a)'],
    ['#!/usr/bin/env node\n// 글\na()\n', '#!/usr/bin/env node\na()\n'],
    ['let a = <p>\n  {/* 글 */}\n  <b />\n</p>', 'let a = <p>\n  <b />\n</p>'],
    ['let a = <p>\n  {\n    // 글\n    /* 글 */\n  }\n</p>', 'let a = <p>\n</p>'],
    ['let a = <p>a {/* 글 */} b</p>', 'let a = <p>a  b</p>'],
    ['let a = <p>\n  a\n  {/* 글 */}\n  b\n</p>', "let a = <p>\n  a\n  {''}\n  b\n</p>"],
    ['let a = <p>\n  <b /> {/* 글 */}\n  <i />\n</p>', "let a = <p>\n  <b />{' '}\n  <i />\n</p>"],
    ['let a = <p /* 글 */ id="a" />', 'let a = <p id="a" />'],
    ['let a = <p>{/* 글 */ b}</p>', 'let a = <p>{ b}</p>'],
  ]) {
    const fixed = await fix(code)
    assert.equal(fixed, expected)
    assert.equal(await fix(fixed), fixed)
    assert.deepEqual(await lint(fixed), [])
  }
})

test('파서가 닫는 태그까지 주석으로 읽으면 고치지 않고 알린다', async () => {
  for (const code of ['let a = <p>a<//* 글 */p>', 'let a = <p>a<//* 글 *//* 글\n*/p>']) {
    assert.deepEqual(await lint(code), ['durein/no-comments:1:2'])
    assert.equal(await fix(code), code)
  }
})

test('이모지로 보이는 글자만 잡고 고치지 않는다', async () => {
  for (const emoji of [
    '\u{1F600}',
    '\u2705',
    '\u2B50',
    '\u2764\uFE0F',
    '1\uFE0F\u20E3',
    '\u{1F1F0}\u{1F1F7}',
    '\u{1F469}\u200D\u{1F4BB}',
  ]) {
    for (const code of [
      `let a = '${emoji}'`,
      `let a = \`${emoji}\``,
      `let a = <p title="${emoji}" />`,
      `let a = <p>${emoji}</p>`,
    ]) {
      assert.deepEqual(await lint(code), ['durein/no-emoji:1:2'], code)
      assert.equal(await fix(code), code)
    }
    const allowed = `// eslint-disable-next-line durein/no-emoji\nlet a = '${emoji}'`
    assert.deepEqual(await lint(allowed), [])
    assert.equal(await fix(allowed), allowed)
  }
  assert.deepEqual(await lint("let a = '0123456789#*©®™→←↔✓✔✕·•※★☆○●■▶❤☎ 한글 \u231A\uFE0E'"), [])
})
