import { useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams, useParams } from 'react-router'
import { Clock, ChevronLeft, CheckCircle2, CalendarX2 } from 'lucide-react'
import { useDB, createBooking, ApiError, findByToken, canClientCancel, cancelByClient } from '../../lib/store'
import { activeMasters, anyMasterTimes, bookingDates, freeSlots, mastersFreeAt, minServiceDuration, nextSlots } from '../../lib/slots'
import { Avatar, Button, Card, Field, Input, Textarea, Alert, Empty, cx, useToast, StatusBadge } from '../../components/ui'
import { DateStrip, StepHeader, TimeChips } from '../../components/booking'
import { fmtDate, fmtDateLong, fmtDuration, fmtMoney, fmtRelative, fmtTime, fmtPhone } from '../../lib/format'

function Back({ to = '/' }: { to?: string }) {
  return (
    <Link to={to} className="mb-5 inline-flex items-center gap-1 text-sm font-semibold text-ink-soft hover:text-rose">
      <ChevronLeft size={16} /> Назад
    </Link>
  )
}
const Wrap = ({ children }: { children: React.ReactNode }) => <div className="mx-auto max-w-6xl px-5 py-10 sm:py-14">{children}</div>
const formUrl = (p: Record<string, string | number | null | undefined>) => {
  const q = new URLSearchParams()
  Object.entries(p).forEach(([k, v]) => v != null && q.set(k, String(v)))
  return `/book/form?${q}`
}

/* ---------- 1. Выбрать специалиста ---------- */
export function BookSpecialist() {
  const db = useDB()
  const nav = useNavigate()
  const [sp] = useSearchParams()
  const preset = Number(sp.get('m')) || null
  const [cat, setCat] = useState<number | null>(null)
  const [dateFor, setDateFor] = useState<number | null>(preset)
  const [date, setDate] = useState<string | null>(null)
  const masters = activeMasters(db)
    .filter((m) => !cat || m.categoryId === cat)
    .sort((a, b) => (a.id === preset ? -1 : b.id === preset ? 1 : 0))
  const dates = bookingDates(db)
  return (
    <Wrap>
      <Back />
      <StepHeader step={1} total={4} title="Выберите специалиста" sub="Окна показаны для самой короткой услуги мастера — услугу вы выберете на следующем шаге." />
      <div className="mb-6 flex flex-wrap gap-2">
        <Chip active={!cat} onClick={() => setCat(null)}>Все</Chip>
        {db.categories.filter((c) => c.active).map((c) => (
          <Chip key={c.id} active={cat === c.id} onClick={() => setCat(c.id)}>{c.name}</Chip>
        ))}
      </div>
      <div className="space-y-4">
        {masters.map((m) => {
          const ns = nextSlots(db, m.id)
          const open = dateFor === m.id
          const dur = minServiceDuration(db, m.id)
          const slots = open && date ? freeSlots(db, m.id, date, dur) : null
          return (
            <Card key={m.id} className={cx('p-5 sm:p-6', m.id === preset && 'ring-2 ring-rose/40')}>
              <div className="flex flex-col gap-5 sm:flex-row">
                <div className="flex items-center gap-4 sm:w-72 sm:shrink-0">
                  <Avatar name={m.fullName} id={m.id} photo={m.photoUrl} size={72} />
                  <div>
                    <h3 className="text-3xl font-semibold leading-none">{m.fullName}</h3>
                    <p className="mt-1 text-sm text-ink-soft">{m.specialization}</p>
                  </div>
                </div>
                <div className="flex-1">
                  {ns ? (
                    <>
                      <p className="mb-2 text-sm font-semibold">Ближайшее время: <span className="text-rose">{fmtRelative(ns.date)}</span></p>
                      <TimeChips times={ns.slots} onPick={(t) => nav(formUrl({ m: m.id, d: ns.date, t }))} />
                    </>
                  ) : (
                    <p className="text-sm text-ink-soft">Нет свободных окон в ближайшие {db.settings.bookingHorizonDays} дней.</p>
                  )}
                  <button onClick={() => { setDateFor(open ? null : m.id); setDate(null) }} className="mt-3 text-sm font-semibold text-rose hover:underline">
                    {open ? 'Скрыть календарь' : 'Другая дата'}
                  </button>
                </div>
              </div>
              {open && (
                <div className="mt-5 space-y-4 border-t border-line pt-5">
                  <DateStrip dates={dates} value={date} onChange={setDate} enabled={(d) => freeSlots(db, m.id, d, dur).length > 0} />
                  {slots && <TimeChips times={slots} onPick={(t) => nav(formUrl({ m: m.id, d: date, t }))} />}
                </div>
              )}
            </Card>
          )
        })}
        {!masters.length && <Empty title="Мастеров не найдено" />}
      </div>
    </Wrap>
  )
}
function Chip({ active, ...p }: { active: boolean } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button {...p} className={cx('rounded-full border px-4 py-2 text-sm font-semibold transition-colors', active ? 'border-ink bg-ink text-white' : 'border-line bg-white hover:border-ink')} />
}

