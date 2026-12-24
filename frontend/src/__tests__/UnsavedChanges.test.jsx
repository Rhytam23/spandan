import React from 'react'
import { render, screen, fireEvent, act, within } from '@testing-library/react'
import { createMemoryRouter, RouterProvider, useNavigate } from 'react-router-dom'

jest.mock('../config.js', () => ({ API_URL: '/spandan/api', BASE_PATH: '/spandan', SOCKET_URL: '' }))
jest.mock('../services/questionService', () => ({ getAIProviders: jest.fn().mockResolvedValue({ success: true, providers: [] }) }))
let mockToken = 'tok'
jest.mock('../stores/authStore', () => {
  const hook = () => ({ token: mockToken })
  hook.getState = () => ({ token: mockToken })
  return { __esModule: true, default: hook }
})

import AppDialog from '../components/AppDialog'
import UnsavedChangesGuard from '../components/UnsavedChangesGuard'
import RoomSettingsModal from '../components/RoomSettingsModal'
import QuestionApprovalPopup from '../components/QuestionApprovalPopup'
import TextQuestionApprovalPopup from '../components/TextQuestionApprovalPopup'
import QuestionBankPopup from '../components/QuestionBankPopup'
import CreateQuestionOverlay from '../components/CreateQuestionOverlay'
import TextToQuestionsPopup from '../components/TextToQuestionsPopup'
import { hasUnsavedChanges, clearUnsavedChanges, isSame } from '../lib/unsavedChanges'

const settings = {
  segmentTime: 20, questionsPerSegment: 5, difficulty: 'medium', questionProvider: 'minimax',
  questionTypeMix: { MCQ: 10, TF: 90, MSQ: 0 }, timeToAnswer: 30, points: 100
}
const questions = [
  { type: 'MCQ', question: 'First question?', options: [{ text: 'x', isCorrect: true }, { text: 'y', isCorrect: false }] },
  { type: 'MCQ', question: 'Second question?', options: [{ text: 'p', isCorrect: true }, { text: 'q', isCorrect: false }] }
]
const mount = async (ui) => {
  const view = render(<>{ui}<AppDialog /></>)
  await act(async () => {})
  return view
}
const click = (el) => act(async () => { fireEvent.click(el) })
const button = (name) => screen.getByRole('button', { name })
const dialog = () => screen.queryByRole('alertdialog')
// What the browser does on refresh / tab close: it warns when the event's default is prevented.
const unloadWarns = () => !window.dispatchEvent(new Event('beforeunload', { cancelable: true }))

// jsdom has no Request; a data router creates one for every navigation (these routes never read it).
global.Request = global.Request || class { constructor(url, init = {}) { this.url = url; this.method = 'GET'; this.signal = init.signal } }

beforeEach(() => { mockToken = 'tok'; clearUnsavedChanges() })

describe('isSame', () => {
  it('compares nested values, ignoring key order', () => {
    expect(isSame({ a: 1, b: { c: [1, 2] } }, { b: { c: [1, 2] }, a: 1 })).toBe(true)
    expect(isSame({ a: 1 }, { a: 1, b: undefined })).toBe(false)
    expect(isSame([1, 2], [2, 1])).toBe(false)
  })
})

