import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToOne,
  PrimaryGeneratedColumn,
  type Relation
} from 'typeorm';
import { PhieuKham } from '../phieu-kham/phieu-kham.entity.js';
import { TaiKhoan } from '../tai-khoan/tai-khoan.entity.js';

export enum HinhThucThanhToan {
  TIEN_MAT = 'TIEN_MAT',
}

export enum TrangThaiHoaDon {
  CHO_THANH_TOAN = 'CHO_THANH_TOAN',
  DA_THANH_TOAN = 'DA_THANH_TOAN',
}

const decimalTransformer = {
  to: (v: number) => v,
  from: (v: string) => Number(v),
};

@Entity('hoa_don')
export class HoaDon {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'phieu_kham_id', unique: true })
  phieuKhamId: number;

  // Chụp giá khám lúc khám – đổi giá sau không ảnh hưởng hóa đơn cũ
  @Column({
    name: 'tien_kham',
    type: 'decimal',
    precision: 12,
    scale: 0,
    default: 0,
    transformer: decimalTransformer,
  })
  tienKham: number;

  // 0 khi chưa tính; thu ngân chỉ thu khi đơn thuốc DA_TINH_TIEN (hoặc không có đơn)
  @Column({
    name: 'tien_thuoc',
    type: 'decimal',
    precision: 12,
    scale: 0,
    default: 0,
    transformer: decimalTransformer,
  })
  tienThuoc: number;

  @Column({
    name: 'tong_tien',
    type: 'decimal',
    precision: 12,
    scale: 0,
    default: 0,
    transformer: decimalTransformer,
  })
  tongTien: number;

  @Column({
    name: 'hinh_thuc_thanh_toan',
    type: 'enum',
    enum: HinhThucThanhToan,
    default: HinhThucThanhToan.TIEN_MAT,
  })
  hinhThucThanhToan: HinhThucThanhToan;

  @Column({
    name: 'trang_thai',
    type: 'enum',
    enum: TrangThaiHoaDon,
    default: TrangThaiHoaDon.CHO_THANH_TOAN,
  })
  trangThai: TrangThaiHoaDon;

  @Column({ name: 'ngay_thanh_toan', type: 'datetime', nullable: true })
  ngayThanhToan: Date | null;


  @Column({ name: 'thu_ngan_id', type: 'int', nullable: true })
  thuNganId: number | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;


  @OneToOne(() => PhieuKham, (pk) => pk.hoaDon)
  @JoinColumn({ name: 'phieu_kham_id' })
  phieuKham: Relation<PhieuKham>;

  @ManyToOne(() => TaiKhoan)
  @JoinColumn({ name: 'thu_ngan_id' })
  thuNgan: Relation<TaiKhoan>;
}
