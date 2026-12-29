import { useEffect, useRef, useState, type ReactNode } from 'react'
import { num } from '../lib/format'
import { cx } from './ui'

const useWidth = () => {
  const ref = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(0)
  useEffect(() => {
    const ro = new ResizeObserver(([e]) => setWidth(Math.floor(e.contentRect.width)))
    ro.observe(ref.current!)
    return () => ro.disconnect()
  }, [])
  return [ref, width] as const
}

/** Round axis steps: 1, 2, 2.5, 5 × 10ⁿ */
const ticks = (min: number, max: number, count = 4, integer = false) => {
  const span = max - min || Math.max(1, Math.abs(max))
  const raw = span / count
  const pow = 10 ** Math.floor(Math.log10(raw))
  let step = [1, 2, 2.5, 5, 10].map((m) => m * pow).find((s) => s >= raw) ?? raw
  if (integer) step = Math.max(1, Math.ceil(step))
  const lo = Math.floor(min / step) * step
  const out: number[] = []
  for (let v = lo; ; v += step) {
    out.push(Math.round(v * 1e6) / 1e6)
    if (v >= max - 1e-9) break
  }
  return out.length > 1 ? out : [lo, lo + step]
}

const PAD = { top: 14, bottom: 26, right: 14 }

function Tip({ x, width, children }: { x: number; width: number; children: ReactNode }) {
  return (
    <div
      role="status"
      className="pointer-events-none absolute top-0 z-10 w-max max-w-48 rounded-lg bg-text px-3 py-2 text-sm text-bg shadow-lg"
      style={x > width / 2 ? { right: width - x + 10 } : { left: x + 10 }}
    >
      {children}
    </div>
  )
}

/** Left/right arrows walk through the marks when the chart has focus. */
const keyNav = (count: number, active: number | null, set: (i: number | null) => void) => (e: React.KeyboardEvent) => {
  if (e.key === 'Escape') set(null)
  if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
  e.preventDefault()
  const d = e.key === 'ArrowRight' ? 1 : -1
  set(active === null ? (d > 0 ? 0 : count - 1) : Math.min(count - 1, Math.max(0, active + d)))
}

export interface LinePoint { x: number; y: number; label: string; tip: string; detail: string }

