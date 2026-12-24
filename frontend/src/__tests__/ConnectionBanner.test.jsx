import React from 'react'
import { render, screen, act } from '@testing-library/react'

jest.mock('../config.js', () => ({ API_URL: '/spandan/api', BASE_PATH: '/spandan', SOCKET_URL: 'http://localhost' }))
const mockHandlers = {}
const mockSocket = { on: (ev, fn) => { mockHandlers[ev] = fn }, emit: jest.fn(), disconnect: jest.fn(), connected: false, active: true }
jest.mock('socket.io-client', () => ({ io: () => mockSocket }))

import ConnectionBanner, { GRACE_MS, RECOVERED_MS } from '../components/ConnectionBanner'
import useSocketStore from '../stores/socketStore'

const wait = (ms) => act(() => { jest.advanceTimersByTime(ms) })
const banner = () => screen.queryByTestId('connection-banner')
const fire = (ev) => act(() => { mockHandlers[ev]() })

// Driven through the real store, with socket.io itself faked.
beforeEach(() => {
  jest.useFakeTimers()
  jest.spyOn(console, 'log').mockImplementation(() => {})
  mockSocket.active = true
  useSocketStore.setState({ socket: null, isConnected: false, isReconnecting: true })
  useSocketStore.getState().connect('tok')
})
afterEach(() => { jest.useRealTimers(); jest.restoreAllMocks() })

describe('ConnectionBanner', () => {
  it('shows nothing while connected, but its live region is already in the page', () => {
    fire('connect')
    render(<ConnectionBanner />)
    wait(10000)
    expect(banner()).toBeNull()
    expect(screen.getByRole('status')).toHaveAttribute('aria-live', 'polite')
  })

  it('shows "Reconnecting" after a drop, then "Connected again", then hides', () => {
    fire('connect')
    render(<ConnectionBanner />)
    fire('disconnect')
    wait(GRACE_MS)
    expect(screen.getByRole('status')).toHaveTextContent('Reconnecting…')
    fire('connect')
    expect(screen.getByRole('status')).toHaveTextContent('Connected again')
    wait(RECOVERED_MS)
    expect(banner()).toBeNull()
  })

  it('ignores a blip shorter than the grace period (no "Connected again" either)', () => {
    fire('connect')
    render(<ConnectionBanner />)
    fire('disconnect')
    wait(GRACE_MS - 100)
    fire('connect')
    wait(GRACE_MS)
    expect(banner()).toBeNull()
  })

  it('does not claim to be reconnecting once socket.io has stopped retrying', () => {
    fire('connect')
    render(<ConnectionBanner />)
    mockSocket.active = false // the server closed the connection
    fire('disconnect')
    wait(GRACE_MS)
    expect(banner()).toHaveTextContent('Disconnected from the live room. Reload the page to rejoin.')
    expect(banner()).not.toHaveTextContent('Reconnecting')
  })

  it('a refused reconnect attempt switches the text from reconnecting to disconnected', () => {
    render(<ConnectionBanner />)
    wait(GRACE_MS)
    expect(banner()).toHaveTextContent('Reconnecting…')
    mockSocket.active = false
    fire('connect_error')
    expect(banner()).toHaveTextContent('Reload the page to rejoin')
  })

  it('does not intercept clicks', () => {
    render(<ConnectionBanner />)
    wait(GRACE_MS)
    expect(screen.getByRole('status').style.pointerEvents).toBe('none')
  })
})
