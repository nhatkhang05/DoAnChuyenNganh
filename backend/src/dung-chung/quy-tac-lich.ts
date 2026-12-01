
export const SUC_CHUA_KHUNG = 3;
export const SO_PHUT_TRE_TOI_DA = 30;
export const SO_PHUT_DAT_TRUOC_TOI_THIEU = 30;
export const TOI_DA_LICH_CUNG_BAC_SI_MOI_NGAY = 1;
export const TOI_DA_LICH_MOI_NGAY = 2;
export const TOI_DA_LICH_SAP_TOI = 5;

export interface SoDemLichBenhNhan {
  cungBacSiTrongNgay: number;
  trongNgay: number;
  sapToi: number;
}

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


export function gioUuTien(gioKham: string, gioDen: string): string {
  return gioSangPhut(gioDen) > gioSangPhut(gioKham) ? chuanHoaGio(gioDen) : chuanHoaGio(gioKham);
}

export interface MucHangDoi {
  gioKham: string;
  gioDen: string;
  soThuTu: number;
}

export function sapXepHangDoi<T extends MucHangDoi>(danhSach: T[]): T[] {
  return [...danhSach].sort((a, b) => {
    const uuTien = gioSangPhut(gioUuTien(a.gioKham, a.gioDen)) - gioSangPhut(gioUuTien(b.gioKham, b.gioDen));
    if (uuTien !== 0) return uuTien;
    const den = gioSangPhut(a.gioDen) - gioSangPhut(b.gioDen);
    if (den !== 0) return den;
    return a.soThuTu - b.soThuTu;
  });
}
export function denTreQuaMuc(gioKham: string, gioDen: string, toiDaPhut: number = SO_PHUT_TRE_TOI_DA): boolean {
  return gioSangPhut(gioDen) - gioSangPhut(gioKham) > toiDaPhut;
}

export interface KhungConCho {
  gio: string;
  daDat: number;
}


export function chonKhungGanNhat(danhSach: KhungConCho[], bayGio: string, thoiLuongPhut: number): string | null {
  const bay = gioSangPhut(bayGio);
  const duKien = [...danhSach]
    .filter((k) => gioSangPhut(k.gio) + thoiLuongPhut > bay && k.daDat < SUC_CHUA_KHUNG)
    .sort((a, b) => gioSangPhut(a.gio) - gioSangPhut(b.gio));
  return duKien.length > 0 ? chuanHoaGio(duKien[0].gio) : null;
}

export function khungConDatDuoc(gioKhung: string, daDat: number, bayGio: string): boolean {
  if (daDat >= SUC_CHUA_KHUNG) return false;
  return gioSangPhut(gioKhung) - gioSangPhut(bayGio) >= SO_PHUT_DAT_TRUOC_TOI_THIEU;
}

export function ngayDatToiDa(homNay: string): string {
  const [nam, thang, ng] = homNay.split('-').map(Number);
  const thu = new Date(Date.UTC(nam, thang - 1, ng)).getUTCDay();
  const dich = new Date(Date.UTC(nam, thang - 1, ng + (7 - thu)));
  const y = dich.getUTCFullYear();
  const m = String(dich.getUTCMonth() + 1).padStart(2, '0');
  const d = String(dich.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function laNgayHopLe(ngay: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(ngay)) return false;
  const [nam, thang, ng] = ngay.split('-').map(Number);
  const dt = new Date(nam, thang - 1, ng);
  return dt.getFullYear() === nam && dt.getMonth() === thang - 1 && dt.getDate() === ng;
}
