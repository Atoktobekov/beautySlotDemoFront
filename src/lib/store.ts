import { useSyncExternalStore } from 'react'
import type { Appointment, DB, ExceptionType, Master, PaymentMethod, Role, Service, Category, Settings, User, WorkDay, Client, Status } from './types'
import { makeSeed } from './seed'
import { freeSlots, isActive } from './slots'
import { diffDays, nowBishkek, todayStr } from './format'

const KEY = 'beautyslot-db-v1'
const SESSION = 'beautyslot-session-v1'

function load(): DB {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) return JSON.parse(raw)
  } catch {
    /* ignore */
  }
  return makeSeed()
}
let db: DB = load()
let session: number | null = (() => {
  const v = sessionStorage.getItem(SESSION)
  return v ? Number(v) : null
})()
const listeners = new Set<() => void>()
let version = 0
function emit() {
  version++
  try {
    localStorage.setItem(KEY, JSON.stringify(db))
  } catch {
    /* ignore */
  }
  listeners.forEach((l) => l())
}
function subscribe(l: () => void) {
  listeners.add(l)
  return () => listeners.delete(l)
}
// синхронизация между вкладками (имитация SSE)
window.addEventListener('storage', (e) => {
  if (e.key === KEY && e.newValue) {
    db = JSON.parse(e.newValue)
    version++
    listeners.forEach((l) => l())
  }
})
const getVersion = () => version

export function useDB(): DB {
  useSyncExternalStore(subscribe, getVersion)
  return db
}
export function getDB() {
  return db
}
export function useSession(): User | null {
  useSyncExternalStore(subscribe, getVersion)
  return session ? (db.users.find((u) => u.id === session) ?? null) : null
}
export function resetDemo() {
  db = makeSeed()
  emit()
}

export class ApiError extends Error {
  code: number
  constructor(message: string, code = 400) {
    super(message)
    this.code = code
  }
}

const nextId = () => ++db.seq
const nowIso = () => new Date().toISOString()
function actor() {
  return session ? (db.users.find((u) => u.id === session)?.fullName ?? 'Система') : 'Система'
}
function log(action: string, entity: string, entityId: number, details = '') {
  db.audit.unshift({ id: nextId(), userName: actor(), action, entity, entityId, details, ip: '10.0.0.' + (10 + (session ?? 0)), at: nowIso() })
}
function notify(a: Appointment, type: DB['notifications'][number]['type']) {
  const c = db.clients.find((x) => x.id === a.clientId)
  if (!c?.email) return
  db.notifications.push({ id: nextId(), appointmentId: a.id, type, email: c.email, status: 'SENT', attempts: 1, at: nowIso() })
}
function setStatus(a: Appointment, status: Status, details = '', reason = '', by?: string) {
  a.history.push({ oldStatus: a.status, newStatus: status, details, reason, by: by ?? actor(), at: nowIso() })
  a.status = status
  a.statusReason = reason || a.statusReason
}
const apptStart = (a: Appointment) => a.date + ' ' + String(a.startMin).padStart(4, '0')

/* ---------- Авторизация ---------- */
export function login(loginName: string, password: string): User {
  const u = db.users.find((x) => x.login === loginName.trim() && x.password === password && x.active)
  if (!u) throw new ApiError('Неверный логин или пароль', 401)
  session = u.id
  sessionStorage.setItem(SESSION, String(u.id))
  log('LOGIN', 'user', u.id)
  emit()
  return u
}
export function logout() {
  session = null
  sessionStorage.removeItem(SESSION)
  emit()
}

