import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  layChuyenKhoa,
  layCuaSoDatLich,
  layDanhSachBacSi,
  layKhungGioBacSi,
  layLichCuaToi,
  type BacSiBenhNhan,
  type ChuyenKhoa,
  type LichHenBenhNhan,
} from '../../api/benh-nhan'
import { layThongBaoLoi } from '../../api/client'
import { HopThongBao } from '../../components/bieu-mau'
import BieuTuong, { type TenBieuTuong } from '../../components/BieuTuong'
import { KhungTheBacSi } from '../../components/HoSoBacSi'
import { KhungTrong, NhanTrangThai, NutLienKet, NutLoc, TheNoiDung } from '../../components/thanh-phan-chung'
import { chuCaiDau, dinhDangTien, nhanNgay, nhanThang } from '../../lib/dinh-dang'
import { cacNgayTrongKhoang, soSanhNgay } from '../../lib/ngay-thang'
import { useSession } from '../../phien/useSession'

const tiles: { to: string; icon: TenBieuTuong; title: string; sub: string; color: string }[] = [
  { to: '/benh-nhan/dat-lich', icon: 'cal', title: 'Đặt lịch khám', sub: 'Chọn bác sĩ, giờ trống', color: '#0b8f84' },
  { to: '/benh-nhan/lich-cua-toi', icon: 'list', title: 'Lịch của tôi', sub: 'Xem, đổi, hủy lịch', color: '#e0a526' },
  { to: '/benh-nhan/lich-cua-toi', icon: 'pill', title: 'Đơn thuốc', sub: 'Đơn và tình trạng thanh toán', color: '#5b8def' },
  { to: '/benh-nhan/lich-cua-toi', icon: 'folder', title: 'Lịch sử khám', sub: 'Bệnh án các lần trước', color: '#e5533d' },
]
const gradients = ['from-[#0b8f84] to-[#3fd1c0]', 'from-[#5b8def] to-[#8fb2ff]', 'from-[#e0a526] to-[#f3cf7a]', 'from-[#e5533d] to-[#f59a8a]']

