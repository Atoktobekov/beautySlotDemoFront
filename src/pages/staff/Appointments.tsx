import { useState } from 'react'
import { AlertTriangle, ArrowRight } from 'lucide-react'
import { useDB, useSession, confirmAppointment, rejectAppointment, cancelAppointment, rescheduleAppointment, completeAppointment, noShowAppointment, canMarkVisit, createManualAppointment, saveClient, ApiError } from '../../lib/store'
import { activeMasters, freeSlots } from '../../lib/slots'
import { Alert, Badge, Button, Field, Input, Modal, Select, StatusBadge, Textarea, useToast, cx } from '../../components/ui'
import { addDays, fmtDate, fmtDateLong, fmtDateTime, fmtMoney, fmtPhone, fmtTime, PAYMENT_LABEL, todayStr } from '../../lib/format'
import type { PaymentMethod } from '../../lib/types'
import { TimeChips } from '../../components/booking'

export const REJECT_REASONS = ['Мастер не может в это время', 'Мастер заболел', 'Другое']

export function useApptActions() {
  const toast = useToast()
  return (fn: () => void, ok: string) => {
    try {
      fn()
      toast(ok)
      return true
    } catch (e) {
      toast((e as ApiError).message, 'err')
      return false
    }
  }
}

export function ReasonModal({ open, onClose, title, onSubmit, presets }: { open: boolean; onClose: () => void; title: string; onSubmit: (reason: string) => void; presets?: boolean }) {
  const [sel, setSel] = useState(presets ? REJECT_REASONS[0] : 'Другое')
  const [text, setText] = useState('')
  const reason = sel === 'Другое' ? text.trim() : sel
  return (
    <Modal open={open} onClose={onClose} title={title} footer={<><Button variant="ghost" onClick={onClose}>Назад</Button><Button disabled={!reason} onClick={() => { onSubmit(reason); setText('') }}>Подтвердить</Button></>}>
      <div className="space-y-3">
        {presets && (
          <div className="space-y-2">
            {REJECT_REASONS.map((r) => (
              <label key={r} className={cx('flex cursor-pointer items-center gap-3 rounded-xl border bg-white px-4 py-3 text-sm font-medium', sel === r ? 'border-rose' : 'border-line')}>
                <input type="radio" className="accent-[#b4534f]" checked={sel === r} onChange={() => setSel(r)} />{r}
              </label>
            ))}
          </div>
        )}
        {sel === 'Другое' && <Field label="Причина (обязательно)"><Textarea rows={3} maxLength={300} value={text} onChange={(e) => setText(e.target.value)} autoFocus /></Field>}
      </div>
    </Modal>
  )
}

