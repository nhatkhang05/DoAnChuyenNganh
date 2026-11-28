import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { HopThongBao, lopONhap, TruongNhap } from '../../components/bieu-mau'
import BieuTuong from '../../components/BieuTuong'
import { AnhDaiDien, KhungTrong, NhanTrangThai, Nut, NutLoc, TheNoiDung, TieuDeTrang } from '../../components/thanh-phan-chung'
import { DEFAULT_PASSWORD, roleLabel, specialties } from '../../config'
import { phanQuyen } from '../../data/phan-quyen'
import { chuCaiDau } from '../../lib/dinh-dang'
import { chiLaySo, boDau } from '../../lib/kiem-tra'
import { goiYTenDangNhap } from '../../store/domain/quan-tri'
import { accountUsage } from '../../store/selectors'
import { useClinic } from '../../store/useClinic'
import type { Role } from '../../types'

const allRoles = Object.keys(roleLabel) as Role[]
// Quản trị viên chỉ tạo được 4 loại nhân viên. Bệnh nhân tự đăng ký, tài khoản quản trị không tạo thêm.
type StaffRole = 'receptionist' | 'doctor' | 'pharmacist' | 'cashier'
const staffRoles: StaffRole[] = ['receptionist', 'doctor', 'pharmacist', 'cashier']

