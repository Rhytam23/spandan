import React from 'react'
import { cardStyle } from './InsightUI'

// Placeholders shown while data loads, shaped like the content that replaces them so the page does not
// jump. Screen readers hear one short message instead of the grey blocks. The shimmer (.skeleton in
// index.css) runs only when the visitor has not asked for reduced motion.

export function Block({ width = '100%', height = 14, radius = 8, style }) {
  return <div className="skeleton" style={{ width, height, borderRadius: radius, maxWidth: '100%', flexShrink: 0, ...style }} />
}

function Loading({ label, children }) {
  return (
    <div role="status">
      <span className="sr-only">{label}</span>
      <div aria-hidden="true">{children}</div>
    </div>
  )
}

// Same grid and card shape as the RoomCard lists. min = the page's own minimum column width.
export function RoomListSkeleton({ isMobile, min = 280, count = 3 }) {
  return (
    <Loading label="Loading rooms…">
      <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : `repeat(auto-fill, minmax(${min}px, 1fr))`, gap: '16px' }}>
        {Array.from({ length: count }, (_, i) => (
          <div key={i} style={{
            display: 'flex', flexDirection: 'column', gap: 12, padding: 18, minWidth: 0, boxSizing: 'border-box',
            background: 'var(--bg-card)', borderRadius: 18, border: '1px solid var(--border-color)'
          }}>
            <div style={{ display: 'flex', gap: 12 }}>
              <Block width={40} height={40} radius={12} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <Block width="70%" height={20} />
                <Block width={64} height={26} radius={999} style={{ marginTop: 8 }} />
              </div>
            </div>
            <Block width="55%" height={32} />
            <Block height={41} radius={12} />
          </div>
        ))}
      </div>
    </Loading>
  )
}

// Results page: summary card, tile row, then a chart card (RoomInsights / StudentInsights).
export function ResultsSkeleton({ isMobile }) {
  return (
    <Loading label="Loading results…">
      <div style={{ ...cardStyle(isMobile), display: 'flex', alignItems: 'center', gap: 20 }}>
        <Block width={isMobile ? 72 : 96} height={isMobile ? 72 : 96} radius="50%" />
        <div style={{ flex: 1, minWidth: 0 }}>
          <Block width="40%" height={22} />
          <Block width="75%" style={{ marginTop: 12 }} />
          <Block width="60%" style={{ marginTop: 8 }} />
        </div>
      </div>
      <div className="insight-tiles" style={{ display: 'grid', '--tile-cols': isMobile ? 2 : 4, gap: isMobile ? '12px' : '16px', marginBottom: '28px' }}>
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} style={{ background: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: 18, padding: isMobile ? 14 : '16px 18px', minWidth: 0 }}>
            <Block width="60%" />
            <Block width="45%" height={28} style={{ marginTop: 12 }} />
            <Block width="80%" height={12} style={{ marginTop: 12 }} />
          </div>
        ))}
      </div>
      <div style={cardStyle(isMobile)}>
        <Block width="35%" height={20} />
        <Block height={180} radius={12} style={{ marginTop: 18 }} />
      </div>
    </Loading>
  )
}
