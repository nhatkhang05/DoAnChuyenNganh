// Hàm thuần suy ra trạng thái hiển thị của đơn thuốc (dùng chung cho dược sĩ, thu ngân, bệnh nhân).
import { TrangThaiDonThuoc } from '../don-thuoc/don-thuoc.entity.js';

export type TrangThaiDonHienThi = 'new' | 'waitingPay' | 'paid' | 'delivered';

/**
 * Suy ra 4 trạng thái hiển thị của đơn thuốc từ trạng thái đơn trong DB và trạng thái thanh toán hóa đơn:
 * - CHO_XU_LY -> 'new' (mới kê, chờ dược sĩ tính tiền)
 * - DA_TINH_TIEN + chưa thanh toán -> 'waitingPay'
 * - DA_TINH_TIEN + đã thanh toán -> 'paid'
 * - DA_GIAO -> 'delivered'
 */
export function suyRaTrangThaiDon(
  trangThaiDon: TrangThaiDonThuoc,
  daThanhToan: boolean,
): TrangThaiDonHienThi {
  if (trangThaiDon === TrangThaiDonThuoc.DA_GIAO) return 'delivered';
  if (trangThaiDon === TrangThaiDonThuoc.CHO_XU_LY) return 'new';
  return daThanhToan ? 'paid' : 'waitingPay';
}
