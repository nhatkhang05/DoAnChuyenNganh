import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToMany,
  OneToOne,
  PrimaryGeneratedColumn,
  type Relation,

} from 'typeorm';
import { PhieuKham } from '../phieu-kham/phieu-kham.entity.js';
import { TaiKhoan } from '../tai-khoan/tai-khoan.entity.js';
import { ChiTietDonThuoc } from '../chi-tiet-don-thuoc/chi-tiet-don-thuoc.entity.js';

export enum TrangThaiDonThuoc {
  CHO_XU_LY = 'CHO_XU_LY',
  DA_TINH_TIEN = 'DA_TINH_TIEN',
  DA_GIAO = 'DA_GIAO',
}

const decimalTransformer = {
  to: (v: number) => v,
  from: (v: string) => Number(v),
};

@Entity('don_thuoc')
export class DonThuoc {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'phieu_kham_id', unique: true })
  phieuKhamId: number;

  @Column({
    name: 'tong_tien_thuoc',
    type: 'decimal',
    precision: 12,
    scale: 0,
    default: 0,
    transformer: decimalTransformer,
  })
  tongTienThuoc: number;

  @Column({
    name: 'trang_thai',
    type: 'enum',
    enum: TrangThaiDonThuoc,
    default: TrangThaiDonThuoc.CHO_XU_LY,
  })
  trangThai: TrangThaiDonThuoc;


  @Column({ name: 'duoc_si_id', type: 'int', nullable: true })
  duocSiId: number | null;

  @Column({ name: 'ngay_tinh_tien', type: 'datetime', nullable: true })
  ngayTinhTien: Date | null;

  @Column({ name: 'ngay_giao', type: 'datetime', nullable: true })
  ngayGiao: Date | null;

  // --- Quan hệ ---
  @OneToOne(() => PhieuKham, (pk) => pk.donThuoc)
  @JoinColumn({ name: 'phieu_kham_id' })
  phieuKham: Relation<PhieuKham>;

  @ManyToOne(() => TaiKhoan)
  @JoinColumn({ name: 'duoc_si_id' })
  duocSi: Relation<TaiKhoan>;

  @OneToMany(() => ChiTietDonThuoc, (ct) => ct.donThuoc)
  danhSachChiTiet: Relation<ChiTietDonThuoc[]>;
}