/* ---------- Публичные ---------- */
export interface BookingInput {
  name: string
  phone: string
  email: string
  comment: string
  masterId: number
  serviceId: number
  date: string
  startMin: number
}
export function createBooking(i: BookingInput): Appointment {
  const s = db.services.find((x) => x.id === i.serviceId)
  const m = db.masters.find((x) => x.id === i.masterId)
  if (!s || !m || !m.serviceIds.includes(s.id)) throw new ApiError('Мастер не выполняет эту услугу')
  const active = db.appointments.filter((a) => {
    const c = db.clients.find((x) => x.id === a.clientId)
    return c?.phone === i.phone && isActive(a) && (a.date > todayStr() || (a.date === todayStr() && a.startMin >= nowBishkek().min))
  })
  if (active.length >= db.settings.maxActiveBookingsPerPhone)
    throw new ApiError(`С одного номера можно иметь не более ${db.settings.maxActiveBookingsPerPhone} активных записей. Позвоните в салон: ${db.settings.salonPhone}`, 429)
  if (!freeSlots(db, i.masterId, i.date, s.durationMin).includes(i.startMin)) throw new ApiError('Это время только что заняли, выберите другое', 409)
  let c = db.clients.find((x) => x.phone === i.phone)
  if (!c) {
    c = { id: nextId(), fullName: i.name, phone: i.phone, email: i.email, allergyNote: '', notes: '', createdAt: todayStr() }
    db.clients.push(c)
  } else if (!c.email) c.email = i.email
  return insertAppointment(c.id, i, s, 'ONLINE', 'PENDING')
}
function insertAppointment(clientId: number, i: { masterId: number; serviceId: number; date: string; startMin: number; comment: string }, s: Service, source: 'ONLINE' | 'ADMIN', status: Status) {
  const a: Appointment = {
    id: nextId(),
    clientId,
    masterId: i.masterId,
    serviceId: s.id,
    date: i.date,
    startMin: i.startMin,
    durationMin: s.durationMin,
    price: s.price,
    status,
    source,
    clientComment: i.comment,
    cancelToken: crypto.randomUUID(),
    statusReason: '',
    finalAmount: null,
    paymentMethod: null,
    createdBy: source === 'ADMIN' ? actor() : '',
    createdAt: nowIso(),
    history: [{ oldStatus: null, newStatus: status, details: source === 'ADMIN' ? 'Ручная запись' : 'Создана заявка на сайте', reason: '', by: source === 'ADMIN' ? actor() : 'Клиент', at: nowIso() }],
  }
  db.appointments.push(a)
  notify(a, status === 'PENDING' ? 'BOOKING_RECEIVED' : 'CONFIRMED')
  emit()
  return a
}
export function findByToken(token: string) {
  return db.appointments.find((a) => a.cancelToken === token) ?? null
}
export function canClientCancel(a: Appointment) {
  if (!isActive(a)) return false
  const hoursLeft = (diffDays(todayStr(), a.date) * 1440 + a.startMin - nowBishkek().min) / 60
  return hoursLeft >= db.settings.clientCancelDeadlineHours
}
export function cancelByClient(token: string) {
  const a = findByToken(token)
  if (!a) throw new ApiError('Запись не найдена', 404)
  if (!canClientCancel(a)) throw new ApiError('Отмена по ссылке недоступна. Позвоните в салон.', 409)
  setStatus(a, 'CANCELLED', 'Отмена клиентом по ссылке', 'Отменено клиентом', 'Клиент')
  notify(a, 'CANCELLED')
  emit()
}

