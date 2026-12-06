import { useEffect, useState } from 'react'
import { Link, NavLink, Navigate, Outlet, useNavigate } from 'react-router'
import { CalendarDays, Inbox, ListChecks, Users, Clock3, Scissors, UserRound, KeyRound, BarChart3, ScrollText, Settings as Cog, LogOut, Sparkles, LayoutGrid } from 'lucide-react'
import { useDB, useSession, login, logout, ApiError, resetDemo } from '../../lib/store'
import { Button, Field, Input, cx, ToastProvider, Alert } from '../../components/ui'
import { ROLE_LABEL } from '../../lib/format'
import type { Role } from '../../lib/types'

export function StaffLogin() {
  const user = useSession()
  const nav = useNavigate()
  const [l, setL] = useState('')
  const [p, setP] = useState('')
  const [err, setErr] = useState('')
  if (user) return <Navigate to={user.role === 'MASTER' ? '/staff/cabinet' : '/staff/schedule'} replace />
  const go = (lg: string, pw: string) => {
    try {
      const u = login(lg, pw)
      nav(u.role === 'MASTER' ? '/staff/cabinet' : '/staff/schedule')
    } catch (e) {
      setErr((e as ApiError).message)
    }
  }
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="relative hidden overflow-hidden bg-ink p-12 text-cream lg:flex lg:flex-col lg:justify-between">
        <div className="absolute -bottom-32 -left-20 h-96 w-96 rounded-full bg-rose/30" />
        <Link to="/" className="relative font-display text-4xl font-bold">BeautySlot</Link>
        <div className="relative">
          <h1 className="font-display text-6xl font-semibold leading-none">Расписание<br />под контролем</h1>
          <p className="mt-4 max-w-sm text-cream/60">Заявки, записи, графики мастеров и отчёты — в одной панели.</p>
        </div>
        <p className="relative text-xs text-cream/40">Панель управления салона</p>
      </div>
      <div className="flex items-center justify-center bg-cream p-6">
        <div className="w-full max-w-sm">
          <h2 className="text-5xl font-semibold">Вход</h2>
          <p className="mt-1 text-sm text-ink-soft">Для сотрудников салона</p>
          <form className="mt-8 space-y-4" onSubmit={(e) => { e.preventDefault(); go(l, p) }}>
            <Field label="Логин"><Input value={l} onChange={(e) => setL(e.target.value)} autoComplete="username" autoFocus /></Field>
            <Field label="Пароль"><Input type="password" value={p} onChange={(e) => setP(e.target.value)} autoComplete="current-password" /></Field>
            {err && <Alert>{err}</Alert>}
            <Button size="lg" className="w-full" type="submit">Войти</Button>
          </form>
          <div className="mt-8 rounded-2xl border border-dashed border-line bg-white/70 p-4">
            <p className="mb-3 text-xs font-bold uppercase tracking-wider text-ink-soft">Демо-доступ</p>
            <div className="grid grid-cols-3 gap-2">
              {[['Владелец', 'owner'], ['Админ', 'admin'], ['Мастер', 'aigul']].map(([t, lg]) => (
                <Button key={lg} size="sm" variant="secondary" onClick={() => go(lg, 'demo')}>{t}</Button>
              ))}
            </div>
            <p className="mt-3 text-xs text-ink-soft">Логины: owner, admin, aigul — пароль demo</p>
          </div>
          <Link to="/" className="mt-6 block text-center text-sm font-semibold text-rose">← На сайт салона</Link>
        </div>
      </div>
    </div>
  )
}

interface NavItem { to: string; label: string; icon: typeof Inbox; roles: Role[]; badge?: boolean }
const NAV: NavItem[] = [
  { to: 'cabinet', label: 'Мой кабинет', icon: LayoutGrid, roles: ['MASTER'] },
  { to: 'schedule', label: 'Расписание', icon: CalendarDays, roles: ['ADMIN', 'OWNER'] },
  { to: 'requests', label: 'Заявки', icon: Inbox, roles: ['ADMIN', 'OWNER'], badge: true },
  { to: 'appointments', label: 'Записи', icon: ListChecks, roles: ['ADMIN', 'OWNER'] },
  { to: 'clients', label: 'Клиенты', icon: Users, roles: ['ADMIN', 'OWNER'] },
  { to: 'work-schedules', label: 'Графики мастеров', icon: Clock3, roles: ['ADMIN', 'OWNER'] },
  { to: 'services', label: 'Услуги и цены', icon: Scissors, roles: ['ADMIN', 'OWNER'] },
  { to: 'masters', label: 'Мастера', icon: UserRound, roles: ['ADMIN', 'OWNER'] },
  { to: 'staff', label: 'Сотрудники', icon: KeyRound, roles: ['OWNER'] },
  { to: 'reports', label: 'Отчёты', icon: BarChart3, roles: ['OWNER'] },
  { to: 'audit', label: 'Журнал действий', icon: ScrollText, roles: ['OWNER'] },
  { to: 'settings', label: 'Настройки', icon: Cog, roles: ['OWNER'] },
]

