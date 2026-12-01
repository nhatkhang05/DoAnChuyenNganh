import { useCallback, useEffect, useState } from 'react'
import { layDanhSachBacSi, type BacSiBenhNhan } from '../../api/benh-nhan'
import {
  gioGhiNhanSangHHmm,
  homNayApi,
  homNayGiaoDien,
  ngayApiSangGiaoDien,
  ngayGiaoDienSangApi,
} from '../../api/chuyen-doi'
import { layThongBaoLoi } from '../../api/client'
import {
  baoKhongDenApi,
  capSoMoiApi,
  dangKyVangLaiApi,
  doiLichTreApi,
  hoanTacDenApi,
  huyLuotApi,
  laLoiDenTre,
  layDanhSachHuyDoBacSiNghiApi,
  layLichHomNay,
  trichGoiYHetCho,
  xacNhanDenApi,
  type GoiYBacSiTre,
  type LichHomNayLeTan,
  type LichHuyDoBacSiNghi,
} from '../../api/le-tan'
import { HopThongBao, lopONhap, TruongNhap } from '../../components/bieu-mau'
import BieuTuong from '../../components/BieuTuong'
import { AnhDaiDien, KhungTrong, NhanTrangThai, Nut, NutLoc, TheNoiDung, TieuDeTrang } from '../../components/thanh-phan-chung'
import { chuCaiDau } from '../../lib/dinh-dang'
import { congNgay } from '../../lib/ngay-thang'
import type { Gender } from '../../types'

type Tab = 'all' | 'wait' | 'in'
type HanhDongXacNhan = 'move-late' | 'no-show' | 'reissue-number' | 'undo-arrival' | 'cancel-visit'

interface YeuCauXacNhan {
  appointment: LichHomNayLeTan
  action: HanhDongXacNhan
}

function gioSangPhut(gio: string): number {
  const [h, p] = gio.split(':').map(Number)
  return (h || 0) * 60 + (p || 0)
}

function daTreQua30Phut(gioHen: string, gioHienTai: string): boolean {
  if (!gioHen || !gioHienTai) return false
  return gioSangPhut(gioHienTai) - gioSangPhut(gioHen) > 30
}

function macDinhDenNgayApi(): string {
  return ngayGiaoDienSangApi(congNgay(homNayGiaoDien(), 7))
}

function thongTinXacNhan(action: HanhDongXacNhan) {
  switch (action) {
    case 'undo-arrival':
      return {
        title: 'Xác nhận hoàn tác đã đến',
        desc: 'Hoàn tác: bệnh nhân quay về trạng thái Đã đặt và mất số thứ tự.',
        confirmLabel: 'Xác nhận hoàn tác',
        variant: 'primary' as const,
      }
    case 'cancel-visit':
      return {
        title: 'Xác nhận hủy lượt khám',
        desc: 'Hủy lượt: bệnh nhân bỏ về, lượt khám bị hủy.',
        confirmLabel: 'Xác nhận hủy lượt',
        variant: 'danger' as const,
      }
    case 'move-late':
      return {
        title: 'Xác nhận dời lịch (giữ bác sĩ này)',
        desc: 'Xếp bệnh nhân vào khung giờ gần nhất còn chỗ của bác sĩ này và cấp số thứ tự mới.',
        confirmLabel: 'Xác nhận dời lịch',
        variant: 'primary' as const,
      }
    case 'no-show':
      return {
        title: 'Xác nhận báo không đến',
        desc: 'Đánh dấu bệnh nhân không đến khám, lượt hẹn này sẽ chuyển sang trạng thái Không đến.',
        confirmLabel: 'Xác nhận không đến',
        variant: 'danger' as const,
      }
    case 'reissue-number':
      return {
        title: 'Xác nhận cấp số mới',
        desc: 'Bệnh nhân bị bỏ lượt khi gọi sẽ được cấp số thứ tự mới theo giờ hiện tại.',
        confirmLabel: 'Xác nhận cấp số mới',
        variant: 'primary' as const,
      }
  }
}

