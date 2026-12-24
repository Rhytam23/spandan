import React, { useEffect, useState } from 'react'
import { WifiOff, Wifi } from 'lucide-react'
import { Ico } from './icons'
import useSocketStore from '../stores/socketStore'

export const GRACE_MS = 1500     // a blip shorter than this shows nothing
export const RECOVERED_MS = 3000 // how long "Connected again" stays

// Live-room connection notice: a small pill at the top of the screen while the socket is down, then a
// brief "Connected again". It never takes focus or clicks. The live region stays in the page while it is
// empty, so screen readers announce the text when it appears. Display only: the server decides whether an
// answer arrived in time, connected or not.
function ConnectionBanner() {
  const { isConnected, isReconnecting } = useSocketStore()
  const [phase, setPhase] = useState('hidden') // 'hidden' | 'lost' | 'recovered'

  useEffect(() => {
    if (isConnected) {
      setPhase((p) => (p === 'lost' ? 'recovered' : p))
      return
    }
    const t = setTimeout(() => setPhase('lost'), GRACE_MS)
    return () => clearTimeout(t)
  }, [isConnected])

  useEffect(() => {
    if (phase !== 'recovered') return
    const t = setTimeout(() => setPhase('hidden'), RECOVERED_MS)
    return () => clearTimeout(t)
  }, [phase])

  const recovered = phase === 'recovered'
  const tone = recovered ? 'success' : 'warn'
  const text = recovered
    ? 'Connected again'
    : isReconnecting === false
      ? 'Disconnected from the live room. Reload the page to rejoin.'
      : 'Not connected to the live room. Reconnecting…'

  return (
    // Above the console pop-ups (2000-3000), below tours and dialogs (9990+).
    <div role="status" aria-live="polite" style={{
      position: 'fixed', top: 10, left: 12, right: 12, zIndex: 8900, display: 'flex', justifyContent: 'center', pointerEvents: 'none'
    }}>
      {phase !== 'hidden' && (
        <div data-testid="connection-banner" style={{
          padding: '8px 16px', borderRadius: 999, fontSize: 14, fontWeight: 600, textAlign: 'center', boxShadow: 'var(--shadow-lg)',
          // The dark-mode tints are translucent, so they are laid over the card colour.
          background: `linear-gradient(var(--tint-${tone}-bg), var(--tint-${tone}-bg)), var(--bg-card)`,
          color: `var(--tint-${tone}-fg)`, border: `1px solid var(--tint-${tone}-border)`
        }}>
          <Ico as={recovered ? Wifi : WifiOff} /> {text}
        </div>
      )}
    </div>
  )
}

export default ConnectionBanner
