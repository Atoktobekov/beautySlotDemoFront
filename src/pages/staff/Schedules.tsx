import { useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { useDB, saveSchedule, addException, removeException, affectedByException } from '../../lib/store'
import { Alert, Avatar, Badge, Button, Card, Field, Input, Modal, PageHeader, Select, Toggle, useToast, cx } from '../../components/ui'
import { DOW_LONG, EXCEPTION_LABEL, fmtDate, fmtTime, parseTime, todayStr } from '../../lib/format'
import type { ExceptionType, WorkDay } from '../../lib/types'

export function WorkSchedulesPage() {
  const db = useDB()
  const toast = useToast()
  const [mid, setMid] = useState(db.masters[0]?.id)
  const master = db.masters.find((m) => m.id === mid)!
  const initial = (): WorkDay[] => db.schedules[mid] ?? []
  const [draft, setDraft] = useState<WorkDay[]>(initial)
  const [dirtyFor, setDirtyFor] = useState(mid)
  if (dirtyFor !== mid) { setDirtyFor(mid); setDraft(initial()) }
  const [exOpen, setExOpen] = useState(false)
  const get = (d: number) => draft.find((x) => x.dayOfWeek === d)
  const upd = (d: number, p: Partial<WorkDay>) => setDraft(draft.map((x) => (x.dayOfWeek === d ? { ...x, ...p } : x)))
  const toggle = (d: number, on: boolean) => setDraft(on ? [...draft, { dayOfWeek: d, start: 600, end: 1140, breakStart: 840, breakEnd: 900 }].sort((a, b) => a.dayOfWeek - b.dayOfWeek) : draft.filter((x) => x.dayOfWeek !== d))
  const save = () => {
    for (const d of draft) {
      if (d.end <= d.start) return toast(`${DOW_LONG[d.dayOfWeek - 1]}: окончание должно быть позже начала`, 'err')
      if ((d.breakStart == null) !== (d.breakEnd == null)) return toast(`${DOW_LONG[d.dayOfWeek - 1]}: укажите оба времени перерыва`, 'err')
      if (d.breakStart != null && d.breakEnd != null && (d.breakStart < d.start || d.breakEnd > d.end || d.breakEnd <= d.breakStart)) return toast(`${DOW_LONG[d.dayOfWeek - 1]}: перерыв должен быть внутри рабочего времени`, 'err')
    }
    saveSchedule(mid, draft)
    toast('График сохранён')
  }
  const exs = db.exceptions.filter((e) => e.masterId === mid).sort((a, b) => a.date.localeCompare(b.date))
  const T = ({ v, on }: { v: number | null; on: (n: number | null) => void }) => <input type="time" step={900} value={v == null ? '' : fmtTime(v)} onChange={(e) => on(e.target.value ? parseTime(e.target.value) : null)} className="h-9 w-[104px] rounded-lg border border-line bg-white px-2 text-sm" />
  return (
    <div>
      <PageHeader title="Графики мастеров" sub="Недельный график и исключения на конкретные даты" />
      <div className="mb-6 flex flex-wrap gap-2">
        {db.masters.map((m) => (
          <button key={m.id} onClick={() => setMid(m.id)} className={cx('flex items-center gap-2 rounded-full border py-1.5 pl-1.5 pr-4 text-sm font-semibold', mid === m.id ? 'border-ink bg-ink text-white' : 'border-line bg-white')}>
            <Avatar name={m.fullName} id={m.id} size={28} />{m.fullName}
          </button>
        ))}
      </div>
      <div className="grid gap-6 xl:grid-cols-[1.4fr_1fr]">
        <Card className="p-5">
          <h2 className="mb-4 text-3xl font-semibold">Неделя · {master.fullName}</h2>
          <div className="divide-y divide-line">
            {DOW_LONG.map((name, i) => {
              const d = get(i + 1)
              return (
                <div key={name} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
                  <div className="flex w-40 items-center gap-3"><Toggle checked={!!d} onChange={(v) => toggle(i + 1, v)} label={name} /><span className={cx('text-sm font-semibold', !d && 'text-ink-soft')}>{name}</span></div>
                  {d ? (
                    <div className="flex flex-wrap items-center gap-2 text-sm">
                      <T v={d.start} on={(n) => upd(i + 1, { start: n ?? d.start })} /> <span>–</span> <T v={d.end} on={(n) => upd(i + 1, { end: n ?? d.end })} />
                      <span className="ml-3 text-ink-soft">Перерыв</span>
                      <T v={d.breakStart} on={(n) => upd(i + 1, { breakStart: n })} /> <span>–</span> <T v={d.breakEnd} on={(n) => upd(i + 1, { breakEnd: n })} />
                    </div>
                  ) : <span className="text-sm text-ink-soft">Выходной</span>}
                </div>
              )
            })}
          </div>
          <div className="mt-4 flex justify-end gap-2"><Button variant="ghost" onClick={() => setDraft(initial())}>Сбросить</Button><Button onClick={save}>Сохранить график</Button></div>
        </Card>
        <Card className="p-5">
          <div className="mb-4 flex items-center justify-between"><h2 className="text-3xl font-semibold">Исключения</h2><Button size="sm" onClick={() => setExOpen(true)}><Plus size={14} /> Добавить</Button></div>
          {exs.length ? <ul className="space-y-2">{exs.map((e) => (
            <li key={e.id} className="flex items-center gap-3 rounded-2xl bg-cream px-4 py-3 text-sm">
              <div className="flex-1"><p className="font-semibold">{fmtDate(e.date, true)} <Badge tone={e.type === 'CUSTOM_HOURS' ? 'amber' : 'rose'}>{EXCEPTION_LABEL[e.type]}</Badge></p><p className="text-xs text-ink-soft">{e.type === 'CUSTOM_HOURS' && e.start != null && e.end != null ? `${fmtTime(e.start)} – ${fmtTime(e.end)}` : ''} {e.reason}</p></div>
              <button aria-label="Удалить" onClick={() => removeException(e.id)} className="rounded-full p-2 text-ink-soft hover:bg-white hover:text-rose"><Trash2 size={16} /></button>
            </li>))}</ul> : <p className="text-sm text-ink-soft">Исключений нет.</p>}
        </Card>
      </div>
      {exOpen && <ExceptionModal masterId={mid} onClose={() => setExOpen(false)} />}
    </div>
  )
}
function ExceptionModal({ masterId, onClose }: { masterId: number; onClose: () => void }) {
  const toast = useToast()
  const db = useDB()
  const [date, setDate] = useState(todayStr())
  const [type, setType] = useState<ExceptionType>('DAY_OFF')
  const [start, setStart] = useState('11:00')
  const [end, setEnd] = useState('17:00')
  const [reason, setReason] = useState('')
  const affected = type === 'CUSTOM_HOURS' ? affectedByException(masterId, date).filter((a) => a.startMin < parseTime(start) || a.startMin + a.durationMin > parseTime(end)) : affectedByException(masterId, date)
  const save = () => {
    if (type === 'CUSTOM_HOURS' && parseTime(end) <= parseTime(start)) return toast('Окончание должно быть позже начала', 'err')
    try { addException({ masterId, date, type, start: type === 'CUSTOM_HOURS' ? parseTime(start) : null, end: type === 'CUSTOM_HOURS' ? parseTime(end) : null, reason }); toast('Исключение добавлено'); onClose() } catch (e) { toast((e as Error).message, 'err') }
  }
  return (
    <Modal open onClose={onClose} title="Добавить исключение" footer={<><Button variant="ghost" onClick={onClose}>Отмена</Button><Button onClick={save}>Добавить</Button></>}>
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <Field label="Дата"><Input type="date" min={todayStr()} value={date} onChange={(e) => setDate(e.target.value)} /></Field>
          <Field label="Тип"><Select value={type} onChange={(e) => setType(e.target.value as ExceptionType)}>{(Object.keys(EXCEPTION_LABEL) as ExceptionType[]).map((k) => <option key={k} value={k}>{EXCEPTION_LABEL[k]}</option>)}</Select></Field>
        </div>
        {type === 'CUSTOM_HOURS' && <div className="grid grid-cols-2 gap-3"><Field label="Начало"><Input type="time" value={start} onChange={(e) => setStart(e.target.value)} /></Field><Field label="Окончание"><Input type="time" value={end} onChange={(e) => setEnd(e.target.value)} /></Field></div>}
        <Field label="Комментарий"><Input value={reason} maxLength={200} onChange={(e) => setReason(e.target.value)} /></Field>
        {affected.length > 0 && (
          <Alert tone="amber">
            <p className="mb-1">На эту дату есть активные записи, которые нужно перенести:</p>
            <ul className="list-disc pl-4 font-normal">{affected.map((a) => <li key={a.id}>{fmtTime(a.startMin)} — {db.clients.find((c) => c.id === a.clientId)?.fullName}, {db.services.find((s) => s.id === a.serviceId)?.name}</li>)}</ul>
          </Alert>
        )}
      </div>
    </Modal>
  )
}
