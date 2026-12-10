import { describe, expect, it } from 'vitest'
import { escapeCsvCell, escapeHtml } from '../sanitize'

describe('escapeHtml', () => {
  it('escapes HTML special characters to prevent XSS', () => {
    expect(escapeHtml(`<img src=x onerror="alert('xss')"> & test`)).toBe(
      '&lt;img src=x onerror=&quot;alert(&#39;xss&#39;)&quot;&gt; &amp; test',
    )
  })

  it('returns empty string for empty input', () => {
    expect(escapeHtml('')).toBe('')
  })
})

describe('escapeCsvCell', () => {
  it('escapes double quotes and wraps with quotes', () => {
    expect(escapeCsvCell('hello "world"')).toBe('"hello ""world"""')
  })

  it('neutralizes formula injection prefixes', () => {
    expect(escapeCsvCell('=SUM(A1:A2)')).toBe('"\'=SUM(A1:A2)"')
    expect(escapeCsvCell('+cmd|calc')).toBe('"\'+cmd|calc"')
    expect(escapeCsvCell('-1+1')).toBe('"\'-1+1"')
    expect(escapeCsvCell('@SUM(1,2)')).toBe('"\'@SUM(1,2)"')
    expect(escapeCsvCell('\tcmd')).toBe('"\'\tcmd"')
  })

  it('handles nullish and numeric values', () => {
    expect(escapeCsvCell(null)).toBe('""')
    expect(escapeCsvCell(undefined)).toBe('""')
    expect(escapeCsvCell(1234)).toBe('"1234"')
  })
})
