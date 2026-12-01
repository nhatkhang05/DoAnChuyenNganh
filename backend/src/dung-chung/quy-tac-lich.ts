
export const SUC_CHUA_KHUNG = 3; // mỗi khung giờ của 1 bác sĩ nhận tối đa 3 bệnh nhân
export const SO_PHUT_TRE_TOI_DA = 30; // đến trễ quá 30 phút so với giờ hẹn thì không nhận như bình thường
export const SO_PHUT_DAT_TRUOC_TOI_THIEU = 30;
export const TOI_DA_LICH_CUNG_BAC_SI_MOI_NGAY = 1; // mỗi ngày chỉ đặt tối đa 1 lịch với cùng 1 bác sĩ
export const TOI_DA_LICH_MOI_NGAY = 2; // mỗi ngày đặt tối đa 2 lịch khám (mọi bác sĩ)
export const TOI_DA_LICH_SAP_TOI = 5; // tổng lịch hoạt động từ hôm nay trở đi tối đa 5

export interface SoDemLichBenhNhan {
  cungBacSiTrongNgay: number;
  trongNgay: number;
  sapToi: number;
}

/** Kiểm tra 3 giới hạn đặt lịch của bệnh nhân; trả câu lỗi tiếng Việt hoặc null nếu hợp lệ. */
export function kiemTraGioiHanDatLich(dem: SoDemLichBenhNhan): string | null {
  if (dem.cungBacSiTrongNgay >= TOI_DA_LICH_CUNG_BAC_SI_MOI_NGAY) {
    return `Bạn đã có lịch với bác sĩ này trong ngày. Mỗi ngày chỉ đặt tối đa ${TOI_DA_LICH_CUNG_BAC_SI_MOI_NGAY} lịch với cùng một bác sĩ.`;
  }
  if (dem.trongNgay >= TOI_DA_LICH_MOI_NGAY) {
    return `Mỗi ngày bạn chỉ đặt tối đa ${TOI_DA_LICH_MOI_NGAY} lịch khám.`;
  }
  if (dem.sapToi >= TOI_DA_LICH_SAP_TOI) {
    return `Bạn đang có ${TOI_DA_LICH_SAP_TOI} lịch chưa khám. Hãy khám hoặc hủy bớt trước khi đặt thêm.`;
  }
  return null;
}
export function gioSangPhut(gio: string): number {
  const [h, p] = gio.split(':');
  return Number(h) * 60 + Number(p);
}

export function phutSangGio(phut: number): string {
  const h = Math.floor(phut / 60);
  const p = phut % 60;
  return `${String(h).padStart(2, '0')}:${String(p).padStart(2, '0')}`;
}

export function chuanHoaGio(gio: string): string {
  return phutSangGio(gioSangPhut(gio));
}

export function sinhKhungGio(gioBatDau: string, gioKetThuc: string, thoiLuongPhut: number): string[] {
  const ketQua: string[] = [];
  if (thoiLuongPhut <= 0) return ketQua;
  const het = gioSangPhut(gioKetThuc);
  for (let bd = gioSangPhut(gioBatDau); bd + thoiLuongPhut <= het; bd += thoiLuongPhut) {
    ketQua.push(phutSangGio(bd));
  }
  return ketQua;
}

/**
 * Giờ ưu tiên = giờ hẹn hoặc giờ đến, lấy cái MUỘN hơn.
 * Đến sớm thì chờ đúng lượt hẹn; đến trễ thì xếp theo giờ đến (không chen ngang người đúng giờ).
 */
export function gioUuTien(gioKham: string, gioDen: string): string {
  return gioSangPhut(gioDen) > gioSangPhut(gioKham) ? chuanHoaGio(gioDen) : chuanHoaGio(gioKham);
}

export interface MucHangDoi {
  gioKham: string;
  gioDen: string;
  soThuTu: number;
}