export function AppointmentModal({ id, onClose }: { id: number | null; onClose: () => void }) {
  const db = useDB()
  const user = useSession()
  const run = useApptActions()
  const [mode, setMode] = useState<null | 'reject' | 'cancel' | 'resched' | 'complete'>(null)
  const a = db.appointments.find((x) => x.id === id)
  if (!a) return null
  const c = db.clients.find((x) => x.id === a.clientId)!
  const s = db.services.find((x) => x.id === a.serviceId)!
  const m = db.masters.find((x) => x.id === a.masterId)!
  const notes = db.notifications.filter((n) => n.appointmentId === a.id)
  const canVisit = canMarkVisit(a)
  const close = () => { setMode(null); onClose() }
  const staffEdit = user && user.role !== 'MASTER'
  return (
    <>
      <Modal open={!mode} onClose={close} title={s.name} width="max-w-2xl"
        footer={staffEdit && (
          <>
            {a.status === 'PENDING' && <><Button variant="danger" onClick={() => setMode('reject')}>Отклонить</Button><Button variant="success" onClick={() => run(() => confirmAppointment(a.id), 'Заявка подтверждена, клиенту отправлено письмо')}>Подтвердить</Button></>}
            {a.status === 'CONFIRMED' && (
              <>
                <Button variant="danger" onClick={() => setMode('cancel')}>Отменить</Button>
                <Button variant="secondary" onClick={() => setMode('resched')}>Перенести</Button>
                <Button variant="secondary" disabled={!canVisit} title={canVisit ? '' : 'Время начала ещё не наступило'} onClick={() => run(() => noShowAppointment(a.id), 'Отмечено: клиент не пришёл')}>Клиент не пришёл</Button>
                <Button disabled={!canVisit} title={canVisit ? '' : 'Время начала ещё не наступило'} onClick={() => setMode('complete')}>Визит состоялся</Button>
              </>
            )}
            {a.status === 'PENDING' && <Button variant="ghost" onClick={() => setMode('cancel')}>Отменить</Button>}
          </>
        )}>
        <div className="space-y-5">
          <div className="flex items-center justify-between"><StatusBadge status={a.status} /><span className="text-xs text-ink-soft">{a.source === 'ONLINE' ? 'Онлайн-заявка' : `Создал: ${a.createdBy}`}</span></div>
          {c.allergyNote && <Alert><b>Аллергии и противопоказания:</b> {c.allergyNote}</Alert>}
          <dl className="grid grid-cols-[130px_1fr] gap-y-2.5 text-sm">
            {user?.role !== 'MASTER' ? <><dt className="text-ink-soft">Клиент</dt><dd className="font-semibold">{c.fullName}, {fmtPhone(c.phone)}{c.email && <span className="block text-xs font-normal text-ink-soft">{c.email}</span>}</dd></> : <><dt className="text-ink-soft">Клиент</dt><dd className="font-semibold">{c.fullName}</dd></>}
            <dt className="text-ink-soft">Мастер</dt><dd className="font-semibold">{m.fullName}</dd>
            <dt className="text-ink-soft">Дата и время</dt><dd className="font-semibold">{fmtDateLong(a.date)}, {fmtTime(a.startMin)} – {fmtTime(a.startMin + a.durationMin)}</dd>
            <dt className="text-ink-soft">Цена</dt><dd className="font-semibold">{fmtMoney(a.price)}</dd>
            {a.status === 'COMPLETED' && <><dt className="text-ink-soft">Оплачено</dt><dd className="font-semibold">{fmtMoney(a.finalAmount ?? 0)}, {a.paymentMethod && PAYMENT_LABEL[a.paymentMethod]}</dd></>}
            {a.clientComment && <><dt className="text-ink-soft">Комментарий</dt><dd>{a.clientComment}</dd></>}
            {a.statusReason && <><dt className="text-ink-soft">Причина</dt><dd>{a.statusReason}</dd></>}
          </dl>
          {staffEdit && (
            <>
              <div>
                <h3 className="mb-2 text-xl font-semibold">История изменений</h3>
                <ol className="space-y-2 border-l-2 border-line pl-4 text-sm">
                  {[...a.history].reverse().map((h, i) => (
                    <li key={i}>
                      <span className="font-semibold">{h.details || (h.oldStatus ? `${h.oldStatus} → ${h.newStatus}` : 'Создана')}</span>
                      {h.reason && <span> — {h.reason}</span>}
                      <span className="block text-xs text-ink-soft">{h.by} · {fmtDateTime(h.at)}</span>
                    </li>
                  ))}
                </ol>
              </div>
              {notes.length > 0 && <div className="flex flex-wrap gap-1.5">{notes.map((n) => <Badge key={n.id} tone="sage">Письмо: {n.type}</Badge>)}</div>}
            </>
          )}
        </div>
      </Modal>
      <ReasonModal open={mode === 'reject'} onClose={() => setMode(null)} title="Отклонить заявку" presets onSubmit={(r) => run(() => rejectAppointment(a.id, r), 'Заявка отклонена, время освобождено') && close()} />
      <ReasonModal open={mode === 'cancel'} onClose={() => setMode(null)} title="Отменить запись" onSubmit={(r) => run(() => cancelAppointment(a.id, r), 'Запись отменена') && close()} />
      <RescheduleModal open={mode === 'resched'} onClose={() => setMode(null)} id={a.id} onDone={close} />
      <CompleteModal open={mode === 'complete'} onClose={() => setMode(null)} id={a.id} onDone={close} />
    </>
  )
}