/* ---------- 2. Выбрать дату и время ---------- */
export function BookDateTime() {
  const db = useDB()
  const nav = useNavigate()
  const dates = bookingDates(db)
  const [date, setDate] = useState<string | null>(null)
  const [time, setTime] = useState<number | null>(null)
  const times = date ? anyMasterTimes(db, date) : []
  const free = date && time != null ? mastersFreeAt(db, date, time) : []
  const any = () => {
    if (!date || time == null) return
    const load = (id: number) => db.appointments.filter((a) => a.masterId === id && a.date === date && (a.status === 'PENDING' || a.status === 'CONFIRMED')).length
    const pick = [...free].sort((a, b) => load(a.id) - load(b.id) || a.sortOrder - b.sortOrder)[0]
    nav(formUrl({ m: pick.id, d: date, t: time }))
  }
  return (
    <Wrap>
      <Back />
      <StepHeader step={1} total={4} title="Выберите дату и время" sub={`Запись возможна на ${db.settings.bookingHorizonDays} дней вперёд.`} />
      <div className="grid gap-8 lg:grid-cols-[1fr_1fr]">
        <div className="space-y-6">
          <Card className="p-5">
            <DateStrip dates={dates} value={date} onChange={(d) => { setDate(d); setTime(null) }} enabled={(d) => anyMasterTimes(db, d).length > 0} />
          </Card>
          {date && (
            <Card className="p-5">
              <h2 className="mb-3 text-2xl font-semibold">Свободное время, {fmtDate(date, true)}</h2>
              <TimeChips times={times} value={time} onPick={setTime} />
            </Card>
          )}
        </div>
        <div>
          {date && time != null ? (
            <Card className="p-5">
              <h2 className="mb-1 text-2xl font-semibold">Кто свободен в {fmtTime(time)}</h2>
              <p className="mb-4 text-sm text-ink-soft">Выберите мастера или доверьтесь нам.</p>
              <div className="space-y-2">
                <button onClick={any} className="flex w-full items-center justify-between rounded-2xl border border-rose bg-rose-soft px-4 py-3 text-left">
                  <span><b className="block">Любой мастер</b><span className="text-xs text-ink-soft">Назначим того, у кого меньше записей в этот день</span></span>
                  <span className="text-sm font-semibold text-rose">Выбрать</span>
                </button>
                {free.map((m) => (
                  <button key={m.id} onClick={() => nav(formUrl({ m: m.id, d: date, t: time }))} className="flex w-full items-center gap-3 rounded-2xl border border-line px-4 py-3 text-left hover:border-rose">
                    <Avatar name={m.fullName} id={m.id} photo={m.photoUrl} size={44} />
                    <span className="flex-1"><b className="block">{m.fullName}</b><span className="text-xs text-ink-soft">{m.specialization}</span></span>
                  </button>
                ))}
              </div>
            </Card>
          ) : (
            <Empty title="Выберите дату и время" text="Здесь появятся мастера, свободные в выбранное время." />
          )}
        </div>
      </div>
    </Wrap>
  )
}

