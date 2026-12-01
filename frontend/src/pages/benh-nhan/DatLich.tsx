import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  datLichApi,
  doiLichApi,
  goiYBacSiCungChuyenKhoa,
  layCuaSoDatLich,
  layDanhSachBacSi,
  layKhungGioBacSi,
  layLichCuaToi,
  type BacSiBenhNhan,
  type GoiYBacSiCungChuyenKhoa,
  type KhungGioBacSi,
  type LichHenBenhNhan,
} from '../../api/benh-nhan'
import { layThongBaoLoi } from '../../api/client'
import { HopThongBao } from '../../components/bieu-mau'
import { HoSoBacSi, KhungTheBacSi } from '../../components/HoSoBacSi'
import { KhungTrong, Nut, NutLienKet, TheNoiDung, TieuDeTrang } from '../../components/thanh-phan-chung'
import { SLOT_CAPACITY } from '../../config'
import { chuCaiDau, dinhDangTien } from '../../lib/dinh-dang'
import { cacNgayTrongKhoang, soSanhNgay } from '../../lib/ngay-thang'
import { useSession } from '../../phien/useSession'

const StepNo = ({ n }: { n: number }) => (
  <div className="flex size-[30px] items-center justify-center rounded-full bg-deep font-bold text-mint">{n}</div>
)

const Row = ({ label, value }: { label: string; value: string }) => (
  <div className="flex justify-between gap-2.5"><span className="text-muted">{label}</span><b>{value}</b></div>
)

function GoiYChuyenKhoa({
  goiY,
  onChonBacSi,
  buttonClassName = 'cursor-pointer border-0 bg-transparent p-0 font-bold text-inherit underline',
}: {
  goiY: GoiYBacSiCungChuyenKhoa
  onChonBacSi: (id: number) => void
  buttonClassName?: string
}) {
  if (goiY.conLich.length === 0) return <span>{goiY.thongBao}</span>
  return (
    <span>
      Bác sĩ cùng chuyên khoa còn lịch:{' '}
      {goiY.conLich.map((d, idx) => (
        <span key={d.id}>
          {idx > 0 ? ', ' : ''}
          <button
            type="button"
            onClick={() => onChonBacSi(d.id)}
            className={buttonClassName}
          >
            {d.fullName}
          </button>
        </span>
      ))}
    </span>
  )
}

interface NgayChon {
  date: string
  dow: string
  day: string
}