/* ---------- Админ ---------- */
function need(id: number) {
  const a = db.appointments.find((x) => x.id === id)
  if (!a) throw new ApiError('Запись не найдена', 404)
  return a
}
function transitionError(): never {
  throw new ApiError('Недопустимое изменение статуса', 409)
}
export function confirmAppointment(id: number) {
  const a = need(id)
  if (a.status !== 'PENDING') transitionError()
  setStatus(a, 'CONFIRMED', 'Согласовано с мастером')
  notify(a, 'CONFIRMED')
  log('APPOINTMENT_CONFIRM', 'appointment', id)
  emit()
}
export function rejectAppointment(id: number, reason: string) {
  const a = need(id)
  if (a.status !== 'PENDING') transitionError()
  if (!reason.trim()) throw new ApiError('Укажите причину')
  setStatus(a, 'REJECTED', '', reason)
  notify(a, 'REJECTED')
  log('APPOINTMENT_REJECT', 'appointment', id, reason)
  emit()
}
export function cancelAppointment(id: number, reason: string) {
  const a = need(id)
  if (!isActive(a)) transitionError()
  if (!reason.trim()) throw new ApiError('Укажите причину')
  setStatus(a, 'CANCELLED', '', reason)
  notify(a, 'CANCELLED')
  log('APPOINTMENT_CANCEL', 'appointment', id, reason)
  emit()
}
export function rescheduleAppointment(id: number, masterId: number, date: string, startMin: number) {
  const a = need(id)
  if (a.status !== 'CONFIRMED') transitionError()
  if (!freeSlots(db, masterId, date, a.durationMin, { online: false, excludeId: id }).includes(startMin))
    throw new ApiError('Это время только что заняли, выберите другое', 409)
  const old = `${a.date} ${Math.floor(a.startMin / 60)}:${String(a.startMin % 60).padStart(2, '0')}, мастер №${a.masterId}`
  a.history.push({ oldStatus: 'CONFIRMED', newStatus: 'CONFIRMED', details: `Перенос: было ${old}`, reason: '', by: actor(), at: nowIso() })
  a.masterId = masterId
  a.date = date
  a.startMin = startMin
  notify(a, 'RESCHEDULED')
  log('APPOINTMENT_RESCHEDULE', 'appointment', id, old)
  emit()
}
function started(a: Appointment) {
  return apptStart(a) <= todayStr() + ' ' + String(nowBishkek().min).padStart(4, '0')
}
export function canMarkVisit(a: Appointment) {
  return a.status === 'CONFIRMED' && started(a)
}
export function completeAppointment(id: number, amount: number, method: PaymentMethod) {
  const a = need(id)
  if (a.status !== 'CONFIRMED') transitionError()
  if (!started(a)) throw new ApiError('Время начала записи ещё не наступило', 409)
  if (!(amount >= 0)) throw new ApiError('Сумма не может быть отрицательной')
  a.finalAmount = amount
  a.paymentMethod = method
  setStatus(a, 'COMPLETED', `Оплата ${amount}`)
  log('APPOINTMENT_COMPLETE', 'appointment', id, `${amount} / ${method}`)
  emit()
}
export function noShowAppointment(id: number) {
  const a = need(id)
  if (a.status !== 'CONFIRMED') transitionError()
  if (!started(a)) throw new ApiError('Время начала записи ещё не наступило', 409)
  setStatus(a, 'NO_SHOW')
  log('APPOINTMENT_NO_SHOW', 'appointment', id)
  emit()
}
export function createManualAppointment(i: { clientId: number; masterId: number; serviceId: number; date: string; startMin: number; comment: string }) {
  const s = db.services.find((x) => x.id === i.serviceId)!
  if (!freeSlots(db, i.masterId, i.date, s.durationMin, { online: false }).includes(i.startMin)) throw new ApiError('Это время только что заняли, выберите другое', 409)
  const a = insertAppointment(i.clientId, i, s, 'ADMIN', 'CONFIRMED')
  return a
}
export function saveClient(c: Partial<Client> & { fullName: string; phone: string }): Client {
  const dup = db.clients.find((x) => x.phone === c.phone && x.id !== c.id)
  if (dup) throw new ApiError('Клиент с таким телефоном уже существует', 409)
  if (c.id) {
    const ex = db.clients.find((x) => x.id === c.id)!
    Object.assign(ex, c)
    emit()
    return ex
  }
  const n: Client = { id: nextId(), email: '', allergyNote: '', notes: '', createdAt: todayStr(), ...c }
  db.clients.push(n)
  emit()
  return n
}
export function saveSchedule(masterId: number, days: WorkDay[]) {
  db.schedules[masterId] = days
  log('SCHEDULE_UPDATE', 'master', masterId)
  emit()
}
export function affectedByException(masterId: number, date: string) {
  return db.appointments.filter((a) => a.masterId === masterId && a.date === date && isActive(a))
}
export function addException(e: { masterId: number; date: string; type: ExceptionType; start: number | null; end: number | null; reason: string }) {
  if (db.exceptions.some((x) => x.masterId === e.masterId && x.date === e.date)) throw new ApiError('На эту дату уже есть исключение', 409)
  db.exceptions.push({ id: nextId(), ...e })
  log('SCHEDULE_UPDATE', 'master', e.masterId, `Исключение ${e.date} ${e.type}`)
  emit()
}
export function removeException(id: number) {
  db.exceptions = db.exceptions.filter((x) => x.id !== id)
  log('SCHEDULE_UPDATE', 'schedule_exception', id, 'Удалено исключение')
  emit()
}

