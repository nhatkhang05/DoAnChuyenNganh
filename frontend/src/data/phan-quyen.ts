// Danh sách chức năng của từng vai trò (hiển thị ở trang Tài khoản và phân quyền).
export const phanQuyen: Record<string, string[]> = {
  patient: ['Đăng ký, đăng nhập', 'Tìm bác sĩ, xem khung giờ trống', 'Đặt lịch, đổi lịch, hủy lịch', 'Xem lịch sử khám, đơn thuốc của mình', 'Nhận thông báo lịch khám'],
  receptionist: ['Tạo, tra cứu hồ sơ bệnh nhân', 'Xác nhận bệnh nhân đến', 'Đăng ký khám vãng lai', 'Cấp số thứ tự khám'],
  doctor: ['Xem lịch khám trong ngày', 'Xem hồ sơ bệnh', 'Ghi bệnh án, kê đơn thuốc', 'Hẹn tái khám'],
  pharmacist: ['Xem đơn thuốc chờ xử lý', 'Nhập đơn, tính tiền thuốc', 'Xem trạng thái thanh toán', 'Giao thuốc (chỉ khi đã thanh toán)'],
  cashier: ['Lập hóa đơn, tính tổng tiền', 'Ghi nhận thanh toán', 'Xem trạng thái thanh toán'],
  admin: ['Quản lý tài khoản, phân quyền', 'Quản lý danh mục (chuyên khoa, bác sĩ, lịch làm việc, dịch vụ, thuốc)', 'Xem thống kê, báo cáo'],
}
