import { useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { addDays, DOW_SHORT, dow, fmtTime, fmtDate } from '../lib/format'
import { cx } from './ui'

export function DateStrip({ dates, value, onChange, enabled }: { dates: string[]; value: string | null; onChange: (d: string) => void; enabled?: (d: string) => boolean }) {
  const [page, setPage] = useState(0)
  const pages = Math.ceil(dates.length / 7)
  const slice = dates.slice(page * 7, page * 7 + 7)
  return (
    <div>
      <div className="mb-2 flex items-center justify-between">
        <span className="text-sm font-semibold text-ink-soft">{slice.length ? fmtDate(slice[0]) + ' – ' + fmtDate(slice[slice.length - 1]) : ''}</span>
        <div className="flex gap-1">
          <button aria-label="Назад" disabled={page === 0} onClick={() => setPage(page - 1)} className="rounded-full border border-line bg-white p-1.5 disabled:opacity-35">
            <ChevronLeft size={16} />
          </button>
          <button aria-label="Вперёд" disabled={page >= pages - 1} onClick={() => setPage(page + 1)} className="rounded-full border border-line bg-white p-1.5 disabled:opacity-35">
            <ChevronRight size={16} />
          </button>
        </div>
      </div>
      <div className="grid grid-cols-7 gap-1.5">
        {slice.map((d) => {
          const ok = enabled ? enabled(d) : true
          const sel = d === value
          return (
            <button
              key={d}
              disabled={!ok}
              onClick={() => onChange(d)}
              className={cx(
                'flex flex-col items-center rounded-2xl border py-2 text-center transition-colors',
                sel ? 'border-rose bg-rose text-white' : 'border-line bg-white hover:border-rose',
                !ok && 'cursor-not-allowed bg-sand/60 text-ink-soft/40 hover:border-line',
              )}
            >
              <span className="text-[11px] font-semibold uppercase">{DOW_SHORT[dow(d) - 1]}</span>
              <span className="font-display text-xl font-semibold leading-tight">{Number(d.slice(8))}</span>
            </button>
          )
        })}
      </div>
    </div>
  )
}

export function TimeChips({ times, value, onPick, size = 'md' }: { times: number[]; value?: number | null; onPick: (t: number) => void; size?: 'sm' | 'md' }) {
  if (!times.length) return <p className="text-sm text-ink-soft">На эту дату свободных окон нет.</p>
  return (
    <div className="flex flex-wrap gap-2">
      {times.map((t) => (
        <button
          key={t}
          onClick={() => onPick(t)}
          className={cx('rounded-full border font-semibold transition-colors', size === 'sm' ? 'px-3 py-1 text-sm' : 'px-4 py-2 text-sm', value === t ? 'border-rose bg-rose text-white' : 'border-line bg-white hover:border-rose hover:text-rose')}
        >
          {fmtTime(t)}
        </button>
      ))}
    </div>
  )
}

export function StepHeader({ step, total, title, sub }: { step: number; total: number; title: string; sub?: string }) {
  return (
    <div className="mb-8">
      <p className="text-xs font-bold uppercase tracking-[0.18em] text-rose">
        Шаг {step} из {total}
      </p>
      <h1 className="mt-1 text-4xl font-semibold sm:text-5xl">{title}</h1>
      {sub && <p className="mt-2 text-ink-soft">{sub}</p>}
    </div>
  )
}
export { addDays }
