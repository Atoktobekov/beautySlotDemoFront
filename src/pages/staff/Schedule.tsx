import { useState } from 'react'
import { ChevronLeft, ChevronRight, Plus, TriangleAlert } from 'lucide-react'
import { useDB } from '../../lib/store'
import { workingHours, isActive } from '../../lib/slots'
import { Avatar, Button, Empty, PageHeader, cx } from '../../components/ui'
import { addDays, fmtDate, fmtTime, todayStr, DOW_LONG, dow } from '../../lib/format'
import { AppointmentModal, ManualBookingModal } from './Appointments'

const PX = 1.15 // px per minute

export function SchedulePage() {
  const db = useDB()
  const [date, setDate] = useState(todayStr())
  const [openId, setOpenId] = useState<number | null>(null)
  const [manual, setManual] = useState<null | { masterId?: number; time?: number }>(null)
  const cols = db.masters.filter((m) => m.active && workingHours(db, m.id, date))
  const hours = cols.map((m) => workingHours(db, m.id, date)!)
  const dayStart = hours.length ? Math.floor(Math.min(...hours.map((h) => h.start)) / 60) * 60 : 600
  const dayEnd = hours.length ? Math.ceil(Math.max(...hours.map((h) => h.end)) / 60) * 60 : 1140
  const hrs = Array.from({ length: (dayEnd - dayStart) / 60 }, (_, i) => dayStart + i * 60)
  const dayOff = db.masters.filter((m) => m.active && !workingHours(db, m.id, date))
  const isToday = date === todayStr()
  const nowMin = new Date(Date.now() + 6 * 3600000).getUTCHours() * 60 + new Date(Date.now() + 6 * 3600000).getUTCMinutes()

  return (
    <div>
      <PageHeader title="Расписание" sub={`${DOW_LONG[dow(date) - 1]}, ${fmtDate(date)}`}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center rounded-full border border-line bg-white p-1">
              <button aria-label="Предыдущий день" className="rounded-full p-2 hover:bg-sand" onClick={() => setDate(addDays(date, -1))}><ChevronLeft size={16} /></button>
              <button className="px-3 text-sm font-semibold" onClick={() => setDate(todayStr())}>Сегодня</button>
              <button aria-label="Следующий день" className="rounded-full p-2 hover:bg-sand" onClick={() => setDate(addDays(date, 1))}><ChevronRight size={16} /></button>
            </div>
            <input type="date" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} className="h-10 rounded-full border border-line bg-white px-3 text-sm" />
            <Button onClick={() => setManual({})}><Plus size={16} /> Записать клиента</Button>
          </div>
        } />
      <div className="mb-4 flex flex-wrap gap-4 text-xs font-semibold text-ink-soft">
        <span className="flex items-center gap-1.5"><i className="h-3 w-3 rounded bg-sage" /> Подтверждена</span>
        <span className="flex items-center gap-1.5"><i className="pending-block h-3 w-3 rounded border border-dashed border-[#c9a23c] bg-amber-soft" /> Ожидает подтверждения</span>
        <span className="flex items-center gap-1.5"><i className="h-3 w-3 rounded bg-ink" /> Визит состоялся</span>
        <span className="flex items-center gap-1.5"><i className="h-3 w-3 rounded bg-stone-300" /> Перерыв</span>
      </div>
      {!cols.length ? <Empty title="В этот день никто не работает" text="Выберите другую дату." /> : (
        <div className="overflow-x-auto rounded-3xl border border-line bg-white">
          <div style={{ minWidth: 80 + cols.length * 190 }}>
            <div className="sticky top-0 z-10 grid border-b border-line bg-white" style={{ gridTemplateColumns: `64px repeat(${cols.length}, 1fr)` }}>
              <div />
              {cols.map((m) => (
                <div key={m.id} className="flex items-center gap-2.5 border-l border-line px-3 py-3">
                  <Avatar name={m.fullName} id={m.id} photo={m.photoUrl} size={34} />
                  <div className="min-w-0"><p className="truncate text-sm font-bold">{m.fullName}</p><p className="truncate text-xs text-ink-soft">{m.specialization}</p></div>
                </div>
              ))}
            </div>
            <div className="grid" style={{ gridTemplateColumns: `64px repeat(${cols.length}, 1fr)` }}>
              <div className="relative" style={{ height: (dayEnd - dayStart) * PX }}>
                {hrs.map((h) => <span key={h} className="absolute right-2 -translate-y-1/2 text-xs font-semibold text-ink-soft" style={{ top: (h - dayStart) * PX + 10 }}>{fmtTime(h)}</span>)}
              </div>
              {cols.map((m, ci) => {
                const wh = workingHours(db, m.id, date)!
                const appts = db.appointments.filter((a) => a.masterId === m.id && a.date === date && (isActive(a) || a.status === 'COMPLETED' || a.status === 'NO_SHOW'))
                return (
                  <div key={m.id} className="relative border-l border-line" style={{ height: (dayEnd - dayStart) * PX }}
                    onClick={(e) => {
                      const r = e.currentTarget.getBoundingClientRect()
                      const t = Math.floor((dayStart + (e.clientY - r.top) / PX) / 30) * 30
                      if (t >= wh.start && t < wh.end) setManual({ masterId: m.id, time: t })
                    }}>
                    {hrs.map((h) => <div key={h} className="pointer-events-none absolute inset-x-0 border-t border-line/70" style={{ top: (h - dayStart) * PX }} />)}
                    <div className="pointer-events-none absolute inset-x-0 bg-stone-100/90" style={{ top: 0, height: (wh.start - dayStart) * PX }} />
                    <div className="pointer-events-none absolute inset-x-0 bg-stone-100/90" style={{ top: (wh.end - dayStart) * PX, bottom: 0 }} />
                    {wh.breakStart != null && wh.breakEnd != null && (
                      <div className="pointer-events-none absolute inset-x-1 flex items-center justify-center rounded-lg bg-stone-300/80 text-xs font-semibold text-stone-600" style={{ top: (wh.breakStart - dayStart) * PX, height: (wh.breakEnd - wh.breakStart) * PX }}>Перерыв</div>
                    )}
                    {appts.map((a) => {
                      const c = db.clients.find((x) => x.id === a.clientId)!
                      const s = db.services.find((x) => x.id === a.serviceId)!
                      const pending = a.status === 'PENDING'
                      return (
                        <button key={a.id} onClick={(e) => { e.stopPropagation(); setOpenId(a.id) }}
                          className={cx('absolute inset-x-1 overflow-hidden rounded-xl px-2.5 py-1.5 text-left text-xs shadow-sm transition hover:z-10 hover:shadow-lg',
                            pending ? 'pending-block border-2 border-dashed border-[#c9a23c] bg-amber-soft text-[#6d4f0c]' : a.status === 'CONFIRMED' ? 'bg-sage text-white' : a.status === 'COMPLETED' ? 'bg-ink text-white' : 'bg-rose-soft text-rose-dark')}
                          style={{ top: (a.startMin - dayStart) * PX + 1, height: a.durationMin * PX - 2 }}>
                          <span className="flex items-center gap-1 font-bold">{fmtTime(a.startMin)}{c.allergyNote && <TriangleAlert size={12} aria-label="Аллергия" />}</span>
                          <span className="block truncate font-semibold">{c.fullName}</span>
                          <span className="block truncate opacity-80">{s.name}</span>
                        </button>
                      )
                    })}
                    {isToday && nowMin >= dayStart && nowMin <= dayEnd && ci >= 0 && <div className="pointer-events-none absolute inset-x-0 z-20 border-t-2 border-rose" style={{ top: (nowMin - dayStart) * PX }} />}
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      )}
      {dayOff.length > 0 && <p className="mt-3 text-sm text-ink-soft">Не работают: {dayOff.map((m) => { const ex = db.exceptions.find((e) => e.masterId === m.id && e.date === date); return `${m.fullName}${ex ? ` (${ex.reason || 'исключение'})` : ''}` }).join(', ')}</p>}
      <AppointmentModal id={openId} onClose={() => setOpenId(null)} />
      {manual && <ManualBookingModal open onClose={() => setManual(null)} preset={{ ...manual, date }} />}
    </div>
  )
}
