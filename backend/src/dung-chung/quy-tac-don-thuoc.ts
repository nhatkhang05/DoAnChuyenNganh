import { TrangThaiDonThuoc } from '../don-thuoc/don-thuoc.entity.js';

export type TrangThaiDonHienThi = 'new' | 'waitingPay' | 'paid' | 'delivered';

export function suyRaTrangThaiDon(
  trangThaiDon: TrangThaiDonThuoc,
  daThanhToan: boolean,
): TrangThaiDonHienThi {
  if (trangThaiDon === TrangThaiDonThuoc.DA_GIAO) return 'delivered';
  if (trangThaiDon === TrangThaiDonThuoc.CHO_XU_LY) return 'new';
  return daThanhToan ? 'paid' : 'waitingPay';
}
