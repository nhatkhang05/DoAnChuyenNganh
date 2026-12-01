import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { layDanhSachBacSi, type BacSiBenhNhan } from '../../api/benh-nhan'
import { layThongBaoLoi } from '../../api/client'
import {
  dangKyVangLaiApi,
  layLichHomNay,
  suaBenhNhanApi,
  suaLichKhamApi,
  timBenhNhanApi,
  xacNhanDenApi,
  type BenhNhanLeTan,
  type LichHomNayLeTan,
} from '../../api/le-tan'
import { HopThongBao, lopONhap, TruongNhap } from '../../components/bieu-mau'
import BieuTuong from '../../components/BieuTuong'
import { AnhDaiDien, KhungTrong, NhanTrangThai, Nut, TheNoiDung, TieuDeTrang } from '../../components/thanh-phan-chung'
import { chuCaiDau, dinhDangTien, nhanGioiTinh } from '../../lib/dinh-dang'
import type { Gender } from '../../types'

export default function HoSo() {
  const [keyword, setKeyword] = useState('')
  const [patients, setPatients] = useState<BenhNhanLeTan[]>([])
  const [todayList, setTodayList] = useState<LichHomNayLeTan[]>([])
  const [doctors, setDoctors] = useState<BacSiBenhNhan[]>([])
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [dangTim, setDangTim] = useState(false)
  const [searchError, setSearchError] = useState('')

  const taiDuLieuChung = useCallback(async () => {
    const [dsLich, dsBacSi] = await Promise.all([layLichHomNay(), layDanhSachBacSi()])
    setTodayList(dsLich)
    setDoctors(dsBacSi)
  }, [])

  useEffect(() => {
    let huy = false
    Promise.all([layLichHomNay(), layDanhSachBacSi()])
      .then(([dsLich, dsBacSi]) => {
        if (huy) return
        setTodayList(dsLich)
        setDoctors(dsBacSi)
      })
      .catch((err) => {
        if (!huy) setSearchError(layThongBaoLoi(err))
      })
    return () => {
      huy = true
    }
  }, [])

  const timLai = useCallback(async (tuKhoa: string) => {
    const q = tuKhoa.trim().replace(/\s+/g, ' ')
    if (q.length < 2) return
    setDangTim(true)
    setSearchError('')
    try {
      const ds = await timBenhNhanApi(q)
      setPatients(ds)
    } catch (err) {
      setSearchError(layThongBaoLoi(err))
    } finally {
      setDangTim(false)
    }
  }, [])

  useEffect(() => {
    const q = keyword.trim().replace(/\s+/g, ' ')
    if (q.length < 2) return
    const timer = window.setTimeout(() => {
      timLai(q)
    }, 300)
    return () => window.clearTimeout(timer)
  }, [keyword, timLai])

  const current = patients.find((p) => p.id === selectedId) ?? patients[0]

  // Lịch hôm nay của 1 bệnh nhân (chưa hủy)
  const todayOf = (patientId: number) =>
    todayList.find((a) => a.patient.id === patientId && a.status !== 'cancelled')

  const nextNo = todayList.reduce((max, a) => Math.max(max, a.queueNo ?? 0), 0) + 1

  return (
    <>
      <TieuDeTrang title="Hồ sơ bệnh nhân" sub="Tra cứu, sửa thông tin hành chính và cấp số khám cho bệnh nhân." />

      <div className="flex flex-wrap items-start gap-[22px]">
        <TheNoiDung className="flex min-w-0 flex-[1.25_1_420px] flex-col gap-3.5 p-5">
          <div className="text-base font-bold">Danh sách hồ sơ ({patients.length} bệnh nhân)</div>

          <div className="flex min-h-11 items-center gap-2.5 rounded-xl border border-[#cfe2df] bg-[#f8fbfa] px-3.5 text-muted">
            <BieuTuong name="search" size={18} />
            <input
              value={keyword}
              onChange={(e) => {
                const val = e.target.value
                setKeyword(val)
                if (val.trim().replace(/\s+/g, ' ').length < 2) {
                  setPatients([])
                  setSearchError('')
                }
              }}
              placeholder="Tìm theo họ tên hoặc số điện thoại bệnh nhân..."
              className="min-w-0 flex-1 border-0 bg-transparent text-sm text-ink outline-0"
            />
          </div>

          <HopThongBao tone="error">{searchError}</HopThongBao>

          <div className="flex flex-col gap-2.5">
            {keyword.trim().replace(/\s+/g, ' ').length < 2 ? (
              <KhungTrong>Nhập ít nhất 2 ký tự (họ tên hoặc số điện thoại) để tìm hồ sơ.</KhungTrong>
            ) : dangTim ? (
              <KhungTrong>Đang tìm hồ sơ...</KhungTrong>
            ) : patients.length === 0 ? (
              <KhungTrong>Không tìm thấy hồ sơ bệnh nhân.</KhungTrong>
            ) : (
              patients.map((p) => {
                const t = todayOf(p.id)
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setSelectedId(p.id)}
                    className={`flex w-full cursor-pointer flex-wrap items-center gap-3.5 rounded-[14px] border px-4 py-3.5 text-left transition ${current?.id === p.id ? 'border-brand bg-[#e8f6f3]' : 'border-transparent bg-soft hover:border-[#cfe2df]'}`}
                  >
                    <AnhDaiDien letter={chuCaiDau(p.fullName)} />
                    <div className="min-w-0 flex-[1_1_180px]">
                      <div className="font-bold text-ink">{p.fullName}</div>
                      <div className="text-[13px] text-muted">SĐT: {p.phone}</div>
                    </div>
                    <div className="flex flex-col items-end gap-1">
                      {t?.status === 'arrived' ? <NhanTrangThai tone="ok">Đã đến · Số {t.queueNo}</NhanTrangThai>
                        : t?.status === 'done' ? <NhanTrangThai tone="info">Đã khám xong</NhanTrangThai>
                        : t?.status === 'booked' ? <NhanTrangThai tone="wait">Đã đặt {t.time}</NhanTrangThai> : null}
                      <span className="text-[12px] text-muted">{p.hasAccount ? 'Có tài khoản' : 'Khách vãng lai'}</span>
                    </div>
                  </button>
                )
              })
            )}
          </div>
        </TheNoiDung>

        {/* key={id}: chọn bệnh nhân khác thì form được dựng lại với dữ liệu của người đó */}
        {current && (
          <PatientEditor
            key={current.id}
            patient={current}
            todayAppt={todayOf(current.id)}
            doctors={doctors}
            nextNo={nextNo}
            onUpdated={async () => {
              await Promise.all([taiDuLieuChung(), timLai(keyword)])
            }}
          />
        )}
      </div>
    </>
  )
}

