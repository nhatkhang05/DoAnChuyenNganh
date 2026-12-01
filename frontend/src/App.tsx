import { Navigate, Route, Routes } from 'react-router-dom'
import BoCucBenhNhan from './components/BoCucBenhNhan'
import YeuCauVaiTro from './components/YeuCauVaiTro'
import BoCucNhanVien from './components/BoCucNhanVien'
import DangNhap from './pages/DangNhap'
import TaiKhoan from './pages/quan-tri/TaiKhoan'
import DanhMuc from './pages/quan-tri/DanhMuc'
import LichLamViec from './pages/quan-tri/LichLamViec'
import ThongKe from './pages/quan-tri/ThongKe'
import HoaDon from './pages/thu-ngan/HoaDon'
import DaKham from './pages/bac-si/DaKham'
import KhamBenh from './pages/bac-si/KhamBenh'
import LichCuaToiBacSi from './pages/bac-si/LichCuaToi'
import DatLich from './pages/benh-nhan/DatLich'
import TrangChu from './pages/benh-nhan/TrangChu'
import LichCuaToi from './pages/benh-nhan/LichCuaToi'
import DonThuoc from './pages/duoc-si/DonThuoc'
import HoSo from './pages/le-tan/HoSo'
import LichHomNay from './pages/le-tan/LichHomNay'

export default function App() {
  return (
    <Routes>
      <Route path="/dang-nhap" element={<DangNhap />} />

      {/* Bệnh nhân */}
      <Route element={<YeuCauVaiTro role="patient" />}>
        <Route element={<BoCucBenhNhan />}>
          <Route path="/benh-nhan" element={<TrangChu />} />
          <Route path="/benh-nhan/dat-lich" element={<DatLich />} />
          <Route path="/benh-nhan/lich-cua-toi" element={<LichCuaToi />} />
        </Route>
      </Route>

      {/* Lễ tân */}
      <Route element={<YeuCauVaiTro role="receptionist" />}>
        <Route element={<BoCucNhanVien />}>
          <Route path="/le-tan" element={<LichHomNay />} />
          <Route path="/le-tan/ho-so" element={<HoSo />} />
        </Route>
      </Route>

      {/* Bác sĩ */}
      <Route element={<YeuCauVaiTro role="doctor" />}>
        <Route element={<BoCucNhanVien />}>
          <Route path="/bac-si" element={<KhamBenh />} />
          <Route path="/bac-si/lich-cua-toi" element={<LichCuaToiBacSi />} />
          <Route path="/bac-si/da-kham" element={<DaKham />} />
        </Route>
      </Route>

      {/* Dược sĩ */}
      <Route element={<YeuCauVaiTro role="pharmacist" />}>
        <Route element={<BoCucNhanVien />}>
          <Route path="/duoc-si" element={<DonThuoc mode="pending" />} />
          <Route path="/duoc-si/da-giao" element={<DonThuoc mode="delivered" />} />
        </Route>
      </Route>

      {/* Thu ngân */}
      <Route element={<YeuCauVaiTro role="cashier" />}>
        <Route element={<BoCucNhanVien />}>
          <Route path="/thu-ngan" element={<HoaDon mode="pending" />} />
          <Route path="/thu-ngan/da-thu" element={<HoaDon mode="paid" />} />
        </Route>
      </Route>

      {/* Quản trị viên */}
      <Route element={<YeuCauVaiTro role="admin" />}>
        <Route element={<BoCucNhanVien />}>
          <Route path="/quan-tri" element={<ThongKe />} />
          <Route path="/quan-tri/tai-khoan" element={<TaiKhoan />} />
          <Route path="/quan-tri/danh-muc" element={<DanhMuc />} />
          <Route path="/quan-tri/lich-lam-viec" element={<LichLamViec />} />
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/dang-nhap" replace />} />
    </Routes>
  )
}
