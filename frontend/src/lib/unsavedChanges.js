import { useCallback, useEffect, useId, useRef } from 'react'
import { create } from 'zustand'
import { showConfirm } from './appDialog'

// Unsaved edits, app-wide. A form calls useUnsavedChanges(isDirty); while any form is dirty,
// components/UnsavedChangesGuard.jsx (mounted once in App.jsx) warns before a refresh, a tab close or an
// in-app navigation.

export const useUnsavedStore = create((set) => ({
  forms: [], // ids of the forms that are dirty right now
  add: (id) => set((s) => ({ forms: [...s.forms, id] })),
  remove: (id) => set((s) => ({ forms: s.forms.filter((f) => f !== id) })),
}))

export const hasUnsavedChanges = () => useUnsavedStore.getState().forms.length > 0
// For a reload that must not be held up by the browser's "Leave site?" box (see authTabSync.js).
export const clearUnsavedChanges = () => useUnsavedStore.setState({ forms: [] })

// Same content? Compares plain settings / question objects by value, ignoring key order.
export function isSame(a, b) {
  if (Object.is(a, b)) return true
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object' || Array.isArray(a) !== Array.isArray(b)) return false
  const keys = Object.keys(a)
  return keys.length === Object.keys(b).length && keys.every((k) => k in b && isSame(a[k], b[k]))
}

let pending = null

// Ask before throwing edits away; resolves true to discard. A second request while the question is on
// screen (e.g. browser Back) shares its answer instead of queueing another dialog. On "Keep editing",
// focus goes back to where the user was.
export function confirmDiscard() {
  if (pending) return pending
  const focused = document.activeElement
  pending = showConfirm('Your changes have not been saved. If you leave now, they will be lost.', {
    title: 'Discard unsaved changes?', confirmLabel: 'Discard changes', cancelLabel: 'Keep editing', danger: true
  }).then((discard) => {
    pending = null
    if (!discard) focused?.focus?.()
    return discard
  })
  return pending
}

// Registers the calling form while isDirty. Returns guardClose(close): runs close() at once when the form
// is clean, otherwise only after the user agrees to discard.
export default function useUnsavedChanges(isDirty) {
  const id = useId()
  useEffect(() => {
    if (!isDirty) return
    useUnsavedStore.getState().add(id)
    return () => useUnsavedStore.getState().remove(id)
  }, [id, isDirty])

  const mounted = useRef(false)
  useEffect(() => {
    mounted.current = true
    return () => { mounted.current = false }
  }, [])

  return useCallback(async (close) => {
    if (!isDirty) { close(); return }
    if (await confirmDiscard() && mounted.current) close()
  }, [isDirty])
}
