import React from 'react'
import { render, screen, fireEvent, act } from '@testing-library/react'

jest.mock('../hooks/useIsMobile', () => ({ __esModule: true, default: () => false }))
jest.mock('../config.js', () => ({ API_URL: '/spandan/api', BASE_PATH: '/spandan', SOCKET_URL: '' }))

import Toaster from '../components/Toaster'
import { CodeChip } from '../components/AppUI'
import { showToast, useToastStore } from '../lib/toast'

const region = () => screen.getByRole('status', { name: 'Notifications' })
const toast = (...args) => act(() => showToast(...args))
const wait = (ms) => act(() => { jest.advanceTimersByTime(ms) })

beforeEach(() => { jest.useFakeTimers(); useToastStore.setState({ toasts: [] }) })
afterEach(() => { jest.useRealTimers() })

describe('Toaster', () => {
  it('a toast appears and dismisses itself', () => {
    render(<Toaster />)
    toast('Room settings saved')
    expect(screen.getByText('Room settings saved')).toBeInTheDocument()
    wait(3999)
    expect(screen.getByText('Room settings saved')).toBeInTheDocument()
    wait(1)
    expect(screen.queryByText('Room settings saved')).toBeNull()
  })

  it('is a polite live region that exists before the first toast', () => {
    render(<Toaster />)
    expect(region()).toHaveAttribute('aria-live', 'polite')
    expect(region()).toBeEmptyDOMElement()
    toast('Saved')
    expect(region()).toHaveTextContent('Saved')
  })

  it('does not take focus or clicks', () => {
    render(<><input aria-label="field" /><Toaster /></>)
    const field = screen.getByLabelText('field')
    field.focus()
    toast('Saved')
    expect(field).toHaveFocus()
    expect(region().style.pointerEvents).toBe('none')
    expect(region().querySelector('button, a, input, [tabindex]')).toBeNull()
  })

  it('a later toast does not restart the timer of an earlier one; at most three show', () => {
    render(<Toaster />)
    toast('one')
    wait(3000)
    toast('two')
    wait(1000)
    expect(region()).toHaveTextContent(/^two$/)
    toast('three'); toast('four'); toast('five')
    expect(region()).toHaveTextContent(/^threefourfive$/)
  })
})

describe('Copying a room code', () => {
  const copyWith = async (writeText) => {
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: writeText && { writeText } })
    render(<><CodeChip code="ABC123" /><Toaster /></>)
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Copy room code ABC123' })) })
  }
  afterEach(() => { delete navigator.clipboard })

  it('confirms once the clipboard has it', async () => {
    const writeText = jest.fn().mockResolvedValue()
    await copyWith(writeText)
    expect(writeText).toHaveBeenCalledWith('ABC123')
    expect(region()).toHaveTextContent('Room code copied')
  })

  it.each([
    ['the browser refuses', jest.fn().mockRejectedValue(new Error('denied'))],
    ['there is no clipboard (plain http)', undefined]
  ])('does not claim success when %s', async (_, writeText) => {
    await copyWith(writeText)
    expect(region()).toHaveTextContent('Could not copy')
    expect(region()).not.toHaveTextContent('Room code copied')
  })
})
