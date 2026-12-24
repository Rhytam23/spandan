import fs from 'fs'
import path from 'path'
import { scrollBehavior } from '../lib/motion'

const src = path.join(process.cwd(), 'src')
const css = fs.readFileSync(path.join(src, 'index.css'), 'utf8')
const files = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
  if (e.name === '__tests__') return []
  const p = path.join(dir, e.name)
  return e.isDirectory() ? files(p) : /\.jsx?$/.test(e.name) ? [p] : []
})

describe('reduced motion', () => {
  const original = window.matchMedia
  afterEach(() => { window.matchMedia = original })

  it('jumps instead of gliding when the visitor asked for less motion', () => {
    window.matchMedia = (q) => ({ matches: q === '(prefers-reduced-motion: reduce)' })
    expect(scrollBehavior()).toBe('auto')
    window.matchMedia = () => ({ matches: false })
    expect(scrollBehavior()).toBe('smooth')
    window.matchMedia = undefined
    expect(scrollBehavior()).toBe('smooth')
  })

  it('no script asks for smooth scrolling directly', () => {
    expect(files(src).filter((f) => /behavior:\s*['"]smooth/.test(fs.readFileSync(f, 'utf8')))).toEqual([])
  })

  it('cuts every animation and transition short, but keeps the ones that carry meaning', () => {
    const block = css.slice(css.lastIndexOf('@media (prefers-reduced-motion: reduce)'))
    expect(block).toMatch(/\*, \*::before, \*::after \{[^}]*animation-duration: \.01ms !important;[^}]*transition-duration: \.01ms !important;/)
    expect(block).toMatch(/\.anim-spin, \.anim-blink, \.anim-pulse, \.app-pulse \{ animation: calm-fade [^}]*infinite !important/)
    expect(block).toMatch(/\.anim-countdown \{ animation: countdown 3s steps\(3\)/)
  })

  it('every keyframe a component names inline exists in the stylesheet, so it works on every page', () => {
    const used = files(src).flatMap((f) => [...fs.readFileSync(f, 'utf8').matchAll(/animation: ['"]([\w-]+) /g)].map((m) => m[1]))
    used.forEach((name) => expect(css).toContain(`@keyframes ${name} `))
  })
})
