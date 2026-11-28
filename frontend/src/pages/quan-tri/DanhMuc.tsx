import { useState } from 'react'
import { HopThongBao, lopONhap, TruongNhap } from '../../components/bieu-mau'
import { NhanTrangThai, Nut, NutLienKet, TheNoiDung, TieuDeTrang } from '../../components/thanh-phan-chung'
import { specialties } from '../../config'
import { dinhDangTien } from '../../lib/dinh-dang'
import { useClinic } from '../../store/useClinic'

interface DoctorForm { id: number; name: string; specialty: string; price: string }
interface MedicineForm { id?: number; name: string; unit: string; price: string }

// Ô giá tiền để trống thì coi như sai (NaN), không tự điền số bừa
const toPrice = (s: string) => (s.trim() ? Number(s) : NaN)

export default function DanhMuc() {
  const { db, danhSachBacSi: doctors, capNhatBacSi: updateDoctor, luuThuoc: saveMedicine, batTatThuoc: toggleMedicine } = useClinic()
  const [doctorForm, setDoctorForm] = useState<DoctorForm | null>(null)
  const [medicineForm, setMedicineForm] = useState<MedicineForm | null>(null)
  const [message, setMessage] = useState<{ tone: 'error' | 'success'; text: string } | null>(null)

  const finish = (err: string | null, success: string, close: () => void) => {
    if (err) {
      setMessage({ tone: 'error', text: err })
      return
    }
    setMessage({ tone: 'success', text: success })
    close()
  }

  return (
    <>
      <TieuDeTrang title="Danh mục" sub="Quản lý bác sĩ, giá khám và bảng giá thuốc." />
      {message && <HopThongBao tone={message.tone}>{message.text}</HopThongBao>}

      {doctorForm && (
        <TheNoiDung className="flex flex-wrap items-end gap-3.5 border-2 border-brand p-5">
          <div className="min-w-[200px] flex-[1_1_200px]"><TruongNhap label="Tên bác sĩ"><input value={doctorForm.name} onChange={(e) => setDoctorForm({ ...doctorForm, name: e.target.value })} className={lopONhap} /></TruongNhap></div>
          <div className="min-w-[160px] flex-[1_1_160px]">
            <TruongNhap label="Chuyên khoa">
              <select value={doctorForm.specialty} onChange={(e) => setDoctorForm({ ...doctorForm, specialty: e.target.value })} className={lopONhap}>
                {specialties.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </TruongNhap>
          </div>
          <div className="min-w-[140px] flex-[1_1_140px]"><TruongNhap label="Giá khám (đ)"><input value={doctorForm.price} onChange={(e) => setDoctorForm({ ...doctorForm, price: e.target.value.replace(/\D/g, '') })} inputMode="numeric" className={lopONhap} /></TruongNhap></div>
          <Nut size="sm" onClick={() => finish(updateDoctor({ doctorId: doctorForm.id, name: doctorForm.name, specialty: doctorForm.specialty, price: toPrice(doctorForm.price) }), 'Đã lưu thông tin bác sĩ.', () => setDoctorForm(null))}>Lưu bác sĩ</Nut>
          <Nut size="sm" variant="ghost" onClick={() => setDoctorForm(null)}>Đóng</Nut>
        </TheNoiDung>
      )}

      {medicineForm && (
        <TheNoiDung className="flex flex-wrap items-end gap-3.5 border-2 border-brand p-5">
          <div className="min-w-[200px] flex-[1_1_200px]"><TruongNhap label="Tên thuốc"><input value={medicineForm.name} onChange={(e) => setMedicineForm({ ...medicineForm, name: e.target.value })} className={lopONhap} /></TruongNhap></div>
          <div className="min-w-[120px] flex-[1_1_120px]"><TruongNhap label="Đơn vị"><input value={medicineForm.unit} onChange={(e) => setMedicineForm({ ...medicineForm, unit: e.target.value })} placeholder="hộp, chai, vỉ..." className={lopONhap} /></TruongNhap></div>
          <div className="min-w-[140px] flex-[1_1_140px]"><TruongNhap label="Đơn giá (đ)"><input value={medicineForm.price} onChange={(e) => setMedicineForm({ ...medicineForm, price: e.target.value.replace(/\D/g, '') })} inputMode="numeric" className={lopONhap} /></TruongNhap></div>
          <Nut size="sm" onClick={() => finish(saveMedicine({ id: medicineForm.id, name: medicineForm.name, unit: medicineForm.unit, price: toPrice(medicineForm.price) }), 'Đã lưu thuốc.', () => setMedicineForm(null))}>Lưu thuốc</Nut>
          <Nut size="sm" variant="ghost" onClick={() => setMedicineForm(null)}>Đóng</Nut>
        </TheNoiDung>
      )}

      <div className="flex flex-wrap items-start gap-[22px]">
        <TheNoiDung className="flex min-w-0 flex-[1_1_380px] flex-col gap-3 p-[22px]">
          <div className="flex items-center justify-between">
            <div className="text-[17px] font-bold">Bác sĩ và giá khám</div>
            <NutLienKet to="/quan-tri/tai-khoan?tao=bacsi" size="sm">+ Thêm bác sĩ</NutLienKet>
          </div>
          {doctors.map((d) => (
            <div key={d.id} className={`flex items-center justify-between gap-3 rounded-xl bg-soft px-3.5 py-3 text-[14.5px] ${d.bookable ? '' : 'opacity-70'}`}>
              <div>
                <b>{d.name}</b>
                <div className="text-[13px] text-muted">{d.specialty}</div>
                {!d.bookable && <NhanTrangThai tone="gray" className="mt-1">Tài khoản đã khóa, không nhận lịch</NhanTrangThai>}
              </div>
              <div className="flex items-center gap-3">
                <b>{dinhDangTien(d.price)}</b>
                <button
                  type="button"
                  onClick={() => setDoctorForm({ id: d.id, name: d.name.replace(/^BS\.\s*/, ''), specialty: d.specialty, price: String(d.price) })}
                  className="cursor-pointer rounded-md border border-[#cfe2df] bg-white px-3 py-1 text-xs font-bold text-brand hover:bg-brand-soft"
                >
                  Sửa
                </button>
              </div>
            </div>
          ))}
          <div className="text-[13px] text-muted">Chuyên khoa: {specialties.join(', ')}</div>
          <div className="text-[12.5px] text-muted">Đổi giá khám chỉ áp dụng cho các lượt khám sau, hóa đơn cũ giữ nguyên giá lúc khám.</div>
        </TheNoiDung>

        <TheNoiDung className="flex min-w-0 flex-[1_1_380px] flex-col gap-3 p-[22px]">
          <div className="flex items-center justify-between">
            <div className="text-[17px] font-bold">Thuốc và giá</div>
            <Nut size="sm" onClick={() => setMedicineForm({ name: '', unit: '', price: '' })}>+ Thêm thuốc</Nut>
          </div>
          {db.medicines.map((m) => (
            <div key={m.id} className={`flex items-center justify-between gap-3 rounded-xl bg-soft px-3.5 py-3 text-[14.5px] ${m.active ? '' : 'opacity-70'}`}>
              <div>
                <b>{m.name}</b>
                <div className="text-[13px] text-muted">Đơn vị: {m.unit}</div>
                {!m.active && <NhanTrangThai tone="gray" className="mt-1">Ngừng bán</NhanTrangThai>}
              </div>
              <div className="flex flex-wrap items-center justify-end gap-2">
                <b>{dinhDangTien(m.price)}</b>
                <button
                  type="button"
                  onClick={() => setMedicineForm({ id: m.id, name: m.name, unit: m.unit, price: String(m.price) })}
                  className="cursor-pointer rounded-md border border-[#cfe2df] bg-white px-3 py-1 text-xs font-bold text-brand hover:bg-brand-soft"
                >
                  Sửa
                </button>
                <button
                  type="button"
                  onClick={() => finish(toggleMedicine(m.id), m.active ? `Đã ngừng bán ${m.name}.` : `Đã bán lại ${m.name}.`, () => undefined)}
                  className="cursor-pointer rounded-md border border-[#cfe2df] bg-white px-3 py-1 text-xs font-bold text-[#a3261d] hover:bg-[#fdeceb]"
                >
                  {m.active ? 'Ngừng bán' : 'Bán lại'}
                </button>
              </div>
            </div>
          ))}
          <div className="text-[12.5px] text-muted">Thuốc không xóa được vì các đơn cũ còn cần hiển thị. Muốn bỏ thì bấm "Ngừng bán". Đổi giá chỉ áp dụng cho đơn mới.</div>
        </TheNoiDung>
      </div>
    </>
  )
}