export function StaffShell({ children }: { children?: React.ReactNode }) {
  const user = useSession()
  const db = useDB()
  const nav = useNavigate()
  const [toast, setToast] = useState<string | null>(null)
  const pending = db.appointments.filter((a) => a.status === 'PENDING').length
  // имитация SSE: уведомление о новых заявках
  const [seen, setSeen] = useState(pending)
  useEffect(() => {
    if (pending > seen) setToast('Новая заявка на запись')
    setSeen(pending)
    if (pending > seen) {
      const t = setTimeout(() => setToast(null), 4000)
      return () => clearTimeout(t)
    }
  }, [pending]) // eslint-disable-line
  if (!user) return <Navigate to="/staff/login" replace />
  const items = NAV.filter((n) => n.roles.includes(user.role))
  return (
    <ToastProvider>
      <div className="flex min-h-screen bg-cream">
        <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col bg-ink text-cream lg:flex">
          <Link to="/" className="px-6 pb-2 pt-7 font-display text-3xl font-bold">BeautySlot</Link>
          <p className="px-6 pb-5 text-xs uppercase tracking-[0.18em] text-cream/40">{db.settings.salonName}</p>
          <nav className="flex-1 space-y-0.5 overflow-y-auto px-3">
            {items.map((n) => (
              <NavLink key={n.to} to={`/staff/${n.to}`} className={({ isActive }) => cx('flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition-colors', isActive ? 'bg-white/12 text-white' : 'text-cream/60 hover:bg-white/6 hover:text-white')}>
                <n.icon size={18} />
                <span className="flex-1">{n.label}</span>
                {n.badge && pending > 0 && <span className="rounded-full bg-rose px-2 py-0.5 text-xs font-bold text-white">{pending}</span>}
              </NavLink>
            ))}
          </nav>
          <div className="border-t border-white/10 p-4">
            <p className="truncate text-sm font-semibold">{user.fullName}</p>
            <p className="mb-3 text-xs text-cream/50">{ROLE_LABEL[user.role]}</p>
            <div className="flex gap-2">
              <button onClick={() => { logout(); nav('/staff/login') }} className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-white/10 py-2 text-sm font-semibold hover:bg-white/20"><LogOut size={15} /> Выйти</button>
              <button title="Сбросить демо-данные" onClick={() => { if (confirm('Сбросить демо-данные к исходным?')) resetDemo() }} className="rounded-xl bg-white/10 px-3 hover:bg-white/20"><Sparkles size={15} /></button>
            </div>
          </div>
        </aside>
        <div className="min-w-0 flex-1">
          <div className="sticky top-0 z-30 flex items-center gap-2 overflow-x-auto bg-ink px-3 py-2 lg:hidden">
            {items.map((n) => (
              <NavLink key={n.to} to={`/staff/${n.to}`} className={({ isActive }) => cx('whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-semibold', isActive ? 'bg-white text-ink' : 'text-cream/70')}>{n.label}{n.badge && pending > 0 ? ` (${pending})` : ''}</NavLink>
            ))}
            <button onClick={() => { logout(); nav('/staff/login') }} className="ml-auto text-xs font-semibold text-cream/70">Выйти</button>
          </div>
          <main className="mx-auto max-w-[1500px] p-5 lg:p-8">{children ?? <Outlet />}</main>
        </div>
        {toast && <div className="anim-pop fixed right-5 top-5 z-[70] flex items-center gap-2 rounded-2xl bg-rose px-5 py-3 text-sm font-semibold text-white shadow-2xl"><Inbox size={16} /> {toast}</div>}
      </div>
    </ToastProvider>
  )
}
export function RoleGuard({ roles, children }: { roles: Role[]; children: React.ReactNode }) {
  const user = useSession()
  if (!user) return <Navigate to="/staff/login" replace />
  if (!roles.includes(user.role)) return <Navigate to={user.role === 'MASTER' ? '/staff/cabinet' : '/staff/schedule'} replace />
  return <>{children}</>
}