export default function TrangChu() {
  const { user } = useSession()
  const [spec, setSpec] = useState('Tất cả')
  const [keyword, setKeyword] = useState('')
  const [dangTai, setDangTai] = useState(true)
  const [error, setError] = useState('')
  const [today, setToday] = useState('')
  const [specialties, setSpecialties] = useState<ChuyenKhoa[]>([])
  const [doctors, setDoctors] = useState<BacSiBenhNhan[]>([])
  const [appointments, setAppointments] = useState<LichHenBenhNhan[]>([])
  const [gioTrongMap, setGioTrongMap] = useState<Record<number, string>>({})

  useEffect(() => {
    let huy = false

    async function taiDuLieu() {
      setDangTai(true)
      setError('')
      try {
        const [cuaSo, dsChuyenKhoa, dsBacSi, dsLich] = await Promise.all([
          layCuaSoDatLich(),
          layChuyenKhoa(),
          layDanhSachBacSi(),
          layLichCuaToi(),
        ])
        if (huy) return

        setToday(cuaSo.today)
        setSpecialties(dsChuyenKhoa)
        setDoctors(dsBacSi)
        setAppointments(dsLich)

        // Tìm giờ trống gần nhất trong cửa sổ đặt lịch bằng các ngày còn chỗ của từng bác sĩ
        const cacNgay = cacNgayTrongKhoang(cuaSo.today, cuaSo.lastBookableDate)
        const gioBanSet = new Set(
          dsLich
            .filter((a) => a.status === 'booked' || a.status === 'arrived')
            .map((a) => `${a.date}|${a.time}`),
        )

        const theoNgay = await Promise.all(
          cacNgay.map(async (ng) => ({
            date: ng.date,
            ds: await layDanhSachBacSi({ date: ng.date }),
          })),
        )
        if (huy) return

        const mapGio: Record<number, string> = {}
        await Promise.all(
          dsBacSi.map(async (bs) => {
            for (const ng of theoNgay) {
              const info = ng.ds.find((x) => x.id === bs.id)
              if (!info?.hasShift || (info.freeSpots ?? 0) <= 0) continue
              const kqKhung = await layKhungGioBacSi(bs.id, ng.date)
              const slotTrong = kqKhung.slots.find(
                (s) => s.bookable && !gioBanSet.has(`${ng.date}|${s.time}`),
              )
              if (slotTrong) {
                mapGio[bs.id] = `${slotTrong.time} ${ng.date === cuaSo.today ? 'hôm nay' : ng.date.slice(0, 5)}`
                return
              }
            }
            mapGio[bs.id] = 'Hết chỗ'
          }),
        )
        if (!huy) setGioTrongMap(mapGio)
      } catch (err) {
        if (!huy) setError(layThongBaoLoi(err))
      } finally {
        if (!huy) setDangTai(false)
      }
    }

    taiDuLieu()
    return () => {
      huy = true
    }
  }, [])

  // Lịch sắp tới gần nhất (chưa khám, chưa hủy, chưa qua ngày)
  const upcoming = appointments
    .filter((a) => (a.status === 'booked' || a.status === 'arrived') && today && soSanhNgay(a.date, today) >= 0)
    .sort((a, b) => soSanhNgay(a.date, b.date) || a.time.localeCompare(b.time))[0]

  const text = keyword.trim().toLowerCase()
  const shown = doctors.filter(
    (d) => (spec === 'Tất cả' || d.specialty === spec) && (d.fullName + d.specialty).toLowerCase().includes(text),
  )

  return (
    <>
      <HopThongBao tone="error">{error}</HopThongBao>

      <div className="flex flex-wrap items-stretch gap-[22px]">
        <div className="relative flex min-w-0 flex-[3_1_520px] flex-col gap-[18px] overflow-hidden rounded-3xl bg-gradient-to-br from-deep to-brand px-9 py-[34px] text-white">
          <div className="absolute -right-[60px] -top-[60px] size-60 rounded-full bg-white/[.07]" />
          <div className="relative text-[15px] text-[#bfe9e3]">Xin chào, {user?.name}</div>
          <h1 className="relative m-0 text-4xl font-extrabold leading-tight">Hôm nay bạn muốn<br />khám gì?</h1>
          <div className="shadow-card relative flex min-h-12 max-w-[520px] items-center gap-2.5 rounded-[14px] bg-white px-4 text-muted">
            <BieuTuong name="search" size={20} />
            <input value={keyword} onChange={(e) => setKeyword(e.target.value)} placeholder="Tìm bác sĩ hoặc chuyên khoa..." className="min-w-0 flex-1 border-0 bg-transparent text-[15px] text-ink outline-0" />
          </div>
        </div>
        <TheNoiDung className="flex min-w-0 flex-[2_1_300px] flex-col gap-3.5 p-6">
          <div className="flex items-center justify-between">
            <div className="text-base font-bold">Lịch sắp tới</div>
            {upcoming && <NhanTrangThai tone={upcoming.status === 'arrived' ? 'info' : 'ok'}>{upcoming.status === 'arrived' ? 'Đã đến' : 'Đã đặt'}</NhanTrangThai>}
          </div>
          {dangTai ? (
            <KhungTrong>Đang tải dữ liệu...</KhungTrong>
          ) : upcoming ? (
            <>
              <div className="flex items-center gap-4">
                <div className="w-[68px] rounded-2xl bg-brand-soft py-2.5 text-center text-[#07685f]">
                  <div className="text-[12.5px] font-semibold">{nhanThang(upcoming.date)}</div>
                  <div className="text-[28px] font-extrabold leading-[1.1]">{nhanNgay(upcoming.date)}</div>
                </div>
                <div>
                  <div className="text-xl font-extrabold">{upcoming.time}</div>
                  <div className="text-[14.5px]">{upcoming.doctorName}</div>
                  <div className="text-[13.5px] text-muted">{upcoming.specialty}</div>
                </div>
              </div>
              <div className="rounded-xl bg-soft px-3 py-2.5 text-[13.5px] leading-normal text-muted">
                {upcoming.queueNo ? `Số thứ tự của bạn: ${upcoming.queueNo}. Vui lòng chờ gọi tên.` : 'Đến sớm 10 phút, báo lễ tân để được cấp số thứ tự.'}
              </div>
              <NutLienKet to="/benh-nhan/lich-cua-toi" variant="light" size="sm">Xem chi tiết</NutLienKet>
            </>
          ) : (
            <>
              <div className="rounded-xl bg-soft px-3 py-4 text-sm text-muted">Bạn chưa có lịch khám nào sắp tới.</div>
              <NutLienKet to="/benh-nhan/dat-lich" size="sm">Đặt lịch ngay</NutLienKet>
            </>
          )}
        </TheNoiDung>
      </div>

      <div className="flex flex-wrap gap-4">
        {tiles.map((t) => (
          <Link key={t.title} to={t.to} className="shadow-card flex flex-[1_1_200px] items-center gap-3.5 rounded-[18px] bg-white p-[18px] text-ink no-underline hover:-translate-y-0.5">
            <div style={{ background: t.color }} className="flex size-[50px] items-center justify-center rounded-[15px] text-white">
              <BieuTuong name={t.icon} size={24} />
            </div>
            <div>
              <div className="text-[15.5px] font-bold">{t.title}</div>
              <div className="text-[13px] text-muted">{t.sub}</div>
            </div>
          </Link>
        ))}
      </div>

      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="text-[22px] font-extrabold">Tìm bác sĩ</div>
          <div className="flex flex-wrap gap-2">
            {['Tất cả', ...specialties.map((s) => s.name)].map((s) => (
              <NutLoc key={s} active={spec === s} onClick={() => setSpec(s)}>{s}</NutLoc>
            ))}
          </div>
        </div>
        {dangTai ? (
          <KhungTrong>Đang tải danh sách bác sĩ...</KhungTrong>
        ) : (
          <div className="flex flex-wrap gap-[18px]">
            {shown.map((d, i) => {
              const mauAnh = gradients[i % gradients.length]
              return (
                <KhungTheBacSi
                  key={d.id}
                  bacSi={d}
                  mauAnh={mauAnh}
                  className="shadow-card flex max-w-[380px] flex-[1_1_250px] flex-col gap-3.5 rounded-[18px] bg-white p-[22px]"
                  nutMoClassName="flex cursor-pointer items-center gap-3.5 rounded-xl border-0 bg-transparent p-0 text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand"
                  phanDau={
                    <>
                      <div className={`flex size-[62px] flex-none items-center justify-center rounded-full bg-gradient-to-br ${mauAnh} text-2xl font-extrabold text-white`}>{chuCaiDau(d.fullName)}</div>
                      <div>
                        <div className="text-[17px] font-extrabold text-ink">{d.fullName}</div>
                        <NhanTrangThai tone="info" className="mt-1">{d.specialty}</NhanTrangThai>
                      </div>
                    </>
                  }
                >
                  <div className="flex justify-between text-sm"><span className="text-muted">Giờ trống gần nhất</span><b>{gioTrongMap[d.id] ?? 'Hết chỗ'}</b></div>
                  <div className="flex justify-between text-sm"><span className="text-muted">Tiền khám</span><b>{dinhDangTien(d.price)}</b></div>
                  <NutLienKet to={`/benh-nhan/dat-lich?bacsi=${d.id}`} className="mt-auto">Đặt lịch với bác sĩ</NutLienKet>
                </KhungTheBacSi>
              )
            })}
            {shown.length === 0 && <div className="text-sm text-muted">Không tìm thấy bác sĩ phù hợp.</div>}
          </div>
        )}
      </div>
    </>
  )
}