/* ---------- 3. Выбрать услугу ---------- */
export function BookService() {
  const db = useDB()
  const nav = useNavigate()
  const [sp] = useSearchParams()
  const [cat, setCat] = useState<number | null>(null)
  const [sel, setSel] = useState<number | null>(Number(sp.get('s')) || null)
  const [dateFor, setDateFor] = useState<number | null>(null)
  const [date, setDate] = useState<string | null>(null)
  const service = db.services.find((s) => s.id === sel)
  const dates = bookingDates(db)
  const masters = service ? activeMasters(db).filter((m) => m.serviceIds.includes(service.id)) : []
  return (
    <Wrap>
      <Back />
      <StepHeader step={1} total={3} title="Выберите услугу" sub="После выбора услуги покажем мастеров и свободные окна под её длительность." />
      <div className="mb-6 flex flex-wrap gap-2">
        <Chip active={!cat} onClick={() => setCat(null)}>Все</Chip>
        {db.categories.filter((c) => c.active).map((c) => <Chip key={c.id} active={cat === c.id} onClick={() => setCat(c.id)}>{c.name}</Chip>)}
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {db.services.filter((s) => s.active && (!cat || s.categoryId === cat)).map((s) => (
          <button key={s.id} onClick={() => { setSel(s.id); setDateFor(null); setTimeout(() => document.getElementById('masters-list')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50) }} className={cx('rounded-2xl border bg-white p-4 text-left transition-colors', sel === s.id ? 'border-rose ring-2 ring-rose/30' : 'border-line hover:border-rose')}>
            <p className="text-xs font-bold uppercase tracking-wider text-ink-soft">{db.categories.find((c) => c.id === s.categoryId)?.name}</p>
            <h3 className="mt-1 text-2xl font-semibold leading-tight">{s.name}</h3>
            <p className="mt-1 line-clamp-2 text-sm text-ink-soft">{s.description}</p>
            <div className="mt-3 flex items-center justify-between text-sm">
              <span className="flex items-center gap-1.5 text-ink-soft"><Clock size={14} /> {fmtDuration(s.durationMin)}</span>
              <b className="text-rose">{fmtMoney(s.price)}</b>
            </div>
          </button>
        ))}
      </div>
      {service && (
        <div id="masters-list" className="mt-12 scroll-mt-24">
          <h2 className="mb-4 text-4xl font-semibold">Мастера: {service.name}</h2>
          <div className="space-y-4">
            {masters.map((m) => {
              const ns = nextSlots(db, m.id, service.durationMin)
              const open = dateFor === m.id
              const slots = open && date ? freeSlots(db, m.id, date, service.durationMin) : null
              return (
                <Card key={m.id} className="p-5">
                  <div className="flex flex-col gap-4 sm:flex-row">
                    <div className="flex items-center gap-3 sm:w-64">
                      <Avatar name={m.fullName} id={m.id} photo={m.photoUrl} size={56} />
                      <div><h3 className="text-2xl font-semibold leading-none">{m.fullName}</h3><p className="text-sm text-ink-soft">{m.specialization}</p></div>
                    </div>
                    <div className="flex-1">
                      {ns ? (<><p className="mb-2 text-sm font-semibold">Ближайшее: <span className="text-rose">{fmtRelative(ns.date)}</span></p><TimeChips times={ns.slots} onPick={(t) => nav(formUrl({ m: m.id, s: service.id, d: ns.date, t }))} /></>) : <p className="text-sm text-ink-soft">Нет свободных окон.</p>}
                      <button onClick={() => { setDateFor(open ? null : m.id); setDate(null) }} className="mt-3 text-sm font-semibold text-rose hover:underline">{open ? 'Скрыть календарь' : 'Другая дата'}</button>
                    </div>
                  </div>
                  {open && (
                    <div className="mt-4 space-y-4 border-t border-line pt-4">
                      <DateStrip dates={dates} value={date} onChange={setDate} enabled={(d) => freeSlots(db, m.id, d, service.durationMin).length > 0} />
                      {slots && <TimeChips times={slots} onPick={(t) => nav(formUrl({ m: m.id, s: service.id, d: date, t }))} />}
                    </div>
                  )}
                </Card>
              )
            })}
          </div>
        </div>
      )}
    </Wrap>
  )
}

