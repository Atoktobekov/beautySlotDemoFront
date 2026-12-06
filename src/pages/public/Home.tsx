import { Link } from 'react-router'
import { UserRound, CalendarClock, Sparkles, ArrowRight, Clock, MapPin, Phone, Mail } from 'lucide-react'
import { useDB } from '../../lib/store'
import { activeMasters, nextSlots } from '../../lib/slots'
import { Avatar } from '../../components/ui'
import { fmtDuration, fmtMoney, fmtRelative, fmtTime } from '../../lib/format'

export function Home() {
  const db = useDB()
  const popular = [...db.services.filter((s) => s.active)].sort((a, b) => db.appointments.filter((x) => x.serviceId === b.id).length - db.appointments.filter((x) => x.serviceId === a.id).length).slice(0, 4)
  const masters = activeMasters(db)
  const modes = [
    { to: '/book/specialist', icon: UserRound, t: 'Выбрать специалиста', d: 'Знаете своего мастера — смотрите его ближайшие окна' },
    { to: '/book/datetime', icon: CalendarClock, t: 'Выбрать дату и время', d: 'Важно время, а мастер не принципиален' },
    { to: '/book/service', icon: Sparkles, t: 'Выбрать услугу', d: 'Знаете процедуру — подберём мастера и окно' },
  ]
  return (
    <>
      <section id="book" className="relative overflow-hidden bg-sand">
        <div className="pointer-events-none absolute -right-24 -top-24 h-96 w-96 rounded-full bg-rose-soft" />
        <div className="pointer-events-none absolute -bottom-32 right-40 h-72 w-72 rounded-full bg-[#e9d9c6]" />
        <div className="relative mx-auto max-w-6xl px-5 py-16 sm:py-24">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-rose">Салон красоты · Бишкек</p>
          <h1 className="mt-3 max-w-3xl text-6xl font-semibold leading-[0.95] sm:text-8xl">
            Красота <em className="text-rose">по расписанию</em>
          </h1>
          <p className="mt-5 max-w-xl text-lg text-ink-soft">{db.settings.salonName}: запишитесь к мастеру в любое время суток. Свободные окна обновляются в реальном времени.</p>
          <div className="mt-10 grid gap-4 md:grid-cols-3">
            {modes.map((m, i) => (
              <Link key={m.to} to={m.to} className="group flex flex-col rounded-3xl border border-line bg-white/90 p-6 transition hover:-translate-y-1 hover:border-rose hover:shadow-xl">
                <div className="flex items-center justify-between">
                  <span className="flex h-11 w-11 items-center justify-center rounded-full bg-rose-soft text-rose"><m.icon size={20} /></span>
                  <span className="font-display text-4xl font-semibold text-line">{i + 1}</span>
                </div>
                <h2 className="mt-5 text-3xl font-semibold">{m.t}</h2>
                <p className="mt-1 flex-1 text-sm text-ink-soft">{m.d}</p>
                <span className="mt-5 flex items-center gap-1.5 text-sm font-semibold text-rose">Начать <ArrowRight size={16} className="transition group-hover:translate-x-1" /></span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section id="services" className="mx-auto max-w-6xl px-5 py-20">
        <div className="mb-8 flex items-end justify-between">
          <h2 className="text-5xl font-semibold">Популярные услуги</h2>
          <Link to="/book/service" className="hidden text-sm font-semibold text-rose sm:block">Весь каталог →</Link>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {popular.map((s) => (
            <Link key={s.id} to={`/book/service?s=${s.id}`} className="group overflow-hidden rounded-3xl border border-line bg-white transition hover:shadow-lg">
              <div className="flex h-32 items-end bg-gradient-to-br from-rose-soft to-sand p-4">
                <span className="rounded-full bg-white/80 px-3 py-1 text-xs font-semibold">{db.categories.find((c) => c.id === s.categoryId)?.name}</span>
              </div>
              <div className="p-5">
                <h3 className="text-2xl font-semibold leading-tight">{s.name}</h3>
                <p className="mt-2 flex items-center gap-1.5 text-sm text-ink-soft"><Clock size={14} /> {fmtDuration(s.durationMin)}</p>
                <p className="mt-3 text-lg font-bold text-rose">{fmtMoney(s.price)}</p>
              </div>
            </Link>
          ))}
        </div>
      </section>

      <section id="masters" className="bg-white py-20">
        <div className="mx-auto max-w-6xl px-5">
          <h2 className="mb-8 text-5xl font-semibold">Наши мастера</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {masters.map((m) => {
              const ns = nextSlots(db, m.id, undefined, 3)
              return (
                <Link key={m.id} to={`/book/specialist?m=${m.id}`} className="rounded-3xl border border-line bg-cream p-6 text-center transition hover:-translate-y-1 hover:border-rose">
                  <Avatar name={m.fullName} id={m.id} photo={m.photoUrl} size={96} className="mx-auto" />
                  <h3 className="mt-4 text-3xl font-semibold">{m.fullName}</h3>
                  <p className="text-sm text-ink-soft">{m.specialization}</p>
                  <p className="mt-4 text-xs font-semibold text-rose">{ns ? `Ближайшее: ${fmtRelative(ns.date)}, ${ns.slots.map(fmtTime).join(' · ')}` : 'Нет свободных окон'}</p>
                </Link>
              )
            })}
          </div>
        </div>
      </section>

      <section id="about" className="mx-auto grid max-w-6xl gap-10 px-5 py-20 md:grid-cols-2">
        <div>
          <h2 className="text-5xl font-semibold">О салоне</h2>
          <p className="mt-4 text-ink-soft">Мы работаем так, чтобы вам было удобно: свободное время мастеров видно онлайн, каждую заявку подтверждает администратор, а накануне визита мы пришлём напоминание на почту.</p>
          <ul className="mt-6 space-y-3 text-sm">
            <li className="flex gap-3"><MapPin className="text-rose" size={18} /> {db.settings.salonAddress}</li>
            <li className="flex gap-3"><Clock className="text-rose" size={18} /> Ежедневно с 10:00 до 19:00</li>
            <li className="flex gap-3"><Phone className="text-rose" size={18} /> {db.settings.salonPhone}</li>
            <li className="flex gap-3"><Mail className="text-rose" size={18} /> {db.settings.salonEmail}</li>
          </ul>
        </div>
        <div className="relative min-h-64 overflow-hidden rounded-3xl border border-line bg-sand">
          <div className="absolute inset-0 opacity-60" style={{ backgroundImage: 'linear-gradient(#e0d4c5 1px, transparent 1px), linear-gradient(90deg, #e0d4c5 1px, transparent 1px)', backgroundSize: '36px 36px' }} />
          <div className="absolute left-0 top-[45%] h-3 w-full -rotate-6 bg-white" />
          <div className="absolute left-[55%] top-0 h-full w-3 rotate-12 bg-white" />
          <div className="absolute left-[52%] top-[40%] flex -translate-x-1/2 -translate-y-full flex-col items-center">
            <span className="rounded-full bg-rose px-3 py-1.5 text-xs font-bold text-white shadow-lg">Салон «Ару»</span>
            <span className="h-3 w-3 rotate-45 bg-rose" />
          </div>
        </div>
      </section>
    </>
  )
}
