// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import App from '../App'
import { STATE_KEY } from '../domain/persistence'
import { MemoryStorage } from '../test/memoryStorage'
import type { AppState } from '../types'

const clock = { now: () => '2026-12-27T10:00:00.000Z', today: () => '2026-12-27' }
let storage: MemoryStorage

const open = (hash: string) => { window.location.hash = hash; return render(<App storage={storage} clock={clock} />) }
const stored = () => JSON.parse(storage.getItem(STATE_KEY)!).state as AppState

beforeEach(() => { storage = new MemoryStorage(); window.location.hash = '' })
afterEach(() => cleanup())

describe('resource details dialog', () => {
  const openFirst = () => {
    open('#/resources')
    const trigger = screen.getByRole('button', { name: /The Staff Engineer's Path/ })
    trigger.focus()
    fireEvent.click(trigger)
    return trigger
  }

  it('is a modal dialog named after the resource', () => {
    openFirst()
    const dialog = screen.getByRole('dialog', { name: "The Staff Engineer's Path" })
    expect(dialog.getAttribute('aria-modal')).toBe('true')
  })

  it('moves focus into the dialog and labels the close button', () => {
    openFirst()
    const dialog = screen.getByRole('dialog')
    const close = within(dialog).getByRole('button', { name: /close/i })
    expect(close.getAttribute('aria-label')).toBeTruthy()
    expect(dialog.contains(document.activeElement)).toBe(true)
  })

  it('closes on Escape and returns focus to the control that opened it', () => {
    const trigger = openFirst()
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' })
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(document.activeElement).toBe(trigger)
  })

  it('closes with the close button and the backdrop', () => {
    const trigger = openFirst()
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: /close/i }))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(document.activeElement).toBe(trigger)
    fireEvent.click(trigger)
    fireEvent.click(screen.getByRole('dialog').parentElement!)
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('keeps Tab inside the dialog', () => {
    openFirst()
    const dialog = screen.getByRole('dialog')
    const focusable = [...dialog.querySelectorAll<HTMLElement>('button, a[href]')]
    focusable.at(-1)!.focus()
    fireEvent.keyDown(dialog, { key: 'Tab' })
    expect(document.activeElement).toBe(focusable[0])
    fireEvent.keyDown(dialog, { key: 'Tab', shiftKey: true })
    expect(document.activeElement).toBe(focusable.at(-1))
  })

  it('opens from a real button for keyboard users, not only by clicking the row', () => {
    open('#/resources')
    const rows = document.querySelectorAll('.resource-line')
    expect(rows.length).toBe(21)
    for (const row of rows) expect(row.querySelector('h3 button')).not.toBeNull()
  })

  it('still marks a resource completed from the dialog', () => {
    openFirst()
    fireEvent.click(screen.getByRole('button', { name: /mark completed/i }))
    expect(stored().resourceProgress.find(p => p.resourceId === 'staff-path')?.status).toBe('completed')
  })
})

describe('workplace impact dialog', () => {
  const openForm = () => {
    open('#/progress')
    const trigger = screen.getByRole('button', { name: /log workplace impact/i })
    trigger.focus()
    fireEvent.click(trigger)
    return trigger
  }

  it('is a modal dialog with an accessible name, a labelled close button and a labelled, bounded textarea', () => {
    openForm()
    const dialog = screen.getByRole('dialog', { name: /what did you apply/i })
    expect(dialog.getAttribute('aria-modal')).toBe('true')
    expect(within(dialog).getByRole('button', { name: /close/i })).toBeTruthy()
    const box = within(dialog).getByRole('textbox', { name: /workplace impact evidence/i }) as HTMLTextAreaElement
    expect(box.maxLength).toBe(4000)
    expect(document.querySelector(`label[for="${box.id}"]`)).not.toBeNull()
  })

  it('starts with focus inside the dialog, and closes on Escape with focus restored', () => {
    const trigger = openForm()
    expect(screen.getByRole('dialog').contains(document.activeElement)).toBe(true)
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' })
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(document.activeElement).toBe(trigger)
  })

  it('saves impact evidence dated by the app clock', () => {
    openForm()
    fireEvent.change(screen.getByRole('textbox', { name: /workplace impact evidence/i }), { target: { value: 'Secured budget for a two-week routing experiment.' } })
    fireEvent.click(screen.getByRole('button', { name: /save impact evidence/i }))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(stored().achievements[0]).toMatchObject({ type: 'impact', detail: 'Secured budget for a two-week routing experiment.', date: '2026-12-27' })
  })

  it('keeps saving when the entry is over-long', () => {
    openForm()
    fireEvent.change(screen.getByRole('textbox', { name: /workplace impact evidence/i }), { target: { value: 'x'.repeat(4500) } })
    fireEvent.click(screen.getByRole('button', { name: /save impact evidence/i }))
    expect(screen.queryByText(/could not be saved/i)).toBeNull()
    expect(stored().achievements[0].detail).toHaveLength(4000)
  })
})

describe('no unlabelled generic elements carry aria-label', () => {
  const offenders = () => [...document.querySelectorAll('[aria-label]')].filter(el => {
    const tag = el.tagName.toLowerCase()
    const generic = ['div', 'span', 'p', 'li', 'ul', 'ol', 'article', 'h1', 'h2', 'h3'].includes(tag)
    return generic && !el.getAttribute('role')
  })

  it.each(['#/practice/ai-routing-investment', '#/dashboard', '#/progress', '#/resources', '#/learn'])('%s', hash => {
    open(hash)
    expect(offenders().map(el => el.outerHTML.slice(0, 80))).toEqual([])
  })

  it('holds through the whole scenario flow, including the compare view', () => {
    open('#/practice/ai-routing-investment')
    fireEvent.click(screen.getByRole('button', { name: /build my recommendation/i }))
    fireEvent.change(screen.getByRole('textbox', { name: /your response/i }), { target: { value: 'I recommend a two-week experiment first. Measure the monthly cost of misrouted tickets, compare the alternative of doing nothing, and align Product and Finance on a decision threshold before funding six weeks.' } })
    fireEvent.click(screen.getByRole('button', { name: /submit for assessment/i }))
    return screen.findByRole('button', { name: /reveal model answer/i }).then(button => {
      fireEvent.click(button)
      expect(offenders().map(el => el.outerHTML.slice(0, 80))).toEqual([])
    })
  })
})
