import type { DB, Appointment, Status, WorkDay } from './types'
import { addDays, dow, todayStr } from './format'

const h = (hh: number, mm = 0) => hh * 60 + mm

function week(days: number[], start: number, end: number, bs: number | null, be: number | null): WorkDay[] {
  return days.map((d) => ({ dayOfWeek: d, start, end, breakStart: bs, breakEnd: be }))
}

export function makeSeed(): DB {
  const today = todayStr()
  const workday = (offset: number) => {
    let d = addDays(today, offset)
    while (dow(d) === 7) d = addDays(d, offset >= 0 ? 1 : -1)
    return d
  }
  let seq = 1000
  const uid = () => 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => ((Math.random() * 16) | 0).toString(16) + (c === 'y' ? '' : ''))

  const db: DB = {
    seq,
    users: [
      { id: 1, fullName: 'Нургуль Асанова', login: 'owner', password: 'demo', role: 'OWNER', active: true },
      { id: 2, fullName: 'Салтанат Исаева', login: 'admin', password: 'demo', role: 'ADMIN', active: true },
      { id: 3, fullName: 'Айгуль Токтосунова', login: 'aigul', password: 'demo', role: 'MASTER', active: true },
      { id: 4, fullName: 'Элина Мамытова', login: 'elina', password: 'demo', role: 'MASTER', active: true },
      { id: 5, fullName: 'Бермет Кадырова', login: 'bermet', password: 'demo', role: 'MASTER', active: true },
      { id: 6, fullName: 'Динара Жумабекова', login: 'dinara', password: 'demo', role: 'MASTER', active: true },
      { id: 7, fullName: 'Айжан Сыдыкова', login: 'aizhan', password: 'demo', role: 'ADMIN', active: false },
    ],
    categories: [
      { id: 1, name: 'Волосы', sortOrder: 1, active: true },
      { id: 2, name: 'Ногти', sortOrder: 2, active: true },
      { id: 3, name: 'Косметология', sortOrder: 3, active: true },
    ],
    services: [
      { id: 1, categoryId: 1, name: 'Стрижка женская', description: 'Консультация, мытьё головы, стрижка и финальная укладка.', durationMin: 60, price: 1200, active: true },
      { id: 2, categoryId: 1, name: 'Укладка', description: 'Профессиональная укладка на любой случай.', durationMin: 45, price: 900, active: true },
      { id: 3, categoryId: 1, name: 'Стрижка + укладка', description: 'Полный образ за один визит.', durationMin: 90, price: 1900, active: true },
      { id: 4, categoryId: 1, name: 'Окрашивание', description: 'Окрашивание в один тон с уходом.', durationMin: 150, price: 3500, active: true },
      { id: 5, categoryId: 2, name: 'Маникюр', description: 'Классический или аппаратный маникюр без покрытия.', durationMin: 60, price: 800, active: true },
      { id: 6, categoryId: 2, name: 'Маникюр + покрытие', description: 'Маникюр и стойкое гель-покрытие на выбор.', durationMin: 90, price: 1300, active: true },
      { id: 7, categoryId: 2, name: 'Педикюр', description: 'Комплексный уход за стопами и ногтями.', durationMin: 90, price: 1500, active: true },
      { id: 8, categoryId: 3, name: 'Коррекция и окрашивание бровей', description: 'Форма, подбор оттенка, окрашивание краской или хной.', durationMin: 45, price: 700, active: true },
      { id: 9, categoryId: 3, name: 'Чистка лица', description: 'Комбинированная чистка с успокаивающей маской.', durationMin: 90, price: 2500, active: true },
    ],
    masters: [
      { id: 1, userId: 3, fullName: 'Айгуль', specialization: 'Парикмахер-стилист', description: 'Стрижки, окрашивание и укладки. Опыт работы — 9 лет.', photoUrl: '', salaryPercent: 40, sortOrder: 1, active: true, serviceIds: [1, 2, 3, 4], categoryId: 1 },
      { id: 2, userId: 4, fullName: 'Элина', specialization: 'Парикмахер', description: 'Современные стрижки и вечерние укладки.', photoUrl: '', salaryPercent: 40, sortOrder: 2, active: true, serviceIds: [1, 2, 3], categoryId: 1 },
      { id: 3, userId: 5, fullName: 'Бермет', specialization: 'Мастер маникюра и педикюра', description: 'Аккуратный маникюр, педикюр, дизайн.', photoUrl: '', salaryPercent: 45, sortOrder: 3, active: true, serviceIds: [5, 6, 7], categoryId: 2 },
      { id: 4, userId: 6, fullName: 'Динара', specialization: 'Косметолог', description: 'Уход за кожей лица, брови, чистки.', photoUrl: '', salaryPercent: 35, sortOrder: 4, active: true, serviceIds: [8, 9], categoryId: 3 },
    ],
    schedules: {
      1: week([1, 2, 3, 4, 5, 6], h(10), h(19), h(14), h(15)),
      2: week([2, 3, 4, 5, 6, 7], h(10), h(19), h(13), h(14)),
      3: week([1, 2, 3, 4, 5, 6], h(10), h(19), h(14), h(15)),
      4: week([1, 3, 4, 5, 6], h(10), h(19), h(14), h(15)),
    },
    exceptions: [
      { id: 1, masterId: 4, date: addDays(today, 5), type: 'VACATION', start: null, end: null, reason: 'Отпуск' },
      { id: 2, masterId: 2, date: addDays(today, 3), type: 'CUSTOM_HOURS', start: h(12), end: h(19), reason: 'Приём у врача' },
    ],
    clients: [
      { id: 1, fullName: 'Мээрим Осмонова', phone: '+996700112233', email: 'meerim@example.kg', allergyNote: 'Аллергия на аммиак в красках', notes: 'Любит тихую обстановку', createdAt: addDays(today, -60) },
      { id: 2, fullName: 'Алина Бекова', phone: '+996555223344', email: 'alina@example.kg', allergyNote: '', notes: '', createdAt: addDays(today, -45) },
      { id: 3, fullName: 'Жылдыз Касымова', phone: '+996777334455', email: 'zhyldyz@example.kg', allergyNote: '', notes: 'Постоянный клиент, записывается раз в месяц', createdAt: addDays(today, -90) },
      { id: 4, fullName: 'Томирис Ахметова', phone: '+996501445566', email: 'tomiris@example.kg', allergyNote: 'Чувствительная кожа, непереносимость латекса', notes: '', createdAt: addDays(today, -20) },
      { id: 5, fullName: 'Камила Эсенова', phone: '+996700556677', email: 'kamila@example.kg', allergyNote: '', notes: '', createdAt: addDays(today, -12) },
      { id: 6, fullName: 'Назира Орозбекова', phone: '+996555667788', email: 'nazira@example.kg', allergyNote: '', notes: 'Опаздывает, предупреждать за день', createdAt: addDays(today, -30) },
      { id: 7, fullName: 'Айнура Сатыбалдиева', phone: '+996777778899', email: 'ainura@example.kg', allergyNote: '', notes: '', createdAt: addDays(today, -5) },
    ],
    appointments: [],
    notifications: [],
    audit: [],
    settings: {
      salonName: 'Салон «Ару»',
      salonAddress: 'г. Бишкек, ул. Исанова, 42',
      salonPhone: '+996 312 00 00 00',
      salonEmail: 'info@aru-salon.kg',
      slotStepMin: 30,
      bufferMin: 15,
      bookingHorizonDays: 14,
      minLeadTimeMin: 60,
      clientCancelDeadlineHours: 3,
      maxActiveBookingsPerPhone: 2,
      urgentRequestHours: 2,
      reminderTime: '18:00',
      moneyRoundingMode: 'HALF_UP',
      timezone: 'Asia/Bishkek',
    },
  }

  let id = 0
  const add = (
    date: string,
    masterId: number,
    serviceId: number,
    startMin: number,
    clientId: number,
    status: Status,
    extra: Partial<Appointment> = {},
  ) => {
    const s = db.services.find((x) => x.id === serviceId)!
    const created = addDays(date, -2) + 'T09:00:00.000Z'
    const a: Appointment = {
      id: ++id,
      clientId,
      masterId,
      serviceId,
      date,
      startMin,
      durationMin: s.durationMin,
      price: s.price,
      status,
      source: 'ONLINE',
      clientComment: '',
      cancelToken: uid(),
      statusReason: '',
      finalAmount: null,
      paymentMethod: null,
      createdBy: '',
      createdAt: created,
      history: [{ oldStatus: null, newStatus: 'PENDING', details: 'Создана заявка', reason: '', by: 'Клиент', at: created }],
      ...extra,
    }
    if (status !== 'PENDING') {
      a.history.push({ oldStatus: 'PENDING', newStatus: status === 'CONFIRMED' ? 'CONFIRMED' : status, details: '', reason: a.statusReason, by: 'Салтанат Исаева', at: created })
    }
    if (status === 'COMPLETED') a.finalAmount = extra.finalAmount ?? s.price
    if (status === 'COMPLETED') a.paymentMethod = extra.paymentMethod ?? 'CASH'
    db.appointments.push(a)
    return a
  }

  // прошлые визиты
  const pays = ['CASH', 'CARD', 'TRANSFER'] as const
  for (let i = 1; i <= 12; i++) {
    const d = workday(-i)
    add(d, 1, [1, 3, 2, 4][i % 4], h(10) + ((i * 90) % 240), (i % 7) + 1, 'COMPLETED', { paymentMethod: pays[i % 3], source: i % 3 ? 'ONLINE' : 'ADMIN' })
    add(d, 3, [5, 6, 7][i % 3], h(11) + ((i * 60) % 180), ((i + 2) % 7) + 1, 'COMPLETED', { paymentMethod: pays[(i + 1) % 3] })
    if (i % 2) add(d, 4, [8, 9][i % 2], h(15), ((i + 3) % 7) + 1, 'COMPLETED', { paymentMethod: 'CARD' })
    if (i % 3 === 0) add(d, 2, 1, h(15), ((i + 4) % 7) + 1, 'COMPLETED')
    if (i % 5 === 0) add(d, 1, 2, h(16), 6, 'NO_SHOW')
  }
  add(workday(-3), 3, 5, h(16), 5, 'CANCELLED', { statusReason: 'Клиент заболел' })

  // сегодня и будущее
  const t = workday(0)
  add(t, 1, 3, h(10), 3, 'CONFIRMED', { source: 'ADMIN', createdBy: 'Салтанат Исаева' })
  add(t, 1, 3, h(12), 1, 'CONFIRMED')
  add(t, 3, 6, h(11), 2, 'CONFIRMED')
  add(t, 4, 9, h(16), 4, 'CONFIRMED', { clientComment: 'Первый раз на чистке' })
  const d1 = workday(1)
  add(d1, 1, 1, h(11), 6, 'CONFIRMED')
  add(d1, 3, 7, h(10), 7, 'CONFIRMED')
  add(d1, 4, 8, h(11), 5, 'PENDING', { clientComment: 'Хочу натуральный оттенок' })
  add(d1, 2, 1, h(16), 2, 'PENDING')
  const d2 = workday(2)
  add(d2, 1, 4, h(10), 1, 'PENDING', { clientComment: 'Помню про аллергию, прошу краску без аммиака' })
  add(d2, 3, 6, h(15), 3, 'CONFIRMED')
  add(d2, 2, 3, h(11), 4, 'CONFIRMED')

  // срочная заявка (меньше 2 часов), если ещё рабочее время
  const nowMin = new Date(Date.now() + 6 * 3600000).getUTCHours() * 60
  const urgent = Math.ceil((nowMin + 60) / 30) * 30
  if (dow(todayStr()) !== 7 && urgent >= h(10) && urgent + 120 <= h(19) && !(urgent < h(15) && urgent + 105 > h(14))) {
    const clash = db.appointments.some((a) => a.masterId === 3 && a.date === todayStr() && a.startMin < urgent + 105 && urgent < a.startMin + a.durationMin + 15)
    if (!clash) add(todayStr(), 3, 5, urgent, 7, 'PENDING')
  }

  db.seq = id + 100
  db.audit.push({ id: 1, userName: 'Нургуль Асанова', action: 'LOGIN', entity: 'user', entityId: 1, details: '', ip: '10.0.0.12', at: new Date(Date.now() - 86400000).toISOString() })
  return db
}
