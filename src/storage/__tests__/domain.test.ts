import { describe, expect, it } from 'vitest'
import {
  cleanDomain,
  isBlacklisted,
  isTrackableUrl,
  normalizeDomain,
  validateVisitRecord,
} from '../db'

describe('cleanDomain & normalizeDomain', () => {
  it('strips www. and lowercases hostnames', () => {
    expect(cleanDomain('WWW.GitHub.COM')).toBe('github.com')
    expect(cleanDomain('  docs.google.com  ')).toBe('docs.google.com')
  })

  it('merges subdomains only when enabled and respects multi-part TLDs and IPs', () => {
    expect(normalizeDomain('blog.github.com', false)).toBe('blog.github.com')
    expect(normalizeDomain('blog.github.com', true)).toBe('github.com')
    expect(normalizeDomain('a.b.c.com.cn', true)).toBe('c.com.cn')
    expect(normalizeDomain('docs.bbc.co.uk', true)).toBe('bbc.co.uk')
    expect(normalizeDomain('127.0.0.1', true)).toBe('127.0.0.1')
    expect(normalizeDomain('localhost', true)).toBe('localhost')
  })
})

describe('isTrackableUrl', () => {
  it('allows web URLs and rejects browser internal / unsafe protocols', () => {
    expect(isTrackableUrl('https://github.com/LZ7TOP/InsightTrack')).toBe(true)
    expect(isTrackableUrl('http://localhost:5173')).toBe(true)
    expect(isTrackableUrl('chrome://extensions/')).toBe(false)
    expect(isTrackableUrl('edge://settings')).toBe(false)
    expect(isTrackableUrl('file:///Users/test/a.html')).toBe(false)
    expect(isTrackableUrl('javascript:void(0)')).toBe(false)
    expect(isTrackableUrl('')).toBe(false)
  })
})

describe('isBlacklisted', () => {
  it('matches exact domains, subdomains, and wildcard rules', () => {
    const list = ['localhost', 'github.com', '*.local']
    expect(isBlacklisted('localhost', list)).toBe(true)
    expect(isBlacklisted('github.com', list)).toBe(true)
    expect(isBlacklisted('gist.github.com', list)).toBe(true)
    expect(isBlacklisted('my-app.local', list)).toBe(true)
    expect(isBlacklisted('example.com', list)).toBe(false)
  })
})

describe('validateVisitRecord', () => {
  it('accepts valid records and normalizes domain and activeTimeMs upper bound', () => {
    const valid = validateVisitRecord({
      domain: 'www.example.com',
      url: 'https://www.example.com/page',
      title: 'Example',
      date: '2026-07-29',
      hour: 14,
      openTimeMs: 10000,
      activeTimeMs: 12000,
      timestamp: 1785333600000,
    })
    expect(valid).toEqual({
      domain: 'example.com',
      url: 'https://www.example.com/page',
      title: 'Example',
      date: '2026-07-29',
      hour: 14,
      openTimeMs: 10000,
      activeTimeMs: 10000,
      timestamp: 1785333600000,
    })
  })

  it('rejects malformed records', () => {
    expect(validateVisitRecord(null)).toBeNull()
    expect(validateVisitRecord([])).toBeNull()
    expect(
      validateVisitRecord({
        domain: 'example.com',
        url: 'chrome://settings',
        date: '2026-07-29',
        hour: 10,
        openTimeMs: 1000,
        activeTimeMs: 500,
        timestamp: 123,
      }),
    ).toBeNull()
    expect(
      validateVisitRecord({
        domain: 'example.com',
        url: 'https://example.com',
        date: '2026/07/29',
        hour: 25,
        openTimeMs: -1,
        activeTimeMs: 0,
        timestamp: 123,
      }),
    ).toBeNull()
  })
})