function CompleteModal({ open, onClose, id, onDone }: { open: boolean; onClose: () => void; id: number; onDone: () => void }) {
  const db = useDB()
  const run = useApptActions()
  const a = db.appointments.find((x) => x.id === id)!
  const [amount, setAmount] = useState<string>('')
  const [method, setMethod] = useState<PaymentMethod>('CASH')
  const val = amount === '' ? a.price : Number(amount)
  return (
    <Modal open={open} onClose={onClose} title="Визит состоялся" footer={<><Button variant="ghost" onClick={onClose}>Назад</Button><Button disabled={!(val >= 0)} onClick={() => run(() => completeAppointment(id, val, method), 'Визит отмечен') && onDone()}>Сохранить</Button></>}>
      <div className="space-y-4">
        <Field label="Фактическая сумма, сом" hint={`По умолчанию — цена услуги: ${fmtMoney(a.price)}`}><Input type="number" min={0} value={amount} placeholder={String(a.price)} onChange={(e) => setAmount(e.target.value)} /></Field>
        <Field label="Способ оплаты">
          <div className="grid grid-cols-3 gap-2">
            {(Object.keys(PAYMENT_LABEL) as PaymentMethod[]).map((k) => (
              <button key={k} type="button" onClick={() => setMethod(k)} className={cx('rounded-xl border px-2 py-2.5 text-sm font-semibold', method === k ? 'border-rose bg-rose-soft text-rose-dark' : 'border-line bg-white')}>{PAYMENT_LABEL[k]}</button>
            ))}
          </div>
        </Field>
      </div>
    </Modal>
  )
}

function RescheduleModal({ open, onClose, id, onDone }: { open: boolean; onClose: () => void; id: number; onDone: () => void }) {
  const db = useDB()
  const run = useApptActions()
  const a = db.appointments.find((x) => x.id === id)!
  const [masterId, setMasterId] = useState(a.masterId)
  const [date, setDate] = useState(a.date)
  const [time, setTime] = useState<number | null>(null)
  const masters = activeMasters(db).filter((m) => m.serviceIds.includes(a.serviceId))
  const slots = freeSlots(db, masterId, date, a.durationMin, { online: false, excludeId: a.id })
  return (
    <Modal open={open} onClose={onClose} title="Перенести запись" footer={<><Button variant="ghost" onClick={onClose}>Назад</Button><Button disabled={time == null} onClick={() => run(() => rescheduleAppointment(id, masterId, date, time!), 'Запись перенесена, клиенту отправлено письмо') && onDone()}>Перенести</Button></>}>
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <Field label="Мастер"><Select value={masterId} onChange={(e) => { setMasterId(Number(e.target.value)); setTime(null) }}>{masters.map((m) => <option key={m.id} value={m.id}>{m.fullName}</option>)}</Select></Field>
          <Field label="Дата"><Input type="date" min={todayStr()} value={date} onChange={(e) => { setDate(e.target.value); setTime(null) }} /></Field>
        </div>
        <div><p className="mb-2 text-sm font-semibold">Свободные окна</p><TimeChips times={slots} value={time} onPick={setTime} /></div>
      </div>
    </Modal>
  )
}

