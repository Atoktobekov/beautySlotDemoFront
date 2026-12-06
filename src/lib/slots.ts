import type { DB, Appointment } from './types'
import { addDays, diffDays, dow, nowBishkek, todayStr } from './format'

export interface Interval {
  start: number
  end: number
}
export const overlaps = (a: Interval, b: Interval) => a.start < b.end && b.start < a.end
export const isActive = (a: Appointment) => a.status === 'PENDING' || a.status === 'CONFIRMED'

/** Рабочий интервал мастера на дату с учётом исключений */
export function workingHours(db: DB, masterId: number, date: string) {
  const ex = db.exceptions.find((e) => e.masterId === masterId && e.date === date)
  if (ex) {
    if (ex.type !== 'CUSTOM_HOURS' || ex.start == null || ex.end == null) return null
    const base = db.schedules[masterId]?.find((d) => d.dayOfWeek === dow(date))
    return {
      start: ex.start,
      end: ex.end,
      breakStart: base?.breakStart ?? null,
      breakEnd: base?.breakEnd ?? null,
    }
  }
  const d = db.schedules[masterId]?.find((x) => x.dayOfWeek === dow(date))
  if (!d) return null
  return { start: d.start, end: d.end, breakStart: d.breakStart, breakEnd: d.breakEnd }
}

export interface SlotOpts {
  online?: boolean
  excludeId?: number
}

/** Алгоритм из раздела 3.9 ТЗ */
export function freeSlots(db: DB, masterId: number, date: string, durationMin: number, opts: SlotOpts = {}): number[] {
  const { online = true, excludeId } = opts
  const s = db.settings
  const now = nowBishkek()
  const today = todayStr()
  if (online) {
    if (date < today || diffDays(today, date) > s.bookingHorizonDays) return []
  }
  const wh = workingHours(db, masterId, date)
  if (!wh) return []
  const busy: Interval[] = []
  if (wh.breakStart != null && wh.breakEnd != null) busy.push({ start: wh.breakStart, end: wh.breakEnd })
  for (const a of db.appointments) {
    if (a.masterId === masterId && a.date === date && isActive(a) && a.id !== excludeId) {
      busy.push({ start: a.startMin, end: a.startMin + a.durationMin + s.bufferMin })
    }
  }
  const out: number[] = []
  for (let t = wh.start; t + durationMin + s.bufferMin <= wh.end; t += s.slotStepMin) {
    const iv = { start: t, end: t + durationMin + s.bufferMin }
    if (busy.some((b) => overlaps(iv, b))) continue
    if (online && date === today && t < now.min + s.minLeadTimeMin) continue
    if (!online && date < today) continue
    if (!online && date === today && t < now.min - 60 * 24) continue
    out.push(t)
  }
  return out
}

export function minServiceDuration(db: DB, masterId: number) {
  const m = db.masters.find((x) => x.id === masterId)
  const ds = db.services.filter((s) => s.active && m?.serviceIds.includes(s.id)).map((s) => s.durationMin)
  return ds.length ? Math.min(...ds) : 60
}

export function nextSlots(db: DB, masterId: number, durationMin?: number, limit = 6) {
  const d = durationMin ?? minServiceDuration(db, masterId)
  const today = todayStr()
  for (let i = 0; i <= db.settings.bookingHorizonDays; i++) {
    const date = addDays(today, i)
    const slots = freeSlots(db, masterId, date, d)
    if (slots.length) return { date, slots: slots.slice(0, limit) }
  }
  return null
}

export function activeMasters(db: DB) {
  return db.masters.filter((m) => m.active).sort((a, b) => a.sortOrder - b.sortOrder)
}
export function bookingDates(db: DB) {
  const today = todayStr()
  return Array.from({ length: db.settings.bookingHorizonDays }, (_, i) => addDays(today, i))
}
/** Времена, в которые свободен хотя бы один мастер */
export function anyMasterTimes(db: DB, date: string) {
  const set = new Set<number>()
  for (const m of activeMasters(db)) {
    freeSlots(db, m.id, date, minServiceDuration(db, m.id)).forEach((t) => set.add(t))
  }
  return [...set].sort((a, b) => a - b)
}
export function mastersFreeAt(db: DB, date: string, time: number) {
  return activeMasters(db).filter((m) => freeSlots(db, m.id, date, minServiceDuration(db, m.id)).includes(time))
}