/** Xếp hàng đợi gọi khám: giờ ưu tiên sớm hơn gọi trước; bằng nhau thì ai đến trước, rồi theo số thứ tự. */
export function sapXepHangDoi<T extends MucHangDoi>(danhSach: T[]): T[] {
  return [...danhSach].sort((a, b) => {
    const uuTien = gioSangPhut(gioUuTien(a.gioKham, a.gioDen)) - gioSangPhut(gioUuTien(b.gioKham, b.gioDen));
    if (uuTien !== 0) return uuTien;
    const den = gioSangPhut(a.gioDen) - gioSangPhut(b.gioDen);
    if (den !== 0) return den;
    return a.soThuTu - b.soThuTu;
  });
}

/** Bệnh nhân đến trễ quá mốc cho phép chưa? (mặc định 30 phút sau giờ hẹn) */
export function denTreQuaMuc(gioKham: string, gioDen: string, toiDaPhut: number = SO_PHUT_TRE_TOI_DA): boolean {
  return gioSangPhut(gioDen) - gioSangPhut(gioKham) > toiDaPhut;
}

export interface KhungConCho {
  gio: string; // giờ bắt đầu khung
  daDat: number; // số lịch không phải DA_HUY đang có trong khung
}

/**
 * Chọn khung gần nhất từ bây giờ cho bệnh nhân vãng lai / bệnh nhân đến trễ quá mốc:
 * lấy khung ĐANG DIỄN RA (bắt đầu <= bây giờ < bắt đầu + thời lượng) hoặc các khung sau đó,
 * miễn còn chỗ (daDat < SUC_CHUA_KHUNG). Không xếp chen vào khung đã đủ. Hết chỗ thì trả null.
 */
export function chonKhungGanNhat(danhSach: KhungConCho[], bayGio: string, thoiLuongPhut: number): string | null {
  const bay = gioSangPhut(bayGio);
  const duKien = [...danhSach]
    .filter((k) => gioSangPhut(k.gio) + thoiLuongPhut > bay && k.daDat < SUC_CHUA_KHUNG)
    .sort((a, b) => gioSangPhut(a.gio) - gioSangPhut(b.gio));
  return duKien.length > 0 ? chuanHoaGio(duKien[0].gio) : null;
}

/** Khung này còn đặt online được không? Còn chỗ và còn cách bây giờ ít nhất 30 phút. */
export function khungConDatDuoc(gioKhung: string, daDat: number, bayGio: string): boolean {
  if (daDat >= SUC_CHUA_KHUNG) return false;
  return gioSangPhut(gioKhung) - gioSangPhut(bayGio) >= SO_PHUT_DAT_TRUOC_TOI_THIEU;
}

/**
 * Tính ngày xa nhất bệnh nhân được phép đặt lịch (dạng 'YYYY-MM-DD', không phụ thuộc múi giờ máy).
 * - Thứ Hai đến thứ Bảy: ngày xa nhất = Chủ nhật của tuần này.
 * - Chủ nhật: ngày xa nhất = Chủ nhật của tuần kế tiếp (+7 ngày).
 */
export function ngayDatToiDa(homNay: string): string {
  const [nam, thang, ng] = homNay.split('-').map(Number);
  const thu = new Date(Date.UTC(nam, thang - 1, ng)).getUTCDay(); // 0 = Chủ nhật
  const dich = new Date(Date.UTC(nam, thang - 1, ng + (7 - thu)));
  const y = dich.getUTCFullYear();
  const m = String(dich.getUTCMonth() + 1).padStart(2, '0');
  const d = String(dich.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** Kiểm tra chuỗi ngày đúng định dạng YYYY-MM-DD và có thật trên lịch. */
export function laNgayHopLe(ngay: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(ngay)) return false;
  const [nam, thang, ng] = ngay.split('-').map(Number);
  const dt = new Date(nam, thang - 1, ng);
  return dt.getFullYear() === nam && dt.getMonth() === thang - 1 && dt.getDate() === ng;
}
