import { useState, type FormEvent } from 'react'
import { Navigate } from 'react-router-dom'
import { layThongBaoLoi } from '../api/client'
import { nguoiDungTuApi } from '../api/chuyen-doi'
import { dangKyApi, datLaiMatKhauApi, xacNhanOtpApi } from '../api/xac-thuc'
import BieuTuong, { type TenBieuTuong } from '../components/BieuTuong'
import { TruongNhap, lopONhap, HopThongBao } from '../components/bieu-mau'
import KhuVucOtp from '../components/KhuVucOtp'
import { Nut } from '../components/thanh-phan-chung'
import { DEFAULT_PASSWORD, OTP_CONFIG } from '../config'
import { DEMO_TOOLS } from '../env'
import { chiLaySo } from '../lib/kiem-tra'
import { trangChuTheoVaiTro } from '../lib/vai-tro'
import { useSession } from '../phien/useSession'
import type { Role } from '../types'

const tinhNang: { icon: TenBieuTuong; title: string; sub: string }[] = [
  { icon: 'cal', title: 'Đặt lịch online', sub: 'Thấy ngay giờ còn trống của bác sĩ' },
  { icon: 'list', title: 'Số thứ tự rõ ràng', sub: 'Đến nơi là được cấp số, đỡ phải xếp hàng' },
  { icon: 'receipt', title: 'Đơn thuốc và thanh toán gọn', sub: 'Xem lại đơn thuốc và lịch tái khám của mình' },
]

type CheDo = 'login' | 'register' | 'forgot'

const cardClass = 'shadow-card flex flex-col gap-4 rounded-[22px] bg-white p-[32px]'
const backButtonClass = 'min-h-[44px] w-full cursor-pointer rounded-xl border border-[#cfe2df] bg-white text-[14px] font-bold text-ink hover:bg-soft'