describe('Room Settings', () => {
  const points = () => screen.getByDisplayValue('100')
  const open = async (onSave = jest.fn()) => {
    const onClose = jest.fn()
    await mount(<RoomSettingsModal isOpen settings={settings} onSave={onSave} onClose={onClose} />)
    return { onSave, onClose }
  }

  it('is clean on open (also when an old value is clamped) and closes without asking', async () => {
    const { onClose } = await open()
    expect(hasUnsavedChanges()).toBe(false)
    await click(button('Close settings'))
    expect(dialog()).toBeNull()
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('is dirty after a change and clean again when it is changed back', async () => {
    await open()
    const box = points()
    fireEvent.change(box, { target: { value: '150' } })
    expect(hasUnsavedChanges()).toBe(true)
    fireEvent.change(box, { target: { value: '100' } })
    expect(hasUnsavedChanges()).toBe(false)
  })

  it('asks before closing; "Keep editing" keeps the edit and the focus, "Discard changes" closes', async () => {
    const { onClose, onSave } = await open()
    const box = points()
    box.focus()
    fireEvent.change(box, { target: { value: '150' } })
    await act(async () => { fireEvent.keyDown(box, { key: 'Escape' }) })
    expect(within(dialog()).getByText('Discard unsaved changes?')).toBeInTheDocument()
    await click(button('Keep editing'))
    expect(onClose).not.toHaveBeenCalled()
    expect(box).toHaveValue(150)
    expect(box).toHaveFocus()

    await click(button('Close settings'))
    await click(button('Discard changes'))
    expect(onClose).toHaveBeenCalledTimes(1)
    expect(onSave).not.toHaveBeenCalled()
  })

  it('is clean after a successful save', async () => {
    const Host = () => {
      const [saved, setSaved] = React.useState(settings)
      return <RoomSettingsModal isOpen settings={saved} onSave={async (s) => setSaved(s)} onClose={() => {}} />
    }
    await mount(<Host />)
    fireEvent.change(points(), { target: { value: '150' } })
    expect(hasUnsavedChanges()).toBe(true)
    await click(button('Save Settings'))
    expect(hasUnsavedChanges()).toBe(false)
  })

  it('stays open and dirty when the save fails', async () => {
    const { onClose } = await open(jest.fn().mockResolvedValue(false))
    const box = points()
    fireEvent.change(box, { target: { value: '150' } })
    await click(button('Save Settings'))
    expect(onClose).not.toHaveBeenCalled()
    expect(box).toHaveValue(150)
    expect(hasUnsavedChanges()).toBe(true)
  })
})

describe.each([
  ['segment pop-up', (cbs) => <QuestionApprovalPopup questions={questions} {...cbs} onComplete={cbs.onClose} />],
  ['Paste & Generate pop-up', (cbs) => <TextQuestionApprovalPopup questions={questions} {...cbs} onNext={cbs.onClose} isLast />]
])('Question editor in the %s', (_, popup) => {
  let cbs
  const editTo = async (text) => {
    await click(button(/Edit/))
    fireEvent.change(screen.getAllByRole('textbox')[0], { target: { value: text } })
    await click(button(/Done/))
  }
  beforeEach(async () => {
    cbs = { onApprove: jest.fn(), onReject: jest.fn(), onSkip: jest.fn(), onClose: jest.fn() }
    await mount(popup(cbs))
  })

  it('is dirty after an edit, even once "Done" closes the editor, and clean when undone', async () => {
    expect(hasUnsavedChanges()).toBe(false)
    await editTo('First question, reworded?')
    expect(hasUnsavedChanges()).toBe(true)
    await editTo('First question?')
    expect(hasUnsavedChanges()).toBe(false)
  })

  it('asks before closing with an edit; nothing is reported as skipped until the user agrees', async () => {
    await editTo('Reworded?')
    await click(button('Close'))
    expect(dialog()).toBeInTheDocument()
    expect(cbs.onSkip).not.toHaveBeenCalled()
    await click(button('Discard changes'))
    expect(cbs.onSkip).toHaveBeenCalledTimes(1)
    expect(cbs.onClose).toHaveBeenCalledTimes(1)
  })

  it('is clean once the edited question is launched', async () => {
    await editTo('Reworded?')
    await click(button(/Launch/))
    expect(cbs.onApprove).toHaveBeenCalledWith(expect.objectContaining({ question: 'Reworded?' }), expect.anything())
    expect(hasUnsavedChanges()).toBe(false)
  })
})

describe('Question Bank', () => {
  const bank = [{ segmentIndex: 1, generation: 'done', questions: [{ ...questions[0], _id: 'a', status: 'new', segmentIndex: 1, position: 0 }] }]
  const edit = async (onLaunch) => {
    await mount(<QuestionBankPopup segments={bank} onLaunch={onLaunch} onReject={jest.fn()} onClose={jest.fn()} onRetry={jest.fn()} onRing={jest.fn()} />)
    await click(button('Edit'))
    fireEvent.change(screen.getAllByRole('textbox')[0], { target: { value: 'Reworded?' } })
    expect(hasUnsavedChanges()).toBe(true)
    await click(button('Launch'))
  }
  it('is clean after a successful launch', async () => {
    await edit(jest.fn().mockResolvedValue({ ok: true }))
    expect(hasUnsavedChanges()).toBe(false)
  })
  it('stays dirty when the launch is refused', async () => {
    await edit(jest.fn().mockResolvedValue({ ok: false, error: 'no' }))
    expect(hasUnsavedChanges()).toBe(true)
  })
})

describe('Create Question and Paste & Generate', () => {
  const fill = () => {
    fireEvent.change(screen.getByPlaceholderText('Enter your question here...'), { target: { value: 'Is it?' } })
    fireEvent.click(button('True/False'))
  }

  it('Create Question: clean when blank, dirty once typed, clean after launch', async () => {
    const onClose = jest.fn()
    await mount(<CreateQuestionOverlay isOpen onClose={onClose} onLaunch={jest.fn().mockResolvedValue(true)} />)
    fireEvent.click(button('True/False'))
    expect(hasUnsavedChanges()).toBe(false)
    fill()
    expect(hasUnsavedChanges()).toBe(true)
    await click(button('Close'))
    await click(button('Keep editing'))
    expect(onClose).not.toHaveBeenCalled()
    await click(button(/Launch Question/))
    expect(hasUnsavedChanges()).toBe(false)
  })

  it('Create Question: a launch that was not saved keeps the question, still dirty', async () => {
    await mount(<CreateQuestionOverlay isOpen onClose={jest.fn()} onLaunch={jest.fn().mockResolvedValue(false)} />)
    fill()
    await click(button(/Launch Question/))
    expect(screen.getByDisplayValue('Is it?')).toBeInTheDocument()
    expect(hasUnsavedChanges()).toBe(true)
  })

  it('Paste & Generate: text restored after a failed generation is still protected', async () => {
    const onClose = jest.fn()
    await mount(<TextToQuestionsPopup isOpen onClose={onClose} onGenerate={jest.fn()} roomSettings={settings} initialText="lecture notes" />)
    await click(button('Close'))
    expect(dialog()).toBeInTheDocument()
    expect(onClose).not.toHaveBeenCalled()
  })
})

describe('UnsavedChangesGuard', () => {
  const Console = () => {
    const navigate = useNavigate()
    return (
      <>
        <button onClick={() => navigate('/dashboard')}>Go to dashboard</button>
        <CreateQuestionOverlay isOpen onClose={() => {}} onLaunch={() => {}} />
      </>
    )
  }
  const mountApp = () => {
    const page = (el) => <><AppDialog /><UnsavedChangesGuard />{el}</>
    const router = createMemoryRouter([
      { path: '/start', element: page('Start page') },
      { path: '/room', element: page(<Console />) },
      { path: '/dashboard', element: page('Dashboard page') }
    ], { initialEntries: ['/start', '/room'], initialIndex: 1 })
    render(<RouterProvider router={router} />)
    return router
  }
  const type = (value) => fireEvent.change(screen.getByPlaceholderText('Enter your question here...'), { target: { value } })

  it('warns on refresh / tab close only while dirty', () => {
    mountApp()
    expect(unloadWarns()).toBe(false)
    type('Is it?')
    expect(unloadWarns()).toBe(true)
    type('')
    expect(unloadWarns()).toBe(false)
  })

  it('lets a clean form navigate without asking', async () => {
    mountApp()
    await click(button('Go to dashboard'))
    expect(screen.getByText('Dashboard page')).toBeInTheDocument()
  })

  it('holds a dirty navigation until the user decides', async () => {
    const router = mountApp()
    type('Is it?')
    await click(button('Go to dashboard'))
    await click(button('Keep editing'))
    expect(router.state.location.pathname).toBe('/room')
    expect(screen.getByDisplayValue('Is it?')).toBeInTheDocument()

    await click(button('Go to dashboard'))
    await click(button('Discard changes'))
    expect(screen.getByText('Dashboard page')).toBeInTheDocument()
    expect(hasUnsavedChanges()).toBe(false)
  })

  it('also holds browser Back', async () => {
    const router = mountApp()
    type('Is it?')
    await act(async () => { router.navigate(-1) })
    expect(dialog()).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/room')
    await click(button('Discard changes'))
    expect(screen.getByText('Start page')).toBeInTheDocument()
  })

  it('never holds back a session that has ended', async () => {
    mountApp()
    type('Is it?')
    mockToken = null
    await click(button('Go to dashboard'))
    expect(dialog()).toBeNull()
    expect(screen.getByText('Dashboard page')).toBeInTheDocument()
  })
})