/* ---------- 4. Форма бронирования ---------- */
const NAME_RE = /^[A-Za-zА-Яа-яЁё\s-]{2,50}$/
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
export function formatPhoneDigits(d: string) {
  const p = [d.slice(0, 3), d.slice(3, 5), d.slice(5, 7), d.slice(7, 9)].filter(Boolean)
  return p.join(' ')
}

export function BookingForm() {
  const db = useDB()
  const nav = useNavigate()
  const toast = useToast()
  const [sp, setSp] = useSearchParams()
  const masterId = Number(sp.get('m'))
  const date = sp.get('d') ?? ''
  const time = Number(sp.get('t'))
  const serviceId = Number(sp.get('s')) || null
  const master = db.masters.find((m) => m.id === masterId)
  const [f, setF] = useState({ name: '', phone: '', email: '', comment: '', consent: false })
  const [touched, setTouched] = useState(false)
  const [busy, setBusy] = useState(false)
  const [conflict, setConflict] = useState<string | null>(null)
  const services = master ? db.services.filter((s) => s.active && master.serviceIds.includes(s.id)) : []
  const service = db.services.find((s) => s.id === serviceId)
  const fits = (sId: number) => {
    const s = db.services.find((x) => x.id === sId)!
    return freeSlots(db, masterId, date, s.durationMin).includes(time)
  }
  const errors = useMemo(() => {
    const e: Record<string, string> = {}
    if (!NAME_RE.test(f.name.trim())) e.name = 'Введите имя от 2 до 50 букв'
    if (f.phone.length !== 9) e.phone = 'Введите номер в формате +996 XXX XX XX XX'
    if (!EMAIL_RE.test(f.email) || f.email.length > 100) e.email = 'Введите корректный e-mail'
    if (f.comment.length > 300) e.comment = 'Комментарий не длиннее 300 символов'
    if (!f.consent) e.consent = 'Необходимо согласие на обработку данных'
    return e
  }, [f])
  if (!master || !date || isNaN(time)) return <Wrap><Empty title="Сначала выберите время" action={<Link to="/"><Button>На главную</Button></Link>} /></Wrap>
  const end = service ? time + service.durationMin : null
  const submit = () => {
    setTouched(true)
    if (!service || Object.keys(errors).length) return
    setBusy(true)
    try {
      const a = createBooking({ name: f.name.trim(), phone: '+996' + f.phone, email: f.email.trim(), comment: f.comment.trim(), masterId, serviceId: service.id, date, startMin: time })
      nav(`/booked/${a.cancelToken}`)
    } catch (e) {
      const err = e as ApiError
      if (err.code === 409) setConflict(err.message)
      else toast(err.message, 'err')
      setBusy(false)
    }
  }
  const alt = conflict && service ? freeSlots(db, masterId, date, service.durationMin) : []
  return (
    <Wrap>
      <Back to={serviceId ? `/book/service?s=${serviceId}` : '/book/specialist'} />
      <StepHeader step={serviceId ? 3 : 4} total={serviceId ? 3 : 4} title={service ? 'Ваши данные' : 'Выберите услугу'} sub={`${master.fullName} · ${fmtDate(date, true)}, ${fmtTime(time)}`} />
      <div className="grid gap-8 lg:grid-cols-[1fr_1.1fr]">
        <div>
          <h2 className="mb-3 text-2xl font-semibold">Услуги мастера</h2>
          <div className="space-y-2">
            {services.map((s) => {
              const ok = fits(s.id)
              return (
                <button key={s.id} disabled={!ok} onClick={() => setSp((p) => { p.set('s', String(s.id)); return p }, { replace: true })} className={cx('flex w-full items-center justify-between gap-3 rounded-2xl border bg-white px-4 py-3 text-left transition-colors', serviceId === s.id ? 'border-rose ring-2 ring-rose/30' : 'border-line', ok ? 'hover:border-rose' : 'cursor-not-allowed opacity-50')}>
                  <span>
                    <b className="block">{s.name}</b>
                    <span className="text-xs text-ink-soft">{fmtDuration(s.durationMin)}{!ok && ' · не помещается в это окно'}</span>
                  </span>
                  <b className="text-rose">{fmtMoney(s.price)}</b>
                </button>
              )
            })}
          </div>
        </div>
        <Card className="p-6">
          {conflict && (
            <div className="mb-5 space-y-3">
              <Alert>{conflict}</Alert>
              <TimeChips times={alt} value={null} size="sm" onPick={(t) => { setConflict(null); setSp((p) => { p.set('t', String(t)); return p }, { replace: true }) }} />
            </div>
          )}
          {service ? (
            <div className="mb-5 rounded-2xl bg-sand p-4 text-sm">
              <div className="flex items-center gap-3">
                <Avatar name={master.fullName} id={master.id} photo={master.photoUrl} size={40} />
                <div><b className="block">{service.name}</b><span className="text-ink-soft">{master.fullName}</span></div>
                <b className="ml-auto text-lg text-rose">{fmtMoney(service.price)}</b>
              </div>
              <p className="mt-3 text-ink-soft">{fmtDateLong(date)}, {fmtTime(time)} – {fmtTime(end!)}</p>
            </div>
          ) : (
            <Alert tone="amber">Выберите услугу слева, чтобы продолжить.</Alert>
          )}
          <div className={cx('mt-4 space-y-4', !service && 'pointer-events-none opacity-50')}>
            <Field label="Имя" error={touched ? errors.name : undefined}>
              <Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="Как к вам обращаться" invalid={touched && !!errors.name} autoComplete="given-name" />
            </Field>
            <Field label="Телефон" error={touched ? errors.phone : undefined}>
              <div className="flex">
                <span className="flex items-center rounded-l-xl border border-r-0 border-line bg-sand px-3 text-sm font-semibold">+996</span>
                <Input className="rounded-l-none" inputMode="numeric" value={formatPhoneDigits(f.phone)} onChange={(e) => setF({ ...f, phone: e.target.value.replace(/\D/g, '').slice(0, 9) })} placeholder="XXX XX XX XX" invalid={touched && !!errors.phone} autoComplete="tel-national" />
              </div>
            </Field>
            <Field label="E-mail" error={touched ? errors.email : undefined} hint="Пришлём подтверждение и ссылку для отмены">
              <Input type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} placeholder="name@example.com" invalid={touched && !!errors.email} autoComplete="email" />
            </Field>
            <Field label="Комментарий (необязательно)" error={errors.comment} hint={`${f.comment.length}/300`}>
              <Textarea rows={3} value={f.comment} onChange={(e) => setF({ ...f, comment: e.target.value })} />
            </Field>
            <label className="flex items-start gap-3 text-sm">
              <input type="checkbox" className="mt-0.5 h-4 w-4 accent-[#b4534f]" checked={f.consent} onChange={(e) => setF({ ...f, consent: e.target.checked })} />
              <span>Согласен на обработку персональных данных</span>
            </label>
            {touched && errors.consent && <p className="-mt-2 text-xs font-medium text-rose">{errors.consent}</p>}
            <Button size="lg" className="w-full" onClick={submit} disabled={busy || !service}>Забронировать</Button>
          </div>
        </Card>
      </div>
    </Wrap>
  )
}

