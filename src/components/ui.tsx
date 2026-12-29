import { X } from 'lucide-react'
import {
  useEffect, useId, useRef, useState, useSyncExternalStore, type ButtonHTMLAttributes, type ReactNode,
} from 'react'
import { num, parseNum } from '../lib/format'
import type { Group } from '../types'

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ')

export const GROUP_BG: Record<Group, string> = {
  boxing: 'bg-boxing', strength: 'bg-strength', conditioning: 'bg-conditioning', recovery: 'bg-recovery', other: 'bg-other',
}
export const GROUP_VAR: Record<Group, string> = {
  boxing: 'var(--c-boxing)', strength: 'var(--c-strength)', conditioning: 'var(--c-conditioning)',
  recovery: 'var(--c-recovery)', other: 'var(--c-other)',
}
export const GROUP_NAME: Record<Group, string> = {
  boxing: 'Boxing', strength: 'Strength', conditioning: 'Conditioning', recovery: 'Recovery', other: 'Other',
}

/* ---------- buttons ---------- */
type Variant = 'primary' | 'secondary' | 'ghost' | 'danger'
const VARIANTS: Record<Variant, string> = {
  primary: 'bg-accent text-on-accent font-bold hover:brightness-110',
  secondary: 'bg-raised text-text font-semibold hover:brightness-125',
  ghost: 'text-text font-semibold hover:bg-raised',
  danger: 'bg-raised text-bad font-semibold hover:brightness-125',
}
export function Button({
  variant = 'secondary', className, type = 'button', ...p
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return (
    <button
      type={type}
      className={cx(
        'inline-flex min-h-12 items-center justify-center gap-2 rounded-xl px-4 text-[15px] transition active:scale-[.98] disabled:pointer-events-none disabled:opacity-40',
        VARIANTS[variant], className,
      )}
      {...p}
    />
  )
}
export function IconButton({
  label, className, type = 'button', ...p
}: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button
      type={type}
      aria-label={label}
      title={label}
      className={cx(
        'grid size-11 shrink-0 place-items-center rounded-xl text-muted transition hover:bg-raised hover:text-text active:scale-95 disabled:opacity-30',
        className,
      )}
      {...p}
    />
  )
}

/* ---------- layout ---------- */
export function PageHeader({ title, sub, action }: { title: ReactNode; sub?: ReactNode; action?: ReactNode }) {
  return (
    <header className="mb-5 flex items-end justify-between gap-3">
      <div className="min-w-0">
        <h1 className="wide text-[28px] break-words md:text-4xl">{title}</h1>
        {sub && <p className="mt-1.5 text-muted">{sub}</p>}
      </div>
      {action && <div className="flex shrink-0 gap-1">{action}</div>}
    </header>
  )
}
export function Section({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="mt-8">
      <div className="mb-3 flex min-h-8 items-center justify-between gap-3">
        <h2 className="text-lg font-bold">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  )
}
export const Card = ({ className, children }: { className?: string; children: ReactNode }) => (
  <div className={cx('rounded-2xl bg-surface p-4', className)}>{children}</div>
)
export const Empty = ({ children, action }: { children: ReactNode; action?: ReactNode }) => (
  <div className="rounded-2xl border border-dashed border-line p-6 text-center text-muted">
    <p className="mx-auto max-w-sm">{children}</p>
    {action && <div className="mt-4 flex justify-center">{action}</div>}
  </div>
)
export const Stat = ({ label, value, sub }: { label: string; value: ReactNode; sub?: ReactNode }) => (
  <div className="rounded-2xl bg-surface p-4">
    <div className="text-sm text-muted">{label}</div>
    <div className="mt-1 text-2xl font-bold">{value}</div>
    {sub && <div className="mt-0.5 text-sm text-muted">{sub}</div>}
  </div>
)

/* ---------- form fields ---------- */
export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-semibold text-muted">{label}</span>
      {children}
      {hint && <span className="mt-1.5 block text-sm text-muted">{hint}</span>}
    </label>
  )
}

