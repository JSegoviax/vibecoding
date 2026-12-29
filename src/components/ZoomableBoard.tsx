import { useState, useRef, type ReactNode } from 'react'

const MIN_ZOOM = 0.5
const MAX_ZOOM = 2
const ZOOM_STEP = 0.25

interface ZoomableBoardProps {
  children: ReactNode
  className?: string
  style?: React.CSSProperties
}

/** How far a press must travel before it counts as a drag and not a tap */
const DRAG_START_PX = 6

/** Where the map sits, as a share of the board's own width and height. 0 is centered. */
interface Pan {
  x: number
  y: number
}

const CENTERED: Pan = { x: 0, y: 0 }

/** Keep the map's edges from being dragged past the edges of the board */
function clampPan(pan: Pan, zoom: number): Pan {
  const limit = Math.max(0, (zoom - 1) / 2)
  const clamp = (v: number) => Math.min(limit, Math.max(-limit, v))
  return { x: clamp(pan.x), y: clamp(pan.y) }
}

/**
 * The map is only ever moved and scaled with a transform, which takes no part in layout. So zooming
 * can't change the size of the board or the page around it.
 */
export function ZoomableBoard({ children, className, style }: ZoomableBoardProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const [{ zoom, pan }, setView] = useState({ zoom: 1, pan: CENTERED })
  const [isPanning, setIsPanning] = useState(false)
  const pressRef = useRef<{ pointerId: number; x: number; y: number; pan: Pan; dragging: boolean } | null>(null)
  /** The last press was a drag, so the click that follows it must not place anything */
  const wasDragRef = useRef(false)

  const zoomTo = (next: (zoom: number) => number) =>
    setView((v) => {
      const zoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, next(v.zoom)))
      const grow = zoom / v.zoom
      // Whatever is in the middle of the board stays in the middle
      return { zoom, pan: clampPan({ x: v.pan.x * grow, y: v.pan.y * grow }, zoom) }
    })
  const zoomIn = () => zoomTo((z) => z + ZOOM_STEP)
  const zoomOut = () => zoomTo((z) => z - ZOOM_STEP)
  const zoomReset = () => zoomTo(() => 1)

  const handlePointerDown = (e: React.PointerEvent) => {
    if (e.button !== 0 || !e.isPrimary) return
    wasDragRef.current = false
    if (zoom <= 1) return
    if ((e.target as HTMLElement).closest?.('[data-zoom-controls]')) return
    pressRef.current = { pointerId: e.pointerId, x: e.clientX, y: e.clientY, pan, dragging: false }
  }

  const handlePointerMove = (e: React.PointerEvent) => {
    const press = pressRef.current
    const el = containerRef.current
    if (!press || !el || press.pointerId !== e.pointerId) return
    const dx = e.clientX - press.x
    const dy = e.clientY - press.y
    if (!press.dragging) {
      if (Math.hypot(dx, dy) < DRAG_START_PX) return
      // Take over the pointer only now, so a plain tap still reaches the spot under it
      press.dragging = true
      wasDragRef.current = true
      setIsPanning(true)
      try { el.setPointerCapture(e.pointerId) } catch { /* ignore */ }
    }
    setView((v) => ({
      ...v,
      pan: clampPan({ x: press.pan.x + dx / el.clientWidth, y: press.pan.y + dy / el.clientHeight }, v.zoom),
    }))
  }

  const endPress = (e: React.PointerEvent) => {
    if (pressRef.current?.pointerId !== e.pointerId) return
    pressRef.current = null
    setIsPanning(false)
  }

  const handleClickCapture = (e: React.MouseEvent) => {
    if (!wasDragRef.current) return
    wasDragRef.current = false
    e.stopPropagation()
  }

  return (
    <div
      ref={containerRef}
      className={`zoomable-board ${className ?? ''}`.trim()}
      style={{
        ...style,
        position: 'relative',
        cursor: zoom > 1 ? (isPanning ? 'grabbing' : 'grab') : undefined,
      }}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={endPress}
      onPointerLeave={endPress}
      onPointerCancel={endPress}
      onClickCapture={handleClickCapture}
    >
      <div
        style={{
          position: 'relative',
          flex: '1 1 0',
          minWidth: 0,
          alignSelf: 'stretch',
          display: 'flex',
          alignItems: 'center',
          touchAction: 'none',
          transform: `translate(${pan.x * 100}%, ${pan.y * 100}%) scale(${zoom})`,
        }}
      >
        {children}
      </div>
      <div
        style={{
          position: 'absolute',
          top: 8,
          right: 8,
          display: 'flex',
          alignItems: 'center',
          gap: 4,
          background: 'rgba(0,0,0,0.5)',
          borderRadius: 8,
          padding: '4px 6px',
          zIndex: 10,
        }}
        aria-label="Board zoom"
        data-zoom-controls
      >
        <button
          type="button"
          onClick={zoomOut}
          aria-label="Zoom out"
          style={{
            width: 32,
            height: 32,
            border: 'none',
            borderRadius: 6,
            background: 'rgba(255,255,255,0.2)',
            color: '#fff',
            fontSize: 18,
            fontWeight: 600,
            cursor: 'pointer',
            lineHeight: 1,
          }}
        >
          −
        </button>
        <button
          type="button"
          onClick={zoomReset}
          aria-label="Reset zoom"
          style={{
            minWidth: 44,
            height: 32,
            border: 'none',
            borderRadius: 6,
            background: 'rgba(255,255,255,0.2)',
            color: '#fff',
            fontSize: 12,
            cursor: 'pointer',
          }}
        >
          {Math.round(zoom * 100)}%
        </button>
        <button
          type="button"
          onClick={zoomIn}
          aria-label="Zoom in"
          style={{
            width: 32,
            height: 32,
            border: 'none',
            borderRadius: 6,
            background: 'rgba(255,255,255,0.2)',
            color: '#fff',
            fontSize: 18,
            fontWeight: 600,
            cursor: 'pointer',
            lineHeight: 1,
          }}
        >
          +
        </button>
      </div>
    </div>
  )
}
