import { describe, expect, it } from 'vitest';
import {
  chonKhungGanNhat,
  denTreQuaMuc,
  gioUuTien,
  khungConDatDuoc,
  kiemTraGioiHanDatLich,
  ngayDatToiDa,
  sapXepHangDoi,
  sinhKhungGio,
} from '../src/dung-chung/quy-tac-lich.js';

describe('sinhKhungGio', () => {
  it('ca sáng 08:00-11:30, 30 phút -> 7 khung', () => {
    expect(sinhKhungGio('08:00', '11:30', 30)).toEqual(['08:00', '08:30', '09:00', '09:30', '10:00', '10:30', '11:00']);
  });
  it('ca chiều 13:30-16:00 -> 5 khung', () => {
    expect(sinhKhungGio('13:30:00', '16:00:00', 30)).toEqual(['13:30', '14:00', '14:30', '15:00', '15:30']);
  });
  it('ca không chia hết thì bỏ khung cuối thiếu giờ', () => {
    expect(sinhKhungGio('08:00', '09:45', 30)).toEqual(['08:00', '08:30', '09:00']);
  });
  it('thời lượng không hợp lệ thì không có khung', () => {
    expect(sinhKhungGio('08:00', '09:00', 0)).toEqual([]);
  });
});

describe('gioUuTien và sapXepHangDoi', () => {
  it('lấy giờ muộn hơn giữa giờ hẹn và giờ đến', () => {
    expect(gioUuTien('09:30', '08:00')).toBe('09:30');
    expect(gioUuTien('08:30', '09:10')).toBe('09:10');
  });
  it('ví dụ 4 bệnh nhân: B, D, C, A', () => {
    const ds = [
      { ten: 'A', gioKham: '09:30', gioDen: '08:00', soThuTu: 1 },
      { ten: 'B', gioKham: '08:30', gioDen: '08:20', soThuTu: 2 },
      { ten: 'C', gioKham: '08:30', gioDen: '09:10', soThuTu: 3 },
      { ten: 'D', gioKham: '09:00', gioDen: '08:50', soThuTu: 4 },
    ];
    expect(sapXepHangDoi(ds).map((x) => x.ten)).toEqual(['B', 'D', 'C', 'A']);
  });
  it('cùng khung 9:30: người đến trước được gọi trước, người đến trễ gọi sau', () => {
    const ds = [
      { ten: 'tre', gioKham: '09:30', gioDen: '09:40', soThuTu: 14 },
      { ten: 'dungGio2', gioKham: '09:30', gioDen: '09:25', soThuTu: 13 },
      { ten: 'som', gioKham: '09:30', gioDen: '09:00', soThuTu: 12 },
    ];
    expect(sapXepHangDoi(ds).map((x) => x.ten)).toEqual(['som', 'dungGio2', 'tre']);
  });
});

describe('đến trễ', () => {
  it('trễ đúng 30 phút vẫn nhận, 31 phút là quá mốc', () => {
    expect(denTreQuaMuc('09:30', '10:00')).toBe(false);
    expect(denTreQuaMuc('09:30', '10:01')).toBe(true);
  });
  it('đến sớm không bị coi là trễ', () => {
    expect(denTreQuaMuc('09:30', '08:00')).toBe(false);
  });
});

describe('chonKhungGanNhat (vãng lai / đến trễ quá mốc)', () => {
  const khung = [
    { gio: '08:00', daDat: 3 },
    { gio: '08:30', daDat: 3 },
    { gio: '09:00', daDat: 1 },
    { gio: '09:30', daDat: 0 },
  ];
  it('khung đang diễn ra còn chỗ thì lấy luôn', () => {
    expect(chonKhungGanNhat(khung, '09:10', 30)).toBe('09:00');
  });
  it('khung đang diễn ra đã đủ 3 thì sang khung kế tiếp còn chỗ', () => {
    const k = [{ gio: '09:00', daDat: 3 }, { gio: '09:30', daDat: 2 }];
    expect(chonKhungGanNhat(k, '09:10', 30)).toBe('09:30');
  });
  it('không xếp vào khung đã qua', () => {
    expect(chonKhungGanNhat([{ gio: '08:00', daDat: 0 }], '09:10', 30)).toBeNull();
  });
  it('hết khung còn chỗ thì trả null', () => {
    expect(chonKhungGanNhat([{ gio: '09:00', daDat: 3 }], '09:10', 30)).toBeNull();
  });
});

describe('khungConDatDuoc (đặt online)', () => {
  it('còn chỗ và còn cách >= 30 phút thì được', () => {
    expect(khungConDatDuoc('09:30', 2, '09:00')).toBe(true);
  });
  it('quá sát giờ thì không', () => {
    expect(khungConDatDuoc('09:30', 0, '09:10')).toBe(false);
  });
  it('đủ 3 người thì không', () => {
    expect(khungConDatDuoc('09:30', 3, '08:00')).toBe(false);
  });
});

describe('ngayDatToiDa (tuần sau chỉ mở đặt vào Chủ nhật)', () => {
  it('đúng 6 ví dụ từ bảng quy tắc', () => {
    expect(ngayDatToiDa('2026-11-29')).toBe('2026-12-06');
    expect(ngayDatToiDa('2026-11-30')).toBe('2026-12-06');
    expect(ngayDatToiDa('2026-12-02')).toBe('2026-12-06');
    expect(ngayDatToiDa('2026-12-05')).toBe('2026-12-06');
    expect(ngayDatToiDa('2026-12-06')).toBe('2026-12-13');
    expect(ngayDatToiDa('2026-12-27')).toBe('2027-01-03');
  });
});

describe('kiemTraGioiHanDatLich', () => {
  it('hợp lệ khi dưới cả 3 giới hạn', () => {
    expect(kiemTraGioiHanDatLich({ cungBacSiTrongNgay: 0, trongNgay: 1, sapToi: 4 })).toBeNull();
  });

  it('trả đúng câu lỗi cho từng giới hạn và đúng thứ tự ưu tiên', () => {
    expect(kiemTraGioiHanDatLich({ cungBacSiTrongNgay: 1, trongNgay: 2, sapToi: 5 })).toBe(
      'Bạn đã có lịch với bác sĩ này trong ngày. Mỗi ngày chỉ đặt tối đa 1 lịch với cùng một bác sĩ.',
    );
    expect(kiemTraGioiHanDatLich({ cungBacSiTrongNgay: 0, trongNgay: 2, sapToi: 5 })).toBe(
      'Mỗi ngày bạn chỉ đặt tối đa 2 lịch khám.',
    );
    expect(kiemTraGioiHanDatLich({ cungBacSiTrongNgay: 0, trongNgay: 1, sapToi: 5 })).toBe(
      'Bạn đang có 5 lịch chưa khám. Hãy khám hoặc hủy bớt trước khi đặt thêm.',
    );
  });
});