/** Keeps the typed text while focused, so "27," is not erased on the way to "27,5". */
export function NumberInput({
  value, onChange, label, integer, className, placeholder = '–',
}: {
  value: number | null
  onChange: (n: number | null) => void
  label: string
  integer?: boolean
  className?: string
  placeholder?: string
}) {
  const [text, setText] = useState<string | null>(null)
  return (
    <input
      aria-label={label}
      inputMode={integer ? 'numeric' : 'decimal'}
      autoComplete="off"
      placeholder={placeholder}
      className={cx('field text-center font-semibold tabular-nums', className)}
      value={text ?? (value === null ? '' : num(value).replace(/\s/g, ''))}
      onFocus={(e) => {
        setText(e.target.value)
        const el = e.target
        requestAnimationFrame(() => el.select())
      }}
      onChange={(e) => {
        const raw = e.target.value.replace(integer ? /\D/g : /[^\d.,]/g, '').slice(0, 8)
        setText(raw)
        const n = parseNum(raw)
        if (n !== null || raw === '') onChange(n)
      }}
      onBlur={() => setText(null)}
    />
  )
}

export function MinSecInput({ value, onChange, label }: { value: number | null; onChange: (n: number | null) => void; label: string }) {
  const m = value === null ? null : Math.floor(value / 60)
  const s = value === null ? null : Math.round(value % 60)
  const set = (a: number | null, b: number | null) => onChange(a === null && b === null ? null : (a ?? 0) * 60 + (b ?? 0))
  return (
    <div className="flex items-center gap-1">
      <NumberInput integer label={`${label}, minutes`} value={m} onChange={(v) => set(v, s)} className="px-1!" />
      <span className="text-sm text-muted">min</span>
      <NumberInput integer label={`${label}, seconds`} value={s} onChange={(v) => set(m, v)} className="px-1!" />
      <span className="text-sm text-muted">s</span>
    </div>
  )
}

