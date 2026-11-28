// Số liệu MẪU cho tab "7 ngày qua" và "Tháng này" của trang thống kê.
// Tab "Hôm nay" tính thật từ dữ liệu đang chạy. Khi có backend thì cả 3 tab đều lấy từ CSDL.
export const thongKeMau = {
  week: { revenue: 9.8, booked: 86, done: 74, delivered: 52, labels: ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'], values: [1.2, 1.5, 1.1, 1.7, 1.6, 1.9, 0.8], status: [74, 7, 5], byDoctor: [24, 17, 15, 11, 7] },
  month: { revenue: 38, booked: 342, done: 301, delivered: 214, labels: ['Tuần 1', 'Tuần 2', 'Tuần 3', 'Tuần 4'], values: [8.4, 9.6, 10.2, 9.8], status: [301, 24, 17], byDoctor: [98, 72, 52, 43, 36] },
}