function PatientEditor({
  patient,
  todayAppt,
  doctors,
  nextNo,
  onUpdated,
}: {
  patient: BenhNhanLeTan
  todayAppt: LichHomNayLeTan | undefined
  doctors: BacSiBenhNhan[]
  nextNo: number
  onUpdated: () => Promise<void>
}) {
  const navigate = useNavigate()

  const todayOpen = todayAppt && (todayAppt.status === 'booked' || todayAppt.status === 'arrived') ? todayAppt : undefined

  const [name, setName] = useState(patient.fullName)
  const [phone, setPhone] = useState(patient.phone)
  const [birthYear, setBirthYear] = useState(patient.birthYear ? String(patient.birthYear) : '')
  const [gender, setGender] = useState<Gender | ''>(patient.gender ?? '')
  const [doctorId, setDoctorId] = useState(todayOpen?.doctorId ?? doctors[0]?.id ?? 0)
  const [reason, setReason] = useState(todayOpen?.reason ?? '')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [saved, setSaved] = useState('')

  // Lưu thông tin hành chính, và bác sĩ/lý do khám của lịch hôm nay nếu có sửa. Trả về true nếu thành công.
  const save = async (): Promise<boolean> => {
    setError('')
    setSaved('')
    setSaving(true)
    try {
      await suaBenhNhanApi(patient.id, {
        fullName: name,
        phone,
        birthYear: birthYear.trim() ? Number(birthYear) : null,
        gender: gender || null,
      })

      const chonBacSiId = doctorId || doctors[0]?.id || 0
      if (todayOpen && (todayOpen.doctorId !== chonBacSiId || (todayOpen.reason ?? '') !== reason.trim())) {
        await suaLichKhamApi(todayOpen.id, {
          doctorId: chonBacSiId,
          reason: reason.trim() || null,
        })
      }

      await onUpdated()
      return true
    } catch (err) {
      setError(layThongBaoLoi(err))
      return false
    } finally {
      setSaving(false)
    }
  }

  const queueAction = async () => {
    if (saving) return
    if (!(await save())) return

    setSaving(true)
    setError('')
    try {
      if (todayOpen?.status === 'booked') {
        await xacNhanDenApi(todayOpen.id)
      } else {
        await dangKyVangLaiApi({
          fullName: name,
          phone,
          birthYear: birthYear.trim() ? Number(birthYear) : null,
          gender: gender || null,
          doctorId: doctorId || doctors[0]?.id || 0,
          reason: reason.trim() || null,
        })
      }
      navigate('/le-tan')
    } catch (err) {
      setError(layThongBaoLoi(err))
    } finally {
      setSaving(false)
    }
  }

  return (
    <TheNoiDung className="flex min-w-0 flex-[1_1_380px] flex-col gap-4 border-[1.5px] border-brand p-5">
      <div className="flex items-center justify-between gap-3 border-b border-line pb-3.5">
        <div className="flex items-center gap-3">
          <AnhDaiDien letter={chuCaiDau(patient.fullName)} size={50} />
          <div>
            <div className="text-[18px] font-extrabold text-ink">{patient.fullName}</div>
            <div className="text-[13px] text-muted">
              Mã hồ sơ: <b>BN-{String(patient.id).padStart(4, '0')}</b>
              {patient.birthYear ? ` · ${nhanGioiTinh(patient.gender) || 'Chưa rõ giới'} · sinh ${patient.birthYear}` : ''}
            </div>
          </div>
        </div>
        {todayAppt?.status === 'arrived' && <NhanTrangThai tone="ok">Đang chờ khám · Số #{todayAppt.queueNo}</NhanTrangThai>}
        {todayAppt?.status === 'booked' && <NhanTrangThai tone="wait">Hẹn hôm nay {todayAppt.time}</NhanTrangThai>}
        {todayAppt?.status === 'done' && <NhanTrangThai tone="info">Hôm nay đã khám xong</NhanTrangThai>}
      </div>

      <HopThongBao tone="error">{error}</HopThongBao>
      <HopThongBao tone="success">{saved}</HopThongBao>

      <div className="flex flex-col gap-3 rounded-2xl border border-[#cfe2df] bg-[#f8fbfa] p-4">
        <div className="text-sm font-bold text-ink">Thông tin hành chính &amp; lịch khám hôm nay</div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <TruongNhap label="Họ và tên bệnh nhân"><input value={name} onChange={(e) => setName(e.target.value)} className={lopONhap} /></TruongNhap>
          <TruongNhap label="Số điện thoại"><input value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" className={lopONhap} /></TruongNhap>
          <TruongNhap label="Năm sinh"><input value={birthYear} onChange={(e) => setBirthYear(e.target.value.replace(/\D/g, '').slice(0, 4))} inputMode="numeric" className={lopONhap} /></TruongNhap>
          <TruongNhap label="Giới tính">
            <select value={gender} onChange={(e) => setGender(e.target.value as Gender | '')} className={lopONhap}>
              <option value="">Chưa chọn</option>
              <option value="male">Nam</option>
              <option value="female">Nữ</option>
            </select>
          </TruongNhap>
        </div>

        {todayAppt?.status !== 'done' && (
          <>
            <TruongNhap label="Bác sĩ phụ trách khám">
              <select value={doctorId || doctors[0]?.id || 0} onChange={(e) => setDoctorId(Number(e.target.value))} className={lopONhap}>
                {doctors.map((d) => <option key={d.id} value={d.id}>{d.specialty} - {d.fullName} ({dinhDangTien(d.price)})</option>)}
              </select>
            </TruongNhap>
            <TruongNhap label="Lý do khám / triệu chứng">
              <input value={reason} onChange={(e) => setReason(e.target.value)} maxLength={255} className={lopONhap} />
            </TruongNhap>
          </>
        )}

        <div className="flex flex-wrap gap-2.5 pt-1">
          <Nut
            size="sm"
            variant="light"
            disabled={saving}
            onClick={async () => {
              if (await save()) setSaved('Đã lưu hồ sơ.')
            }}
          >
            {saving ? 'Đang lưu...' : 'Lưu cập nhật hồ sơ'}
          </Nut>
          {todayAppt?.status === 'arrived' ? (
            <Nut size="sm" disabled>Đã cấp số #{todayAppt.queueNo} trong hàng chờ</Nut>
          ) : todayAppt?.status === 'done' ? (
            <Nut size="sm" disabled>Hôm nay đã khám xong</Nut>
          ) : (
            <Nut size="sm" disabled={doctors.length === 0 || saving} onClick={queueAction}>
              {todayAppt ? 'Xác nhận đến' : 'Đăng ký khám'} &amp; Cấp số #{nextNo}
            </Nut>
          )}
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <div className="text-sm font-bold text-ink">Lịch khám hôm nay</div>
        {todayAppt ? (
          <div className="rounded-xl bg-soft p-3 text-[13px]">
            <div className="flex items-center justify-between gap-2 font-bold text-ink">
              <span>Hẹn {todayAppt.time} · {todayAppt.doctorName}</span>
              <NhanTrangThai tone={todayAppt.status === 'done' ? 'info' : todayAppt.status === 'arrived' ? 'ok' : 'wait'}>
                {todayAppt.status === 'done' ? 'Đã khám' : todayAppt.status === 'arrived' ? `Số #${todayAppt.queueNo}` : 'Đã đặt'}
              </NhanTrangThai>
            </div>
            <div className="mt-1 text-muted">
              Chuyên khoa: {todayAppt.specialty} · Lý do: {todayAppt.reason || 'Chưa ghi'}
            </div>
          </div>
        ) : (
          <KhungTrong>Hôm nay bệnh nhân chưa có lịch khám.</KhungTrong>
        )}
      </div>
    </TheNoiDung>
  )
}
