import { create } from 'zustand'

// Short, non-blocking confirmations ("Room settings saved"), drawn by components/Toaster.jsx (mounted once
// in App.jsx). For anything the user must answer or act on, use lib/appDialog.js instead.

const MAX_VISIBLE = 3
let nextId = 1

export const useToastStore = create((set) => ({
  toasts: [],
  push: (toast) => set((s) => ({ toasts: [...s.toasts, toast].slice(-MAX_VISIBLE) })),
  dismiss: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}))

// tone: 'success' | 'warning'. Warnings stay longer by default.
export function showToast(message, { tone = 'success', duration = tone === 'warning' ? 7000 : 4000 } = {}) {
  useToastStore.getState().push({ id: nextId++, message, tone, duration })
}

// Copy text and confirm it. Resolves true only when the clipboard really has the text (it is unavailable
// on plain http and can be refused by the browser).
export async function copyWithToast(text, message) {
  try {
    await navigator.clipboard.writeText(text)
  } catch (err) {
    showToast('Could not copy. Select the text and copy it yourself.', { tone: 'warning' })
    return false
  }
  showToast(message)
  return true
}
