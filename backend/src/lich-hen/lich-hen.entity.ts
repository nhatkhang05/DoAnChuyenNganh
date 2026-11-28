import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToOne,
  PrimaryGeneratedColumn,
  type Relation,
} from 'typeorm';
import { BenhNhan } from '../benh-nhan/benh-nhan.entity.js';
import { BacSi } from '../bac-si/bac-si.entity.js';
import { PhieuKham } from '../phieu-kham/phieu-kham.entity.js';

export enum LoaiDat {
  ONLINE = 'ONLINE',
  VANG_LAI = 'VANG_LAI',
}

export enum TrangThaiLichHen {
  DA_DAT = 'DA_DAT',
  DA_DEN = 'DA_DEN',
  DANG_KHAM = 'DANG_KHAM',
  DA_KHAM = 'DA_KHAM',
  DA_HUY = 'DA_HUY',
  KHONG_DEN = 'KHONG_DEN',
}

@Entity('lich_hen')
export class LichHen {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'benh_nhan_id' })
  benhNhanId: number;

  @Column({ name: 'bac_si_id' })
  bacSiId: number;

  // Dùng string tránh lệch múi giờ ('2026-10-27')
  @Column({ name: 'ngay_kham', type: 'date' })
  ngayKham: string;

  // Dùng string tránh lệch múi giờ ('10:00:00')
  @Column({ name: 'gio_kham', type: 'time' })
  gioKham: string;

  // NULL = chưa được cấp số (cấp khi lễ tân xác nhận đến)
  @Column({ name: 'so_thu_tu', type: 'int', nullable: true })
  soThuTu: number | null;

  @Column({ name: 'gio_den', type: 'time', nullable: true })
  gioDen: string | null;

  @Column({
    name: 'loai_dat',
    type: 'enum',
    enum: LoaiDat,
    default: LoaiDat.ONLINE,
  })
  loaiDat: LoaiDat;

  @Column({ name: 'ly_do_kham', type: 'varchar', length: 255, nullable: true })
  lyDoKham: string | null;

  @Column({ name: 'ly_do_huy', type: 'varchar', length: 255, nullable: true })
  lyDoHuy: string | null;
  @Column({
    name: 'trang_thai',
    type: 'enum',
    enum: TrangThaiLichHen,
    default: TrangThaiLichHen.DA_DAT,
  })
  trangThai: TrangThaiLichHen;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  // Cột GENERATED (khoa_benh_nhan_gio) không khai báo – DB tự quản lý

  // --- Quan hệ ---
  @ManyToOne(() => BenhNhan, (bn) => bn.danhSachLichHen)
  @JoinColumn({ name: 'benh_nhan_id' })
  benhNhan: Relation<BenhNhan>;

  @ManyToOne(() => BacSi, (bs) => bs.danhSachLichHen)
  @JoinColumn({ name: 'bac_si_id' })
  bacSi: Relation<BacSi>;

  @OneToOne(() => PhieuKham, (pk) => pk.lichHen)
  phieuKham: Relation<PhieuKham>;
}
