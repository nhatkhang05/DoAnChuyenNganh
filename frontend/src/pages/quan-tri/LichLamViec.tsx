import { useCallback, useEffect, useState } from 'react'
import { gioHienTaiApi, homNayApi, ngayApiSangGiaoDien } from '../../api/chuyen-doi'
import { layThongBaoLoi } from '../../api/client'
import {
  baoNghiCaApi,
  layLichLamViecApi,
  layTaiKhoanApi,
  saoChepTuanApi,
  taoCaLamViecApi,
  xoaCaLamViecApi,
  type CaLamViecQuanTri,
} from '../../api/quan-tri'
import { HopThongBao, lopONhap, TruongNhap } from '../../components/bieu-mau'
import BieuTuong from '../../components/BieuTuong'
import { KhungTrong, NhanTrangThai, Nut, TheNoiDung, TieuDeTrang } from '../../components/thanh-phan-chung'
import { congNgayApi, laChuNhatApi, tenThuApi, thuHaiCuaTuanApi } from '../../lib/ngay-thang'

interface BacSiHang {
  id: number
  fullName: string
  specialty: string
  locked: boolean
}

interface FormThemCa {
  doctorId: number
  date: string
  startTime: string
  endTime: string
  slotMinutes: string
}

interface BenhNhanCanGoi {
  fullName: string
  phone: string
}

type CheDoChiTiet = 'xem' | 'xac-nhan-xoa' | 'bao-nghi'

function gioSangPhut(gio: string): number {
  const [h, p] = gio.split(':').map(Number)
  return (h || 0) * 60 + (p || 0)
}

