import { useState } from 'react'
import { Check, X, Search, Plus, Pencil } from 'lucide-react'
import { useDB, useSession, confirmAppointment, rejectAppointment, saveClient } from '../../lib/store'
import { Alert, Badge, Button, Card, Empty, Field, Input, Modal, PageHeader, Select, StatusBadge, Textarea, useToast, cx } from '../../components/ui'
import { diffDays, fmtDate, fmtDateTime, fmtMoney, fmtPhone, fmtTime, nowBishkek, STATUS_LABEL, todayStr } from '../../lib/format'
import { AppointmentModal, ManualBookingModal, ReasonModal, useApptActions } from './Appointments'
import type { Appointment, Status } from '../../lib/types'

const minutesUntil = (a: Appointment) => diffDays(todayStr(), a.date) * 1440 + a.startMin - nowBishkek().min

/* ---------- Заявки ---------- */
export function RequestsPage() {
  const db = useDB()
  const run = useApptActions()
  const [rej, setRej] = useState<number | null>(null)
  const [open, setOpen] = useState<number | null>(null)
  const list = db.appointments.filter((a) => a.status === 'PENDING').sort((a, b) => a.date.localeCompare(b.date) || a.startMin - b.startMin)
  return (
    <div>
      <PageHeader title="Заявки" sub={list.length ? `Ожидают подтверждения: ${list.length}` : 'Все заявки обработаны'} />
      {!list.length ? <Empty title="Новых заявок нет" text="Новые онлайн-заявки появятся здесь автоматически." /> : (
        <div className="space-y-3">
          {list.map((a) => {
            const c = db.clients.find((x) => x.id === a.clientId)!
            const s = db.services.find((x) => x.id === a.serviceId)!
            const m = db.masters.find((x) => x.id === a.masterId)!
            const urgent = minutesUntil(a) < db.settings.urgentRequestHours * 60
            return (
              <Card key={a.id} className={cx('flex flex-wrap items-center gap-x-6 gap-y-3 p-5', urgent && 'border-rose bg-rose-soft/50')}>
                <button onClick={() => setOpen(a.id)} className="min-w-[200px] flex-1 text-left">
                  <p className="flex items-center gap-2 text-xl font-semibold">{c.fullName}{urgent && <Badge tone="rose">Срочно</Badge>}{c.allergyNote && <Badge tone="rose">Аллергия</Badge>}</p>
                  <p className="text-sm text-ink-soft">{fmtPhone(c.phone)} · создана {fmtDateTime(a.createdAt)}</p>
                </button>
                <div className="min-w-[180px] text-sm"><p className="font-semibold">{s.name}</p><p className="text-ink-soft">{m.fullName} · {fmtMoney(a.price)}</p></div>
                <div className="min-w-[130px] text-sm"><p className="font-semibold">{fmtDate(a.date, true)}</p><p className="text-ink-soft">{fmtTime(a.startMin)} – {fmtTime(a.startMin + a.durationMin)}</p></div>
                <div className="ml-auto flex gap-2">
                  <Button variant="danger" onClick={() => setRej(a.id)}><X size={16} /> Отклонить</Button>
                  <Button variant="success" onClick={() => run(() => confirmAppointment(a.id), 'Заявка подтверждена, клиенту отправлено письмо')}><Check size={16} /> Подтвердить</Button>
                </div>
              </Card>
            )
          })}
        </div>
      )}
      <ReasonModal open={rej != null} onClose={() => setRej(null)} presets title="Отклонить заявку" onSubmit={(r) => { run(() => rejectAppointment(rej!, r), 'Заявка отклонена, время освобождено'); setRej(null) }} />
      <AppointmentModal id={open} onClose={() => setOpen(null)} />
    </div>
  )
}

