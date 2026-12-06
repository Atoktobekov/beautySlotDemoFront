import { useState } from 'react'
import { Download } from 'lucide-react'
import { useDB, useSession, summaryReport, masterReport, serviceReport, saveSettings, round2, inPeriod } from '../../lib/store'
import { Alert, Avatar, Badge, Button, Card, Empty, Field, Input, PageHeader, Select, useToast, cx } from '../../components/ui'
import { addDays, fmtDate, fmtDateTime, fmtMoney, fmtTime, todayStr, parseTime } from '../../lib/format'
import type { Settings } from '../../lib/types'

function download(name: string, rows: (string | number)[][]) {
  const csv = '\ufeff' + rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(';')).join('\n')
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
  a.download = name
  a.click()
}

/* ---------- Отчёты ---------- */
export function ReportsPage() {
  const db = useDB()
  const t = todayStr()
  const [from, setFrom] = useState(t.slice(0, 8) + '01')
  const [to, setTo] = useState(t)
  const [tab, setTab] = useState<'summary' | 'masters' | 'services'>('summary')
  void db
  const sum = summaryReport(from, to)
  const ms = masterReport(from, to)
  const sv = serviceReport(from, to)
  const maxRev = Math.max(1, ...sv.map((x) => x.revenue))
  const preset = (days: number) => { setTo(t); setFrom(addDays(t, -days)) }
  const exp = () => {
    if (tab === 'summary') download('summary.csv', [['Показатель', 'Значение'], ['Визитов', sum.visits], ['Выручка', sum.revenue], ['Средний чек', round2(sum.avg)], ['Отмены', sum.cancelled], ['Неявки', sum.noShow], ['Доля неявок %', round2(sum.noShowRate)]])
    if (tab === 'masters') download('masters.csv', [['Мастер', 'Визитов', 'Выручка', 'Загрузка %', 'Процент', 'Начисление'], ...ms.map((m) => [m.master.fullName, m.visits, m.revenue, round2(m.load), m.percent, m.payout])])
    if (tab === 'services') download('services.csv', [['Услуга', 'Оказано', 'Выручка'], ...sv.map((s) => [s.service.name, s.count, s.revenue])])
  }
  return (
    <div>
      <PageHeader title="Отчёты" sub={`${fmtDate(from)} — ${fmtDate(to)}`} action={<Button variant="secondary" onClick={exp}><Download size={16} /> CSV</Button>} />
      <Card className="mb-6 flex flex-wrap items-end gap-4 p-4">
        <Field label="С"><Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></Field>
        <Field label="По"><Input type="date" value={to} onChange={(e) => setTo(e.target.value)} /></Field>
        <div className="flex gap-2"><Button size="sm" variant="secondary" onClick={() => { setFrom(t.slice(0, 8) + '01'); setTo(t) }}>Текущий месяц</Button><Button size="sm" variant="secondary" onClick={() => preset(7)}>7 дней</Button><Button size="sm" variant="secondary" onClick={() => preset(30)}>30 дней</Button></div>
      </Card>
      <div className="mb-6 flex gap-2">
        {([['summary', 'Сводка'], ['masters', 'Мастера и зарплата'], ['services', 'Услуги']] as const).map(([k, l]) => <button key={k} onClick={() => setTab(k)} className={cx('rounded-full border px-4 py-2 text-sm font-semibold', tab === k ? 'border-ink bg-ink text-white' : 'border-line bg-white')}>{l}</button>)}
      </div>
      {tab === 'summary' && (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {[['Выручка', fmtMoney(sum.revenue), true], ['Визитов', sum.visits], ['Средний чек', fmtMoney(round2(sum.avg))], ['Отмены и отклонения', sum.cancelled], ['Неявки', sum.noShow], ['Доля неявок', round2(sum.noShowRate) + '%']].map(([l, v, big]) => (
            <Card key={l as string} className={cx('p-6', !!big && 'bg-ink text-white')}><p className={cx('text-sm font-semibold', big ? 'text-white/60' : 'text-ink-soft')}>{l}</p><p className="mt-1 font-display text-5xl font-semibold">{v}</p></Card>
          ))}
        </div>
      )}
      {tab === 'masters' && (
        <Card className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="border-b border-line text-xs uppercase tracking-wider text-ink-soft"><tr>{['Мастер', 'Визитов', 'Выручка', 'Загрузка', 'Процент', 'К начислению'].map((h) => <th key={h} className="px-4 py-3 font-bold">{h}</th>)}</tr></thead>
            <tbody>
              {ms.map((m) => (
                <tr key={m.master.id} className="border-b border-line/60 last:border-0">
                  <td className="px-4 py-3"><div className="flex items-center gap-2.5"><Avatar name={m.master.fullName} id={m.master.id} size={32} /><b>{m.master.fullName}</b></div></td>
                  <td className="px-4 py-3">{m.visits}</td><td className="px-4 py-3">{fmtMoney(m.revenue)}</td>
                  <td className="px-4 py-3"><div className="flex items-center gap-2"><div className="h-2 w-24 rounded-full bg-sand"><div className="h-2 rounded-full bg-rose" style={{ width: `${m.load}%` }} /></div>{Math.round(m.load)}%</div></td>
                  <td className="px-4 py-3">{m.percent}%</td><td className="px-4 py-3 text-base font-bold text-rose">{fmtMoney(m.payout)}</td>
                </tr>
              ))}
              <tr className="bg-cream font-bold"><td className="px-4 py-3">Итого</td><td className="px-4 py-3">{ms.reduce((s, m) => s + m.visits, 0)}</td><td className="px-4 py-3">{fmtMoney(ms.reduce((s, m) => s + m.revenue, 0))}</td><td /><td /><td className="px-4 py-3">{fmtMoney(round2(ms.reduce((s, m) => s + m.payout, 0)))}</td></tr>
            </tbody>
          </table>
          <p className="border-t border-line px-4 py-3 text-xs text-ink-soft">Начисление = выручка по визитам со статусом «Визит состоялся» × процент мастера / 100. Отмены и неявки не учитываются.</p>
        </Card>
      )}
      {tab === 'services' && (sv.length ? (
        <Card className="space-y-4 p-6">
          {sv.map((s) => (
            <div key={s.service.id}>
              <div className="mb-1 flex justify-between text-sm"><b>{s.service.name}</b><span>{s.count} шт. · <b>{fmtMoney(s.revenue)}</b></span></div>
              <div className="h-2.5 rounded-full bg-sand"><div className="h-2.5 rounded-full bg-rose" style={{ width: `${(s.revenue / maxRev) * 100}%` }} /></div>
            </div>
          ))}
        </Card>
      ) : <Empty title="Нет данных за период" />)}
    </div>
  )
}