export default function LichLamViec() {
  const todayApi = homNayApi()
  const gioHienTai = gioHienTaiApi()
  const currentMonday = thuHaiCuaTuanApi(todayApi)

  const [weekMonday, setWeekMonday] = useState(currentMonday)
  const [doctors, setDoctors] = useState<BacSiHang[]>([])
  const [schedules, setSchedules] = useState<CaLamViecQuanTri[]>([])
  const [dangTai, setDangTai] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [message, setMessage] = useState<{ tone: 'error' | 'success'; text: string } | null>(null)
  const [dsGoiDien, setDsGoiDien] = useState<BenhNhanCanGoi[]>([])

  // Cửa sổ thêm ca
  const [themCaForm, setThemCaForm] = useState<FormThemCa | null>(null)
  const [loiThemCa, setLoiThemCa] = useState('')

  // Cửa sổ sao chép tuần
  const [hienSaoChep, setHienSaoChep] = useState(false)
  const [loiSaoChep, setLoiSaoChep] = useState('')

  // Cửa sổ chi tiết ca
  const [caDangXem, setCaDangXem] = useState<CaLamViecQuanTri | null>(null)
  const [cheDoChiTiet, setCheDoChiTiet] = useState<CheDoChiTiet>('xem')
  const [lyDoNghi, setLyDoNghi] = useState('')
  const [loiChiTiet, setLoiChiTiet] = useState('')

  const weekSunday = congNgayApi(weekMonday, 6)
  const weekDays = Array.from({ length: 7 }, (_, i) => {
    const date = congNgayApi(weekMonday, i)
    return {
      date,
      label: tenThuApi(date),
      shortDate: ngayApiSangGiaoDien(date).slice(0, 5),
    }
  })

  const taiDuLieu = useCallback(async (tuNgay: string, denNgay: string) => {
    const [dsTaiKhoanBs, dsCa] = await Promise.all([
      layTaiKhoanApi({ role: 'doctor' }),
      layLichLamViecApi({ from: tuNgay, to: denNgay }),
    ])

    const mapBacSi = new Map<number, BacSiHang>()
    for (const tk of dsTaiKhoanBs) {
      if (!tk.doctor || tk.locked) continue
      mapBacSi.set(tk.doctor.id, {
        id: tk.doctor.id,
        fullName: tk.fullName,
        specialty: tk.doctor.specialty,
        locked: false,
      })
    }
    // Giữ lại bác sĩ đã khóa nếu tuần đang xem vẫn còn ca cũ của họ
    for (const ca of dsCa) {
      if (!mapBacSi.has(ca.doctorId)) {
        mapBacSi.set(ca.doctorId, {
          id: ca.doctorId,
          fullName: ca.doctorName,
          specialty: ca.specialty,
          locked: true,
        })
      }
    }

    setDoctors([...mapBacSi.values()])
    setSchedules(dsCa)
  }, [])

  useEffect(() => {
    let huy = false

    async function tai() {
      setDangTai(true)
      try {
        await taiDuLieu(weekMonday, weekSunday)
      } catch (err) {
        if (!huy) setMessage({ tone: 'error', text: layThongBaoLoi(err) })
      } finally {
        if (!huy) setDangTai(false)
      }
    }

    tai()
    return () => {
      huy = true
    }
  }, [weekMonday, weekSunday, taiDuLieu])

  const activeDoctors = doctors.filter((d) => !d.locked)
  const nextMonday = congNgayApi(weekMonday, 7)
  const nextSunday = congNgayApi(nextMonday, 6)
  const gioHienTaiPhut = gioSangPhut(gioHienTai)
  const caDaBatDauHoacQua =
    caDangXem !== null &&
    (caDangXem.date < todayApi ||
      (caDangXem.date === todayApi && gioHienTaiPhut >= gioSangPhut(caDangXem.startTime)))
  const caDaKetThuc =
    caDangXem !== null &&
    (caDangXem.date < todayApi ||
      (caDangXem.date === todayApi && gioHienTaiPhut >= gioSangPhut(caDangXem.endTime)))

  const moThemCa = (doctorId?: number, date?: string) => {
    const ngayMacDinh = date ?? (todayApi >= weekMonday && todayApi <= weekSunday ? todayApi : weekMonday)
    const bacSiMacDinh = doctorId ?? activeDoctors[0]?.id ?? 0
    setLoiThemCa('')
    setThemCaForm({
      doctorId: bacSiMacDinh,
      date: ngayMacDinh,
      startTime: '07:00',
      endTime: '12:00',
      slotMinutes: '30',
    })
  }

  const doiNgayThemCa = (nextDate: string) => {
    setThemCaForm((prev) => {
      if (!prev) return prev
      const laCn = laChuNhatApi(nextDate)
      const dangChonChieuMacDinh = prev.startTime === '13:00' && prev.endTime === '17:30'
      return {
        ...prev,
        date: nextDate,
        startTime: laCn && dangChonChieuMacDinh ? '07:00' : prev.startTime,
        endTime: laCn && dangChonChieuMacDinh ? '12:00' : prev.endTime,
      }
    })
  }

  const luuCaMoi = async () => {
    if (!themCaForm || submitting) return
    setLoiThemCa('')

    if (!themCaForm.doctorId) {
      setLoiThemCa('Vui lòng chọn bác sĩ.')
      return
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(themCaForm.date)) {
      setLoiThemCa('Ngày làm việc không hợp lệ.')
      return
    }
    if (!/^\d{2}:\d{2}$/.test(themCaForm.startTime) || !/^\d{2}:\d{2}$/.test(themCaForm.endTime)) {
      setLoiThemCa('Giờ bắt đầu hoặc giờ kết thúc không hợp lệ (HH:MM).')
      return
    }
    const bd = gioSangPhut(themCaForm.startTime)
    const kt = gioSangPhut(themCaForm.endTime)
    if (kt <= bd) {
      setLoiThemCa('Giờ kết thúc phải sau giờ bắt đầu.')
      return
    }
    if (laChuNhatApi(themCaForm.date) && bd >= 12 * 60) {
      setLoiThemCa('Chủ nhật chỉ có ca sáng.')
      return
    }
    const slotMinutes = Number(themCaForm.slotMinutes)
    if (!Number.isInteger(slotMinutes) || slotMinutes < 15 || slotMinutes > 60) {
      setLoiThemCa('Thời lượng mỗi khung phải từ 15 đến 60 phút.')
      return
    }
    if ((kt - bd) % slotMinutes !== 0) {
      setLoiThemCa('Độ dài ca làm việc phải chia hết cho thời lượng mỗi khung.')
      return
    }

    setSubmitting(true)
    try {
      const caMoi = await taoCaLamViecApi({
        doctorId: themCaForm.doctorId,
        date: themCaForm.date,
        startTime: themCaForm.startTime,
        endTime: themCaForm.endTime,
        slotMinutes,
      })
      const tuanCaMoi = thuHaiCuaTuanApi(caMoi.date)
      if (tuanCaMoi !== weekMonday) {
        setWeekMonday(tuanCaMoi)
      } else {
        await taiDuLieu(weekMonday, weekSunday)
      }
      setThemCaForm(null)
      setMessage({
        tone: 'success',
        text: `Đã thêm ca ${caMoi.startTime}–${caMoi.endTime} ngày ${ngayApiSangGiaoDien(caMoi.date)} cho BS ${caMoi.doctorName}.`,
      })
    } catch (err) {
      setLoiThemCa(layThongBaoLoi(err))
    } finally {
      setSubmitting(false)
    }
  }

  const xacNhanSaoChep = async () => {
    if (submitting) return
    setLoiSaoChep('')
    setSubmitting(true)
    try {
      const kq = await saoChepTuanApi({
        fromMonday: weekMonday,
        toMonday: nextMonday,
      })
      setHienSaoChep(false)
      setWeekMonday(nextMonday)
      setMessage({
        tone: 'success',
        text: `Đã tạo ${kq.createdCount} ca.`,
      })
    } catch (err) {
      setLoiSaoChep(layThongBaoLoi(err))
    } finally {
      setSubmitting(false)
    }
  }

  const moChiTietCa = (ca: CaLamViecQuanTri) => {
    setCaDangXem(ca)
    setCheDoChiTiet('xem')
    setLyDoNghi('')
    setLoiChiTiet('')
  }

  const dongChiTietCa = () => {
    if (submitting) return
    setCaDangXem(null)
    setCheDoChiTiet('xem')
    setLyDoNghi('')
    setLoiChiTiet('')
  }

  const xacNhanXoaCa = async () => {
    if (!caDangXem || submitting) return
    setLoiChiTiet('')
    setSubmitting(true)
    try {
      const kq = await xoaCaLamViecApi(caDangXem.id)
      await taiDuLieu(weekMonday, weekSunday)
      setCaDangXem(null)
      setMessage({ tone: 'success', text: kq.message || 'Xóa ca làm việc thành công.' })
    } catch (err) {
      setLoiChiTiet(layThongBaoLoi(err))
    } finally {
      setSubmitting(false)
    }
  }

  const xacNhanBaoNghi = async () => {
    if (!caDangXem || submitting) return
    setLoiChiTiet('')
    const lyDo = lyDoNghi.trim()
    if (!lyDo) {
      setLoiChiTiet('Vui lòng nhập lý do nghỉ.')
      return
    }
    if (lyDo.length > 255) {
      setLoiChiTiet('Lý do nghỉ quá dài (tối đa 255 ký tự).')
      return
    }

    setSubmitting(true)
    try {
      const kq = await baoNghiCaApi(caDangXem.id, lyDo)
      await taiDuLieu(weekMonday, weekSunday)
      setCaDangXem(null)
      setMessage({ tone: 'success', text: `Đã hủy ${kq.cancelledCount} lịch.` })
      setDsGoiDien(kq.patientsWithoutAccount)
    } catch (err) {
      setLoiChiTiet(layThongBaoLoi(err))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <>
      <TieuDeTrang title="Lịch làm việc" sub="Xếp ca khám theo tuần cho từng bác sĩ.">
        <div className="flex flex-wrap gap-2.5">
          <Nut variant="light" disabled={dangTai || submitting} onClick={() => { setLoiSaoChep(''); setHienSaoChep(true) }}>
            Sao chép sang tuần sau
          </Nut>
          <Nut disabled={dangTai || submitting || activeDoctors.length === 0} onClick={() => moThemCa()}>
            <BieuTuong name="plus" size={18} /> Thêm ca
          </Nut>
        </div>
      </TieuDeTrang>

      <HopThongBao tone="info">
        Mỗi tuần, thứ 5 hoặc thứ 6 chốt lịch tuần sau với bác sĩ (qua Zalo). Bác sĩ nghỉ phải báo trước 1 tuần. Bệnh nhân chỉ đặt được lịch tuần sau từ Chủ nhật. Chủ nhật chỉ khám buổi sáng.
      </HopThongBao>

      {message && <HopThongBao tone={message.tone}>{message.text}</HopThongBao>}

      {dsGoiDien.length > 0 && (
        <TheNoiDung className="flex flex-col gap-3 border border-[#f5c2be] p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-[16px] font-bold text-[#9c2018]">Cần gọi điện báo</div>
              <div className="text-[13px] text-muted">
                Các bệnh nhân vãng lai chưa có tài khoản, cần gọi điện thông báo lịch khám đã bị hủy.
              </div>
            </div>
            <Nut size="sm" variant="light" onClick={() => setDsGoiDien([])}>
              Ẩn danh sách
            </Nut>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-[14px]">
              <thead>
                <tr className="bg-soft text-left text-[12.5px] text-muted">
                  <th className="rounded-l-[10px] px-3 py-2">Họ tên</th>
                  <th className="rounded-r-[10px] px-3 py-2">Số điện thoại</th>
                </tr>
              </thead>
              <tbody>
                {dsGoiDien.map((bn, idx) => (
                  <tr key={`${bn.phone}-${idx}`} className="border-b border-[#edf3f2]">
                    <td className="px-3 py-2 font-semibold">{bn.fullName}</td>
                    <td className="px-3 py-2">{bn.phone}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </TheNoiDung>
      )}

      <TheNoiDung className="flex flex-col gap-4 p-[22px]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <Nut size="sm" variant="light" disabled={dangTai} onClick={() => setWeekMonday((w) => congNgayApi(w, -7))}>
              ← Tuần trước
            </Nut>
            <Nut size="sm" variant={weekMonday === currentMonday ? 'primary' : 'light'} disabled={dangTai} onClick={() => setWeekMonday(currentMonday)}>
              Tuần này
            </Nut>
            <Nut size="sm" variant="light" disabled={dangTai} onClick={() => setWeekMonday((w) => congNgayApi(w, 7))}>
              Tuần sau →
            </Nut>
          </div>
          <div className="text-[15px] font-bold text-deep">
            {ngayApiSangGiaoDien(weekMonday)} – {ngayApiSangGiaoDien(weekSunday)}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[880px] border-collapse text-[13.5px]">
            <thead>
              <tr className="bg-soft text-left text-[12.5px] text-muted">
                <th className="w-[190px] rounded-l-[10px] px-3 py-2.5">Bác sĩ</th>
                {weekDays.map((d, idx) => {
                  const laHomNay = d.date === todayApi
                  return (
                    <th
                      key={d.date}
                      className={`px-2.5 py-2.5 text-center ${idx === 6 ? 'rounded-r-[10px]' : ''} ${laHomNay ? 'text-brand' : ''}`}
                    >
                      <div>{d.label}</div>
                      <div className="text-[11.5px] font-medium">{d.shortDate}</div>
                    </th>
                  )
                })}
              </tr>
            </thead>
            <tbody>
              {doctors.map((doc) => (
                <tr key={doc.id} className="border-b border-[#edf3f2] align-top">
                  <td className="px-3 py-3">
                    <div className="font-bold text-ink">{doc.fullName}</div>
                    <div className="text-[12px] text-muted">{doc.specialty}</div>
                    {doc.locked && <div className="mt-0.5 text-[11.5px] font-medium text-[#9c2018]">(Đã khóa)</div>}
                  </td>
                  {weekDays.map((d) => {
                    const caTrongO = schedules
                      .filter((ca) => ca.doctorId === doc.id && ca.date === d.date)
                      .sort((a, b) => a.startTime.localeCompare(b.startTime))
                    const coTheThem = !doc.locked && d.date >= todayApi

                    return (
                      <td key={d.date} className="px-1.5 py-2.5 text-center">
                        <div className="flex flex-col items-stretch gap-1.5">
                          {caTrongO.map((ca) => {
                            const laNghi = ca.status === 'NGHI'
                            return (
                              <button
                                key={ca.id}
                                type="button"
                                onClick={() => moChiTietCa(ca)}
                                className={`cursor-pointer rounded-[10px] border px-2 py-1.5 text-left text-[12.5px] transition-colors ${
                                  laNghi
                                    ? 'border-[#f5c2be] bg-[#fde4e2] text-[#9c2018] hover:bg-[#fbd5d2]'
                                    : 'border-[#bfe3de] bg-[#edf8f6] text-[#075c54] hover:bg-[#dcf2ee]'
                                }`}
                              >
                                <div className={`font-semibold ${laNghi ? 'line-through' : ''}`}>
                                  {ca.startTime}–{ca.endTime}
                                </div>
                                {ca.bookedCount > 0 && (
                                  <div className="text-[11px] font-medium">({ca.bookedCount} lịch)</div>
                                )}
                              </button>
                            )
                          })}

                          {caTrongO.length === 0 && (
                            coTheThem ? (
                              <button
                                type="button"
                                title={`Thêm ca ngày ${ngayApiSangGiaoDien(d.date)}`}
                                onClick={() => moThemCa(doc.id, d.date)}
                                className="mx-auto flex h-8 w-full max-w-[84px] cursor-pointer items-center justify-center rounded-[10px] border border-dashed border-[#b6d5d1] bg-white text-sm font-bold text-[#07685f] hover:bg-brand-soft"
                              >
                                +
                              </button>
                            ) : (
                              <span className="py-1.5 text-muted">—</span>
                            )
                          )}

                          {caTrongO.length > 0 && coTheThem && (
                            <button
                              type="button"
                              title={`Thêm ca ngày ${ngayApiSangGiaoDien(d.date)}`}
                              onClick={() => moThemCa(doc.id, d.date)}
                              className="cursor-pointer rounded-lg border border-dashed border-[#cfe2df] bg-transparent py-0.5 text-[11.5px] font-semibold text-[#07685f] hover:bg-brand-soft"
                            >
                              + Thêm
                            </button>
                          )}
                        </div>
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>

          {dangTai && schedules.length === 0 && <KhungTrong>Đang tải lịch làm việc...</KhungTrong>}
          {!dangTai && doctors.length === 0 && <KhungTrong>Chưa có bác sĩ đang hoạt động.</KhungTrong>}
        </div>
      </TheNoiDung>

      {/* Cửa sổ thêm ca */}
      {themCaForm && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          onClick={() => {
            if (!submitting) setThemCaForm(null)
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Thêm ca làm việc"
            onClick={(e) => e.stopPropagation()}
            className="shadow-card flex max-h-[90vh] w-full max-w-[520px] flex-col gap-4 overflow-y-auto rounded-[20px] border border-line bg-white p-6"
          >
            <div className="flex items-center justify-between gap-3">
              <h2 className="m-0 text-[19px] font-extrabold">Thêm ca làm việc</h2>
              <button
                type="button"
                disabled={submitting}
                onClick={() => setThemCaForm(null)}
                className="cursor-pointer rounded-lg px-2 py-1 text-sm font-semibold text-muted hover:bg-soft disabled:cursor-not-allowed"
              >
                Đóng
              </button>
            </div>

            <TruongNhap label="Bác sĩ">
              <select
                value={themCaForm.doctorId}
                disabled={submitting}
                onChange={(e) => setThemCaForm({ ...themCaForm, doctorId: Number(e.target.value) })}
                className={lopONhap}
              >
                {activeDoctors.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.fullName} – {d.specialty}
                  </option>
                ))}
              </select>
            </TruongNhap>

            <TruongNhap label="Ngày làm việc">
              <input
                type="date"
                value={themCaForm.date}
                disabled={submitting}
                onChange={(e) => doiNgayThemCa(e.target.value)}
                className={lopONhap}
              />
            </TruongNhap>

            <div className="flex flex-col gap-2">
              <div className="text-[13px] font-bold">Chọn nhanh khung giờ</div>
              <div className="flex flex-wrap gap-2">
                <Nut
                  size="sm"
                  variant={themCaForm.startTime === '07:00' && themCaForm.endTime === '12:00' ? 'primary' : 'light'}
                  disabled={submitting}
                  onClick={() => setThemCaForm({ ...themCaForm, startTime: '07:00', endTime: '12:00' })}
                >
                  Ca sáng 07:00–12:00
                </Nut>
                {!laChuNhatApi(themCaForm.date) && (
                  <Nut
                    size="sm"
                    variant={themCaForm.startTime === '13:00' && themCaForm.endTime === '17:30' ? 'primary' : 'light'}
                    disabled={submitting}
                    onClick={() => setThemCaForm({ ...themCaForm, startTime: '13:00', endTime: '17:30' })}
                  >
                    Ca chiều 13:00–17:30
                  </Nut>
                )}
              </div>
              {laChuNhatApi(themCaForm.date) && (
                <div className="text-[12.5px] font-medium text-[#7a4d00]">Chủ nhật chỉ có ca sáng</div>
              )}
            </div>

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
              <TruongNhap label="Giờ bắt đầu">
                <input
                  type="time"
                  value={themCaForm.startTime}
                  disabled={submitting}
                  onChange={(e) => setThemCaForm({ ...themCaForm, startTime: e.target.value })}
                  className={lopONhap}
                />
              </TruongNhap>
              <TruongNhap label="Giờ kết thúc">
                <input
                  type="time"
                  value={themCaForm.endTime}
                  disabled={submitting}
                  onChange={(e) => setThemCaForm({ ...themCaForm, endTime: e.target.value })}
                  className={lopONhap}
                />
              </TruongNhap>
              <TruongNhap label="Phút mỗi khung">
                <input
                  type="number"
                  min={15}
                  max={60}
                  step={5}
                  value={themCaForm.slotMinutes}
                  disabled={submitting}
                  onChange={(e) => setThemCaForm({ ...themCaForm, slotMinutes: e.target.value })}
                  className={lopONhap}
                />
              </TruongNhap>
            </div>

            <HopThongBao tone="error">{loiThemCa}</HopThongBao>

            <div className="flex flex-wrap justify-end gap-2.5">
              <Nut variant="light" size="sm" disabled={submitting} onClick={() => setThemCaForm(null)}>
                Hủy
              </Nut>
              <Nut size="sm" disabled={submitting} onClick={luuCaMoi}>
                {submitting ? 'Đang xử lý...' : 'Lưu ca làm việc'}
              </Nut>
            </div>
          </div>
        </div>
      )}

      {/* Cửa sổ xác nhận sao chép tuần */}
      {hienSaoChep && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          onClick={() => {
            if (!submitting) setHienSaoChep(false)
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Sao chép sang tuần sau"
            onClick={(e) => e.stopPropagation()}
            className="shadow-card flex w-full max-w-[480px] flex-col gap-4 rounded-[20px] border border-line bg-white p-6"
          >
            <h2 className="m-0 text-[19px] font-extrabold">Sao chép sang tuần sau</h2>
            <div className="text-[14px] leading-relaxed">
              Sao chép toàn bộ ca từ tuần{' '}
              <b>
                {ngayApiSangGiaoDien(weekMonday)} – {ngayApiSangGiaoDien(weekSunday)}
              </b>{' '}
              sang tuần{' '}
              <b>
                {ngayApiSangGiaoDien(nextMonday)} – {ngayApiSangGiaoDien(nextSunday)}
              </b>
              .
            </div>
            <div className="rounded-xl bg-[#fdf0d5] px-3.5 py-2.5 text-[13px] font-medium text-[#7a4d00]">
              Chép cả ca đã nghỉ đột xuất. Sau khi chép, hãy xóa ca của bác sĩ nào đã báo nghỉ trước 1 tuần.
            </div>
            <HopThongBao tone="error">{loiSaoChep}</HopThongBao>
            <div className="flex flex-wrap justify-end gap-2.5">
              <Nut variant="light" size="sm" disabled={submitting} onClick={() => setHienSaoChep(false)}>
                Hủy
              </Nut>
              <Nut size="sm" disabled={submitting} onClick={xacNhanSaoChep}>
                {submitting ? 'Đang xử lý...' : 'Xác nhận sao chép'}
              </Nut>
            </div>
          </div>
        </div>
      )}

      {/* Cửa sổ chi tiết ca */}
      {caDangXem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          onClick={dongChiTietCa}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Chi tiết ca làm việc"
            onClick={(e) => e.stopPropagation()}
            className="shadow-card flex max-h-[90vh] w-full max-w-[500px] flex-col gap-4 overflow-y-auto rounded-[20px] border border-line bg-white p-6"
          >
            <div className="flex items-center justify-between gap-3">
              <h2 className="m-0 text-[19px] font-extrabold">Chi tiết ca làm việc</h2>
              <NhanTrangThai tone={caDangXem.status === 'NGHI' ? 'no' : 'ok'}>
                {caDangXem.status === 'NGHI' ? 'Đã nghỉ đột xuất' : 'Đang làm'}
              </NhanTrangThai>
            </div>

            <div className="flex flex-col gap-2 rounded-xl bg-soft p-4 text-[14px]">
              <div className="flex justify-between gap-3">
                <span className="text-muted">Bác sĩ</span>
                <b>
                  {caDangXem.doctorName} ({caDangXem.specialty})
                </b>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-muted">Ngày khám</span>
                <b>
                  {tenThuApi(caDangXem.date)}, {ngayApiSangGiaoDien(caDangXem.date)}
                </b>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-muted">Khung giờ</span>
                <b>
                  {caDangXem.startTime}–{caDangXem.endTime} ({caDangXem.slotMinutes} phút/khung)
                </b>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-muted">Số lịch đã đặt</span>
                <b>{caDangXem.bookedCount} lịch</b>
              </div>
              {caDangXem.status === 'NGHI' && caDangXem.offReason && (
                <div className="flex justify-between gap-3">
                  <span className="text-muted">Lý do nghỉ</span>
                  <b className="text-right text-[#9c2018]">{caDangXem.offReason}</b>
                </div>
              )}
            </div>

            {cheDoChiTiet === 'xac-nhan-xoa' && (
              <div className="rounded-xl border border-[#f5c2be] bg-[#fde4e2] p-3.5 text-[13.5px] font-medium text-[#9c2018]">
                Bạn chắc chắn muốn xóa ca này? Ca sẽ bị xóa khỏi lịch làm việc.
              </div>
            )}

            {cheDoChiTiet === 'bao-nghi' && (
              <div className="flex flex-col gap-3">
                <div className="rounded-xl bg-[#fdf0d5] px-3.5 py-2.5 text-[13.5px] font-semibold text-[#7a4d00]">
                  Ca này có {caDangXem.bookedCount} lịch đã đặt, sẽ bị hủy và báo bệnh nhân.
                </div>
                <TruongNhap label="Lý do nghỉ" hint={`${lyDoNghi.length}/255 ký tự`}>
                  <textarea
                    rows={3}
                    maxLength={255}
                    value={lyDoNghi}
                    disabled={submitting}
                    onChange={(e) => setLyDoNghi(e.target.value)}
                    placeholder="Ví dụ: Bác sĩ bận công tác đột xuất"
                    className={`${lopONhap} py-2.5`}
                  />
                </TruongNhap>
              </div>
            )}

            <HopThongBao tone="error">{loiChiTiet}</HopThongBao>

            {cheDoChiTiet === 'xem' && (
              <>
                {caDaKetThuc && (
                  <div className="text-[12.5px] text-muted">
                    Ca làm việc đã qua/đã kết thúc, chỉ xem lịch sử.
                  </div>
                )}
                <div className="flex flex-wrap justify-end gap-2.5">
                  {caDangXem.bookedCount === 0 && !caDaBatDauHoacQua && (
                    <Nut
                      size="sm"
                      variant="danger"
                      disabled={submitting}
                      onClick={() => {
                        setLoiChiTiet('')
                        setCheDoChiTiet('xac-nhan-xoa')
                      }}
                    >
                      Xóa ca
                    </Nut>
                  )}
                  {caDangXem.status === 'LAM' && !caDaKetThuc && (
                    <Nut
                      size="sm"
                      variant="light"
                      disabled={submitting}
                      onClick={() => {
                        setLoiChiTiet('')
                        setCheDoChiTiet('bao-nghi')
                      }}
                    >
                      Báo nghỉ đột xuất
                    </Nut>
                  )}
                  <Nut size="sm" variant="primary" disabled={submitting} onClick={dongChiTietCa}>
                    Đóng
                  </Nut>
                </div>
              </>
            )}

            {cheDoChiTiet === 'xac-nhan-xoa' && (
              <div className="flex flex-wrap justify-end gap-2.5">
                <Nut
                  size="sm"
                  variant="light"
                  disabled={submitting}
                  onClick={() => {
                    setLoiChiTiet('')
                    setCheDoChiTiet('xem')
                  }}
                >
                  Quay lại
                </Nut>
                <Nut size="sm" variant="danger" disabled={submitting} onClick={xacNhanXoaCa}>
                  {submitting ? 'Đang xử lý...' : 'Xác nhận xóa'}
                </Nut>
              </div>
            )}

            {cheDoChiTiet === 'bao-nghi' && (
              <div className="flex flex-wrap justify-end gap-2.5">
                <Nut
                  size="sm"
                  variant="light"
                  disabled={submitting}
                  onClick={() => {
                    setLoiChiTiet('')
                    setCheDoChiTiet('xem')
                  }}
                >
                  Quay lại
                </Nut>
                <Nut size="sm" variant="danger" disabled={submitting} onClick={xacNhanBaoNghi}>
                  {submitting ? 'Đang xử lý...' : 'Xác nhận báo nghỉ'}
                </Nut>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  )
}