/* ---------- Записи ---------- */
export function AppointmentsPage() {
  const db = useDB()
  const [open, setOpen] = useState<number | null>(null)
  const [manual, setManual] = useState(false)
  const [f, setF] = useState({ from: '', to: '', master: '', status: '', source: '', phone: '' })
  const digits = f.phone.replace(/\D/g, '')
  const list = db.appointments
    .filter((a) => (!f.from || a.date >= f.from) && (!f.to || a.date <= f.to) && (!f.master || a.masterId === Number(f.master)) && (!f.status || a.status === f.status) && (!f.source || a.source === f.source) && (!digits || db.clients.find((c) => c.id === a.clientId)?.phone.includes(digits)))
    .sort((a, b) => b.date.localeCompare(a.date) || b.startMin - a.startMin)
  const [page, setPage] = useState(0)
  const per = 15
  return (
    <div>
      <PageHeader title="Записи" sub={`Найдено: ${list.length}`} action={<Button onClick={() => setManual(true)}><Plus size={16} /> Записать клиента</Button>} />
      <Card className="mb-4 grid gap-3 p-4 sm:grid-cols-3 lg:grid-cols-6">
        <Field label="С"><Input type="date" value={f.from} onChange={(e) => { setF({ ...f, from: e.target.value }); setPage(0) }} /></Field>
        <Field label="По"><Input type="date" value={f.to} onChange={(e) => { setF({ ...f, to: e.target.value }); setPage(0) }} /></Field>
        <Field label="Мастер"><Select value={f.master} onChange={(e) => { setF({ ...f, master: e.target.value }); setPage(0) }}><option value="">Все</option>{db.masters.map((m) => <option key={m.id} value={m.id}>{m.fullName}</option>)}</Select></Field>
        <Field label="Статус"><Select value={f.status} onChange={(e) => { setF({ ...f, status: e.target.value }); setPage(0) }}><option value="">Все</option>{(Object.keys(STATUS_LABEL) as Status[]).map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}</Select></Field>
        <Field label="Источник"><Select value={f.source} onChange={(e) => { setF({ ...f, source: e.target.value }); setPage(0) }}><option value="">Все</option><option value="ONLINE">Сайт</option><option value="ADMIN">Администратор</option></Select></Field>
        <Field label="Телефон"><Input placeholder="700…" value={f.phone} onChange={(e) => { setF({ ...f, phone: e.target.value }); setPage(0) }} /></Field>
      </Card>
      <Card className="overflow-x-auto">
        <table className="w-full min-w-[820px] text-left text-sm">
          <thead className="border-b border-line text-xs uppercase tracking-wider text-ink-soft"><tr>{['Дата и время', 'Клиент', 'Услуга', 'Мастер', 'Цена', 'Источник', 'Статус'].map((h) => <th key={h} className="px-4 py-3 font-bold">{h}</th>)}</tr></thead>
          <tbody>
            {list.slice(page * per, page * per + per).map((a) => {
              const c = db.clients.find((x) => x.id === a.clientId)!
              return (
                <tr key={a.id} onClick={() => setOpen(a.id)} className="cursor-pointer border-b border-line/60 last:border-0 hover:bg-cream">
                  <td className="px-4 py-3 font-semibold">{fmtDate(a.date, true)}, {fmtTime(a.startMin)}</td>
                  <td className="px-4 py-3">{c.fullName}<span className="block text-xs text-ink-soft">{fmtPhone(c.phone)}</span></td>
                  <td className="px-4 py-3">{db.services.find((s) => s.id === a.serviceId)?.name}</td>
                  <td className="px-4 py-3">{db.masters.find((m) => m.id === a.masterId)?.fullName}</td>
                  <td className="px-4 py-3">{fmtMoney(a.price)}</td>
                  <td className="px-4 py-3">{a.source === 'ONLINE' ? 'Сайт' : 'Админ.'}</td>
                  <td className="px-4 py-3"><StatusBadge status={a.status} /></td>
                </tr>
              )
            })}
          </tbody>
        </table>
        {!list.length && <div className="p-8 text-center text-sm text-ink-soft">Ничего не найдено</div>}
      </Card>
      {list.length > per && (
        <div className="mt-4 flex items-center justify-center gap-3 text-sm">
          <Button variant="secondary" size="sm" disabled={page === 0} onClick={() => setPage(page - 1)}>Назад</Button>
          <span>{page + 1} / {Math.ceil(list.length / per)}</span>
          <Button variant="secondary" size="sm" disabled={(page + 1) * per >= list.length} onClick={() => setPage(page + 1)}>Далее</Button>
        </div>
      )}
      <AppointmentModal id={open} onClose={() => setOpen(null)} />
      {manual && <ManualBookingModal open onClose={() => setManual(false)} />}
    </div>
  )
}

