import { useEffect } from 'react'
import { useBlocker } from 'react-router-dom'
import useAuthStore from '../stores/authStore'
import { useUnsavedStore, hasUnsavedChanges, confirmDiscard } from '../lib/unsavedChanges'

// Warns before unsaved edits are lost: the browser's own box on refresh / tab close (browsers allow
// nothing else there), and Spandan's AppDialog on in-app navigation, browser Back included. Needs a data
// router (useBlocker); mounted once in App.jsx.
function UnsavedChangesGuard() {
  const dirty = useUnsavedStore((s) => s.forms.length > 0)

  useEffect(() => {
    if (!dirty) return
    const onBeforeUnload = (e) => {
      if (!hasUnsavedChanges()) return
      e.preventDefault()
      e.returnValue = '' // older browsers
    }
    window.addEventListener('beforeunload', onBeforeUnload)
    return () => window.removeEventListener('beforeunload', onBeforeUnload)
  }, [dirty])

  // A signed-out or expired session must reach the login page, so it is never held back.
  const blocker = useBlocker(({ currentLocation, nextLocation }) =>
    currentLocation.pathname !== nextLocation.pathname && hasUnsavedChanges() && !!useAuthStore.getState().token)

  useEffect(() => {
    if (blocker.state !== 'blocked') return
    let current = true
    confirmDiscard().then((discard) => {
      if (!current) return
      if (discard) blocker.proceed()
      else blocker.reset()
    })
    return () => { current = false }
  }, [blocker.state]) // eslint-disable-line react-hooks/exhaustive-deps

  return null
}

export default UnsavedChangesGuard