export default function TaiKhoan() {
  const { db, nguoiDung: user, khoaMoKhoa: toggleLock, xoaTaiKhoan: deleteAccount, taoTaiKhoanNhanVien: createStaffAccount } = useClinic()
  const [params] = useSearchParams()
  const [roleFilter, setRoleFilter] = useState<Role | 'all'>('all')
  const [keyword, setKeyword] = useState('')
  const [permRole, setPermRole] = useState<Role>('pharmacist')
  const [message, setMessage] = useState<{ tone: 'error' | 'success'; text: string } | null>(null)

  // Form tạo tài khoản nhân viên (từ trang Danh mục bấm "Thêm bác sĩ" thì mở sẵn với vai trò bác sĩ)
  const [showForm, setShowForm] = useState(params.get('tao') === 'bacsi')
  const [name, setName] = useState('')
  const [username, setUsername] = useState('')
  const [email, setEmail] = useState('')
  const [role, setRole] = useState<StaffRole>(params.get('tao') === 'bacsi' ? 'doctor' : 'receptionist')
  const [specialty, setSpecialty] = useState(specialties[0])
  const [price, setPrice] = useState('')
  const [formError, setFormError] = useState('')

  const text = boDau(keyword.trim()).toLowerCase()
  const digits = chiLaySo(keyword)
  const accounts = db.accounts.filter(
    (a) =>
      (roleFilter === 'all' || a.role === roleFilter) &&
      (!text || boDau(a.name).toLowerCase().includes(text) || a.username.toLowerCase().includes(text) || a.email.toLowerCase().includes(text) || (digits.length > 0 && chiLaySo(a.name).includes(digits))),
  )

  const run = (error: string | null, success: string) => setMessage(error ? { tone: 'error', text: error } : { tone: 'success', text: success })

  const lockOrUnlock = (id: number) => {
    const acc = db.accounts.find((a) => a.id === id)
    if (!acc) return
    if (!acc.locked && !window.confirm(`Khóa tài khoản "${acc.name}"? Người này sẽ không đăng nhập được cho tới khi mở khóa.`)) return
    run(toggleLock(id), acc.locked ? `Đã mở khóa tài khoản ${acc.name}.` : `Đã khóa tài khoản ${acc.name}.`)
  }

  const remove = (id: number) => {
    const acc = db.accounts.find((a) => a.id === id)
    if (!acc) return
    if (!window.confirm(`Xóa hẳn tài khoản "${acc.name}"? Thao tác này không hoàn tác được.`)) return
    run(deleteAccount(id), `Đã xóa tài khoản ${acc.name}.`)
  }

  const submit = () => {
    const err = createStaffAccount({
      name, username, email, role,
      specialty: role === 'doctor' ? specialty : undefined,
      price: role === 'doctor' ? (price.trim() ? Number(price) : NaN) : undefined,
    })
    if (err) {
      setFormError(err)
      return
    }
    setMessage({ tone: 'success', text: `Đã tạo tài khoản ${username.trim().toLowerCase()}. Mật khẩu ban đầu là ${DEFAULT_PASSWORD}, hãy nhắc nhân viên đổi mật khẩu.` })
    setName(''); setUsername(''); setEmail(''); setPrice(''); setFormError(''); setShowForm(false)
  }

  return (
    <>
      <TieuDeTrang title="Tài khoản và phân quyền" sub="Mỗi tài khoản thuộc một vai trò. Tài khoản đã có dữ liệu chỉ khóa được, tài khoản tạo nhầm (chưa có dữ liệu) thì xóa được.">
        <Nut onClick={() => setShowForm((v) => !v)}><BieuTuong name="plus" size={19} strokeWidth={2.6} /> Tạo tài khoản nhân viên</Nut>
      </TieuDeTrang>

      {message && <HopThongBao tone={message.tone}>{message.text}</HopThongBao>}

      {showForm && (
        <TheNoiDung className="flex flex-col gap-3.5 p-5">
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
            <TruongNhap label="Họ tên">
              <input
                value={name}
                onChange={(e) => {
                  setName(e.target.value)
                  if (role === 'doctor' && !username) setUsername(goiYTenDangNhap(db, e.target.value))
                }}
                className={lopONhap}
              />
            </TruongNhap>
            <TruongNhap label="Tên đăng nhập" hint="Chữ thường không dấu, 4-30 ký tự"><input value={username} onChange={(e) => setUsername(e.target.value)} className={lopONhap} /></TruongNhap>
            <TruongNhap label="Gmail"><input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className={lopONhap} /></TruongNhap>
            <TruongNhap label="Vai trò">
              <select value={role} onChange={(e) => setRole(e.target.value as StaffRole)} className={lopONhap}>
                {staffRoles.map((r) => <option key={r} value={r}>{roleLabel[r]}</option>)}
              </select>
            </TruongNhap>
          </div>
          {role === 'doctor' && (
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <TruongNhap label="Chuyên khoa">
                <select value={specialty} onChange={(e) => setSpecialty(e.target.value)} className={lopONhap}>
                  {specialties.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </TruongNhap>
              <TruongNhap label="Tiền khám (đ)"><input value={price} onChange={(e) => setPrice(e.target.value.replace(/\D/g, ''))} inputMode="numeric" placeholder="50000" className={lopONhap} /></TruongNhap>
            </div>
          )}
          <HopThongBao tone="error">{formError}</HopThongBao>
          <div className="flex flex-wrap items-center gap-3">
            <Nut onClick={submit}>Tạo tài khoản</Nut>
            <span className="text-[13px] text-muted">Mật khẩu ban đầu: {DEFAULT_PASSWORD}</span>
          </div>
        </TheNoiDung>
      )}

      <div className="flex flex-wrap items-start gap-[22px]">
        <TheNoiDung className="flex min-w-0 flex-[1_1_100%] flex-col gap-3 p-[22px]">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="text-[17px] font-bold">Danh sách tài khoản ({accounts.length})</div>
            <div className="flex min-h-10 items-center gap-2 rounded-xl border border-[#cfe2df] bg-[#f8fbfa] px-3 text-muted">
              <BieuTuong name="search" size={17} />
              <input value={keyword} onChange={(e) => setKeyword(e.target.value)} placeholder="Tìm tên, tên đăng nhập, Gmail..." className="w-[200px] border-0 bg-transparent text-sm text-ink outline-0" />
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <NutLoc dark={false} active={roleFilter === 'all'} onClick={() => setRoleFilter('all')}>Tất cả</NutLoc>
            {allRoles.map((r) => <NutLoc key={r} dark={false} active={roleFilter === r} onClick={() => setRoleFilter(r)}>{roleLabel[r]}</NutLoc>)}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-[14.5px]">
              <thead>
                <tr className="bg-soft text-left text-[12.5px] text-muted">
                  <th className="rounded-l-[10px] px-3 py-2.5">Họ tên</th><th className="px-3 py-2.5">Tên đăng nhập</th><th className="px-3 py-2.5">Vai trò</th><th className="px-3 py-2.5">Trạng thái</th><th className="rounded-r-[10px] px-3 py-2.5" />
                </tr>
              </thead>
              <tbody>
                {accounts.map((a) => {
                  const usage = accountUsage(db, a)
                  const isMe = a.id === user?.id
                  return (
                    <tr key={a.id} className="border-b border-[#edf3f2]">
                      <td className="px-3 py-3"><div className="flex items-center gap-2.5"><AnhDaiDien letter={chuCaiDau(a.name)} size={36} /><div><b>{a.name}</b><div className="text-[12px] text-muted">{a.email}</div></div></div></td>
                      <td className="whitespace-nowrap px-3 py-3">{a.username}</td>
                      <td className="whitespace-nowrap px-3 py-3">{roleLabel[a.role]}</td>
                      <td className="whitespace-nowrap px-3 py-3"><NhanTrangThai tone={a.locked ? 'gray' : 'ok'}>{a.locked ? 'Đã khóa' : 'Đang hoạt động'}</NhanTrangThai></td>
                      <td className="px-3 py-3">
                        {a.role !== 'admin' && !isMe && (
                          <div className="flex flex-wrap items-center justify-end gap-2">
                            <Nut size="sm" variant={a.locked ? 'light' : 'danger'} onClick={() => lockOrUnlock(a.id)}>{a.locked ? 'Mở khóa' : 'Khóa'}</Nut>
                            {usage.deletable ? (
                              <Nut size="sm" variant="danger" title={usage.reason} onClick={() => remove(a.id)}>Xóa</Nut>
                            ) : (
                              <span className="max-w-[170px] text-[12px] leading-snug text-muted" title={usage.reason}>Chỉ khóa được: {usage.reason.replace(/, chỉ có thể khóa\.$/, '')}</span>
                            )}
                          </div>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
            {accounts.length === 0 && <KhungTrong>Không tìm thấy tài khoản phù hợp.</KhungTrong>}
          </div>
        </TheNoiDung>

        <TheNoiDung className="flex min-w-0 flex-[1_1_100%] flex-col gap-3.5 p-[22px]">
          <div className="text-[17px] font-bold">Quyền của từng vai trò</div>
          <div className="flex flex-wrap gap-2">
            {allRoles.map((r) => <NutLoc key={r} dark={false} active={permRole === r} onClick={() => setPermRole(r)}>{roleLabel[r]}</NutLoc>)}
          </div>
          <div className="flex flex-col gap-1.5">
            {phanQuyen[permRole].map((p) => (
              <div key={p} className="flex items-center gap-3 rounded-xl bg-soft px-3 py-[11px] text-[14.5px]">
                <div className="flex size-6 flex-none items-center justify-center rounded-full bg-brand text-white"><BieuTuong name="check" size={14} strokeWidth={3.2} /></div>
                <span>{p}</span>
              </div>
            ))}
          </div>
        </TheNoiDung>
      </div>
    </>
  )
}