/* ---------- Заявка отправлена ---------- */
export function BookedPage() {
  const { token } = useParams()
  const db = useDB()
  const a = findByToken(token ?? '')
  if (!a) return <Wrap><Empty title="Запись не найдена" /></Wrap>
  return (
    <Wrap>
      <div className="mx-auto max-w-xl text-center">
        <CheckCircle2 size={56} className="mx-auto text-sage" />
        <h1 className="mt-4 text-5xl font-semibold">Заявка отправлена</h1>
        <p className="mt-3 text-ink-soft">Администратор свяжется с мастером и подтвердит запись. Письмо с подтверждением придёт на ваш e-mail.</p>
        <AppointmentSummary id={a.id} />
        <div className="mt-6 flex flex-wrap justify-center gap-3 text-sm">
          <Link to={`/cancel/${a.cancelToken}`} className="font-semibold text-rose hover:underline">Ссылка для отмены записи</Link>
          <span className="text-ink-soft">·</span>
          <Link to="/" className="font-semibold">На главную</Link>
        </div>
        <p className="mt-4 text-xs text-ink-soft">{db.settings.salonName}, {db.settings.salonAddress}</p>
      </div>
    </Wrap>
  )
}
function AppointmentSummary({ id }: { id: number }) {
  const db = useDB()
  const a = db.appointments.find((x) => x.id === id)!
  const s = db.services.find((x) => x.id === a.serviceId)!
  const m = db.masters.find((x) => x.id === a.masterId)!
  const c = db.clients.find((x) => x.id === a.clientId)!
  return (
    <Card className="mt-8 p-6 text-left">
      <div className="mb-3 flex items-center justify-between"><h2 className="text-2xl font-semibold">{s.name}</h2><StatusBadge status={a.status} /></div>
      <dl className="grid grid-cols-[110px_1fr] gap-y-2 text-sm">
        <dt className="text-ink-soft">Мастер</dt><dd className="font-semibold">{m.fullName}</dd>
        <dt className="text-ink-soft">Дата</dt><dd className="font-semibold">{fmtDateLong(a.date)}</dd>
        <dt className="text-ink-soft">Время</dt><dd className="font-semibold">{fmtTime(a.startMin)} – {fmtTime(a.startMin + a.durationMin)}</dd>
        <dt className="text-ink-soft">Стоимость</dt><dd className="font-semibold">{fmtMoney(a.price)}</dd>
        <dt className="text-ink-soft">Клиент</dt><dd className="font-semibold">{c.fullName}, {fmtPhone(c.phone)}</dd>
      </dl>
    </Card>
  )
}

