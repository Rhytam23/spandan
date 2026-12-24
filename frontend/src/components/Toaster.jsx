import React, { useEffect } from 'react'
import { CircleCheck, TriangleAlert } from 'lucide-react'
import { useToastStore } from '../lib/toast'
import useIsMobile from '../hooks/useIsMobile'

function Toast({ toast }) {
  const dismiss = useToastStore((s) => s.dismiss)
  useEffect(() => {
    const t = setTimeout(() => dismiss(toast.id), toast.duration)
    return () => clearTimeout(t)
  }, [toast, dismiss])

  const tone = toast.tone === 'warning' ? 'warn' : 'success'
  const Icon = toast.tone === 'warning' ? TriangleAlert : CircleCheck
  return (
    <div className="toast-in" style={{
      display: 'flex', alignItems: 'center', gap: 10, padding: '12px 16px', borderRadius: 12, fontSize: 14, fontWeight: 600, lineHeight: 1.4,
      // The dark-mode tints are translucent, so they are laid over the card colour.
      background: `linear-gradient(var(--tint-${tone}-bg), var(--tint-${tone}-bg)), var(--bg-card)`,
      color: `var(--tint-${tone}-fg)`, border: `1px solid var(--tint-${tone}-border)`, boxShadow: 'var(--shadow-lg)'
    }}>
      <Icon size={18} aria-hidden="true" style={{ flexShrink: 0 }} />
      <span>{toast.message}</span>
    </div>
  )
}

// Draws the toasts requested through lib/toast.js. They hold no buttons and let every click through, so
// they never take focus or cover a control. The live region is always in the page, so screen readers
// announce each toast as it is added.
function Toaster() {
  const toasts = useToastStore((s) => s.toasts)
  const isMobile = useIsMobile()
  return (
    // Above the console pop-ups (2000-3000), below tours and dialogs (9990+).
    <div role="status" aria-live="polite" aria-atomic="false" aria-label="Notifications" style={{
      position: 'fixed', zIndex: 8900, pointerEvents: 'none', display: 'flex', flexDirection: 'column', gap: 8,
      ...(isMobile ? { left: 12, right: 12, bottom: 12 } : { right: 24, bottom: 24, maxWidth: 380 })
    }}>
      {toasts.map((t) => <Toast key={t.id} toast={t} />)}
    </div>
  )
}

export default Toaster
