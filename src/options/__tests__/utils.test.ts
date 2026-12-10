import { describe, expect, it } from 'vitest'
import { cleanDomain, normalizeDomain } from '../../storage/db'
import { buildDomainMap, buildDomainStatsList, buildSiteList } from '../utils'

const sampleLogs = [
  {
    domain: 'docs.github.com',
    url: 'https://docs.github.com/en',
    title: 'GitHub Docs',
    openTimeMs: 20_000,
    activeTimeMs: 15_000,
  },
  {
    domain: 'gist.github.com',
    url: 'https://gist.github.com/abc',
    title: 'gist.github.com',
    openTimeMs: 10_000,
    activeTimeMs: 5_000,
  },
  {
    domain: 'google.com',
    url: 'https://google.com/',
    title: 'Google',
    openTimeMs: 5_000,
    activeTimeMs: 5_000,
  },
]

describe('options aggregation utils', () => {
  it('aggregates separately when subdomain merging is off', () => {
    const map = buildDomainMap(sampleLogs, cleanDomain)
    expect(Object.keys(map)).toEqual(['docs.github.com', 'gist.github.com', 'google.com'])
    expect(map['docs.github.com'].active).toBe(15_000)
  })

  it('merges subdomains when normalizer merges subdomains', () => {
    const map = buildDomainMap(sampleLogs, (d) => normalizeDomain(d, true))
    expect(Object.keys(map)).toEqual(['github.com', 'google.com'])
    expect(map['github.com'].open).toBe(30_000)
    expect(map['github.com'].active).toBe(20_000)
    expect(map['github.com'].urls.size).toBe(2)
    expect(map['github.com'].title).toBe('GitHub Docs')
  })

  it('builds site list and sorts domain stats descending by activeTimeMs', () => {
    const map = buildDomainMap(sampleLogs, (d) => normalizeDomain(d, true))
    const siteList = buildSiteList(map)
    const github = siteList.find((s) => s.domain === 'github.com')!
    expect(github.focusRate).toBe(67)
    expect(github.visits).toBe(2)

    const ranked = buildDomainStatsList(siteList)
    expect(ranked.map((r) => r.domain)).toEqual(['github.com', 'google.com'])
  })
})
