// DTO cho quản trị xếp ca làm việc (POST /admin/schedules, copy-week, off)
import { IsInt, IsNotEmpty, IsString, Matches, Max, MaxLength, Min } from 'class-validator';

export class TaoCaLamViecDto {
  @IsInt({ message: 'Mã bác sĩ không hợp lệ.' })
  @Min(1, { message: 'Mã bác sĩ không hợp lệ.' })
  doctorId: number;

  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'Ngày làm việc phải theo định dạng YYYY-MM-DD.' })
  date: string;

  @IsString()
  @Matches(/^\d{2}:\d{2}$/, { message: 'Giờ bắt đầu phải theo định dạng HH:MM.' })
  startTime: string;

  @IsString()
  @Matches(/^\d{2}:\d{2}$/, { message: 'Giờ kết thúc phải theo định dạng HH:MM.' })
  endTime: string;

  @IsInt({ message: 'Thời lượng mỗi khung phải là số nguyên.' })
  @Min(15, { message: 'Thời lượng mỗi khung phải từ 15 đến 60 phút.' })
  @Max(60, { message: 'Thời lượng mỗi khung phải từ 15 đến 60 phút.' })
  slotMinutes: number;
}

export class SaoChepTuanDto {
  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'Ngày đầu tuần nguồn phải theo định dạng YYYY-MM-DD.' })
  fromMonday: string;

  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'Ngày đầu tuần đích phải theo định dạng YYYY-MM-DD.' })
  toMonday: string;
}

export class BaoNghiCaDto {
  @IsString({ message: 'Vui lòng nhập lý do nghỉ.' })
  @IsNotEmpty({ message: 'Vui lòng nhập lý do nghỉ.' })
  @MaxLength(255, { message: 'Lý do nghỉ quá dài (tối đa 255 ký tự).' })
  reason: string;
}

