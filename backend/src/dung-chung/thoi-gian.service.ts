import { Injectable, Optional } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

/**
 * Nguồn duy nhất để lấy thời gian hiện tại trong hệ thống.
 * Nếu .env có GIO_GIA_LAP (vd: 2026-11-24T09:15:00) thì trả về mốc giờ đó để demo.
 */
@Injectable()
export class ThoiGianService {
  constructor(@Optional() private readonly config?: ConfigService) { }

  bayGio(): Date {
    const giaLap = this.config?.get<string>('GIO_GIA_LAP') ?? process.env.GIO_GIA_LAP;
    if (giaLap?.trim()) {
      const moc = new Date(giaLap.trim());
      if (!Number.isNaN(moc.getTime())) return moc;
    }
    return new Date();
  }

  /** Ngày hiện tại dạng 'YYYY-MM-DD' theo giờ địa phương. */
  homNay(): string {
    const d = this.bayGio();
    const nam = d.getFullYear();
    const thang = String(d.getMonth() + 1).padStart(2, '0');
    const ngay = String(d.getDate()).padStart(2, '0');
    return `${nam}-${thang}-${ngay}`;
  }

  /** Giờ hiện tại dạng 'HH:MM' theo giờ địa phương. */
  gioHienTai(): string {
    const d = this.bayGio();
    const gio = String(d.getHours()).padStart(2, '0');
    const phut = String(d.getMinutes()).padStart(2, '0');
    return `${gio}:${phut}`;
  }
}