export default function LichHomNay() {
  const [tab, setTab] = useState<Tab>('all')
  const [filterDoctorId, setFilterDoctorId] = useState(0)
  const [showForm, setShowForm] = useState(false)
  const [dangTai, setDangTai] = useState(true)
  const [appointments, setAppointments] = useState<LichHomNayLeTan[]>([])
  const [maxClinicQueueNo, setMaxClinicQueueNo] = useState(0)
  const [doctors, setDoctors] = useState<BacSiBenhNhan[]>([])
  const [processingId, setProcessingId] = useState<number | null>(null)
  const [submittingWalkIn, setSubmittingWalkIn] = useState(false)
  const [message, setMessage] = useState<{ tone: 'error' | 'success'; text: string } | null>(null)
  const [lateIds, setLateIds] = useState<number[]>([])
  const [hetChoTheoLich, setHetChoTheoLich] = useState<Record<number, { message: string; suggestions: GoiYBacSiTre[] }>>({})
  const [xacNhan, setXacNhan] = useState<YeuCauXacNhan | null>(null)
  const [gioHienTaiVN, setGioHienTaiVN] = useState(() => gioGhiNhanSangHHmm(new Date().toISOString()))

  // Lịch bị hủy do bác sĩ nghỉ đột xuất
  const [tuNgayNghi, setTuNgayNghi] = useState(() => homNayApi())
  const [denNgayNghi, setDenNgayNghi] = useState(() => macDinhDenNgayApi())
  const [dsHuyDoNghi, setDsHuyDoNghi] = useState<LichHuyDoBacSiNghi[]>([])
  const [dangTaiHuyDoNghi, setDangTaiHuyDoNghi] = useState(true)
  const [loiHuyDoNghi, setLoiHuyDoNghi] = useState('')

  // Form đăng ký khám vãng lai
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [birthYear, setBirthYear] = useState('')
  const [gender, setGender] = useState<Gender | ''>('')
  const [doctorId, setDoctorId] = useState(0)
  const [reason, setReason] = useState('')

  const taiLich = useCallback(async (bacSiLocId = filterDoctorId) => {
    const ds = await layLichHomNay(bacSiLocId || undefined)
    setAppointments(ds)
    const maxRow = ds.reduce((max, a) => Math.max(max, a.queueNo ?? 0), 0)
    if (!bacSiLocId) {
      setMaxClinicQueueNo(maxRow)
    } else {
      setMaxClinicQueueNo((prev) => Math.max(prev, maxRow))
    }
  }, [filterDoctorId])

  const taiHuyDoNghi = useCallback(async (tuNgay: string, denNgay: string) => {
    if (!tuNgay || !denNgay) return
    setDangTaiHuyDoNghi(true)
    setLoiHuyDoNghi('')
    try {
      const ds = await layDanhSachHuyDoBacSiNghiApi({
        from: ngayApiSangGiaoDien(tuNgay),
        to: ngayApiSangGiaoDien(denNgay),
      })
      setDsHuyDoNghi(ds)
    } catch (err) {
      setLoiHuyDoNghi(layThongBaoLoi(err))
    } finally {
      setDangTaiHuyDoNghi(false)
    }
  }, [])

  useEffect(() => {
    let huy = false

    async function taiBanDau() {
      try {
        const [dsLich, dsBacSi] = await Promise.all([layLichHomNay(), layDanhSachBacSi()])
        if (huy) return
        setAppointments(dsLich)
        setMaxClinicQueueNo(dsLich.reduce((max, a) => Math.max(max, a.queueNo ?? 0), 0))
        setDoctors(dsBacSi)
      } catch (err) {
        if (!huy) setMessage({ tone: 'error', text: layThongBaoLoi(err) })
      } finally {
        if (!huy) setDangTai(false)
      }
    }

    async function taiNghiBanDau() {
      try {
        const ds = await layDanhSachHuyDoBacSiNghiApi({
          from: ngayApiSangGiaoDien(tuNgayNghi),
          to: ngayApiSangGiaoDien(denNgayNghi),
        })
        if (!huy) setDsHuyDoNghi(ds)
      } catch (err) {
        if (!huy) setLoiHuyDoNghi(layThongBaoLoi(err))
      } finally {
        if (!huy) setDangTaiHuyDoNghi(false)
      }
    }

    taiBanDau()
    taiNghiBanDau()
    return () => {
      huy = true
    }
    // Chỉ tải lần đầu khi mở trang; đổi ngày sẽ gọi trực tiếp từ sự kiện onChange.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    const timer = window.setInterval(() => {
      setGioHienTaiVN(gioGhiNhanSangHHmm(new Date().toISOString()))
    }, 30_000)
    return () => window.clearInterval(timer)
  }, [])

  const arrived = appointments.filter((a) => a.status === 'arrived' || a.status === 'done')
  const waiting = appointments.filter((a) => a.status === 'booked')
  const nextNo = Math.max(
    maxClinicQueueNo,
    appointments.reduce((max, a) => Math.max(max, a.queueNo ?? 0), 0),
  ) + 1

  const rows = appointments.filter(
    (a) =>
      tab === 'all' ||
      (tab === 'wait' && a.status === 'booked') ||
      (tab === 'in' && (a.status === 'arrived' || a.status === 'done')),
  )
  const queue = appointments
    .filter((a) => a.status === 'arrived' && !a.dangKham)
    .sort((x, y) => (x.queueNo ?? 0) - (y.queueNo ?? 0))

  const cards = [
    { label: 'Lịch hẹn hôm nay', value: String(appointments.filter((a) => a.status !== 'cancelled').length), bg: '#e0f3f0', fg: '#07685f' },
    { label: 'Bệnh nhân đã đến', value: String(arrived.length), bg: '#dcf4e8', fg: '#116a40' },
    { label: 'Còn chờ đến', value: String(waiting.length), bg: '#fdf0d5', fg: '#7a4d00' },
    { label: 'Số thứ tự kế tiếp', value: '#' + nextNo, bg: '#e0eefa', fg: '#1b4d78' },
  ]

  const xoaTrangThaiTre = (appointmentId: number) => {
    setLateIds((prev) => prev.filter((id) => id !== appointmentId))
    setHetChoTheoLich((prev) => {
      if (!(appointmentId in prev)) return prev
      const copy = { ...prev }
      delete copy[appointmentId]
      return copy
    })
  }

  const doiLocBacSi = async (bacSiId: number) => {
    setFilterDoctorId(bacSiId)
    setDangTai(true)
    setMessage(null)
    try {
      await taiLich(bacSiId)
    } catch (err) {
      setMessage({ tone: 'error', text: layThongBaoLoi(err) })
    } finally {
      setDangTai(false)
    }
  }

  const confirm = async (appointmentId: number, patientName: string) => {
    setProcessingId(appointmentId)
    setMessage(null)
    try {
      const kq = await xacNhanDenApi(appointmentId)
      xoaTrangThaiTre(appointmentId)
      await taiLich()
      setMessage({ tone: 'success', text: `Đã cấp số #${kq.queueNo} cho ${patientName}.` })
    } catch (err) {
      if (laLoiDenTre(err)) {
        setLateIds((prev) => (prev.includes(appointmentId) ? prev : [...prev, appointmentId]))
      }
      setMessage({ tone: 'error', text: layThongBaoLoi(err) })
    } finally {
      setProcessingId(null)
    }
  }

  const thucHienXacNhan = async () => {
    if (!xacNhan || processingId !== null) return
    const { appointment: appt, action } = xacNhan

    setProcessingId(appt.id)
    setMessage(null)
    try {
      if (action === 'move-late') {
        const kq = await doiLichTreApi(appt.id)
        xoaTrangThaiTre(appt.id)
        await taiLich()
        setXacNhan(null)
        setMessage({
          tone: 'success',
          text: `Đã dời lịch cho ${appt.patient.fullName} sang ${kq.time} · số #${kq.queueNo}.`,
        })
      } else if (action === 'no-show') {
        await baoKhongDenApi(appt.id)
        xoaTrangThaiTre(appt.id)
        await taiLich()
        setXacNhan(null)
        setMessage({ tone: 'success', text: `Đã báo không đến cho ${appt.patient.fullName}.` })
      } else if (action === 'reissue-number') {
        const kq = await capSoMoiApi(appt.id)
        await taiLich()
        setXacNhan(null)
        setMessage({
          tone: 'success',
          text: `Đã cấp số mới #${kq.queueNo} cho ${appt.patient.fullName}.`,
        })
      } else if (action === 'undo-arrival') {
        await hoanTacDenApi(appt.id)
        await taiLich()
        setXacNhan(null)
        setMessage({
          tone: 'success',
          text: `Đã hoàn tác về Đã đặt cho ${appt.patient.fullName}.`,
        })
      } else if (action === 'cancel-visit') {
        await huyLuotApi(appt.id)
        await taiLich()
        setXacNhan(null)
        setMessage({
          tone: 'success',
          text: `Đã hủy lượt khám của ${appt.patient.fullName}.`,
        })
      }
    } catch (err) {
      const loi = layThongBaoLoi(err)
      if (action === 'move-late') {
        const goiY = trichGoiYHetCho(err)
        if (goiY !== null) {
          setHetChoTheoLich((prev) => ({
            ...prev,
            [appt.id]: { message: loi, suggestions: goiY },
          }))
        }
      }
      setXacNhan(null)
      setMessage({ tone: 'error', text: loi })
    } finally {
      setProcessingId(null)
    }
  }

  const submitWalkIn = async () => {
    const chonBacSiId = doctorId || doctors[0]?.id || 0
    if (!chonBacSiId || submittingWalkIn) return

    setSubmittingWalkIn(true)
    setMessage(null)
    try {
      const kq = await dangKyVangLaiApi({
        fullName: name,
        phone,
        birthYear: birthYear.trim() ? Number(birthYear) : null,
        gender: gender || null,
        doctorId: chonBacSiId,
        reason: reason.trim() || null,
      })
      await taiLich()
      setMessage({ tone: 'success', text: `Đã cấp số #${kq.queueNo} cho ${name.trim()}.` })
      setName('')
      setPhone('')
      setBirthYear('')
      setGender('')
      setReason('')
      setShowForm(false)
    } catch (err) {
      setMessage({ tone: 'error', text: layThongBaoLoi(err) })
    } finally {
      setSubmittingWalkIn(false)
    }
  }

  const chiTietXacNhan = xacNhan ? thongTinXacNhan(xacNhan.action) : null

  return (
    <>
      <TieuDeTrang title="Lịch khám hôm nay" sub="Bệnh nhân đến thì bấm xác nhận, hệ thống cấp số thứ tự ngay.">
        <Nut onClick={() => setShowForm((v) => !v)}><BieuTuong name="plus" size={19} strokeWidth={2.6} /> Đăng ký khám vãng lai</Nut>
      </TieuDeTrang>

      {message && <HopThongBao tone={message.tone}>{message.text}</HopThongBao>}

      {showForm && (
        <TheNoiDung className="flex flex-col gap-3.5 p-5">
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
            <TruongNhap label="Họ tên bệnh nhân"><input value={name} onChange={(e) => setName(e.target.value)} className={lopONhap} /></TruongNhap>
            <TruongNhap label="Số điện thoại"><input value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" placeholder="0901 234 567" className={lopONhap} /></TruongNhap>
            <TruongNhap label="Năm sinh (không bắt buộc)"><input value={birthYear} onChange={(e) => setBirthYear(e.target.value.replace(/\D/g, '').slice(0, 4))} inputMode="numeric" className={lopONhap} /></TruongNhap>
            <TruongNhap label="Giới tính (không bắt buộc)">
              <select value={gender} onChange={(e) => setGender(e.target.value as Gender | '')} className={lopONhap}>
                <option value="">Chưa chọn</option>
                <option value="male">Nam</option>
                <option value="female">Nữ</option>
              </select>
            </TruongNhap>
          </div>
          <div className="flex flex-wrap items-end gap-3.5">
            <div className="min-w-[220px] flex-[1_1_220px]">
              <TruongNhap label="Bác sĩ khám">
                <select value={doctorId || doctors[0]?.id || 0} onChange={(e) => setDoctorId(Number(e.target.value))} className={lopONhap}>
                  {doctors.map((d) => <option key={d.id} value={d.id}>{d.fullName} – {d.specialty}</option>)}
                </select>
              </TruongNhap>
            </div>
            <div className="min-w-[220px] flex-[2_1_260px]">
              <TruongNhap label="Lý do khám (không bắt buộc)"><input value={reason} onChange={(e) => setReason(e.target.value)} maxLength={255} className={lopONhap} /></TruongNhap>
            </div>
            <Nut disabled={doctors.length === 0 || submittingWalkIn} onClick={submitWalkIn}>
              {submittingWalkIn ? 'Đang xử lý...' : `Cấp số #${nextNo}`}
            </Nut>
          </div>
        </TheNoiDung>
      )}

      <div className="flex flex-wrap gap-3.5">
        {cards.map((c) => (
          <TheNoiDung key={c.label} className="flex flex-[1_1_190px] items-center gap-3.5 px-5 py-[18px]">
            <div style={{ background: c.bg, color: c.fg }} className="flex size-12 items-center justify-center rounded-[14px] text-xl font-extrabold">{c.value}</div>
            <div className="text-sm leading-snug text-muted">{c.label}</div>
          </TheNoiDung>
        ))}
      </div>

      <div className="flex flex-wrap items-start gap-[22px]">
        <TheNoiDung className="flex min-w-0 flex-[3_1_520px] flex-col gap-3.5 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap gap-2">
              <NutLoc active={tab === 'all'} onClick={() => setTab('all')}>Tất cả</NutLoc>
              <NutLoc active={tab === 'wait'} onClick={() => setTab('wait')}>Chờ đến</NutLoc>
              <NutLoc active={tab === 'in'} onClick={() => setTab('in')}>Đã đến</NutLoc>
            </div>
            <select
              aria-label="Lọc theo bác sĩ"
              value={filterDoctorId}
              onChange={(e) => doiLocBacSi(Number(e.target.value))}
              className="min-h-10 max-w-full rounded-full border border-[#cfe2df] bg-white px-4 text-[14px] font-medium text-[#1d4a46] focus:border-brand focus:outline-2 focus:outline-brand"
            >
              <option value={0}>Tất cả bác sĩ</option>
              {doctors.map((d) => (
                <option key={d.id} value={d.id}>{d.fullName} – {d.specialty}</option>
              ))}
            </select>
          </div>
          <div className="flex flex-col gap-2.5">
            {dangTai ? (
              <KhungTrong>Đang tải danh sách...</KhungTrong>
            ) : (
              <>
                {rows.length === 0 && <KhungTrong>Không có lịch nào.</KhungTrong>}
                {rows.map((a) => {
                  const here = a.status === 'arrived' || a.status === 'done'
                  const dangXuLyDong = processingId === a.id
                  const treQua30 = a.status === 'booked' && (lateIds.includes(a.id) || daTreQua30Phut(a.time, gioHienTaiVN))
                  const goiYHetCho = hetChoTheoLich[a.id]

                  return (
                    <div key={a.id} className={`flex flex-wrap items-center gap-3.5 rounded-[14px] border px-4 py-3.5 ${here ? 'border-[#cdeadf] bg-[#f4fbf8]' : 'border-line bg-white'}`}>
                      <div className="w-[70px] text-[17px] font-bold text-[#07685f]">{a.time}</div>
                      <AnhDaiDien letter={chuCaiDau(a.patient.fullName || '?')} />
                      <div className="min-w-0 flex-[1_1_180px]">
                        <div className="flex items-center gap-2 text-[15.5px] font-bold">
                          {a.patient.fullName}
                          {a.walkIn && <NhanTrangThai tone="gray">Vãng lai</NhanTrangThai>}
                        </div>
                        <div className="text-[13.5px] text-muted">
                          {a.doctorName} · {a.specialty} · {a.patient.phone}
                          {a.arrivedAt ? ` · đến ${a.arrivedAt}` : ''}
                        </div>
                      </div>

                      {a.status === 'cancelled' ? (
                        <NhanTrangThai tone="no">{a.khongDen ? 'Không đến' : 'Đã hủy'}</NhanTrangThai>
                      ) : a.status === 'done' ? (
                        <NhanTrangThai tone="gray">Đã khám xong</NhanTrangThai>
                      ) : a.status === 'arrived' && a.dangKham ? (
                        <NhanTrangThai tone="info">Đang khám</NhanTrangThai>
                      ) : a.status === 'arrived' ? (
                        <>
                          <NhanTrangThai tone="ok">Đã đến · số {a.queueNo}</NhanTrangThai>
                          <div className="flex flex-wrap items-center gap-2">
                            <Nut
                              variant="light"
                              size="sm"
                              disabled={dangXuLyDong}
                              onClick={() => setXacNhan({ appointment: a, action: 'reissue-number' })}
                            >
                              {dangXuLyDong ? 'Đang xử lý...' : 'Cấp số mới'}
                            </Nut>
                            {!a.walkIn && (
                              <Nut
                                variant="ghost"
                                size="sm"
                                disabled={dangXuLyDong}
                                onClick={() => setXacNhan({ appointment: a, action: 'undo-arrival' })}
                              >
                                {dangXuLyDong ? 'Đang xử lý...' : 'Hoàn tác'}
                              </Nut>
                            )}
                            <Nut
                              variant="danger"
                              size="sm"
                              disabled={dangXuLyDong}
                              onClick={() => setXacNhan({ appointment: a, action: 'cancel-visit' })}
                            >
                              {dangXuLyDong ? 'Đang xử lý...' : 'Hủy lượt'}
                            </Nut>
                          </div>
                        </>
                      ) : (
                        <>
                          <NhanTrangThai tone="wait">Đã đặt</NhanTrangThai>
                          <Nut
                            size="sm"
                            disabled={dangXuLyDong}
                            onClick={() => confirm(a.id, a.patient.fullName)}
                          >
                            {dangXuLyDong ? 'Đang xử lý...' : 'Xác nhận đến'}
                          </Nut>
                        </>
                      )}

                      {treQua30 && (
                        <div className="flex w-full flex-col gap-2 rounded-xl border border-[#f0d9a7] bg-[#fdf8eb] px-3.5 py-2.5 text-sm">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-medium text-[#7a4d00]">
                              Bệnh nhân đã trễ quá 30 phút so với giờ hẹn ({a.time}).
                            </span>
                            <div className="flex flex-wrap items-center gap-2">
                              <Nut
                                variant="light"
                                size="sm"
                                disabled={dangXuLyDong}
                                onClick={() => setXacNhan({ appointment: a, action: 'move-late' })}
                              >
                                {dangXuLyDong ? 'Đang xử lý...' : 'Dời lịch (giữ bác sĩ này)'}
                              </Nut>
                              <Nut
                                variant="danger"
                                size="sm"
                                disabled={dangXuLyDong}
                                onClick={() => setXacNhan({ appointment: a, action: 'no-show' })}
                              >
                                {dangXuLyDong ? 'Đang xử lý...' : 'Báo không đến'}
                              </Nut>
                            </div>
                          </div>

                          {goiYHetCho && (
                            <div className="rounded-lg bg-white px-3 py-2 text-[13px] text-[#9c2018]">
                              <div className="font-semibold">{goiYHetCho.message}</div>
                              {goiYHetCho.suggestions.length > 0 ? (
                                <div className="mt-1 text-ink">
                                  <div>Gợi ý bác sĩ cùng chuyên khoa (nói với bệnh nhân, không tự đổi bác sĩ):</div>
                                  <ul className="my-1 list-disc pl-5">
                                    {goiYHetCho.suggestions.map((s) => (
                                      <li key={s.doctorId}>
                                        {s.fullName} (còn {s.freeSpots} chỗ)
                                      </li>
                                    ))}
                                  </ul>
                                </div>
                              ) : (
                                <div className="mt-1 text-muted">
                                  Hôm nay không còn bác sĩ cùng chuyên khoa còn chỗ.
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )
                })}
              </>
            )}
          </div>
        </TheNoiDung>

        <TheNoiDung className="flex min-w-0 flex-[1_1_280px] flex-col gap-3.5 !bg-deep p-5 text-white">
          <div>
            <div className="text-[17px] font-bold">Hàng chờ khám</div>
            <div className="text-[13.5px] text-[#a9d3ce]">Theo số thứ tự đã cấp</div>
          </div>
          {queue.map((q) => (
            <div key={q.id} className="flex items-center gap-3.5 rounded-[14px] bg-deep-2 px-3.5 py-3">
              <div className="flex size-[46px] items-center justify-center rounded-[13px] bg-mint text-xl font-extrabold text-deep">{q.queueNo}</div>
              <div className="min-w-0">
                <div className="font-semibold">{q.patient.fullName}</div>
                <div className="text-[13px] text-[#a9d3ce]">{q.doctorName}</div>
              </div>
            </div>
          ))}
          {queue.length === 0 && <div className="text-[13px] text-[#a9d3ce]">Chưa có ai đang chờ.</div>}
        </TheNoiDung>
      </div>

      <TheNoiDung className="flex flex-col gap-3.5 p-5">
        <div className="flex flex-wrap items-end justify-between gap-3.5">
          <div>
            <h2 className="m-0 text-[18px] font-bold">Lịch bị hủy do bác sĩ nghỉ</h2>
            <div className="text-[13.5px] text-muted">
              Theo dõi lịch bị hủy do bác sĩ báo nghỉ đột xuất để hỗ trợ bệnh nhân đặt lại.
            </div>
          </div>
          <div className="flex flex-wrap items-end gap-2.5">
            <TruongNhap label="Từ ngày">
              <input
                type="date"
                value={tuNgayNghi}
                onChange={(e) => {
                  const val = e.target.value
                  setTuNgayNghi(val)
                  taiHuyDoNghi(val, denNgayNghi)
                }}
                className={lopONhap}
              />
            </TruongNhap>
            <TruongNhap label="Đến ngày">
              <input
                type="date"
                value={denNgayNghi}
                onChange={(e) => {
                  const val = e.target.value
                  setDenNgayNghi(val)
                  taiHuyDoNghi(tuNgayNghi, val)
                }}
                className={lopONhap}
              />
            </TruongNhap>
            <Nut
              variant="light"
              size="sm"
              disabled={dangTaiHuyDoNghi}
              onClick={() => taiHuyDoNghi(tuNgayNghi, denNgayNghi)}
            >
              {dangTaiHuyDoNghi ? 'Đang xử lý...' : 'Tải lại'}
            </Nut>
          </div>
        </div>

        <HopThongBao tone="error">{loiHuyDoNghi}</HopThongBao>

        <div className="flex flex-col gap-2.5">
          {dangTaiHuyDoNghi ? (
            <KhungTrong>Đang tải danh sách...</KhungTrong>
          ) : dsHuyDoNghi.length === 0 ? (
            <KhungTrong>Không có lịch nào bị hủy do bác sĩ nghỉ.</KhungTrong>
          ) : (
            dsHuyDoNghi.map((item) => (
              <div
                key={item.appointmentId}
                className={`flex flex-col gap-2 rounded-[14px] border px-4 py-3.5 ${
                  item.hasAccount ? 'border-line bg-white' : 'border-[#f2b8b5] bg-[#fffaf9]'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="text-[15px] font-bold text-[#07685f]">
                      {item.date} · {item.time}
                    </span>
                    <span className="text-[14.5px] font-semibold text-ink">
                      {item.doctorName} ({item.specialty})
                    </span>
                  </div>
                  {item.hasAccount ? (
                    <NhanTrangThai tone="gray">Đã báo trong ứng dụng</NhanTrangThai>
                  ) : (
                    <NhanTrangThai tone="no" className="font-bold ring-1 ring-[#f2b8b5]">
                      Cần gọi điện
                    </NhanTrangThai>
                  )}
                </div>

                <div className="text-[13.5px] text-ink">
                  Bệnh nhân: <b>{item.patient.fullName}</b> · SĐT: <b>{item.patient.phone}</b>
                  {item.reason ? ` · Lý do: ${item.reason}` : ''}
                </div>

                <div className="rounded-xl bg-soft px-3 py-2 text-[13px] text-muted">
                  {item.suggestions.length > 0 ? (
                    <>
                      Gợi ý bác sĩ cùng chuyên khoa còn ca:{' '}
                      <span className="font-semibold text-ink">
                        {item.suggestions.map((s) => s.fullName).join(', ')}
                      </span>
                    </>
                  ) : (
                    'Chưa có bác sĩ cùng chuyên khoa còn ca trong ngày.'
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </TheNoiDung>

      {xacNhan && chiTietXacNhan && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          onClick={() => {
            if (processingId === null) setXacNhan(null)
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={chiTietXacNhan.title}
            onClick={(e) => e.stopPropagation()}
            className="shadow-card flex w-full max-w-[440px] flex-col gap-4 rounded-[20px] border border-line bg-white p-6"
          >
            <div className="flex flex-col gap-1.5">
              <h3 className="m-0 text-[18px] font-extrabold text-ink">{chiTietXacNhan.title}</h3>
              <p className="m-0 text-sm text-ink">{chiTietXacNhan.desc}</p>
              <div className="mt-1 rounded-xl bg-soft px-3.5 py-2.5 text-[13.5px] text-muted">
                <div>
                  Bệnh nhân: <b className="text-ink">{xacNhan.appointment.patient.fullName}</b>
                </div>
                <div>
                  Giờ hẹn: <b className="text-ink">{xacNhan.appointment.time}</b> · {xacNhan.appointment.doctorName}
                </div>
              </div>
            </div>
            <div className="flex justify-end gap-2.5">
              <Nut
                variant="light"
                size="sm"
                disabled={processingId !== null}
                onClick={() => setXacNhan(null)}
              >
                Đóng
              </Nut>
              <Nut
                variant={chiTietXacNhan.variant}
                size="sm"
                disabled={processingId !== null}
                onClick={thucHienXacNhan}
              >
                {processingId !== null ? 'Đang xử lý...' : chiTietXacNhan.confirmLabel}
              </Nut>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
