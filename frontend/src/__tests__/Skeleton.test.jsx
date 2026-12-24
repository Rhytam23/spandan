import React from 'react'
import fs from 'fs'
import path from 'path'
import { act, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'

// While data loads, lists and the results page show placeholders: never a blank page, and never an
// "it's empty" message before the answer is known.

jest.mock('../config.js', () => ({ API_URL: '/spandan/api', BASE_PATH: '/spandan', SOCKET_URL: '' }))
const mockAuth = { token: 'tok', isAuthenticated: true, user: null }
jest.mock('../stores/authStore', () => {
  const hook = () => mockAuth
  hook.getState = () => mockAuth
  return { __esModule: true, default: hook }
})
const mockRooms = {}
jest.mock('../stores/roomStore', () => {
  const hook = () => mockRooms
  hook.getState = () => mockRooms
  return { __esModule: true, default: hook }
})
jest.mock('../stores/socketStore', () => {
  const hook = () => ({ isConnected: true })
  hook.getState = () => ({ isConnected: true })
  return { __esModule: true, default: hook }
})
jest.mock('../components/Sidebar', () => () => null)
jest.mock('../components/RoomInsights', () => () => <div>teacher insights</div>)
jest.mock('../components/StudentInsights', () => () => <div>student insights</div>)
jest.mock('../services/questionService', () => ({ fetchAllRoomQuestions: async () => [] }))
jest.mock('../hooks/useIsMobile', () => ({ __esModule: true, default: () => false, useMediaQuery: () => false }))

import DashboardPage from '../pages/DashboardPage'
import StudentDashboard from '../pages/StudentDashboard'
import RoomHistoryPage from '../pages/RoomHistoryPage'
import ManageRoomPage from '../pages/ManageRoomPage'
import RoomResultsPage from '../pages/RoomResultsPage'

const show = (Page) => render(<MemoryRouter><Page /></MemoryRouter>)
const json = (body, ok = true) => ({ ok, json: async () => body })

let finish
beforeEach(() => {
  const pending = new Promise((resolve) => { finish = resolve })
  Object.assign(mockRooms, {
    rooms: [], activeRooms: [], setAuthToken: jest.fn(),
    fetchRooms: jest.fn(() => pending), fetchActiveRooms: jest.fn(() => pending), fetchStudentRoomHistory: jest.fn(() => pending)
  })
  global.fetch = jest.fn(async () => json({}, false))
  jest.spyOn(console, 'error').mockImplementation(() => {})
})
afterEach(() => jest.restoreAllMocks())

describe('room lists', () => {
  it.each([
    ['teacher dashboard', DashboardPage, 'teacher', 'No active rooms'],
    ['student dashboard', StudentDashboard, 'student', 'No active rooms right now'],
    ['manage rooms', ManageRoomPage, 'teacher', 'No active rooms'],
    ['teacher history', RoomHistoryPage, 'teacher', /^No /],
    ['student history', RoomHistoryPage, 'student', /^No /]
  ])('%s: placeholder first, the empty message only once loaded', async (_, Page, role, empty) => {
    mockAuth.user = { _id: 'u1', name: 'Asha', role }
    const { container } = show(Page)
    expect(screen.getByText('Loading rooms…').closest('[role="status"]')).toBeInTheDocument()
    expect(container.querySelector('.skeleton').closest('[aria-hidden="true"]')).toBeInTheDocument()
    expect(screen.queryByText(empty)).not.toBeInTheDocument()

    await act(async () => { finish() })
    expect(container.querySelector('.skeleton')).toBeNull()
    expect(screen.getByText(empty)).toBeInTheDocument()
  })

  it('student dashboard: rooms already known stay on screen during a refresh', () => {
    mockAuth.user = { _id: 'u1', name: 'Asha', role: 'student' }
    mockRooms.activeRooms = [{ _id: 'r1', name: 'Physics', code: 'ABC123' }]
    const { container } = show(StudentDashboard)
    expect(screen.getByText('Physics')).toBeInTheDocument()
    expect(container.querySelector('.skeleton')).toBeNull()
  })
})

describe('results page', () => {
  const serve = (insights) => {
    global.fetch = jest.fn((url) => (
      url.includes('/insights/') ? insights
        : Promise.resolve(json(url.includes('/stats/') ? { stats: {} } : { room: { name: 'Physics', code: 'ABC123' } }))
    ))
  }
  beforeEach(() => { mockAuth.user = { _id: 'u1', name: 'Asha', role: 'teacher' } })

  it('keeps the placeholder until the summary arrives, instead of a blank page', async () => {
    let send
    serve(new Promise((resolve) => { send = resolve }))
    const { container } = show(RoomResultsPage)
    expect(container.querySelector('.skeleton')).toBeInTheDocument()

    await screen.findByText('Physics') // the page's own data is in, the summary is not
    expect(container.querySelector('.skeleton')).toBeInTheDocument()

    await act(async () => { send(json({ success: true })) })
    expect(screen.getByText('teacher insights')).toBeInTheDocument()
    expect(container.querySelector('.skeleton')).toBeNull()
  })

  it('gives way to the plain summary if the insights call fails', async () => {
    serve(Promise.resolve(json({}, false)))
    const { container } = show(RoomResultsPage)
    await waitFor(() => expect(container.querySelector('.skeleton')).toBeNull())
    expect(screen.getByText('Total Responses')).toBeInTheDocument()
  })
})

it('shimmers only for people who have not asked for reduced motion', () => {
  const css = fs.readFileSync(path.join(process.cwd(), 'src/index.css'), 'utf8')
  const [before, after] = css.split('animation: skeleton')
  expect(after).toBeDefined()
  expect(before.slice(before.lastIndexOf('@media'))).toMatch(/^@media \(prefers-reduced-motion: no-preference\)/)
})
