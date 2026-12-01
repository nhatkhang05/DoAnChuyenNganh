import { useCallback, useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { layChuyenKhoa } from '../../api/benh-nhan'
import { layThongBaoLoi } from '../../api/client'
import {
  goiYTenDangNhapApi,
  khoaMoKhoaTaiKhoanApi,
  layTaiKhoanApi,
  taoTaiKhoanApi,
  xoaTaiKhoanApi,
  type TaiKhoanQuanTri,
} from '../../api/quan-tri'
import { HopThongBao, lopONhap, TruongNhap } from '../../components/bieu-mau'
import BieuTuong from '../../components/BieuTuong'
import { AnhDaiDien, KhungTrong, NhanTrangThai, Nut, NutLoc, TheNoiDung, TieuDeTrang } from '../../components/thanh-phan-chung'
import { DEFAULT_PASSWORD, roleLabel, specialties as fallbackSpecialties } from '../../config'
import { phanQuyen } from '../../data/phan-quyen'
import { chuCaiDau } from '../../lib/dinh-dang'
import { useSession } from '../../phien/useSession'
import type { Role } from '../../types'

const allRoles = Object.keys(roleLabel) as Role[]
// Quản trị viên chỉ tạo được 4 loại nhân viên. Bệnh nhân tự đăng ký, tài khoản quản trị không tạo thêm.
type StaffRole = 'receptionist' | 'doctor' | 'pharmacist' | 'cashier'
const staffRoles: StaffRole[] = ['receptionist', 'doctor', 'pharmacist', 'cashier']

export default function TaiKhoan() {
  const { user } = useSession()
  const [params] = useSearchParams()
  const [roleFilter, setRoleFilter] = useState<Role | 'all'>('all')
  const [keyword, setKeyword] = useState('')
  const [permRole, setPermRole] = useState<Role>('pharmacist')
  const [accounts, setAccounts] = useState<TaiKhoanQuanTri[]>([])
  const [specialtyNames, setSpecialtyNames] = useState<string[]>(fallbackSpecialties)
  const [dangTai, setDangTai] = useState(true)
  const [message, setMessage] = useState<{ tone: 'error' | 'success'; text: string } | null>(null)
  const [busyId, setBusyId] = useState<number | null>(null)

  // Form tạo tài khoản nhân viên (từ trang Danh mục bấm "Thêm bác sĩ" thì mở sẵn với vai trò bác sĩ)
  const [showForm, setShowForm] = useState(params.get('tao') === 'bacsi')
  const [name, setName] = useState('')
  const [username, setUsername] = useState('')
  const [usernameTuNhap, setUsernameTuNhap] = useState(false)
  const [email, setEmail] = useState('')
  const [role, setRole] = useState<StaffRole>(params.get('tao') === 'bacsi' ? 'doctor' : 'receptionist')
  const [specialty, setSpecialty] = useState(fallbackSpecialties[0])
  const [price, setPrice] = useState('')
  const [formError, setFormError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const taiDanhSach = useCallback(async (roleLoc: Role | 'all', q: string) => {
    const ds = await layTaiKhoanApi({
      role: roleLoc === 'all' ? undefined : roleLoc,
      q: q.trim() || undefined,
    })
    setAccounts(ds)
  }, [])

  useEffect(() => {
    let huy = false
    layChuyenKhoa()
      .then((ds) => {
        if (huy || ds.length === 0) return
        const names = ds.map((c) => c.name)
        setSpecialtyNames(names)
        setSpecialty((cur) => (names.includes(cur) ? cur : names[0]))
      })
      .catch(() => {
        // Giữ danh sách chuyên khoa mặc định nếu chưa tải được
      })
    return () => {
      huy = true
    }
  }, [])

  useEffect(() => {
    let huy = false
    const timer = window.setTimeout(
      () => {
        setDangTai(true)
        taiDanhSach(roleFilter, keyword)
          .catch((err) => {
            if (!huy) setMessage({ tone: 'error', text: layThongBaoLoi(err) })
          })
          .finally(() => {
            if (!huy) setDangTai(false)
          })
      },
      keyword.trim() ? 250 : 0,
    )
    return () => {
      huy = true
      window.clearTimeout(timer)
    }
  }, [roleFilter, keyword, taiDanhSach])

  useEffect(() => {
    if (!showForm || role !== 'doctor' || usernameTuNhap) return
    const tenSach = name.trim()
    if (!tenSach) return
    let huy = false
    const timer = window.setTimeout(() => {
      goiYTenDangNhapApi(tenSach)
        .then((goiY) => {
          if (!huy) setUsername(goiY)
        })
        .catch(() => {
          // Bỏ qua nếu không gọi được gợi ý
        })
    }, 250)
    return () => {
      huy = true
      window.clearTimeout(timer)
    }
  }, [showForm, role, name, usernameTuNhap])

  const lockOrUnlock = async (acc: TaiKhoanQuanTri) => {
    if (busyId !== null) return
    if (!acc.locked && !window.confirm(`Khóa tài khoản "${acc.fullName}"? Người này sẽ không đăng nhập được cho tới khi mở khóa.`)) return
    setBusyId(acc.id)
    setMessage(null)
    try {
      const kq = await khoaMoKhoaTaiKhoanApi(acc.id)
      await taiDanhSach(roleFilter, keyword)
      setMessage({
        tone: 'success',
        text: kq.locked ? `Đã khóa tài khoản ${acc.fullName}.` : `Đã mở khóa tài khoản ${acc.fullName}.`,
      })
    } catch (err) {
      setMessage({ tone: 'error', text: layThongBaoLoi(err) })
    } finally {
      setBusyId(null)
    }
  }

  const remove = async (acc: TaiKhoanQuanTri) => {
    if (busyId !== null) return
    if (!window.confirm(`Xóa hẳn tài khoản "${acc.fullName}"? Thao tác này không hoàn tác được.`)) return
    setBusyId(acc.id)
    setMessage(null)
    try {
      await xoaTaiKhoanApi(acc.id)
      await taiDanhSach(roleFilter, keyword)
      setMessage({ tone: 'success', text: `Đã xóa tài khoản ${acc.fullName}.` })
    } catch (err) {
      setMessage({ tone: 'error', text: layThongBaoLoi(err) })
    } finally {
      setBusyId(null)
    }
  }

  const submit = async () => {
    if (submitting) return
    setSubmitting(true)
    setFormError('')
    try {
      const taoMoi = await taoTaiKhoanApi({
        fullName: name,
        username,
        email,
        role,
        specialty: role === 'doctor' ? specialty : undefined,
        price: role === 'doctor' && price.trim() ? Number(price) : undefined,
      })
      await taiDanhSach(roleFilter, keyword)
      setMessage({
        tone: 'success',
        text: `Đã tạo tài khoản ${taoMoi.username}. Mật khẩu ban đầu là ${DEFAULT_PASSWORD}, hãy nhắc nhân viên đổi mật khẩu.`,
      })
      setName('')
      setUsername('')
      setUsernameTuNhap(false)
      setEmail('')
      setPrice('')
      setFormError('')
      setShowForm(false)
    } catch (err) {
      setFormError(layThongBaoLoi(err))
    } finally {
      setSubmitting(false)
    }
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
                  const val = e.target.value
                  setName(val)
                  if (!val.trim() && role === 'doctor' && !usernameTuNhap) setUsername('')
                }}
                className={lopONhap}
              />
            </TruongNhap>
            <TruongNhap label="Tên đăng nhập" hint="Chữ thường không dấu, 4-30 ký tự">
              <input
                value={username}
                onChange={(e) => {
                  const val = e.target.value
                  setUsername(val)
                  setUsernameTuNhap(val.trim().length > 0)
                }}
                className={lopONhap}
              />
            </TruongNhap>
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
                  {specialtyNames.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </TruongNhap>
              <TruongNhap label="Tiền khám (đ)"><input value={price} onChange={(e) => setPrice(e.target.value.replace(/\D/g, ''))} inputMode="numeric" placeholder="50000" className={lopONhap} /></TruongNhap>
            </div>
          )}
          <HopThongBao tone="error">{formError}</HopThongBao>
          <div className="flex flex-wrap items-center gap-3">
            <Nut disabled={submitting} onClick={submit}>{submitting ? 'Đang tạo...' : 'Tạo tài khoản'}</Nut>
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
                  const isMe = a.id === user?.id
                  const showActions = a.role !== 'admin' || isMe
                  return (
                    <tr key={a.id} className="border-b border-[#edf3f2]">
                      <td className="px-3 py-3"><div className="flex items-center gap-2.5"><AnhDaiDien letter={chuCaiDau(a.fullName)} size={36} /><div><b>{a.fullName}</b><div className="text-[12px] text-muted">{a.email}</div></div></div></td>
                      <td className="whitespace-nowrap px-3 py-3">{a.username}</td>
                      <td className="whitespace-nowrap px-3 py-3">{roleLabel[a.role]}</td>
                      <td className="whitespace-nowrap px-3 py-3"><NhanTrangThai tone={a.locked ? 'gray' : 'ok'}>{a.locked ? 'Đã khóa' : 'Đang hoạt động'}</NhanTrangThai></td>
                      <td className="px-3 py-3">
                        {showActions && (
                          <div className="flex flex-wrap items-center justify-end gap-2">
                            <Nut size="sm" disabled={busyId === a.id} variant={a.locked ? 'light' : 'danger'} onClick={() => lockOrUnlock(a)}>
                              {a.locked ? 'Mở khóa' : 'Khóa'}
                            </Nut>
                            <Nut size="sm" variant="danger" disabled={busyId === a.id || !a.canDelete} title={a.deleteReason} onClick={() => remove(a)}>
                              Xóa
                            </Nut>
                            {!a.canDelete && (
                              <span className="max-w-[190px] text-[12px] leading-snug text-muted" title={a.deleteReason}>
                                {a.deleteReason}
                              </span>
                            )}
                          </div>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
            {dangTai && accounts.length === 0 && <KhungTrong>Đang tải danh sách tài khoản...</KhungTrong>}
            {!dangTai && accounts.length === 0 && <KhungTrong>Không tìm thấy tài khoản phù hợp.</KhungTrong>}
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