export function Segmented<T extends string>({
  options, value, onChange, label,
}: { options: { value: T; label: string }[]; value: T; onChange: (v: T) => void; label: string }) {
  return (
    <div role="group" aria-label={label} className="flex rounded-xl bg-raised p-1">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={o.value === value}
          onClick={() => onChange(o.value)}
          className={cx(
            'min-h-10 min-w-0 flex-1 rounded-lg px-2 text-sm font-semibold transition',
            o.value === value ? 'bg-text text-bg' : 'text-muted hover:text-text',
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function Chips({
  options, value, onChange, label,
}: { options: string[]; value: string | null; onChange: (v: string | null) => void; label: string }) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2">
      {options.map((o) => (
        <button
          key={o}
          type="button"
          aria-pressed={o === value}
          onClick={() => onChange(o === value ? null : o)}
          className={cx(
            'min-h-9 rounded-full px-3.5 text-sm font-semibold transition',
            o === value ? 'bg-text text-bg' : 'bg-raised text-muted hover:text-text',
          )}
        >
          {o}
        </button>
      ))}
    </div>
  )
}

export function Toggle({ label, hint, checked, onChange }: { label: string; hint?: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="flex min-h-14 w-full items-center justify-between gap-4 py-2 text-left"
    >
      <span>
        <span className="block font-semibold">{label}</span>
        {hint && <span className="block text-sm text-muted">{hint}</span>}
      </span>
      <span className={cx('relative h-7 w-12 shrink-0 rounded-full transition', checked ? 'bg-accent' : 'bg-line')}>
        <span className={cx('absolute top-1 size-5 rounded-full bg-white transition-all', checked ? 'left-6' : 'left-1')} />
      </span>
    </button>
  )
}

/* ---------- sheet ---------- */
export function Sheet({
  title, onClose, children, footer,
}: { title: ReactNode; onClose: () => void; children: ReactNode; footer?: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  const id = useId()
  useEffect(() => {
    const d = ref.current!
    if (!d.open) d.showModal()
    return () => d.close()
  }, [])
  return (
    <dialog
      ref={ref}
      className="sheet"
      aria-labelledby={id}
      onCancel={(e) => {
        // A cancelled file picker inside the sheet also bubbles a cancel event.
        if (e.target !== ref.current) return
        e.preventDefault()
        onClose()
      }}
      onMouseDown={(e) => e.target === ref.current && onClose()}
    >
      <div className="flex items-center justify-between gap-2 py-3 pr-2 pl-5">
        <h2 id={id} className="min-w-0 text-xl font-bold break-words">{title}</h2>
        <IconButton label="Close" onClick={onClose}><X size={22} /></IconButton>
      </div>
      <div className={cx('min-h-0 flex-1 overflow-y-auto overscroll-contain px-5', !footer && 'pb-[max(1.5rem,env(safe-area-inset-bottom))]')}>
        {children}
      </div>
      {footer && (
        <div className="flex gap-2 border-t border-line px-5 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] mt-4">{footer}</div>
      )}
    </dialog>
  )
}

/* ---------- toast + confirm (callable from anywhere) ---------- */
interface ToastMsg { id: number; text: string; undo?: () => void }
interface ConfirmReq { title: string; body: string; action: string; danger?: boolean; typeToConfirm?: string; resolve: (v: boolean) => void }

let state: { toast: ToastMsg | null; confirm: ConfirmReq | null } = { toast: null, confirm: null }
const subs = new Set<() => void>()
const setState = (patch: Partial<typeof state>) => {
  state = { ...state, ...patch }
  subs.forEach((f) => f())
}
let timer: ReturnType<typeof setTimeout>
export const toast = (text: string, undo?: () => void) => {
  clearTimeout(timer)
  setState({ toast: { id: Date.now(), text, undo } })
  timer = setTimeout(() => setState({ toast: null }), undo ? 6000 : 3000)
}
export const confirmDialog = (r: Omit<ConfirmReq, 'resolve'>) =>
  new Promise<boolean>((resolve) => setState({ confirm: { ...r, resolve } }))

export function Overlays() {
  const s = useSyncExternalStore((f) => (subs.add(f), () => subs.delete(f)), () => state)
  const [typed, setTyped] = useState('')
  const close = (v: boolean) => {
    s.confirm?.resolve(v)
    setTyped('')
    setState({ confirm: null })
  }
  return (
    <>
      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-50 flex justify-center px-4 md:bottom-8">
        {s.toast && (
          <div key={s.toast.id} className="pointer-events-auto flex min-h-12 items-center gap-3 rounded-xl bg-text px-4 font-semibold text-bg shadow-xl">
            {s.toast.text}
            {s.toast.undo && (
              <button
                type="button"
                className="min-h-10 rounded-lg px-2 underline underline-offset-4"
                onClick={() => {
                  s.toast?.undo?.()
                  setState({ toast: null })
                }}
              >
                Undo
              </button>
            )}
          </div>
        )}
      </div>
      {s.confirm && (
        <Sheet
          title={s.confirm.title}
          onClose={() => close(false)}
          footer={
            <>
              <Button className="flex-1" onClick={() => close(false)}>Cancel</Button>
              <Button
                variant={s.confirm.danger ? 'danger' : 'primary'}
                className="flex-1"
                disabled={!!s.confirm.typeToConfirm && typed.trim().toUpperCase() !== s.confirm.typeToConfirm}
                onClick={() => close(true)}
              >
                {s.confirm.action}
              </Button>
            </>
          }
        >
          <p className="text-muted">{s.confirm.body}</p>
          {s.confirm.typeToConfirm && (
            <div className="mt-4">
              <Field label={`Type ${s.confirm.typeToConfirm} to confirm`}>
                <input className="field" value={typed} autoComplete="off" onChange={(e) => setTyped(e.target.value)} />
              </Field>
            </div>
          )}
        </Sheet>
      )}
    </>
  )
}
