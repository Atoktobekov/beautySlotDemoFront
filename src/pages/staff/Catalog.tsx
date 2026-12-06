import { useState } from 'react'
import { Plus, Pencil } from 'lucide-react'
import { useDB, useSession, saveService, saveCategory, saveMaster, saveUser, resetPassword } from '../../lib/store'
import { Alert, Avatar, Badge, Button, Card, Field, Input, Modal, PageHeader, Select, Textarea, Toggle, useToast, cx } from '../../components/ui'
import { fmtDuration, fmtMoney, ROLE_LABEL } from '../../lib/format'
import type { Master, Role, Service } from '../../lib/types'

/* ---------- Услуги и цены ---------- */
export function ServicesPage() {
  const db = useDB()
  const user = useSession()
  const owner = user?.role === 'OWNER'
  const [edit, setEdit] = useState<null | 'new' | Service>(null)
  const [cat, setCat] = useState<null | 'new' | number>(null)
  return (
    <div>
      <PageHeader title="Услуги и цены" sub={owner ? 'Услуги не удаляются — их можно отключить' : 'Режим просмотра'} action={owner && <div className="flex gap-2"><Button variant="secondary" onClick={() => setCat('new')}><Plus size={16} /> Категория</Button><Button onClick={() => setEdit('new')}><Plus size={16} /> Услуга</Button></div>} />
      <div className="space-y-8">
        {db.categories.map((c) => (
          <section key={c.id}>
            <div className="mb-3 flex items-center gap-3"><h2 className="text-3xl font-semibold">{c.name}</h2>{!c.active && <Badge>Отключена</Badge>}{owner && <button onClick={() => setCat(c.id)} className="text-ink-soft hover:text-rose" aria-label="Изменить категорию"><Pencil size={15} /></button>}</div>
            <Card className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-sm">
                <tbody>
                  {db.services.filter((s) => s.categoryId === c.id).map((s) => (
                    <tr key={s.id} className={cx('border-b border-line/60 last:border-0', !s.active && 'opacity-50')}>
                      <td className="px-4 py-3"><b>{s.name}</b><span className="block text-xs text-ink-soft">{s.description}</span></td>
                      <td className="px-4 py-3 text-ink-soft">{fmtDuration(s.durationMin)}</td>
                      <td className="px-4 py-3 font-bold">{fmtMoney(s.price)}</td>
                      <td className="px-4 py-3 text-ink-soft">{db.masters.filter((m) => m.serviceIds.includes(s.id)).map((m) => m.fullName).join(', ')}</td>
                      <td className="px-4 py-3 text-right">{owner && <Button size="sm" variant="secondary" onClick={() => setEdit(s)}>Изменить</Button>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>
          </section>
        ))}
      </div>
      {edit && <ServiceForm s={edit === 'new' ? null : edit} onClose={() => setEdit(null)} />}
      {cat != null && <CategoryForm id={cat === 'new' ? null : cat} onClose={() => setCat(null)} />}
    </div>
  )
}
function ServiceForm({ s, onClose }: { s: Service | null; onClose: () => void }) {
  const db = useDB()
  const toast = useToast()
  const [f, setF] = useState({ name: s?.name ?? '', description: s?.description ?? '', categoryId: s?.categoryId ?? db.categories[0].id, durationMin: s?.durationMin ?? 60, price: s?.price ?? 1000, active: s?.active ?? true })
  const save = () => {
    if (!f.name.trim()) return toast('Введите название', 'err')
    try { saveService({ id: s?.id, ...f, name: f.name.trim() }); toast('Услуга сохранена'); onClose() } catch (e) { toast((e as Error).message, 'err') }
  }
  return (
    <Modal open onClose={onClose} title={s ? 'Изменить услугу' : 'Новая услуга'} footer={<><Button variant="ghost" onClick={onClose}>Отмена</Button><Button onClick={save}>Сохранить</Button></>}>
      <div className="space-y-4">
        <Field label="Название"><Input value={f.name} maxLength={100} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
        <Field label="Описание"><Textarea rows={2} maxLength={500} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></Field>
        <div className="grid grid-cols-3 gap-3">
          <Field label="Категория"><Select value={f.categoryId} onChange={(e) => setF({ ...f, categoryId: Number(e.target.value) })}>{db.categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select></Field>
          <Field label="Длительность, мин" hint="Кратно 15"><Input type="number" step={15} min={15} max={480} value={f.durationMin} onChange={(e) => setF({ ...f, durationMin: Number(e.target.value) })} /></Field>
          <Field label="Цена, сом"><Input type="number" min={1} value={f.price} onChange={(e) => setF({ ...f, price: Number(e.target.value) })} /></Field>
        </div>
        {s && f.price !== s.price && <Alert tone="amber">Цена уже созданных записей не изменится.</Alert>}
        <div className="flex items-center gap-3"><Toggle checked={f.active} onChange={(v) => setF({ ...f, active: v })} label="Активна" /><span className="text-sm font-semibold">Активна (показывается на сайте)</span></div>
      </div>
    </Modal>
  )
}
function CategoryForm({ id, onClose }: { id: number | null; onClose: () => void }) {
  const db = useDB()
  const toast = useToast()
  const c = db.categories.find((x) => x.id === id)
  const [name, setName] = useState(c?.name ?? '')
  const [active, setActive] = useState(c?.active ?? true)
  return (
    <Modal open onClose={onClose} title={c ? 'Изменить категорию' : 'Новая категория'} footer={<><Button variant="ghost" onClick={onClose}>Отмена</Button><Button disabled={!name.trim()} onClick={() => { saveCategory({ id: c?.id, name: name.trim(), active }); toast('Категория сохранена'); onClose() }}>Сохранить</Button></>}>
      <div className="space-y-4"><Field label="Название"><Input value={name} maxLength={50} onChange={(e) => setName(e.target.value)} /></Field><div className="flex items-center gap-3"><Toggle checked={active} onChange={setActive} label="Активна" /><span className="text-sm font-semibold">Активна</span></div></div>
    </Modal>
  )
}

/* ---------- Мастера ---------- */
export function MastersPage() {
  const db = useDB()
  const owner = useSession()?.role === 'OWNER'
  const [edit, setEdit] = useState<null | 'new' | Master>(null)
  return (
    <div>
      <PageHeader title="Мастера" sub={owner ? 'Мастера не удаляются — их можно отключить' : 'Режим просмотра'} action={owner && <Button onClick={() => setEdit('new')}><Plus size={16} /> Мастер</Button>} />
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {db.masters.map((m) => (
          <Card key={m.id} className={cx('p-5', !m.active && 'opacity-60')}>
            <div className="flex items-center gap-4"><Avatar name={m.fullName} id={m.id} photo={m.photoUrl} size={64} /><div className="min-w-0 flex-1"><h3 className="text-3xl font-semibold leading-none">{m.fullName}</h3><p className="text-sm text-ink-soft">{m.specialization}</p></div>{!m.active && <Badge>Отключён</Badge>}</div>
            <p className="mt-3 line-clamp-2 text-sm text-ink-soft">{m.description}</p>
            <div className="mt-3 flex flex-wrap gap-1.5">{m.serviceIds.map((id) => <Badge key={id}>{db.services.find((s) => s.id === id)?.name}</Badge>)}</div>
            <div className="mt-4 flex items-center justify-between text-sm"><span>Процент от выручки: <b>{m.salaryPercent}%</b></span>{owner && <Button size="sm" variant="secondary" onClick={() => setEdit(m)}>Изменить</Button>}</div>
          </Card>
        ))}
      </div>
      {edit && <MasterForm m={edit === 'new' ? null : edit} onClose={() => setEdit(null)} />}
    </div>
  )
}
function MasterForm({ m, onClose }: { m: Master | null; onClose: () => void }) {
  const db = useDB()
  const toast = useToast()
  const [f, setF] = useState({ fullName: m?.fullName ?? '', specialization: m?.specialization ?? '', description: m?.description ?? '', photoUrl: m?.photoUrl ?? '', salaryPercent: m?.salaryPercent ?? 40, userId: m?.userId ?? null as number | null, active: m?.active ?? true, serviceIds: m?.serviceIds ?? [] as number[], categoryId: m?.categoryId ?? 1 })
  const tg = (id: number) => setF({ ...f, serviceIds: f.serviceIds.includes(id) ? f.serviceIds.filter((x) => x !== id) : [...f.serviceIds, id] })
  const save = () => {
    if (!f.fullName.trim() || !f.specialization.trim()) return toast('Заполните имя и специализацию', 'err')
    if (f.salaryPercent < 0 || f.salaryPercent > 100) return toast('Процент от 0 до 100', 'err')
    saveMaster({ id: m?.id, ...f }); toast('Мастер сохранён'); onClose()
  }
  return (
    <Modal open onClose={onClose} title={m ? 'Изменить мастера' : 'Новый мастер'} width="max-w-2xl" footer={<><Button variant="ghost" onClick={onClose}>Отмена</Button><Button onClick={save}>Сохранить</Button></>}>
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-3"><Field label="Имя на сайте"><Input value={f.fullName} onChange={(e) => setF({ ...f, fullName: e.target.value })} /></Field><Field label="Специализация"><Input value={f.specialization} onChange={(e) => setF({ ...f, specialization: e.target.value })} /></Field></div>
        <Field label="Описание"><Textarea rows={2} maxLength={500} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></Field>
        <Field label="Ссылка на фото" hint="В MVP достаточно ссылки на изображение"><Input value={f.photoUrl} onChange={(e) => setF({ ...f, photoUrl: e.target.value })} placeholder="https://…" /></Field>
        <div className="grid grid-cols-3 gap-3">
          <Field label="Категория"><Select value={f.categoryId} onChange={(e) => setF({ ...f, categoryId: Number(e.target.value) })}>{db.categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select></Field>
          <Field label="Процент, %"><Input type="number" min={0} max={100} value={f.salaryPercent} onChange={(e) => setF({ ...f, salaryPercent: Number(e.target.value) })} /></Field>
          <Field label="Учётная запись"><Select value={f.userId ?? ''} onChange={(e) => setF({ ...f, userId: Number(e.target.value) || null })}><option value="">Нет</option>{db.users.filter((u) => u.role === 'MASTER').map((u) => <option key={u.id} value={u.id}>{u.fullName}</option>)}</Select></Field>
        </div>
        <Field label="Выполняемые услуги"><div className="flex flex-wrap gap-2">{db.services.map((s) => <button key={s.id} type="button" onClick={() => tg(s.id)} className={cx('rounded-full border px-3 py-1.5 text-xs font-semibold', f.serviceIds.includes(s.id) ? 'border-rose bg-rose-soft text-rose-dark' : 'border-line bg-white')}>{s.name}</button>)}</div></Field>
        <div className="flex items-center gap-3"><Toggle checked={f.active} onChange={(v) => setF({ ...f, active: v })} label="Активен" /><span className="text-sm font-semibold">Активен (принимает записи)</span></div>
      </div>
    </Modal>
  )
}

/* ---------- Сотрудники ---------- */
export function StaffPage() {
  const db = useDB()
  const toast = useToast()
  const me = useSession()
  const [edit, setEdit] = useState<null | 'new' | number>(null)
  const [pwd, setPwd] = useState<string | null>(null)
  return (
    <div>
      <PageHeader title="Сотрудники" sub="Учётные записи не удаляются — их можно заблокировать" action={<Button onClick={() => setEdit('new')}><Plus size={16} /> Сотрудник</Button>} />
      <Card className="overflow-x-auto">
        <table className="w-full min-w-[680px] text-left text-sm">
          <thead className="border-b border-line text-xs uppercase tracking-wider text-ink-soft"><tr>{['ФИО', 'Логин', 'Роль', 'Статус', ''].map((h) => <th key={h} className="px-4 py-3 font-bold">{h}</th>)}</tr></thead>
          <tbody>
            {db.users.map((u) => (
              <tr key={u.id} className="border-b border-line/60 last:border-0">
                <td className="px-4 py-3 font-semibold">{u.fullName}</td><td className="px-4 py-3">{u.login}</td><td className="px-4 py-3">{ROLE_LABEL[u.role]}</td>
                <td className="px-4 py-3">{u.active ? <Badge tone="sage">Активна</Badge> : <Badge tone="rose">Заблокирована</Badge>}</td>
                <td className="px-4 py-3"><div className="flex justify-end gap-2">
                  <Button size="sm" variant="secondary" onClick={() => setEdit(u.id)}>Изменить</Button>
                  <Button size="sm" variant="secondary" onClick={() => { if (confirm(`Сбросить пароль для ${u.login}?`)) setPwd(resetPassword(u.id)) }}>Сбросить пароль</Button>
                  <Button size="sm" variant="danger" disabled={u.id === me?.id} onClick={() => { saveUser({ ...u, active: !u.active }); toast(u.active ? 'Учётная запись заблокирована' : 'Учётная запись разблокирована') }}>{u.active ? 'Блокировать' : 'Разблокировать'}</Button>
                </div></td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
      {edit != null && <UserForm id={edit === 'new' ? null : edit} onClose={() => setEdit(null)} />}
      <Modal open={!!pwd} onClose={() => setPwd(null)} title="Новый пароль" footer={<Button onClick={() => setPwd(null)}>Готово</Button>}><p className="text-sm text-ink-soft">Передайте сотруднику временный пароль. Он больше не будет показан.</p><p className="mt-3 rounded-2xl bg-sand p-4 text-center font-mono text-2xl font-bold">{pwd}</p></Modal>
    </div>
  )
}
function UserForm({ id, onClose }: { id: number | null; onClose: () => void }) {
  const db = useDB()
  const toast = useToast()
  const u = db.users.find((x) => x.id === id)
  const [f, setF] = useState({ fullName: u?.fullName ?? '', login: u?.login ?? '', role: (u?.role ?? 'ADMIN') as Role })
  return (
    <Modal open onClose={onClose} title={u ? 'Изменить сотрудника' : 'Новый сотрудник'} footer={<><Button variant="ghost" onClick={onClose}>Отмена</Button><Button onClick={() => { if (!f.fullName.trim() || !f.login.trim()) return toast('Заполните ФИО и логин', 'err'); try { saveUser({ id: u?.id, ...f }); toast('Сотрудник сохранён'); onClose() } catch (e) { toast((e as Error).message, 'err') } }}>Сохранить</Button></>}>
      <div className="space-y-4">
        <Field label="ФИО"><Input value={f.fullName} maxLength={100} onChange={(e) => setF({ ...f, fullName: e.target.value })} /></Field>
        <div className="grid grid-cols-2 gap-3"><Field label="Логин"><Input value={f.login} maxLength={50} onChange={(e) => setF({ ...f, login: e.target.value })} /></Field><Field label="Роль"><Select value={f.role} onChange={(e) => setF({ ...f, role: e.target.value as Role })}>{(Object.keys(ROLE_LABEL) as Role[]).map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}</Select></Field></div>
        {!u && <p className="text-xs text-ink-soft">Начальный пароль: demo (сотрудник должен сменить его)</p>}
      </div>
    </Modal>
  )
}
