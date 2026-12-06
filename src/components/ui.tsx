import { createContext, useCallback, useContext, useEffect, useState, type ButtonHTMLAttributes, type ReactNode, type InputHTMLAttributes, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react'
import { X, CheckCircle2, AlertTriangle } from 'lucide-react'
import type { Status } from '../lib/types'
import { STATUS_LABEL, initials } from '../lib/format'

export const cx = (...a: (string | false | null | undefined)[]) => a.filter(Boolean).join(' ')

type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'success'; size?: 'sm' | 'md' | 'lg' }
export function Button({ variant = 'primary', size = 'md', className, ...p }: BtnProps) {
  const v = {
    primary: 'bg-rose text-white hover:bg-rose-dark',
    secondary: 'bg-white text-ink border border-line hover:border-ink/40',
    ghost: 'text-ink-soft hover:bg-sand',
    danger: 'bg-white text-rose border border-rose/40 hover:bg-rose-soft',
    success: 'bg-sage text-white hover:bg-sage/90',
  }[variant]
  const s = { sm: 'h-8 px-3 text-sm', md: 'h-10 px-4 text-sm', lg: 'h-12 px-6 text-base' }[size]
  return <button {...p} className={cx('inline-flex items-center justify-center gap-2 rounded-full font-semibold transition-colors disabled:opacity-45 disabled:pointer-events-none', v, s, className)} />
}

export function Field({ label, error, hint, children }: { label: string; error?: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-semibold text-ink">{label}</span>
      {children}
      {hint && !error && <span className="mt-1 block text-xs text-ink-soft">{hint}</span>}
      {error && <span className="mt-1 block text-xs font-medium text-rose">{error}</span>}
    </label>
  )
}
const inputCls = 'w-full rounded-xl border border-line bg-white px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-soft/60 focus:border-rose focus:outline-none focus:ring-2 focus:ring-rose/20'
export function Input({ className, invalid, ...p }: InputHTMLAttributes<HTMLInputElement> & { invalid?: boolean }) {
  return <input {...p} className={cx(inputCls, invalid && 'border-rose', className)} />
}
export function Select({ className, ...p }: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...p} className={cx(inputCls, className)} />
}
export function Textarea({ className, ...p }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...p} className={cx(inputCls, 'resize-none', className)} />
}

const STATUS_CLS: Record<Status, string> = {
  PENDING: 'bg-amber-soft text-[#8a6410]',
  CONFIRMED: 'bg-sage-soft text-sage',
  REJECTED: 'bg-rose-soft text-rose-dark',
  CANCELLED: 'bg-stone-200 text-stone-600',
  COMPLETED: 'bg-ink text-white',
  NO_SHOW: 'bg-rose-soft text-rose-dark',
}
export function StatusBadge({ status }: { status: Status }) {
  return <span className={cx('inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold', STATUS_CLS[status])}>{STATUS_LABEL[status]}</span>
}
export function Badge({ children, tone = 'sand' }: { children: ReactNode; tone?: 'sand' | 'rose' | 'sage' | 'amber' }) {
  const t = { sand: 'bg-sand text-ink-soft', rose: 'bg-rose-soft text-rose-dark', sage: 'bg-sage-soft text-sage', amber: 'bg-amber-soft text-[#8a6410]' }[tone]
  return <span className={cx('inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold', t)}>{children}</span>
}

const GRADS = ['from-[#d9a79f] to-[#b4534f]', 'from-[#c7b299] to-[#8c6f55]', 'from-[#a9bda8] to-[#5f7a63]', 'from-[#d8b4c4] to-[#9a5a78]', 'from-[#b9c0d6] to-[#5f6b99]']
export function Avatar({ name, id = 0, photo, size = 56, className }: { name: string; id?: number; photo?: string; size?: number; className?: string }) {
  if (photo) return <img src={photo} alt={name} style={{ width: size, height: size }} className={cx('rounded-full object-cover', className)} />
  return (
    <div style={{ width: size, height: size, fontSize: size * 0.36 }} className={cx('flex shrink-0 items-center justify-center rounded-full bg-gradient-to-br font-display font-semibold text-white', GRADS[id % GRADS.length], className)}>
      {initials(name)}
    </div>
  )
}