export function ManualBookingModal({ open, onClose, preset }: { open: boolean; onClose: () => void; preset?: { masterId?: number; date?: string; time?: number } }) {
  const db = useDB()
  const run = useApptActions()
  const [q, setQ] = useState('')
  const [clientId, setClientId] = useState<number | null>(null)
  const [newC, setNewC] = useState(false)
  const [nc, setNc] = useState({ fullName: '', phone: '', email: '' })
  const [serviceId, setServiceId] = useState<number | null>(null)
  const [masterId, setMasterId] = useState<number | null>(preset?.masterId ?? null)
  const [date, setDate] = useState(preset?.date ?? todayStr())
  const [time, setTime] = useState<number | null>(preset?.time ?? null)
  const [comment, setComment] = useState('')
  const [err, setErr] = useState('')
  const norm = q.replace(/\D/g, '')
  const found = q.trim() ? db.clients.filter((c) => c.fullName.toLowerCase().includes(q.toLowerCase()) || (norm && c.phone.includes(norm))).slice(0, 5) : []
  const service = db.services.find((s) => s.id === serviceId)
  const masters = activeMasters(db).filter((m) => !serviceId || m.serviceIds.includes(serviceId))
  const slots = service && masterId ? freeSlots(db, masterId, date, service.durationMin, { online: false }) : []
  const client = db.clients.find((c) => c.id === clientId)
  const submit = () => {
    setErr('')
    try {
      let cid = clientId
      if (newC) {
        if (nc.fullName.trim().length < 2 || nc.phone.length !== 9) return setErr('Укажите имя и телефон (9 цифр после +996)')
        cid = saveClient({ fullName: nc.fullName.trim(), phone: '+996' + nc.phone, email: nc.email.trim() }).id
      }
      if (!cid || !serviceId || !masterId || time == null) return setErr('Заполните клиента, услугу, мастера и время')
      createManualAppointment({ clientId: cid, serviceId, masterId, date, startMin: time, comment })
      run(() => {}, 'Запись создана и подтверждена')
      onClose()
    } catch (e) { setErr((e as Error).message) }
  }
  return (
    <Modal open={open} onClose={onClose} title="Записать клиента" width="max-w-2xl" footer={<><Button variant="ghost" onClick={onClose}>Отмена</Button><Button onClick={submit}>Создать запись</Button></>}>
      <div className="space-y-5">
        <section>
          <h3 className="mb-2 text-xl font-semibold">1. Клиент</h3>
          {client ? (
            <div className="flex items-center justify-between rounded-xl bg-sand px-4 py-3 text-sm"><span><b>{client.fullName}</b> · {fmtPhone(client.phone)}</span><button className="font-semibold text-rose" onClick={() => setClientId(null)}>Изменить</button></div>
          ) : newC ? (
            <div className="grid gap-3 sm:grid-cols-3">
              <Input placeholder="Имя" value={nc.fullName} onChange={(e) => setNc({ ...nc, fullName: e.target.value })} />
              <Input placeholder="Телефон, 9 цифр" value={nc.phone} onChange={(e) => setNc({ ...nc, phone: e.target.value.replace(/\D/g, '').slice(0, 9) })} />
              <Input placeholder="E-mail (необяз.)" value={nc.email} onChange={(e) => setNc({ ...nc, email: e.target.value })} />
              <button className="text-left text-sm font-semibold text-rose" onClick={() => setNewC(false)}>← Найти существующего</button>
            </div>
          ) : (
            <div>
              <Input placeholder="Поиск по телефону или имени" value={q} onChange={(e) => setQ(e.target.value)} />
              <div className="mt-2 space-y-1">{found.map((c) => <button key={c.id} onClick={() => setClientId(c.id)} className="flex w-full justify-between rounded-xl border border-line bg-white px-4 py-2 text-left text-sm hover:border-rose"><b>{c.fullName}</b><span className="text-ink-soft">{fmtPhone(c.phone)}</span></button>)}</div>
              <button className="mt-2 text-sm font-semibold text-rose" onClick={() => setNewC(true)}>+ Новый клиент</button>
            </div>
          )}
        </section>
        <section className="grid gap-3 sm:grid-cols-2">
          <Field label="2. Услуга"><Select value={serviceId ?? ''} onChange={(e) => { setServiceId(Number(e.target.value) || null); setTime(null) }}><option value="">Выберите…</option>{db.services.filter((s) => s.active).map((s) => <option key={s.id} value={s.id}>{s.name} · {fmtMoney(s.price)}</option>)}</Select></Field>
          <Field label="3. Мастер"><Select value={masterId ?? ''} onChange={(e) => { setMasterId(Number(e.target.value) || null); setTime(null) }}><option value="">Выберите…</option>{masters.map((m) => <option key={m.id} value={m.id}>{m.fullName}</option>)}</Select></Field>
          <Field label="4. Дата"><Input type="date" min={todayStr()} max={addDays(todayStr(), 90)} value={date} onChange={(e) => { setDate(e.target.value); setTime(null) }} /></Field>
        </section>
        {service && masterId ? <div><p className="mb-2 text-sm font-semibold">Свободные окна, {fmtDate(date, true)}</p><TimeChips times={slots} value={time} onPick={setTime} /></div> : <p className="text-sm text-ink-soft">Выберите услугу и мастера, чтобы увидеть свободные окна.</p>}
        <Field label="Комментарий"><Textarea rows={2} value={comment} onChange={(e) => setComment(e.target.value)} /></Field>
        {err && <Alert>{err}</Alert>}
      </div>
    </Modal>
  )
}
export { AlertTriangle, ArrowRight }
