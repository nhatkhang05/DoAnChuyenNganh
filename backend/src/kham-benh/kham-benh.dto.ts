
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  ValidateNested,
} from 'class-validator';

export class DongDonThuocDto {
  @IsInt({ message: 'Mã thuốc không hợp lệ.' })
  medicineId: number;

  @IsNumber({}, { message: 'Số lượng thuốc không hợp lệ.' })
  qty: number;

  @IsOptional()
  @IsString({ message: 'Cách dùng thuốc không hợp lệ.' })
  usage?: string | null;
}

export class KetThucKhamDto {
  @IsString({ message: 'Vui lòng nhập triệu chứng.' })
  symptom: string;

  @IsString({ message: 'Vui lòng nhập chẩn đoán / kết quả khám.' })
  diagnosis: string;

  @IsOptional()
  @IsString({ message: 'Lựa chọn tái khám không hợp lệ.' })
  recheck?: string;

  @IsOptional()
  @IsArray({ message: 'Danh sách thuốc không hợp lệ.' })
  @ArrayMaxSize(30, { message: 'Đơn thuốc tối đa 30 dòng.' })
  @ValidateNested({ each: true })
  @Type(() => DongDonThuocDto)
  lines?: DongDonThuocDto[];
}

export class SuaBenhAnDto {
  @IsString({ message: 'Vui lòng nhập triệu chứng.' })
  symptom: string;

  @IsString({ message: 'Vui lòng nhập chẩn đoán / kết quả khám.' })
  diagnosis: string;

  @IsOptional()
  @IsString({ message: 'Lựa chọn tái khám không hợp lệ.' })
  recheck?: string;
}
