import { describe, expect, it } from 'vitest'
import { dateLabel, relativeDays } from './dateLabel'

describe('dashboard date labels', () => {
  it('formats a calendar date without depending on locale or timezone', () => {
    expect(dateLabel('2026-12-27')).toBe('SUNDAY, 27 DECEMBER')
    expect(dateLabel('2027-01-01')).toBe('FRIDAY, 1 JANUARY')
  })
  it('describes how long ago something happened', () => {
    expect([0, 1, 3, 12].map(relativeDays)).toEqual(['TODAY', 'YESTERDAY', '3 DAYS AGO', '12 DAYS AGO'])
  })
})
