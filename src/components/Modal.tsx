import { useEffect, useId, useRef, useState } from 'react'
import type { ReactNode } from 'react'

const FOCUSABLE = 'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'

interface ModalProps {
  /** Becomes the dialog's accessible name. */
  title: string
  eyebrow?: string
  onClose: () => void
  children: ReactNode
}

/**
 * Accessible modal dialog: role=dialog with aria-modal and a name, focus moves in on open (to the
 * element marked `data-autofocus`, else the close button), Tab stays inside, Escape and the
 * backdrop close it, and focus returns to whatever opened it.
 */
export function Modal({ title, eyebrow, onClose, children }: ModalProps) {
  const titleId = useId()
  const dialogRef = useRef<HTMLElement>(null)
  const closeRef = useRef<HTMLButtonElement>(null)
  const onCloseRef = useRef(onClose)
  const [opener] = useState(() => (typeof document === 'undefined' ? null : (document.activeElement as HTMLElement | null)))

  useEffect(() => { onCloseRef.current = onClose })

  useEffect(() => {
    const dialog = dialogRef.current
    const target = dialog?.querySelector<HTMLElement>('[data-autofocus]') ?? closeRef.current
    target?.focus()

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { event.preventDefault(); onCloseRef.current(); return }
      if (event.key !== 'Tab' || !dialog) return
      const items = [...dialog.querySelectorAll<HTMLElement>(FOCUSABLE)]
      if (!items.length) return
      const first = items[0]
      const last = items[items.length - 1]
      const active = document.activeElement
      if (event.shiftKey && (active === first || !dialog.contains(active))) { event.preventDefault(); last.focus() }
      else if (!event.shiftKey && (active === last || !dialog.contains(active))) { event.preventDefault(); first.focus() }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      if (opener?.isConnected) opener.focus()
    }
  }, [opener])

  return <div className="modal-backdrop" onClick={onClose}>
    <article ref={dialogRef} className="resource-modal" role="dialog" aria-modal="true" aria-labelledby={titleId} onClick={e => e.stopPropagation()}>
      <button ref={closeRef} className="close" aria-label="Close dialog" onClick={onClose}><span aria-hidden="true">×</span></button>
      {eyebrow && <span className="eyebrow">{eyebrow}</span>}
      <h2 id={titleId}>{title}</h2>
      {children}
    </article>
  </div>
}