/* ---------- Отмена по ссылке ---------- */
export function CancelPage() {
  const { token } = useParams()
  const db = useDB()
  const toast = useToast()
  const a = findByToken(token ?? '')
  if (!a) return <Wrap><Empty title="Запись не найдена" text="Проверьте ссылку из письма." /></Wrap>
  const can = canClientCancel(a)
  return (
    <Wrap>
      <div className="mx-auto max-w-xl">
        <h1 className="text-center text-5xl font-semibold">Отмена записи</h1>
        <AppointmentSummary id={a.id} />
        <div className="mt-6">
          {a.status === 'CANCELLED' || a.status === 'REJECTED' ? (
            <Alert tone="sage"><span className="flex items-center gap-2"><CalendarX2 size={16} />Запись отменена. Время мастера освобождено.</span></Alert>
          ) : can ? (
            <Button size="lg" variant="danger" className="w-full" onClick={() => { try { cancelByClient(a.cancelToken); toast('Запись отменена. Мы отправили письмо с подтверждением.') } catch (e) { toast((e as Error).message, 'err') } }}>Отменить запись</Button>
          ) : (
            <Alert tone="amber">Отмена по ссылке возможна не позднее чем за {db.settings.clientCancelDeadlineHours} ч до начала. Пожалуйста, позвоните в салон: {db.settings.salonPhone}</Alert>
          )}
        </div>
        <p className="mt-6 text-center"><Link to="/#book" className="text-sm font-semibold text-rose">Записаться заново</Link></p>
      </div>
    </Wrap>
  )
}
