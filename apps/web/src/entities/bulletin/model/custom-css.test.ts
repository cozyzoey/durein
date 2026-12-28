import { describe, expect, it } from 'vitest'

import { clearCssRules, cssRuleError, customCssText, setCssRule } from './custom-css'

describe('custom css', () => {
  it('scopes rules to the block and the panel', () => {
    const rules = setCssRule(undefined, 'b1', '[data-part="order-row"]', [
      { property: 'border-bottom', value: '0.2mm solid #000' },
    ])
    expect(customCssText(rules, ['b1'], '.p')).toBe(
      '.p [data-block="b1"] [data-part="order-row"] { border-bottom: 0.2mm solid #000; }',
    )
    expect(customCssText(rules, ['b2'], '.p')).toBe('')
  })

  it('merges, deletes and clears properties', () => {
    let rules = setCssRule(undefined, 'all', '', [{ property: 'color', value: 'red' }])
    rules = setCssRule(rules, 'all', '', [
      { property: 'font-family', value: 'serif' },
      { property: 'color', value: null },
    ])
    expect(rules).toEqual([{ target: 'all', selector: '', props: { 'font-family': 'serif' } }])
    expect(setCssRule(rules, 'all', '', [{ property: 'font-family', value: null }])).toEqual([])
    expect(clearCssRules(rules, 'all', null)).toEqual([])
  })

  it('rejects anything that could leave the sheet or load a resource', () => {
    expect(cssRuleError({ target: 'b1', selector: 'p, body', props: {} })).not.toBeNull()
    expect(cssRuleError({ target: 'b1', selector: '', props: { background: 'url(https://x)' } })).not.toBeNull()
    expect(cssRuleError({ target: 'b1', selector: '', props: { color: 'red} body{color:red' } })).not.toBeNull()
    expect(cssRuleError({ target: 'b1', selector: '', props: { color: '@import x' } })).not.toBeNull()
    expect(cssRuleError({ target: 'a"]', selector: '', props: {} })).not.toBeNull()
    expect(cssRuleError({ target: 'b1', selector: 'tr:not(:last-child) td', props: { color: '#333' } })).toBeNull()
  })
})
