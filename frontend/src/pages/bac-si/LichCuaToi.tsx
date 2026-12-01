import { useCallback, useEffect, useRef, useState } from 'react'
import {
  layLichBacSiApi,
  type LichLamViecBacSi,
} from '../../api/bac-si'
import { homNayApi, ngayApiSangGiaoDien } from '../../api/chuyen-doi'
import { layThongBaoLoi } from '../../api/client'
import { HopThongBao } from '../../components/bieu-mau'
import {
  KhungTrong,
  NhanTrangThai,
  Nut,
  TheNoiDung,
  TieuDeTrang,
  type MauTrangThai,
} from '../../components/thanh-phan-chung'
import { congNgayApi, tenThuApi } from '../../lib/ngay-thang'
import { useSession } from '../../phien/useSession'

const CHU_KY_LAM_MOI_MS = 15_000

const trangThaiBenhNhan: Record<string, { tone: MauTrangThai; text: string }> = {
  DA_DAT: { tone: 'ok', text: 'Đã đặt' },
  DA_DEN: { tone: 'info', text: 'Đã đến' },
  DANG_KHAM: { tone: 'wait', text: 'Đang khám' },
  DA_KHAM: { tone: 'gray', text: 'Đã khám' },
}

export default function LichCuaToi() {
  const { user } = useSession()
  const homNay = homNayApi()

  const [selectedDate, setSelectedDate] = useState(homNay)
  const [schedule, setSchedule] = useState<LichLamViecBacSi | null>(null)
  const [selectedSlotTime, setSelectedSlotTime] = useState<string | null>(null)
  const [dangTai, setDangTai] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState('')

  const lanGoiRef = useRef(0)
  const conGanRef = useRef(true)

  const taiLich = useCallback(async (ngay: string, cheDo: 'lam-moi' | 'nen') => {
    const lan = ++lanGoiRef.current
    if (cheDo === 'lam-moi') {
      setRefreshing(true)
      setError('')
    }

    try {
      const kq = await layLichBacSiApi(ngay)
      if (!conGanRef.current || lan !== lanGoiRef.current) return
      setSchedule(kq)
      setError('')
    } catch (err) {
      if (!conGanRef.current || lan !== lanGoiRef.current) return
      setError(layThongBaoLoi(err))
    } finally {
      if (conGanRef.current && lan === lanGoiRef.current) {
        setDangTai(false)
        setRefreshing(false)
      }
    }
  }, [])

  // Tự làm mới mỗi 15 giây để bác sĩ thấy bệnh nhân vừa đặt, nhớ xóa bộ đếm khi rời trang.
  useEffect(() => {
    conGanRef.current = true
    let huy = false

    async function tai(lanDau: boolean) {
      const lan = ++lanGoiRef.current
      if (lanDau) {
        setDangTai(true)
        setError('')
      }
      try {
        const kq = await layLichBacSiApi(selectedDate)
        if (huy || lan !== lanGoiRef.current) return
        setSchedule(kq)
        setError('')
      } catch (err) {
        if (huy || lan !== lanGoiRef.current) return
        setError(layThongBaoLoi(err))
      } finally {
        if (!huy && lan === lanGoiRef.current) {
          setDangTai(false)
          setRefreshing(false)
        }
      }
    }

    void tai(true)
    const timer = window.setInterval(() => {
      void tai(false)
    }, CHU_KY_LAM_MOI_MS)

    return () => {
      huy = true
      conGanRef.current = false
      window.clearInterval(timer)
    }
  }, [selectedDate])

  const doiNgay = (ngayMoi: string) => {
    setSelectedDate(ngayMoi)
    setSelectedSlotTime(null)
  }

  const selectedSlot = schedule?.slots.find((s) => s.time === selectedSlotTime) ?? null

  return (
    <>
      <TieuDeTrang
        title="Lịch của tôi"
        sub="Xem ca làm việc theo ngày và danh sách bệnh nhân đã đặt từng khung giờ."
      >
        {user?.name && <NhanTrangThai tone="info" className="!px-3.5 !py-2 !text-sm">{user.name}</NhanTrangThai>}
      </TieuDeTrang>

      <TheNoiDung className="flex flex-wrap items-center justify-between gap-3 p-4">
        <div className="flex flex-wrap items-center gap-2">
          <Nut
            size="sm"
            variant="light"
            disabled={dangTai}
            onClick={() => doiNgay(congNgayApi(selectedDate, -1))}
          >
            ← Ngày trước
          </Nut>
          <Nut
            size="sm"
            variant={selectedDate === homNay ? 'primary' : 'light'}
            disabled={dangTai}
            onClick={() => doiNgay(homNay)}
          >
            Hôm nay
          </Nut>
          <Nut
            size="sm"
            variant="light"
            disabled={dangTai}
            onClick={() => doiNgay(congNgayApi(selectedDate, 1))}
          >
            Ngày sau →
          </Nut>
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => {
              if (e.target.value) doiNgay(e.target.value)
            }}
            className="min-h-[38px] rounded-[10px] border border-[#cfe2df] bg-[#f8fbfa] px-3 text-sm text-ink outline-0 focus:border-brand"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="text-[15px] font-bold text-deep">
            {tenThuApi(selectedDate)}, {ngayApiSangGiaoDien(selectedDate)}
          </div>
          <Nut
            size="sm"
            variant="light"
            disabled={dangTai || refreshing}
            onClick={() => taiLich(selectedDate, 'lam-moi')}
          >
            {refreshing ? 'Đang làm mới...' : 'Làm mới'}
          </Nut>
        </div>
      </TheNoiDung>

      <HopThongBao tone="error">{error}</HopThongBao>

      {dangTai ? (
        <KhungTrong>Đang tải lịch làm việc...</KhungTrong>
      ) : schedule ? (
        <>
          {schedule.offShifts.length > 0 && (
            <div className="flex flex-col gap-2.5">
              {schedule.offShifts.map((ca) => (
                <div
                  key={ca.id}
                  className="rounded-xl border border-[#f5c2be] bg-[#fde4e2] px-4 py-3 text-[14px] font-medium text-[#9c2018]"
                >
                  Ca {ca.startTime}–{ca.endTime} · Đã báo nghỉ: {ca.reason || 'Không ghi lý do'}
                </div>
              ))}
            </div>
          )}

          {schedule.slots.length === 0 && schedule.offShifts.length === 0 && (
            <KhungTrong>Ngày này bạn không có lịch làm việc.</KhungTrong>
          )}

          {schedule.slots.length > 0 && (
            <TheNoiDung className="flex flex-col gap-4 p-[22px]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-[17px] font-bold">Các khung giờ khám</div>
                <div className="text-[13px] text-muted">Tự động cập nhật mỗi 15 giây</div>
              </div>

              <div className="flex flex-wrap gap-2.5">
                {schedule.slots.map((s) => {
                  const dangMo = selectedSlotTime === s.time
                  return (
                    <button
                      key={s.time}
                      type="button"
                      onClick={() => setSelectedSlotTime((prev) => (prev === s.time ? null : s.time))}
                      className={`min-h-[52px] min-w-[116px] cursor-pointer rounded-xl border px-3.5 py-2 text-[14.5px] font-semibold transition-colors ${
                        s.full
                          ? `border-black bg-black text-white ${dangMo ? 'ring-2 ring-brand ring-offset-2' : ''}`
                          : dangMo
                            ? 'border-brand bg-brand text-white'
                            : s.count > 0
                              ? 'border-[#9fd6cd] bg-[#edf8f6] text-ink hover:border-brand'
                              : 'border-[#cfe2df] bg-white text-ink hover:border-brand'
                      }`}
                    >
                      <span>{s.time}</span>
                      <span className="ml-2 text-[13.5px] font-bold">
                        {s.count}/{s.capacity}
                      </span>
                    </button>
                  )
                })}
              </div>

              <div className="flex flex-wrap items-center gap-4 text-[13px] text-muted">
                <span className="inline-flex items-center gap-1.5">
                  <span className="inline-block size-3 rounded bg-black" />
                  Ô đen: đã đủ 3 người
                </span>
                <span>Bấm vào một khung giờ để xem danh sách bệnh nhân trong khung đó.</span>
              </div>
            </TheNoiDung>
          )}

          {selectedSlot && (
            <TheNoiDung className="flex flex-col gap-3.5 p-[22px]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-[17px] font-bold">
                  Danh sách bệnh nhân khung {selectedSlot.time} ({selectedSlot.count}/{selectedSlot.capacity})
                </div>
                <Nut size="sm" variant="light" onClick={() => setSelectedSlotTime(null)}>
                  Đóng
                </Nut>
              </div>

              {selectedSlot.patients.length === 0 ? (
                <KhungTrong>Chưa có bệnh nhân đặt khung giờ này.</KhungTrong>
              ) : (
                <div className="flex flex-col gap-2.5">
                  {selectedSlot.patients.map((p, idx) => {
                    const st = trangThaiBenhNhan[p.status] ?? { tone: 'gray' as const, text: p.status }
                    return (
                      <div
                        key={`${selectedSlot.time}-${idx}-${p.fullName}`}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-soft px-4 py-3"
                      >
                        <div className="min-w-[200px] flex-1">
                          <div className="text-[15px] font-bold text-ink">{p.fullName}</div>
                          <div className="text-[13.5px] text-muted">
                            Lý do khám: {p.reason || 'Không ghi'}
                          </div>
                        </div>
                        <NhanTrangThai tone={st.tone}>{st.text}</NhanTrangThai>
                      </div>
                    )
                  })}
                </div>
              )}
            </TheNoiDung>
          )}
        </>
      ) : null}
    </>
  )
}