export function LineChart({ points, unit, label, integer, height = 190, color = 'var(--c-strength)', format = num }: {
  points: LinePoint[]
  unit: string
  label: string
  integer?: boolean
  height?: number
  color?: string
  format?: (n: number) => string
}) {
  const [ref, width] = useWidth()
  const [active, setActive] = useState<number | null>(null)
  const ys = points.map((p) => p.y)
  const lo = Math.min(...ys)
  const hi = Math.max(...ys)
  const pad = (hi - lo) * 0.15 || Math.max(1, hi * 0.05)
  const axis = ticks(Math.max(0, lo - pad), hi + pad, 4, integer)
  const left = Math.max(...axis.map((t) => format(t).length)) * 7.5 + 10
  const [y0, y1] = [axis[0], axis[axis.length - 1]]
  const x0 = points[0]?.x ?? 0
  const x1 = points[points.length - 1]?.x ?? 1
  const w = width - left - PAD.right
  const h = height - PAD.top - PAD.bottom
  const px = (x: number) => (x1 === x0 ? left + w / 2 : left + ((x - x0) / (x1 - x0)) * w)
  const py = (y: number) => PAD.top + h - ((y - y0) / (y1 - y0)) * h
  const last = points[points.length - 1]
  const a = active !== null ? points[active] : null
  return (
    <div ref={ref} className="relative" style={{ height }}>
      {width > 0 && points.length > 0 && (
        <svg
          width={width} height={height} tabIndex={0} role="img" className="block touch-pan-y rounded-lg"
          aria-label={`${label}: ${points.length} entries, latest ${format(last.y)} ${unit}`}
          onPointerMove={(e) => {
            const x = e.clientX - e.currentTarget.getBoundingClientRect().left
            setActive(points.reduce((b, p, i) => (Math.abs(px(p.x) - x) < Math.abs(px(points[b].x) - x) ? i : b), 0))
          }}
          onPointerLeave={() => setActive(null)}
          onBlur={() => setActive(null)}
          onKeyDown={keyNav(points.length, active, setActive)}
        >
          {axis.map((t) => (
            <g key={t}>
              <line x1={left} x2={width - PAD.right} y1={py(t)} y2={py(t)} stroke="var(--c-line)" />
              <text x={left - 8} y={py(t) + 4} textAnchor="end" fontSize="12" fill="var(--c-muted)">{format(t)}</text>
            </g>
          ))}
          <text x={px(x0)} y={height - 6} fontSize="12" fill="var(--c-muted)" textAnchor={x1 === x0 ? 'middle' : 'start'}>{points[0].label}</text>
          {x1 !== x0 && <text x={px(x1)} y={height - 6} fontSize="12" fill="var(--c-muted)" textAnchor="end">{last.label}</text>}
          {a && <line x1={px(a.x)} x2={px(a.x)} y1={PAD.top} y2={PAD.top + h} stroke="var(--c-muted)" />}
          <polyline
            points={points.map((p) => `${px(p.x)},${py(p.y)}`).join(' ')}
            fill="none" stroke={color} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round"
          />
          {(points.length <= 12 ? points : [last]).map((p, i) => (
            <circle key={i} cx={px(p.x)} cy={py(p.y)} r="4.5" fill={color} stroke="var(--c-surface)" strokeWidth="2" />
          ))}
          {a && <circle cx={px(a.x)} cy={py(a.y)} r="6" fill={color} stroke="var(--c-surface)" strokeWidth="2" />}
        </svg>
      )}
      {a && (
        <Tip x={px(a.x)} width={width}>
          <div className="font-bold">{a.tip}</div>
          <div className="opacity-75">{a.detail}</div>
        </Tip>
      )}
    </div>
  )
}

export interface Bar { label: string; title: string; parts: { name: string; value: number; color: string }[] }

