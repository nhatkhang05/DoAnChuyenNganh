import { Injectable, Optional } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';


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
  homNay(): string {
    const d = this.bayGio();
    const nam = d.getFullYear();
    const thang = String(d.getMonth() + 1).padStart(2, '0');
    const ngay = String(d.getDate()).padStart(2, '0');
    return `${nam}-${thang}-${ngay}`;
  }

  gioHienTai(): string {
    const d = this.bayGio();
    const gio = String(d.getHours()).padStart(2, '0');
    const phut = String(d.getMinutes()).padStart(2, '0');
    return `${gio}:${phut}`;
  }
}