// Trang này dùng cho cả đặt lịch mới (/dat-lich) và đổi lịch (/dat-lich?doi=<mã lịch hẹn>).
export default function DatLich() {
  const { user } = useSession()
  const [params] = useSearchParams()
  const doiId = Number(params.get('doi')) || 0
  const bacSiParam = Number(params.get('bacsi')) || 0

  const [dangTai, setDangTai] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [days, setDays] = useState<NgayChon[]>([])
  const [doctors, setDoctors] = useState<BacSiBenhNhan[]>([])
  const [appointments, setAppointments] = useState<LichHenBenhNhan[]>([])
  const [editing, setEditing] = useState<LichHenBenhNhan | undefined>(undefined)

  const [doctorId, setDoctorId] = useState(0)
  const [bacSiKhongCaId, setBacSiKhongCaId] = useState<number | null>(null)
  const [selectedDate, setSelectedDate] = useState('')
  const [time, setTime] = useState('')
  const [reason, setReason] = useState('')

  const [slotState, setSlotState] = useState<{
    key: string
    data: KhungGioBacSi | null
    error: string
  } | null>(null)

  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [done, setDone] = useState(false)

  // Tải cửa sổ đặt lịch, lịch của tôi (để kiểm tra đổi lịch & trùng giờ), và danh sách bác sĩ theo ngày đầu tiên
  useEffect(() => {
    let huy = false

    async function khoiTao() {
      setDangTai(true)
      setLoadError('')
      setError('')
      setDone(false)
      try {
        const [cuaSo, dsLich] = await Promise.all([layCuaSoDatLich(), layLichCuaToi()])
        if (huy) return

        const cacNgay = cacNgayTrongKhoang(cuaSo.today, cuaSo.lastBookableDate)
        setDays(cacNgay)
        setAppointments(dsLich)

        const lichDangDoi = doiId
          ? dsLich.find((a) => a.id === doiId && a.status === 'booked' && soSanhNgay(a.date, cuaSo.today) >= 0)
          : undefined
        setEditing(lichDangDoi)

        const ngayMacDinh =
          lichDangDoi && cacNgay.some((d) => d.date === lichDangDoi.date)
            ? lichDangDoi.date
            : cacNgay[0]?.date ?? ''
        setSelectedDate(ngayMacDinh)
        setTime(lichDangDoi?.time ?? '')
        setReason(lichDangDoi?.reason ?? '')

        const dsBacSi = await layDanhSachBacSi(ngayMacDinh ? { date: ngayMacDinh } : undefined)
        if (huy) return
        setDoctors(dsBacSi)

        const bacSiMucTieu = lichDangDoi?.doctorId ?? bacSiParam
        if (bacSiMucTieu && dsBacSi.some((d) => d.id === bacSiMucTieu)) {
          setDoctorId(bacSiMucTieu)
        } else {
          const bacSiCoCa = dsBacSi.find((d) => d.hasShift !== false)
          setDoctorId(bacSiCoCa?.id ?? dsBacSi[0]?.id ?? 0)
        }
      } catch (err) {
        if (!huy) setLoadError(layThongBaoLoi(err))
      } finally {
        if (!huy) setDangTai(false)
      }
    }

    khoiTao()
    return () => {
      huy = true
    }
  }, [doiId, bacSiParam])

  // Cập nhật danh sách bác sĩ (hasShift) khi đổi ngày
  useEffect(() => {
    if (dangTai || !selectedDate) return
    let huy = false

    layDanhSachBacSi({ date: selectedDate })
      .then((dsBacSi) => {
        if (!huy) setDoctors(dsBacSi)
      })
      .catch((err) => {
        if (!huy) setError(layThongBaoLoi(err))
      })

    return () => {
      huy = true
    }
  }, [dangTai, selectedDate])

  const slotKey = !dangTai && doctorId && selectedDate ? `${doctorId}|${selectedDate}` : ''

  // Tải khung giờ của bác sĩ theo ngày đang chọn
  useEffect(() => {
    if (!slotKey) return
    let huy = false

    layKhungGioBacSi(doctorId, selectedDate)
      .then((kq) => {
        if (!huy) setSlotState({ key: slotKey, data: kq, error: '' })
      })
      .catch((err) => {
        if (!huy) setSlotState({ key: slotKey, data: null, error: layThongBaoLoi(err) })
      })

    return () => {
      huy = true
    }
  }, [slotKey, doctorId, selectedDate])

  const loadingSlots = !!slotKey && slotState?.key !== slotKey
  const slotsInfo = slotState?.key === slotKey ? slotState.data : null
  const slotsError = slotState?.key === slotKey ? slotState.error : ''

  const doctor = doctors.find((d) => d.id === doctorId)
  const bacSiKhongCaDangXem =
    doctor && doctor.hasShift === false
      ? doctor
      : bacSiKhongCaId
        ? doctors.find((d) => d.id === bacSiKhongCaId && d.hasShift === false) ?? null
        : null
  const goiYBacSi = bacSiKhongCaDangXem ? goiYBacSiCungChuyenKhoa(doctors, bacSiKhongCaDangXem) : null
  const goiYChoBacSiChon = doctor ? goiYBacSiCungChuyenKhoa(doctors, doctor) : null
  const day = days.find((d) => d.date === selectedDate)
  const touch = () => {
    setDone(false)
    setError('')
  }

  if (dangTai) {
    return (
      <>
        <TieuDeTrang title="Đặt lịch khám" />
        <KhungTrong>Đang tải dữ liệu...</KhungTrong>
      </>
    )
  }

  if (loadError) {
    return (
      <>
        <TieuDeTrang title="Đặt lịch khám" />
        <HopThongBao tone="error">{loadError}</HopThongBao>
      </>
    )
  }

  if (doctors.length === 0) {
    return (
      <>
        <TieuDeTrang title="Đặt lịch khám" />
        <KhungTrong>Hiện chưa có bác sĩ nào nhận lịch. Vui lòng quay lại sau.</KhungTrong>
      </>
    )
  }

  const gioBanCuaToi = new Set(
    appointments
      .filter((a) => a.id !== editing?.id && (a.status === 'booked' || a.status === 'arrived') && a.date === selectedDate)
      .map((a) => a.time),
  )

  const lichHoatDongCungBacSi = appointments.find(
    (a) =>
      a.id !== editing?.id &&
      (a.status === 'booked' || a.status === 'arrived') &&
      a.doctorId === doctorId &&
      a.date === selectedDate,
  )

  const coTheDat =
    !!doctor &&
    doctor.hasShift !== false &&
    (!slotsInfo || (slotsInfo.bookingOpen && slotsInfo.hasShift)) &&
    !!day &&
    !!time &&
    !lichHoatDongCungBacSi &&
    !submitting &&
    !done

  const chonBacSiTuGoiY = (id: number) => {
    setDoctorId(id)
    setBacSiKhongCaId(null)
    setTime('')
    touch()
  }

  const submit = async () => {
    if (!doctor || doctor.hasShift === false || !day || !time || lichHoatDongCungBacSi || submitting) return
    setSubmitting(true)
    setError('')
    try {
      const input = { doctorId: doctor.id, date: day.date, time, reason }
      if (editing) {
        await doiLichApi(editing.id, input)
      } else {
        await datLichApi(input)
      }

      // Tải lại danh sách từ API sau khi thành công
      const [dsBacSi, dsKhung, dsLich] = await Promise.all([
        layDanhSachBacSi({ date: day.date }),
        layKhungGioBacSi(doctor.id, day.date),
        layLichCuaToi(),
      ])
      setDoctors(dsBacSi)
      setSlotState({ key: `${doctor.id}|${day.date}`, data: dsKhung, error: '' })
      setAppointments(dsLich)
      setDone(true)
    } catch (err) {
      setError(layThongBaoLoi(err))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <>
      <TieuDeTrang title={editing ? 'Đổi lịch khám' : 'Đặt lịch khám'} sub="3 bước: chọn bác sĩ, chọn ngày giờ, xác nhận." />
      <div className="flex flex-wrap items-start gap-[22px]">
        <div className="flex min-w-0 flex-[3_1_520px] flex-col gap-[18px]">
          <TheNoiDung className="flex flex-col gap-3.5 p-[22px]">
            <div className="flex items-center gap-2.5"><StepNo n={1} /><div className="text-[17px] font-bold">Chọn bác sĩ</div></div>
            <div className="flex flex-wrap gap-3">
              {doctors.map((d) => {
                const khongCoCa = d.hasShift === false
                const dangChon = doctorId === d.id
                return (
                  <KhungTheBacSi
                    key={d.id}
                    bacSi={d}
                    chiMoModalKhiKhongHover
                    khiBamThe={() => {
                      if (khongCoCa) {
                        setBacSiKhongCaId(d.id)
                        return
                      }
                      setBacSiKhongCaId(null)
                      setDoctorId(d.id)
                      setTime('')
                      touch()
                    }}
                    className={`flex flex-[1_1_200px] items-center gap-3 rounded-2xl border-2 px-3.5 py-3 text-left ${
                      khongCoCa
                        ? 'cursor-not-allowed border-[#eceff0] bg-[#eceff0] text-[#9aa9a7]'
                        : dangChon
                          ? 'cursor-pointer border-brand bg-[#e8f6f3]'
                          : 'cursor-pointer border-line bg-white'
                    }`}
                    nutMoClassName={`flex items-center gap-3 rounded-xl border-0 bg-transparent p-0 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand ${
                      khongCoCa ? 'cursor-not-allowed text-[#9aa9a7]' : 'cursor-pointer text-ink'
                    }`}
                    phanDau={
                      <>
                        <div className={`flex size-11 flex-none items-center justify-center rounded-full font-extrabold text-white ${khongCoCa ? 'bg-[#aebbb9]' : 'bg-brand'}`}>{chuCaiDau(d.fullName)}</div>
                        <div>
                          <div className="text-[14.5px] font-bold">{d.fullName}</div>
                          <div className={`text-[13px] ${khongCoCa ? 'text-[#9aa9a7]' : 'text-muted'}`}>{d.specialty}</div>
                          {khongCoCa && (
                            <div className="mt-0.5 text-[12px] font-medium text-[#7a8a88]">
                              Không có lịch làm việc ngày này
                            </div>
                          )}
                        </div>
                      </>
                    }
                  />
                )
              })}
            </div>
            {bacSiKhongCaDangXem && goiYBacSi && !(bacSiKhongCaDangXem.id === doctor?.id && slotsInfo && !slotsInfo.bookingOpen) && (
              <HopThongBao tone="info">
                <b>{bacSiKhongCaDangXem.fullName}</b> không có lịch làm việc ngày {selectedDate}.{' '}
                <GoiYChuyenKhoa goiY={goiYBacSi} onChonBacSi={chonBacSiTuGoiY} />
              </HopThongBao>
            )}
            {doctor && (
              <div className="rounded-2xl border border-line bg-soft p-4">
                <div className="mb-2 text-[12.5px] font-bold uppercase tracking-wide text-[#07685f]">Bác sĩ đang chọn</div>
                <HoSoBacSi bacSi={doctor} gon />
              </div>
            )}
          </TheNoiDung>

          <TheNoiDung className="flex flex-col gap-4 p-[22px]">
            <div className="flex items-center gap-2.5"><StepNo n={2} /><div className="text-[17px] font-bold">Chọn ngày và giờ</div></div>
            {days.length === 0 ? (
              <KhungTrong>Hiện chưa có ngày nào mở đặt lịch.</KhungTrong>
            ) : (
              <div className="flex flex-wrap gap-2.5">
                {days.map((d) => (
                  <button
                    key={d.date}
                    type="button"
                    onClick={() => { setSelectedDate(d.date); setBacSiKhongCaId(null); setTime(''); touch() }}
                    className={`w-[72px] cursor-pointer rounded-2xl border py-2.5 ${selectedDate === d.date ? 'border-brand bg-brand text-white' : 'border-[#cfe2df] bg-white text-ink'}`}
                  >
                    <div className="text-[12.5px] font-medium">{d.dow}</div>
                    <div className="text-[21px] font-extrabold">{d.day}</div>
                  </button>
                ))}
              </div>
            )}

            <HopThongBao tone="error">{slotsError}</HopThongBao>

            {loadingSlots ? (
              <div className="text-sm text-muted">Đang tải khung giờ...</div>
            ) : slotsInfo && !slotsInfo.bookingOpen ? (
              <div className="text-sm text-muted">Chưa mở đặt, mở vào Chủ nhật</div>
            ) : !doctor || doctor.hasShift === false || (slotsInfo && !slotsInfo.hasShift) || !slotsInfo || slotsInfo.slots.length === 0 ? (
              <div className="flex flex-col gap-1.5 text-sm text-muted">
                <div>Không có lịch làm việc ngày này.</div>
                {goiYChoBacSiChon && (
                  <div>
                    <GoiYChuyenKhoa
                      goiY={goiYChoBacSiChon}
                      onChonBacSi={chonBacSiTuGoiY}
                      buttonClassName="cursor-pointer border-0 bg-transparent p-0 font-bold text-brand underline"
                    />
                  </div>
                )}
              </div>
            ) : (
              <>
                {lichHoatDongCungBacSi && (
                  <HopThongBao tone="info">
                    Bạn đã có lịch khám lúc {lichHoatDongCungBacSi.time} với bác sĩ này trong ngày {selectedDate}. Mỗi ngày chỉ đặt tối đa 1 lịch với cùng một bác sĩ — vui lòng vào{' '}
                    <Link to="/benh-nhan/lich-cua-toi" className="font-bold underline">Lịch của tôi</Link>{' '}
                    để đổi giờ.
                  </HopThongBao>
                )}
                <div className="flex flex-wrap gap-2.5">
                  {slotsInfo.slots.map((s) => {
                    const laFull = s.full
                    const busy = laFull || !s.bookable || gioBanCuaToi.has(s.time) || !!lichHoatDongCungBacSi
                    const on = time === s.time
                    return (
                      <button
                        key={s.time}
                        type="button"
                        disabled={busy}
                        onClick={() => { setTime(s.time); touch() }}
                        className={`min-h-[52px] min-w-[92px] rounded-xl border py-1 text-[14.5px] font-semibold ${
                          laFull
                            ? 'cursor-not-allowed border-black bg-black text-white'
                            : busy
                              ? 'cursor-not-allowed border-[#eceff0] bg-[#eceff0] text-[#9aa9a7] line-through'
                              : on
                                ? 'cursor-pointer border-brand bg-brand text-white'
                                : 'cursor-pointer border-[#cfe2df] bg-white text-ink hover:border-brand'
                        }`}
                      >
                        {s.time}
                        <span className="block text-[11px] font-normal">
                          {laFull ? 'Đã đủ' : !s.bookable ? 'quá giờ' : gioBanCuaToi.has(s.time) ? 'đã có lịch' : `còn ${s.remaining} chỗ`}
                        </span>
                      </button>
                    )
                  })}
                </div>
              </>
            )}

            <div className="flex flex-wrap items-center gap-4 text-[13px] text-muted">
              <span>Mỗi khung giờ nhận tối đa {SLOT_CAPACITY} người</span>
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block size-3 rounded bg-black" />
                Ô đen: đã đủ {SLOT_CAPACITY} người
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block size-3 rounded border border-[#d6dedc] bg-[#eceff0]" />
                Ô xám gạch ngang: quá giờ hoặc bạn đã có lịch giờ đó
              </span>
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="ly" className="text-sm font-semibold">Lý do khám (không bắt buộc)</label>
              <textarea id="ly" value={reason} onChange={(e) => { setReason(e.target.value); touch() }} rows={2} maxLength={255} placeholder="Ví dụ: đau họng, ho 3 ngày" className="w-full rounded-xl border border-[#cfe2df] bg-[#f8fbfa] px-3.5 py-3 text-[15px]" />
            </div>
          </TheNoiDung>
        </div>

        <TheNoiDung className="sticky top-4 flex min-w-0 max-w-[380px] flex-[1_1_300px] flex-col gap-4 p-6">
          <div className="flex items-center gap-2.5"><StepNo n={3} /><div className="text-[17px] font-bold">Xác nhận</div></div>
          <div className="flex flex-col gap-2.5 text-[14.5px]">
            <Row label="Bệnh nhân" value={user?.name ?? ''} />
            <Row label="Bác sĩ" value={doctor?.fullName ?? 'Chưa chọn'} />
            <Row label="Chuyên khoa" value={doctor?.specialty ?? ''} />
            <Row label="Ngày" value={day ? `${day.dow}, ${day.date}` : 'Chưa chọn'} />
            <Row label="Giờ" value={time || 'Chưa chọn'} />
            <div className="flex justify-between gap-2.5 border-t border-line pt-2.5"><span className="text-muted">Tiền khám</span><b>{dinhDangTien(doctor?.price ?? 0)}</b></div>
          </div>
          <HopThongBao tone="error">{error}</HopThongBao>
          <Nut disabled={!coTheDat} onClick={submit}>
            {submitting
              ? 'Đang xử lý...'
              : done
                ? editing ? 'Đã đổi lịch' : 'Đã đặt lịch'
                : editing ? 'Xác nhận đổi lịch' : 'Xác nhận đặt lịch'}
          </Nut>
          {done && (
            <>
              <HopThongBao tone="success">
                {editing ? 'Đổi lịch thành công.' : 'Đặt lịch thành công.'} Đến phòng khám đúng giờ, lễ tân sẽ cấp số thứ tự cho bạn.
              </HopThongBao>
              <NutLienKet to="/benh-nhan/lich-cua-toi" variant="light" size="sm">Xem lịch của tôi</NutLienKet>
            </>
          )}
          <div className="text-[13px] leading-normal text-muted">Tiền khám và tiền thuốc đóng ở quầy thu ngân sau khi khám.</div>
        </TheNoiDung>
      </div>
    </>
  )
}
