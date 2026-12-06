import { useState } from 'react'
import { TriangleAlert } from 'lucide-react'
import { useDB, useSession, round2 } from '../../lib/store'
import { Alert, Card, Empty, PageHeader, StatusBadge, Input, Field, Button, cx } from '../../components/ui'
import { addDays, DOW_LONG, dow, fmtDate, fmtMoney, fmtTime, todayStr } from '../../lib/format'
import { AppointmentModal } from './Appointments'

export function CabinetPage() {
  const db = useDB()
  const user = useSession()!
  const master = db.masters.find((m) => m.userId === user.id)
  const t = todayStr()
  const [date, setDate] = useState(t)
  const [open, setOpen] = useState<number | null>(null)
  const [from, setFrom] = useState(t.slice(0, 8) + '01')
  const [to, setTo] = useState(t)
  if (!master) return <Empty title="Профиль мастера не привязан" text="Попросите владельца привязать вашу учётную запись к карточке мастера." />
  const mine = db.appointments.filter((a) => a.masterId === master.id && (a.status === 'PENDING' || a.status === 'CONFIRMED' || a.status === 'COMPLETED' || a.status === 'NO_SHOW'))
  const day = mine.filter((a) => a.date === date).sort((a, b) => a.startMin - b.startMin)
  const week = Array.from({ length: 8 }, (_, i) => addDays(t, i))
  const done = mine.filter((a) => a.status === 'COMPLETED' && a.date >= from && a.date <= to)
  const revenue = done.reduce((s, a) => s + (a.finalAmount ?? 0), 0)
  const payout = round2((revenue * master.salaryPercent) / 100)
  return (
    <div>
      <PageHeader title="Мой кабинет" sub={`${master.fullName} · ${master.specialization}`} />
      <div className="grid gap-6 xl:grid-cols-[1.5fr_1fr]">
        <div>
          <div className="mb-4 flex gap-2 overflow-x-auto pb-1">
            {week.map((d) => {
              const n = mine.filter((a) => a.date === d && (a.status === 'PENDING' || a.status === 'CONFIRMED')).length
              return (
                <button key={d} onClick={() => setDate(d)} className={cx('min-w-[78px] rounded-2xl border px-3 py-2 text-center', date === d ? 'border-ink bg-ink text-white' : 'border-line bg-white')}>
                  <span className="block text-[11px] font-bold uppercase">{d === t ? 'Сегодня' : DOW_LONG[dow(d) - 1].slice(0, 2)}</span>
                  <span className="font-display text-2xl font-semibold">{Number(d.slice(8))}</span>
                  <span className={cx('block text-[11px]', date === d ? 'text-white/60' : 'text-ink-soft')}>{n ? `${n} зап.` : '—'}</span>
                </button>
              )
            })}
          </div>
          <h2 className="mb-3 text-3xl font-semibold">{fmtDate(date, true)}</h2>
          {day.length ? (
            <div className="space-y-3">
              {day.map((a) => {
                const c = db.clients.find((x) => x.id === a.clientId)!
                const s = db.services.find((x) => x.id === a.serviceId)!
                return (
                  <Card key={a.id} className="p-4">
                    <button onClick={() => setOpen(a.id)} className="flex w-full items-start gap-4 text-left">
                      <div className="w-20 shrink-0"><p className="font-display text-3xl font-semibold leading-none">{fmtTime(a.startMin)}</p><p className="text-xs text-ink-soft">до {fmtTime(a.startMin + a.durationMin)}</p></div>
                      <div className="min-w-0 flex-1"><p className="font-semibold">{s.name}</p><p className="text-sm text-ink-soft">{c.fullName}</p>{a.clientComment && <p className="mt-1 text-sm italic text-ink-soft">«{a.clientComment}»</p>}</div>
                      <StatusBadge status={a.status} />
                    </button>
                    {c.allergyNote && <div className="mt-3"><Alert><span className="flex items-center gap-1.5"><TriangleAlert size={14} />{c.allergyNote}</span></Alert></div>}
                  </Card>
                )
              })}
            </div>
          ) : <Empty title="Записей нет" text="На этот день у вас нет записей." />}
        </div>
        <Card className="h-fit p-6">
          <h2 className="mb-4 text-3xl font-semibold">Мои начисления</h2>
          <div className="mb-4 grid grid-cols-2 gap-3"><Field label="С"><Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></Field><Field label="По"><Input type="date" value={to} onChange={(e) => setTo(e.target.value)} /></Field></div>
          <Button size="sm" variant="secondary" className="mb-5" onClick={() => { setFrom(t.slice(0, 8) + '01'); setTo(t) }}>Текущий месяц</Button>
          <div className="rounded-2xl bg-ink p-5 text-white"><p className="text-sm text-white/60">К начислению ({master.salaryPercent}%)</p><p className="font-display text-5xl font-semibold">{fmtMoney(payout)}</p></div>
          <dl className="mt-4 grid grid-cols-2 gap-y-2 text-sm"><dt className="text-ink-soft">Визитов</dt><dd className="text-right font-semibold">{done.length}</dd><dt className="text-ink-soft">Выручка</dt><dd className="text-right font-semibold">{fmtMoney(revenue)}</dd></dl>
        </Card>
      </div>
      <AppointmentModal id={open} onClose={() => setOpen(null)} />
    </div>
  )
}