/* ---------- Владелец ---------- */
export function saveCategory(c: Partial<Category> & { name: string }) {
  if (c.id) Object.assign(db.categories.find((x) => x.id === c.id)!, c)
  else db.categories.push({ id: nextId(), sortOrder: db.categories.length + 1, active: true, ...c })
  log('SERVICE_UPDATE', 'category', c.id ?? 0, c.name)
  emit()
}
export function saveService(s: Partial<Service> & { name: string; categoryId: number; durationMin: number; price: number }) {
  if (s.durationMin < 15 || s.durationMin > 480 || s.durationMin % 15) throw new ApiError('Длительность от 15 до 480 мин, кратна 15')
  if (!(s.price > 0)) throw new ApiError('Цена должна быть больше 0')
  if (s.id) {
    const ex = db.services.find((x) => x.id === s.id)!
    log('SERVICE_UPDATE', 'service', s.id, ex.price !== s.price ? `Цена ${ex.price} → ${s.price}` : s.name)
    Object.assign(ex, s)
  } else {
    const n = { id: nextId(), description: '', active: true, ...s } as Service
    db.services.push(n)
    log('SERVICE_UPDATE', 'service', n.id, 'Создана услуга ' + s.name)
  }
  emit()
}
export function saveMaster(m: Partial<Master> & { fullName: string }) {
  if (m.id) Object.assign(db.masters.find((x) => x.id === m.id)!, m)
  else {
    const id = nextId()
    db.masters.push({ id, userId: null, specialization: '', description: '', photoUrl: '', salaryPercent: 40, sortOrder: db.masters.length + 1, active: true, serviceIds: [], categoryId: 1, ...m })
    db.schedules[id] = []
  }
  log('MASTER_UPDATE', 'master', m.id ?? 0, m.fullName)
  emit()
}
export function saveUser(u: Partial<User> & { fullName: string; login: string; role: Role }) {
  if (db.users.some((x) => x.login === u.login && x.id !== u.id)) throw new ApiError('Такой логин уже занят', 409)
  if (u.id) Object.assign(db.users.find((x) => x.id === u.id)!, u)
  else db.users.push({ id: nextId(), password: 'demo', active: true, ...u })
  log('USER_UPDATE', 'user', u.id ?? 0, u.login)
  emit()
}
export function resetPassword(id: number) {
  const p = Math.random().toString(36).slice(2, 10)
  db.users.find((x) => x.id === id)!.password = p
  log('USER_UPDATE', 'user', id, 'Сброс пароля')
  emit()
  return p
}
export function saveSettings(s: Settings) {
  db.settings = s
  log('SETTINGS_UPDATE', 'settings', 0)
  emit()
}

/* ---------- Отчёты ---------- */
export function round2(n: number) {
  return Math.round((n + Number.EPSILON) * 100) / 100
}
export function inPeriod(a: Appointment, from: string, to: string) {
  return a.date >= from && a.date <= to
}
export function summaryReport(from: string, to: string) {
  const list = db.appointments.filter((a) => inPeriod(a, from, to))
  const done = list.filter((a) => a.status === 'COMPLETED')
  const revenue = done.reduce((s, a) => s + (a.finalAmount ?? 0), 0)
  const cancelled = list.filter((a) => a.status === 'CANCELLED' || a.status === 'REJECTED').length
  const noShow = list.filter((a) => a.status === 'NO_SHOW').length
  const base = done.length + noShow
  return { visits: done.length, revenue, avg: done.length ? revenue / done.length : 0, cancelled, noShow, noShowRate: base ? (noShow / base) * 100 : 0 }
}
export function masterReport(from: string, to: string) {
  return db.masters.map((m) => {
    const done = db.appointments.filter((a) => a.masterId === m.id && a.status === 'COMPLETED' && inPeriod(a, from, to))
    const revenue = done.reduce((s, a) => s + (a.finalAmount ?? 0), 0)
    // загрузка: занятое время / рабочее время за период
    let work = 0
    for (let d = from; d <= to; d = new Date(new Date(d + 'T00:00:00Z').getTime() + 86400000).toISOString().slice(0, 10)) {
      const dowN = (new Date(d + 'T00:00:00Z').getUTCDay() || 7)
      const w = db.schedules[m.id]?.find((x) => x.dayOfWeek === dowN)
      if (w && !db.exceptions.some((e) => e.masterId === m.id && e.date === d && e.type !== 'CUSTOM_HOURS')) work += w.end - w.start - (w.breakStart != null && w.breakEnd != null ? w.breakEnd - w.breakStart : 0)
    }
    const busy = done.reduce((s, a) => s + a.durationMin, 0)
    return { master: m, visits: done.length, revenue, load: work ? Math.min(100, (busy / work) * 100) : 0, percent: m.salaryPercent, payout: round2((revenue * m.salaryPercent) / 100) }
  })
}
export function serviceReport(from: string, to: string) {
  return db.services
    .map((s) => {
      const done = db.appointments.filter((a) => a.serviceId === s.id && a.status === 'COMPLETED' && inPeriod(a, from, to))
      return { service: s, count: done.length, revenue: done.reduce((x, a) => x + (a.finalAmount ?? 0), 0) }
    })
    .filter((r) => r.count > 0)
    .sort((a, b) => b.revenue - a.revenue)
}