export function Modal({ open, onClose, title, children, footer, width = 'max-w-lg' }: { open: boolean; onClose: () => void; title: string; children: ReactNode; footer?: ReactNode; width?: string }) {
  useEffect(() => {
    if (!open) return
    const h = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [open, onClose])
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/45 p-0 sm:items-center sm:p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" className={cx('anim-pop flex max-h-[92vh] w-full flex-col rounded-t-3xl bg-cream shadow-2xl sm:rounded-3xl', width)}>
        <div className="flex items-center justify-between border-b border-line px-6 py-4">
          <h2 className="text-2xl font-semibold">{title}</h2>
          <button onClick={onClose} aria-label="Закрыть" className="rounded-full p-2 text-ink-soft hover:bg-sand">
            <X size={18} />
          </button>
        </div>
        <div className="overflow-y-auto px-6 py-5">{children}</div>
        {footer && <div className="flex flex-wrap justify-end gap-2 border-t border-line px-6 py-4">{footer}</div>}
      </div>
    </div>
  )
}

/* Toast */
type Toast = { id: number; text: string; tone: 'ok' | 'err' }
const ToastCtx = createContext<(text: string, tone?: 'ok' | 'err') => void>(() => {})
export const useToast = () => useContext(ToastCtx)
export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Toast[]>([])
  const push = useCallback((text: string, tone: 'ok' | 'err' = 'ok') => {
    const id = Date.now() + Math.random()
    setItems((x) => [...x, { id, text, tone }])
    setTimeout(() => setItems((x) => x.filter((t) => t.id !== id)), 3800)
  }, [])
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="pointer-events-none fixed bottom-4 right-4 z-[60] flex max-w-sm flex-col gap-2">
        {items.map((t) => (
          <div key={t.id} className={cx('anim-pop pointer-events-auto flex items-start gap-2.5 rounded-2xl px-4 py-3 text-sm font-medium text-white shadow-xl', t.tone === 'ok' ? 'bg-ink' : 'bg-rose-dark')}>
            {t.tone === 'ok' ? <CheckCircle2 size={18} className="mt-0.5 shrink-0" /> : <AlertTriangle size={18} className="mt-0.5 shrink-0" />}
            {t.text}
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  )
}

export function Empty({ title, text, action }: { title: string; text?: string; action?: ReactNode }) {
  return (
    <div className="rounded-3xl border border-dashed border-line bg-white/60 px-6 py-12 text-center">
      <p className="font-display text-2xl font-semibold">{title}</p>
      {text && <p className="mx-auto mt-1 max-w-sm text-sm text-ink-soft">{text}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}
export function Card({ className, ...p }: React.HTMLAttributes<HTMLDivElement>) {
  return <div {...p} className={cx('rounded-3xl border border-line bg-white', className)} />
}
export function Alert({ tone = 'rose', children }: { tone?: 'rose' | 'amber' | 'sage'; children: ReactNode }) {
  const t = { rose: 'border-rose/40 bg-rose-soft text-rose-dark', amber: 'border-[#e6cf8f] bg-amber-soft text-[#7a5a10]', sage: 'border-sage/30 bg-sage-soft text-sage' }[tone]
  return (
    <div className={cx('flex items-start gap-2.5 rounded-2xl border px-4 py-3 text-sm font-medium', t)}>
      <AlertTriangle size={17} className="mt-0.5 shrink-0" />
      <div>{children}</div>
    </div>
  )
}
export function PageHeader({ title, sub, action }: { title: string; sub?: string; action?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-4xl font-semibold">{title}</h1>
        {sub && <p className="mt-1 text-sm text-ink-soft">{sub}</p>}
      </div>
      {action}
    </div>
  )
}
export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label?: string }) {
  return (
    <button type="button" role="switch" aria-checked={checked} aria-label={label} onClick={() => onChange(!checked)} className={cx('relative h-6 w-11 shrink-0 rounded-full transition-colors', checked ? 'bg-sage' : 'bg-stone-300')}>
      <span className={cx('absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all', checked ? 'left-[22px]' : 'left-0.5')} />
    </button>
  )
}
