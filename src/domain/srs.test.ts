import { describe, expect, it } from 'vitest'
import { REVIEW_INTERVAL_DAYS, addDays, daysBetween, dueReviews, gradeRetention, recordReview, scheduleFirstReview } from './srs'
import type { ReviewItem } from '../types'

describe('date helpers', () => {
  it('adds calendar days across month and year boundaries', () => {
    expect(addDays('2026-12-27', 1)).toBe('2026-12-28')
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29')
  })
})

describe('spaced repetition', () => {
  it('uses the 1/3/7/16/35 day ladder', () => expect(REVIEW_INTERVAL_DAYS).toEqual([1, 3, 7, 16, 35]))

  it('schedules the first review one day after completion', () => {
    expect(scheduleFirstReview('s1', '2026-12-27')).toEqual({ scenarioId: 's1', stage: 0, dueOn: '2026-12-28', lapses: 0 })
  })

  it('advances through every interval on successive passes and then holds at 35 days', () => {
    let item: ReviewItem = scheduleFirstReview('s1', '2026-01-01')
    let today = item.dueOn
    const gaps: number[] = []
    for (let i = 0; i < 6; i++) {
      item = recordReview(item, true, today)
      gaps.push((Date.parse(item.dueOn) - Date.parse(today)) / 86_400_000)
      today = item.dueOn
    }
    expect(gaps).toEqual([3, 7, 16, 35, 35, 35])
    expect(item.stage).toBe(4)
    expect(item.lapses).toBe(0)
  })

  it('resets to the 1 day interval and counts a lapse when retention fails', () => {
    const advanced: ReviewItem = { scenarioId: 's1', stage: 3, dueOn: '2026-03-01', lapses: 1 }
    expect(recordReview(advanced, false, '2026-03-02')).toEqual({ scenarioId: 's1', stage: 0, dueOn: '2026-03-03', lapses: 2, lastReviewedOn: '2026-03-02' })
  })

  it('grades retention as a pass only when at least two of three questions are recalled', () => {
    expect(gradeRetention([true, true, false])).toBe(true)
    expect(gradeRetention([true, false, false])).toBe(false)
    expect(gradeRetention([true, true, true])).toBe(true)
  })

  it('lists due reviews oldest first with scenario id as the tie-break', () => {
    const items: ReviewItem[] = [
      { scenarioId: 'b', stage: 0, dueOn: '2026-12-26', lapses: 0 },
      { scenarioId: 'a', stage: 0, dueOn: '2026-12-26', lapses: 0 },
      { scenarioId: 'c', stage: 1, dueOn: '2026-12-20', lapses: 0 },
      { scenarioId: 'd', stage: 1, dueOn: '2026-12-28', lapses: 0 },
    ]
    expect(dueReviews(items, '2026-12-27').map(i => i.scenarioId)).toEqual(['c', 'a', 'b'])
  })
})

describe('daysBetween', () => {
  it('counts whole calendar days, negative when the first date is later', () => {
    expect(daysBetween('2026-12-24', '2026-12-27')).toBe(3)
    expect(daysBetween('2026-12-27', '2026-12-27')).toBe(0)
    expect(daysBetween('2026-12-30', '2026-12-27')).toBe(-3)
    expect(daysBetween('2026-12-30', '2027-01-02')).toBe(3)
  })
})