export function BarChart({ bars, unit, label, height = 190, integer }: {
  bars: Bar[]
  unit: string
  label: string
  height?: number
  integer?: boolean
}) {
  const [ref, width] = useWidth()
  const [active, setActive] = useState<number | null>(null)
  const totals = bars.map((b) => b.parts.reduce((n, p) => n + p.value, 0))
  const max = Math.max(...totals, integer ? 4 : 1)
  const axis = ticks(0, max, 4, integer)
  const top = axis[axis.length - 1]
  const left = Math.max(...axis.map((t) => num(t).length)) * 7.5 + 10
  const w = width - left - 4
  const h = height - PAD.top - PAD.bottom
  const slot = w / bars.length
  const bw = Math.min(24, slot * 0.62)
  const every = Math.ceil(bars.length / Math.max(1, Math.floor(w / 44)))
  const multi = bars.some((b) => b.parts.length > 1)
  const legend = multi ? bars[0].parts : []
  const a = active !== null ? bars[active] : null
  return (
    <div>
      {multi && (
        <ul className="mb-3 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted">
          {legend.map((p) => (
            <li key={p.name} className="flex items-center gap-1.5">
              <span className="size-2.5 rounded-sm" style={{ background: p.color }} />{p.name}
            </li>
          ))}
        </ul>
      )}
      <div ref={ref} className="relative" style={{ height }}>
        {width > 0 && (
          <svg
            width={width} height={height} tabIndex={0} role="img" className="block touch-pan-y rounded-lg"
            aria-label={`${label}: ${num(totals.reduce((x, y) => x + y, 0))} ${unit} in total`}
            onPointerMove={(e) => {
              const i = Math.floor((e.clientX - e.currentTarget.getBoundingClientRect().left - left) / slot)
              setActive(i >= 0 && i < bars.length ? i : null)
            }}
            onPointerLeave={() => setActive(null)}
            onBlur={() => setActive(null)}
            onKeyDown={keyNav(bars.length, active, setActive)}
          >
            {axis.map((t) => {
              const y = PAD.top + h - (t / top) * h
              return (
                <g key={t}>
                  <line x1={left} x2={width - 4} y1={y} y2={y} stroke="var(--c-line)" />
                  <text x={left - 8} y={y + 4} textAnchor="end" fontSize="12" fill="var(--c-muted)">{num(t)}</text>
                </g>
              )
            })}
            {bars.map((b, i) => {
              const cx0 = left + slot * i + slot / 2
              const parts = b.parts.filter((p) => p.value > 0)
              let y = PAD.top + h
              return (
                <g key={i} opacity={active === null || active === i ? 1 : 0.45}>
                  {parts.map((p, k) => {
                    const full = (p.value / top) * h
                    const isTop = k === parts.length - 1
                    const ph = Math.max(1, full - (isTop ? 0 : 2))
                    y -= full
                    const yy = isTop ? y : y + 2
                    const r = isTop ? Math.min(4, ph, bw / 2) : 0
                    const x = cx0 - bw / 2
                    return (
                      <path
                        key={p.name} fill={p.color}
                        d={`M${x},${yy + ph}V${yy + r}Q${x},${yy} ${x + r},${yy}H${x + bw - r}Q${x + bw},${yy} ${x + bw},${yy + r}V${yy + ph}Z`}
                      />
                    )
                  })}
                  {i % every === 0 && (
                    <text x={cx0} y={height - 6} textAnchor="middle" fontSize="12" fill="var(--c-muted)">{b.label}</text>
                  )}
                </g>
              )
            })}
          </svg>
        )}
        {a && active !== null && (
          <Tip x={left + slot * active + slot / 2} width={width}>
            <div className="font-bold">{a.title}</div>
            {a.parts.filter((p) => p.value > 0 || a.parts.length === 1).map((p) => (
              <div key={p.name} className="flex items-center gap-1.5">
                {multi && <span className="size-2 rounded-sm" style={{ background: p.color }} />}
                {multi ? `${p.name} ${num(p.value)}` : `${num(p.value)} ${unit}`}
              </div>
            ))}
            {multi && totals[active] === 0 && <div>Nothing logged</div>}
          </Tip>
        )}
      </div>
      <details className="mt-2 text-sm text-muted">
        <summary className="inline-flex min-h-8 items-center underline-offset-4 hover:underline">Show as table</summary>
        <table className="mt-1 w-full text-left tabular-nums">
          <thead>
            <tr><th className="py-1 font-semibold">Period</th>{bars[0]?.parts.map((p) => <th key={p.name} className="py-1 text-right font-semibold">{p.name}</th>)}</tr>
          </thead>
          <tbody>
            {bars.map((b, i) => (
              <tr key={i} className={cx('border-t border-line')}>
                <td className="py-1">{b.title}</td>
                {b.parts.map((p) => <td key={p.name} className="py-1 text-right">{num(p.value)}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  )
}

export function Sparkline({ values }: { values: number[] }) {
  const [w, h] = [84, 32]
  const lo = Math.min(...values)
  const span = Math.max(...values) - lo || 1
  const pt = values.map((v, i) => [4 + (i / Math.max(1, values.length - 1)) * (w - 8), h - 4 - ((v - lo) / span) * (h - 8)])
  if (values.length < 2) return null
  return (
    <svg width={w} height={h} aria-hidden="true" className="shrink-0">
      <polyline points={pt.map((p) => p.join()).join(' ')} fill="none" stroke="var(--c-strength)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={pt.at(-1)![0]} cy={pt.at(-1)![1]} r="4" fill="var(--c-strength)" />
    </svg>
  )
}