/* ---------- Журнал ---------- */
export function AuditPage() {
  const db = useDB()
  const [user, setUser] = useState('')
  const [action, setAction] = useState('')
  const [from, setFrom] = useState('')
  const actions = [...new Set(db.audit.map((a) => a.action))]
  const names = [...new Set(db.audit.map((a) => a.userName))]
  const list = db.audit.filter((a) => (!user || a.userName === user) && (!action || a.action === action) && (!from || a.at.slice(0, 10) >= from))
  return (
    <div>
      <PageHeader title="Журнал действий" sub="Только просмотр. Записи не редактируются и не удаляются." />
      <Card className="mb-4 grid gap-3 p-4 sm:grid-cols-3">
        <Field label="Сотрудник"><Select value={user} onChange={(e) => setUser(e.target.value)}><option value="">Все</option>{names.map((n) => <option key={n}>{n}</option>)}</Select></Field>
        <Field label="Действие"><Select value={action} onChange={(e) => setAction(e.target.value)}><option value="">Все</option>{actions.map((n) => <option key={n}>{n}</option>)}</Select></Field>
        <Field label="Начиная с даты"><Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></Field>
      </Card>
      <Card className="overflow-x-auto">
        <table className="w-full min-w-[760px] text-left text-sm">
          <thead className="border-b border-line text-xs uppercase tracking-wider text-ink-soft"><tr>{['Когда', 'Кто', 'Действие', 'Объект', 'Подробности', 'IP'].map((h) => <th key={h} className="px-4 py-3 font-bold">{h}</th>)}</tr></thead>
          <tbody>
            {list.slice(0, 100).map((a) => (
              <tr key={a.id} className="border-b border-line/60 last:border-0">
                <td className="whitespace-nowrap px-4 py-2.5">{fmtDateTime(a.at)}</td><td className="px-4 py-2.5">{a.userName}</td>
                <td className="px-4 py-2.5"><Badge>{a.action}</Badge></td><td className="px-4 py-2.5 text-ink-soft">{a.entity} #{a.entityId}</td><td className="px-4 py-2.5">{a.details}</td><td className="px-4 py-2.5 text-ink-soft">{a.ip}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {!list.length && <div className="p-8 text-center text-sm text-ink-soft">Записей нет</div>}
      </Card>
    </div>
  )
}

/* ---------- Настройки ---------- */
export function SettingsPage() {
  const db = useDB()
  const toast = useToast()
  const [s, setS] = useState<Settings>(db.settings)
  const num = (k: keyof Settings, label: string, hint?: string, step = 1) => (
    <Field label={label} hint={hint}><Input type="number" min={0} step={step} value={s[k] as number} onChange={(e) => setS({ ...s, [k]: Number(e.target.value) })} /></Field>
  )
  const txt = (k: keyof Settings, label: string) => <Field label={label}><Input value={s[k] as string} onChange={(e) => setS({ ...s, [k]: e.target.value })} /></Field>
  const save = () => {
    if (s.slotStepMin < 5 || s.bufferMin < 0 || s.bookingHorizonDays < 1) return toast('Проверьте значения параметров записи', 'err')
    if (!/^\d{2}:\d{2}$/.test(s.reminderTime) || parseTime(s.reminderTime) > 1439) return toast('Время напоминания в формате ЧЧ:ММ', 'err')
    saveSettings(s); toast('Настройки сохранены')
  }
  return (
    <div className="max-w-4xl">
      <PageHeader title="Настройки" sub="Параметры салона и онлайн-записи" action={<Button onClick={save}>Сохранить</Button>} />
      <div className="space-y-6">
        <Card className="p-6"><h2 className="mb-4 text-3xl font-semibold">Салон</h2><div className="grid gap-4 sm:grid-cols-2">{txt('salonName', 'Название')}{txt('salonPhone', 'Телефон')}{txt('salonAddress', 'Адрес')}{txt('salonEmail', 'E-mail')}</div></Card>
        <Card className="p-6"><h2 className="mb-4 text-3xl font-semibold">Онлайн-запись</h2>
          <div className="grid gap-4 sm:grid-cols-3">
            {num('slotStepMin', 'Шаг сетки, мин', 'Интервал между временами начала', 5)}{num('bufferMin', 'Буфер, мин', 'Уборка после услуги', 5)}{num('bookingHorizonDays', 'Горизонт записи, дней')}
            {num('minLeadTimeMin', 'Лид-тайм, мин', 'Минимум до начала через сайт')}{num('clientCancelDeadlineHours', 'Отмена клиентом, часов до визита')}{num('maxActiveBookingsPerPhone', 'Лимит записей на телефон')}
            {num('urgentRequestHours', 'Срочная заявка, часов')}{txt('reminderTime', 'Время напоминаний')}
            <Field label="Округление сумм"><Select value={s.moneyRoundingMode} onChange={(e) => setS({ ...s, moneyRoundingMode: e.target.value })}><option>HALF_UP</option><option>HALF_EVEN</option><option>DOWN</option><option>UP</option></Select></Field>
          </div>
          <div className="mt-4"><Alert tone="amber">Часовой пояс: {s.timezone}. Изменения применяются к новым расчётам свободных окон.</Alert></div>
        </Card>
      </div>
    </div>
  )
}
export { useSession, inPeriod, fmtTime }
