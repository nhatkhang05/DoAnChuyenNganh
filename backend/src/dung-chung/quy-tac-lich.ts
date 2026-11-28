// Các luật về lịch khám, viết thành hàm thuần (không đụng database) để dễ test và dễ giải thích.
// Giờ luôn là chuỗi 'HH:MM' (nhận cả 'HH:MM:SS' từ cột TIME của MySQL).

export const SUC_CHUA_KHUNG = 3; // mỗi khung giờ của 1 bác sĩ nhận tối đa 3 bệnh nhân
export const SO_PHUT_TRE_TOI_DA = 30; // đến trễ quá 30 phút so với giờ hẹn thì không nhận như bình thường
export const SO_PHUT_DAT_TRUOC_TOI_THIEU = 30; // chỉ đặt được khung còn cách bây giờ ít nhất 30 phút

/** 'HH:MM' hoặc 'HH:MM:SS' -> số phút từ 00:00. Ví dụ '09:30' -> 570. */
export function gioSangPhut(gio: string): number {
  const [h, p] = gio.split(':');
  return Number(h) * 60 + Number(p);
}

/** Số phút -> 'HH:MM'. Ví dụ 570 -> '09:30'. */
export function phutSangGio(phut: number): string {
  const h = Math.floor(phut / 60);
  const p = phut % 60;
  return `${String(h).padStart(2, '0')}:${String(p).padStart(2, '0')}`;
}

/** Chuẩn hóa 'HH:MM:SS' về 'HH:MM'. */
export function chuanHoaGio(gio: string): string {
  return phutSangGio(gioSangPhut(gio));
}

/**
 * Sinh các khung giờ từ 1 ca làm việc.
 * Ví dụ ('08:00', '11:30', 30) -> 08:00, 08:30, ..., 11:00 (7 khung).
 * Khung cuối phải kết thúc không quá giờ kết thúc ca.
 */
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
