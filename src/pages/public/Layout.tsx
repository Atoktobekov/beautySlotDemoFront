import { Link, Outlet, useLocation } from 'react-router'
import { useEffect, useState } from 'react'
import { Menu, X, Phone, MapPin } from 'lucide-react'
import { useDB } from '../../lib/store'

export function PublicLayout() {
  const db = useDB()
  const [open, setOpen] = useState(false)
  const { pathname, hash } = useLocation()
  useEffect(() => {
    setOpen(false)
    if (hash) setTimeout(() => document.getElementById(hash.slice(1))?.scrollIntoView({ behavior: 'smooth' }), 50)
    else window.scrollTo(0, 0)
  }, [pathname, hash])
  const links = [
    ['/#services', 'Услуги'],
    ['/#masters', 'Мастера'],
    ['/#about', 'О салоне'],
    ['/#contacts', 'Контакты'],
  ]
  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-40 border-b border-line bg-cream/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5">
          <Link to="/" className="flex items-baseline gap-2">
            <span className="font-display text-3xl font-bold tracking-tight">BeautySlot</span>
            <span className="hidden text-xs font-semibold uppercase tracking-[0.18em] text-rose sm:inline">Ару</span>
          </Link>
          <nav className="hidden items-center gap-7 md:flex">
            {links.map(([h, l]) => (
              <Link key={h} to={h} className="text-sm font-semibold text-ink-soft hover:text-ink">
                {l}
              </Link>
            ))}
            <Link to="/#book" className="rounded-full bg-rose px-5 py-2.5 text-sm font-semibold text-white hover:bg-rose-dark">
              Записаться
            </Link>
          </nav>
          <button className="rounded-full p-2 md:hidden" aria-label="Меню" onClick={() => setOpen(!open)}>
            {open ? <X /> : <Menu />}
          </button>
        </div>
        {open && (
          <div className="flex flex-col gap-1 border-t border-line px-5 pb-4 md:hidden">
            {links.map(([h, l]) => (
              <Link key={h} to={h} onClick={() => setOpen(false)} className="py-2 font-semibold">
                {l}
              </Link>
            ))}
            <Link to="/#book" className="mt-2 rounded-full bg-rose py-3 text-center font-semibold text-white">
              Записаться
            </Link>
          </div>
        )}
      </header>
      <main className="flex-1">
        <Outlet />
      </main>
      <footer id="contacts" className="bg-ink text-cream">
        <div className="mx-auto grid max-w-6xl gap-8 px-5 py-12 md:grid-cols-3">
          <div>
            <p className="font-display text-3xl font-bold">BeautySlot</p>
            <p className="mt-2 max-w-xs text-sm text-cream/60">Онлайн-запись в {db.settings.salonName}. Выберите мастера, время и услугу за четыре шага.</p>
          </div>
          <div className="space-y-2 text-sm text-cream/80">
            <p className="flex items-center gap-2"><Phone size={15} /> {db.settings.salonPhone}</p>
            <p className="flex items-center gap-2"><MapPin size={15} /> {db.settings.salonAddress}</p>
            <p>Ежедневно, 10:00 – 19:00</p>
          </div>
          <div className="flex flex-col gap-2 text-sm text-cream/80 md:items-end">
            <a href="#" onClick={(e) => e.preventDefault()} className="hover:text-white">Политика конфиденциальности</a>
            <Link to="/staff/login" className="hover:text-white">Вход для сотрудников</Link>
          </div>
        </div>
        <div className="border-t border-white/10 py-4 text-center text-xs text-cream/40">Учебный проект. Все данные вымышлены.</div>
      </footer>
    </div>
  )
}