export default function DangNhap() {
  const { user, dangTai, thongBaoHetPhien, xoaThongBaoHetPhien, login, datPhien } = useSession()
  const [cheDo, setCheDo] = useState<CheDo>('login')
  const [loi, setLoi] = useState('')
  const [thongBao, setThongBao] = useState('')
  const [dangXuLy, setDangXuLy] = useState(false)

  const [tenDangNhap, setTenDangNhap] = useState('')
  const [matKhau, setMatKhau] = useState('')

  const [dkHoTen, setDkHoTen] = useState('')
  const [dkSdt, setDkSdt] = useState('')
  const [dkEmail, setDkEmail] = useState('')
  const [dkOtp, setDkOtp] = useState('')
  const [dkDaXacThuc, setDkDaXacThuc] = useState(false)
  const [dkTenDN, setDkTenDN] = useState('')
  const [dkMatKhau, setDkMatKhau] = useState('')
  const [dkXacNhan, setDkXacNhan] = useState('')

  const [qmkEmail, setQmkEmail] = useState('')
  const [qmkOtp, setQmkOtp] = useState('')
  const [mkMoi, setMkMoi] = useState('')
  const [mkXacNhan, setMkXacNhan] = useState('')

  if (dangTai) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-page text-sm text-muted">
        Đang kiểm tra phiên đăng nhập...
      </div>
    )
  }

  if (user) return <Navigate to={trangChuTheoVaiTro(user.role)} replace />

  const chuyenCheDo = (next: CheDo) => {
    setLoi('')
    setThongBao('')
    xoaThongBaoHetPhien()
    setCheDo(next)
  }

  const xuLyDangNhap = async (e: FormEvent) => {
    e.preventDefault()
    if (dangXuLy) return
    setLoi('')
    setThongBao('')
    xoaThongBaoHetPhien()
    setDangXuLy(true)
    try {
      await login(tenDangNhap, matKhau)
    } catch (err) {
      setLoi(layThongBaoLoi(err))
    } finally {
      setDangXuLy(false)
    }
  }

  const xacThucGmail = async () => {
    if (dangXuLy) return
    setLoi('')
    setDangXuLy(true)
    try {
      await xacNhanOtpApi(dkEmail.trim().toLowerCase(), dkOtp)
      setDkDaXacThuc(true)
    } catch (err) {
      setLoi(layThongBaoLoi(err))
    } finally {
      setDangXuLy(false)
    }
  }

  const xuLyDangKy = async (e: FormEvent) => {
    e.preventDefault()
    if (dangXuLy) return
    setLoi('')
    setDangXuLy(true)
    try {
      const kq = await dangKyApi({
        hoTen: dkHoTen,
        soDienThoai: chiLaySo(dkSdt),
        email: dkEmail,
        tenDangNhap: dkTenDN,
        matKhau: dkMatKhau,
        xacNhanMatKhau: dkXacNhan,
        code: dkOtp,
      })
      datPhien(kq.token, nguoiDungTuApi(kq.user))
    } catch (err) {
      setLoi(layThongBaoLoi(err))
    } finally {
      setDangXuLy(false)
    }
  }

  const xuLyDoiMatKhau = async (e: FormEvent) => {
    e.preventDefault()
    if (dangXuLy) return
    setLoi('')
    setDangXuLy(true)
    try {
      await datLaiMatKhauApi({
        email: qmkEmail,
        code: qmkOtp,
        matKhauMoi: mkMoi,
        xacNhan: mkXacNhan,
      })
      setTenDangNhap('')
      setMatKhau('')
      setQmkOtp('')
      setMkMoi('')
      setMkXacNhan('')
      chuyenCheDo('login')
      setThongBao('Đặt lại mật khẩu thành công! Bạn có thể đăng nhập bằng mật khẩu mới.')
    } catch (err) {
      setLoi(layThongBaoLoi(err))
    } finally {
      setDangXuLy(false)
    }
  }

  // Chỉ để chạy thử: các tài khoản mẫu khớp dữ liệu seed của backend
  void (DEMO_TOOLS
    ? ([
        { role: 'patient', username: 'benhnhan', password: DEFAULT_PASSWORD },
        { role: 'receptionist', username: 'letan', password: DEFAULT_PASSWORD },
        { role: 'doctor', username: 'bacsi', password: DEFAULT_PASSWORD },
        { role: 'pharmacist', username: 'duocsi', password: DEFAULT_PASSWORD },
        { role: 'cashier', username: 'thungan', password: DEFAULT_PASSWORD },
        { role: 'admin', username: 'admin', password: DEFAULT_PASSWORD },
      ] as { role: Role; username: string; password: string }[])
    : [])

  return (
    <div className="flex min-h-screen flex-wrap">
      <div className="relative flex flex-[1_1_440px] flex-col justify-between gap-9 overflow-hidden bg-deep px-[60px] py-[52px] text-white">
        <div className="absolute -right-[90px] -top-[90px] size-80 rounded-full bg-[#115049]" />
        <div className="absolute -bottom-[110px] right-[60px] size-60 rounded-full bg-[#0f4943]" />
        <div className="relative flex items-center gap-3">
          <div className="flex size-11 items-center justify-center rounded-[13px] bg-mint text-deep">
            <BieuTuong name="plus" size={26} strokeWidth={2.8} />
          </div>
          <div className="text-[19px] font-bold">Phòng khám đa khoa</div>
        </div>
        <div className="relative flex max-w-[470px] flex-col gap-[26px]">
          <h1 className="m-0 text-[42px] font-extrabold leading-[1.18]">
            Đặt lịch khám
            <br />
            trong vài giây.
          </h1>
          <p className="m-0 text-[17px] leading-relaxed text-[#bfe0dc]">
            Chọn bác sĩ, chọn giờ trống, đến đúng giờ là được khám. Nhân viên làm việc theo đúng phần việc của mình.
          </p>
          <div className="flex flex-col gap-3">
            {tinhNang.map((f) => (
              <div key={f.title} className="flex items-center gap-3.5 rounded-[14px] bg-deep-2 px-4 py-3.5">
                <BieuTuong name={f.icon} size={24} className="text-mint" />
                <div>
                  <div className="font-semibold">{f.title}</div>
                  <div className="text-[13.5px] text-[#a9d3ce]">{f.sub}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
        <div className="relative text-[13.5px] text-[#8fbdb8]">
          Đồ án chuyên ngành – Hệ thống đặt lịch và quản lý quy trình khám bệnh
        </div>
      </div>

      <div className="flex flex-[1_1_480px] items-center justify-center px-6 py-10">
        <div className="flex w-full max-w-[450px] flex-col gap-4">
          {cheDo === 'login' && (
            <form onSubmit={xuLyDangNhap} className="shadow-card flex flex-col gap-[18px] rounded-[22px] bg-white p-[34px]">
              <div>
                <h2 className="m-0 mb-1 text-[26px] font-extrabold">Chào mừng quay lại</h2>
                <div className="text-[15px] text-muted">Đăng nhập để tiếp tục.</div>
              </div>

              <HopThongBao tone="success">{thongBao}</HopThongBao>

              <TruongNhap label="Tên đăng nhập">
                <input
                  value={tenDangNhap}
                  onChange={(e) => setTenDangNhap(e.target.value)}
                  placeholder="Nhập tên đăng nhập hoặc Gmail"
                  autoComplete="username"
                  disabled={dangXuLy}
                  className={`${lopONhap} min-h-[48px] text-[15px]`}
                />
              </TruongNhap>

              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between">
                  <label htmlFor="mk" className="text-[13px] font-bold">Mật khẩu</label>
                  <button
                    type="button"
                    onClick={() => chuyenCheDo('forgot')}
                    disabled={dangXuLy}
                    className="cursor-pointer border-0 bg-transparent p-0 text-[13px] font-bold text-brand hover:underline"
                  >
                    Quên mật khẩu?
                  </button>
                </div>
                <input
                  id="mk"
                  type="password"
                  value={matKhau}
                  onChange={(e) => setMatKhau(e.target.value)}
                  placeholder="••••••••"
                  autoComplete="current-password"
                  disabled={dangXuLy}
                  className={`${lopONhap} min-h-[48px] text-[15px]`}
                />
              </div>

              <HopThongBao tone="error">{loi || thongBaoHetPhien}</HopThongBao>

              <Nut type="submit" disabled={dangXuLy} className="min-h-12 text-[15.5px]">
                {dangXuLy ? 'Đang xử lý...' : 'Đăng nhập'}
              </Nut>
              <Nut type="button" variant="light" disabled={dangXuLy} onClick={() => chuyenCheDo('register')} className="min-h-12 text-[15.5px]">
                Đăng ký tài khoản bệnh nhân
              </Nut>
            </form>
          )}

          {cheDo === 'register' && (
            <form onSubmit={xuLyDangKy} className={cardClass}>
              <div>
                <h2 className="m-0 mb-1 text-[25px] font-extrabold">Đăng ký tài khoản</h2>
                <div className="text-[14px] text-muted">Nhập thông tin và xác thực Gmail để đặt lịch khám online.</div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <TruongNhap label="Họ và tên bệnh nhân">
                  <input value={dkHoTen} onChange={(e) => setDkHoTen(e.target.value)} autoComplete="name" disabled={dangXuLy} className={lopONhap} />
                </TruongNhap>
                <TruongNhap label="Số điện thoại">
                  <input value={dkSdt} onChange={(e) => setDkSdt(e.target.value)} inputMode="tel" placeholder="0901 234 567" disabled={dangXuLy} className={lopONhap} />
                </TruongNhap>
              </div>

              <KhuVucOtp
                purpose="register"
                emailLabel="Địa chỉ Gmail "
                email={dkEmail}
                onEmailChange={(v) => { setDkEmail(v); setDkDaXacThuc(false) }}
                code={dkOtp}
                onCodeChange={setDkOtp}
                locked={dkDaXacThuc}
                onError={setLoi}
              />

              {dkDaXacThuc ? (
                <HopThongBao tone="success">✓ Gmail đã được xác thực.</HopThongBao>
              ) : (
                <Nut type="button" variant="light" disabled={dangXuLy || dkOtp.length !== OTP_CONFIG.length} onClick={xacThucGmail}>
                  {dangXuLy ? 'Đang xử lý...' : 'Xác thực Gmail'}
                </Nut>
              )}

              <TruongNhap label="Tên đăng nhập" hint="4-30 ký tự: chữ thường không dấu, số, dấu chấm hoặc gạch dưới.">
                <input value={dkTenDN} onChange={(e) => setDkTenDN(e.target.value)} autoComplete="username" disabled={dangXuLy} className={lopONhap} />
              </TruongNhap>
              <TruongNhap label="Mật khẩu" hint="Ít nhất 6 ký tự.">
                <input type="password" value={dkMatKhau} onChange={(e) => setDkMatKhau(e.target.value)} autoComplete="new-password" disabled={dangXuLy} className={lopONhap} />
              </TruongNhap>
              <TruongNhap label="Xác nhận mật khẩu">
                <input type="password" value={dkXacNhan} onChange={(e) => setDkXacNhan(e.target.value)} autoComplete="new-password" disabled={dangXuLy} className={lopONhap} />
              </TruongNhap>

              <HopThongBao tone="error">{loi}</HopThongBao>

              <Nut type="submit" disabled={dangXuLy || !dkDaXacThuc} className="min-h-[46px]">
                {dangXuLy ? 'Đang xử lý...' : 'Đăng ký tài khoản'}
              </Nut>
              <button type="button" disabled={dangXuLy} onClick={() => chuyenCheDo('login')} className={backButtonClass}>
                Đã có tài khoản? Quay lại đăng nhập
              </button>
            </form>
          )}

          {cheDo === 'forgot' && (
            <form onSubmit={xuLyDoiMatKhau} className={cardClass}>
              <div>
                <h2 className="m-0 mb-1 text-[25px] font-extrabold">Quên mật khẩu</h2>
                <div className="text-[13.5px] text-muted">Khôi phục mật khẩu bằng mã xác thực OTP gửi qua Gmail.</div>
              </div>

              <KhuVucOtp
                purpose="reset"
                emailLabel="Địa chỉ Gmail đã đăng ký"
                email={qmkEmail}
                onEmailChange={setQmkEmail}
                code={qmkOtp}
                onCodeChange={setQmkOtp}
                onError={setLoi}
              />

              <TruongNhap label="Mật khẩu mới" hint="Ít nhất 6 ký tự.">
                <input type="password" value={mkMoi} onChange={(e) => setMkMoi(e.target.value)} autoComplete="new-password" disabled={dangXuLy} className={lopONhap} />
              </TruongNhap>
              <TruongNhap label="Nhập lại mật khẩu mới">
                <input type="password" value={mkXacNhan} onChange={(e) => setMkXacNhan(e.target.value)} autoComplete="new-password" disabled={dangXuLy} className={lopONhap} />
              </TruongNhap>

              <HopThongBao tone="error">{loi}</HopThongBao>

              <Nut type="submit" disabled={dangXuLy || qmkOtp.length !== OTP_CONFIG.length} className="min-h-[46px]">
                {dangXuLy ? 'Đang xử lý...' : 'Xác nhận đổi mật khẩu'}
              </Nut>
              <button type="button" disabled={dangXuLy} onClick={() => chuyenCheDo('login')} className={backButtonClass}>
                Quay lại màn hình đăng nhập
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  )
}