/* ---------- Клиенты ---------- */
export function ClientsPage() {
  const db = useDB()
  const [q, setQ] = useState('')
  const [sel, setSel] = useState<number | null>(null)
  const [edit, setEdit] = useState<null | 'new' | number>(null)
  const digits = q.replace(/\D/g, '')
  const list = db.clients.filter((c) => !q.trim() || c.fullName.toLowerCase().includes(q.toLowerCase()) || (digits && c.phone.includes(digits)))
  const stats = (id: number) => {
    const ap = db.appointments.filter((a) => a.clientId === id)
    const done = ap.filter((a) => a.status === 'COMPLETED')
    return { visits: done.length, paid: done.reduce((s, a) => s + (a.finalAmount ?? 0), 0), noShow: ap.filter((a) => a.status === 'NO_SHOW').length }
  }
  return (
    <div>
      <PageHeader title="Клиенты" sub={`Всего в базе: ${db.clients.length}`} action={<Button onClick={() => setEdit('new')}><Plus size={16} /> Новый клиент</Button>} />
      <div className="relative mb-4 max-w-md"><Search size={16} className="absolute left-3.5 top-3 text-ink-soft" /><Input className="pl-10" placeholder="Поиск по имени или телефону" value={q} onChange={(e) => setQ(e.target.value)} /></div>
      <Card className="overflow-x-auto">
        <table className="w-full min-w-[700px] text-left text-sm">
          <thead className="border-b border-line text-xs uppercase tracking-wider text-ink-soft"><tr>{['Клиент', 'Телефон', 'Визитов', 'Оплачено', 'Неявок', ''].map((h) => <th key={h} className="px-4 py-3 font-bold">{h}</th>)}</tr></thead>
          <tbody>
            {list.map((c) => {
              const s = stats(c.id)
              return (
                <tr key={c.id} onClick={() => setSel(c.id)} className="cursor-pointer border-b border-line/60 last:border-0 hover:bg-cream">
                  <td className="px-4 py-3 font-semibold">{c.fullName}</td>
                  <td className="px-4 py-3">{fmtPhone(c.phone)}</td>
                  <td className="px-4 py-3">{s.visits}</td>
                  <td className="px-4 py-3">{fmtMoney(s.paid)}</td>
                  <td className="px-4 py-3">{s.noShow}</td>
                  <td className="px-4 py-3">{c.allergyNote && <Badge tone="rose">Аллергия</Badge>}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
        {!list.length && <div className="p-8 text-center text-sm text-ink-soft">Клиенты не найдены</div>}
      </Card>
      {sel != null && <ClientCard id={sel} onClose={() => setSel(null)} onEdit={() => { setEdit(sel); setSel(null) }} stats={stats(sel)} />}
      {edit != null && <ClientForm id={edit === 'new' ? null : edit} onClose={() => setEdit(null)} />}
    </div>
  )
}
function ClientCard({ id, onClose, onEdit, stats }: { id: number; onClose: () => void; onEdit: () => void; stats: { visits: number; paid: number; noShow: number } }) {
  const db = useDB()
  const [open, setOpen] = useState<number | null>(null)
  const c = db.clients.find((x) => x.id === id)!
  const hist = db.appointments.filter((a) => a.clientId === id).sort((a, b) => b.date.localeCompare(a.date))
  return (
    <>
      <Modal open={!open} onClose={onClose} title={c.fullName} width="max-w-2xl" footer={<Button variant="secondary" onClick={onEdit}><Pencil size={14} /> Редактировать</Button>}>
        <div className="space-y-5">
          <div className="text-sm"><p className="font-semibold">{fmtPhone(c.phone)}</p><p className="text-ink-soft">{c.email || 'E-mail не указан'} · первое обращение {fmtDate(c.createdAt)}</p></div>
          <div className="grid grid-cols-3 gap-3">
            {[['Визитов', stats.visits], ['Оплачено', fmtMoney(stats.paid)], ['Неявок', stats.noShow]].map(([l, v]) => <div key={l as string} className="rounded-2xl bg-sand p-3 text-center"><p className="font-display text-2xl font-semibold">{v}</p><p className="text-xs text-ink-soft">{l}</p></div>)}
          </div>
          {c.allergyNote && <Alert><b>Аллергии и противопоказания:</b> {c.allergyNote}</Alert>}
          {c.notes && <div><h3 className="text-xl font-semibold">Заметки</h3><p className="text-sm text-ink-soft">{c.notes}</p></div>}
          <div>
            <h3 className="mb-2 text-xl font-semibold">История записей</h3>
            <div className="divide-y divide-line rounded-2xl border border-line bg-white text-sm">
              {hist.map((a) => (
                <button key={a.id} onClick={() => setOpen(a.id)} className="grid w-full grid-cols-[110px_1fr_auto] items-center gap-3 px-4 py-2.5 text-left hover:bg-cream">
                  <span className="font-semibold">{fmtDate(a.date)}</span>
                  <span>{db.services.find((s) => s.id === a.serviceId)?.name}<span className="block text-xs text-ink-soft">{db.masters.find((m) => m.id === a.masterId)?.fullName} · {fmtMoney(a.finalAmount ?? a.price)}</span></span>
                  <StatusBadge status={a.status} />
                </button>
              ))}
              {!hist.length && <p className="p-4 text-ink-soft">Записей пока нет</p>}
            </div>
          </div>
        </div>
      </Modal>
      <AppointmentModal id={open} onClose={() => setOpen(null)} />
    </>
  )
}
function ClientForm({ id, onClose }: { id: number | null; onClose: () => void }) {
  const db = useDB()
  const toast = useToast()
  const c = db.clients.find((x) => x.id === id)
  const [f, setF] = useState({ fullName: c?.fullName ?? '', phone: c?.phone.replace('+996', '') ?? '', email: c?.email ?? '', allergyNote: c?.allergyNote ?? '', notes: c?.notes ?? '' })
  const [err, setErr] = useState('')
  const save = () => {
    if (f.fullName.trim().length < 2) return setErr('Введите имя')
    if (f.phone.length !== 9) return setErr('Телефон: 9 цифр после +996')
    try { saveClient({ id: c?.id, ...f, fullName: f.fullName.trim(), phone: '+996' + f.phone }); toast('Клиент сохранён'); onClose() } catch (e) { setErr((e as Error).message) }
  }
  return (
    <Modal open onClose={onClose} title={c ? 'Редактировать клиента' : 'Новый клиент'} footer={<><Button variant="ghost" onClick={onClose}>Отмена</Button><Button onClick={save}>Сохранить</Button></>}>
      <div className="space-y-4">
        <Field label="Имя"><Input value={f.fullName} maxLength={50} onChange={(e) => setF({ ...f, fullName: e.target.value })} /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Телефон (+996)"><Input value={f.phone} inputMode="numeric" onChange={(e) => setF({ ...f, phone: e.target.value.replace(/\D/g, '').slice(0, 9) })} /></Field>
          <Field label="E-mail"><Input value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></Field>
        </div>
        <Field label="Аллергии и противопоказания" hint="Предупреждение будет видно в записи и в кабинете мастера"><Textarea rows={2} maxLength={300} value={f.allergyNote} onChange={(e) => setF({ ...f, allergyNote: e.target.value })} /></Field>
        <Field label="Заметки"><Textarea rows={3} maxLength={1000} value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} /></Field>
        {err && <Alert>{err}</Alert>}
      </div>
    </Modal>
  )
}
export { useSession, cx }
