export type Role = 'OWNER' | 'ADMIN' | 'MASTER'
export type Status = 'PENDING' | 'CONFIRMED' | 'REJECTED' | 'CANCELLED' | 'COMPLETED' | 'NO_SHOW'
export type PaymentMethod = 'CASH' | 'CARD' | 'TRANSFER'
export type ExceptionType = 'DAY_OFF' | 'SICK' | 'VACATION' | 'CUSTOM_HOURS'

export interface User {
  id: number
  fullName: string
  login: string
  password: string
  role: Role
  active: boolean
}
export interface Category {
  id: number
  name: string
  sortOrder: number
  active: boolean
}
export interface Service {
  id: number
  categoryId: number
  name: string
  description: string
  durationMin: number
  price: number
  active: boolean
}
export interface Master {
  id: number
  userId: number | null
  fullName: string
  specialization: string
  description: string
  photoUrl: string
  salaryPercent: number
  sortOrder: number
  active: boolean
  serviceIds: number[]
  categoryId: number
}
export interface WorkDay {
  dayOfWeek: number // 1..7
  start: number // minutes
  end: number
  breakStart: number | null
  breakEnd: number | null
}
export interface ScheduleException {
  id: number
  masterId: number
  date: string
  type: ExceptionType
  start: number | null
  end: number | null
  reason: string
}
export interface Client {
  id: number
  fullName: string
  phone: string
  email: string
  allergyNote: string
  notes: string
  createdAt: string
}
export interface HistoryItem {
  oldStatus: Status | null
  newStatus: Status
  details: string
  reason: string
  by: string
  at: string
}
export interface Appointment {
  id: number
  clientId: number
  masterId: number
  serviceId: number
  date: string
  startMin: number
  durationMin: number
  price: number
  status: Status
  source: 'ONLINE' | 'ADMIN'
  clientComment: string
  cancelToken: string
  statusReason: string
  finalAmount: number | null
  paymentMethod: PaymentMethod | null
  createdBy: string
  createdAt: string
  history: HistoryItem[]
}
export interface Notification {
  id: number
  appointmentId: number
  type: 'BOOKING_RECEIVED' | 'CONFIRMED' | 'REJECTED' | 'RESCHEDULED' | 'CANCELLED' | 'REMINDER'
  email: string
  status: 'SENT' | 'FAILED' | 'PENDING'
  attempts: number
  at: string
}
export interface AuditItem {
  id: number
  userName: string
  action: string
  entity: string
  entityId: number
  details: string
  ip: string
  at: string
}
export interface Settings {
  salonName: string
  salonAddress: string
  salonPhone: string
  salonEmail: string
  slotStepMin: number
  bufferMin: number
  bookingHorizonDays: number
  minLeadTimeMin: number
  clientCancelDeadlineHours: number
  maxActiveBookingsPerPhone: number
  urgentRequestHours: number
  reminderTime: string
  moneyRoundingMode: string
  timezone: string
}
export interface DB {
  users: User[]
  categories: Category[]
  services: Service[]
  masters: Master[]
  schedules: Record<number, WorkDay[]>
  exceptions: ScheduleException[]
  clients: Client[]
  appointments: Appointment[]
  notifications: Notification[]
  audit: AuditItem[]
  settings: Settings
  seq: number
}
