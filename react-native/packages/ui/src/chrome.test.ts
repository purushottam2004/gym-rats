import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { APPEARANCE_OPTIONS, chromeColors } from './chrome.ts'

describe('shared settings chrome', () => {
  it('keeps Echo’s appearance order', () => {
    assert.deepEqual(
      APPEARANCE_OPTIONS.map((option) => option.value),
      ['light', 'dark', 'system'],
    )
  })

  it('uses Echo’s accent selection fill', () => {
    assert.equal(chromeColors('light').rowSelected, '#fff7ed')
    assert.equal(chromeColors('light').accent, '#c2410c')
    assert.equal(chromeColors('dark').rowSelected, '#431407')
    assert.equal(chromeColors('dark').accent, '#fb923c')
    assert.equal(chromeColors('dark').accentText, '#fdba74')
  })
})
