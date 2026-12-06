import type { Status, PaymentMethod } from './types'

export const BISHKEK_OFFSET = 6 * 60

export function nowBishkek(): { date: string; min: number } {
  const d = new Date(Date.now() + BISHKEK_OFFSET * 60000)
  return { date: d.toISOString().slice(0, 10), min: d.getUTCHours() * 60 + d.getUTCMinutes() }
}
export function todayStr() {
  return nowBishkek().date
}
export function addDays(date: string, n: number) {
  const d = new Date(date + 'T00:00:00Z')
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}
/** 1 = Mon … 7 = Sun */
export function dow(date: string) {
  const d = new Date(date + 'T00:00:00Z').getUTCDay()
  return d === 0 ? 7 : d
}
export function diffDays(a: string, b: string) {
  return Math.round((new Date(b + 'T00:00:00Z').getTime() - new Date(a + 'T00:00:00Z').getTime()) / 86400000)
}
export function fmtTime(min: number) {
  const h = Math.floor(min / 60)
  const m = min % 60
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
}
export function parseTime(s: string) {
  const [h, m] = s.split(':').map(Number)
  return (h || 0) * 60 + (m || 0)
}
const MONTHS = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря']
export const DOW_SHORT = ['пн', 'вт', 'ср', 'чт', 'пт', 'сб', 'вс']
export const DOW_LONG = ['Понедельник', 'Вторник', 'Среда', 'Четверг', 'Пятница', 'Суббота', 'Воскресенье']
export function fmtDate(date: string, withDow = false) {
  const d = new Date(date + 'T00:00:00Z')
  const base = `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`
  return withDow ? `${base}, ${DOW_SHORT[dow(date) - 1]}` : base
}
export function fmtDateLong(date: string) {
  return `${fmtDate(date)} ${date.slice(0, 4)}`
}
export function fmtRelative(date: string) {
  const t = todayStr()
  if (date === t) return 'сегодня'
  if (date === addDays(t, 1)) return 'завтра'
  return fmtDate(date, true)
}
export function fmtMoney(n: number) {
  return new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2 }).format(n).replace(/\u00a0/g, ' ') + ' сом'
}
export function fmtDuration(min: number) {
  if (min < 60) return `${min} мин`
  const h = Math.floor(min / 60)
  const m = min % 60
  return m ? `${h} ч ${m} мин` : `${h} ч`
}
export function fmtDateTime(iso: string) {
  const d = new Date(new Date(iso).getTime() + BISHKEK_OFFSET * 60000)
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}, ${fmtTime(d.getUTCHours() * 60 + d.getUTCMinutes())}`
}
export function fmtPhone(p: string) {
  const d = p.replace(/\D/g, '')
  if (d.length !== 12) return p
  return `+996 ${d.slice(3, 6)} ${d.slice(6, 8)} ${d.slice(8, 10)} ${d.slice(10)}`
}
export const STATUS_LABEL: Record<Status, string> = {
  PENDING: 'Ожидает подтверждения',
  CONFIRMED: 'Подтверждена',
  REJECTED: 'Отклонена',
  CANCELLED: 'Отменена',
  COMPLETED: 'Визит состоялся',
  NO_SHOW: 'Клиент не пришёл',
}
export const PAYMENT_LABEL: Record<PaymentMethod, string> = {
  CASH: 'Наличные',
  CARD: 'Банковская карта',
  TRANSFER: 'Перевод',
}
export const EXCEPTION_LABEL = {
  DAY_OFF: 'Выходной',
  SICK: 'Больничный',
  VACATION: 'Отпуск',
  CUSTOM_HOURS: 'Изменённые часы',
} as const
export const ROLE_LABEL = { OWNER: 'Владелец', ADMIN: 'Администратор', MASTER: 'Мастер' } as const
export function initials(name: string) {
  return name
    .split(' ')
    .map((s) => s[0])
    .slice(0, 2)
    .join('')
    .toUpperCase()
}
