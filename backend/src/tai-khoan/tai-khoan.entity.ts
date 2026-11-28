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
import { VaiTro } from '../vai-tro/vai-tro.entity.js';
import { BenhNhan } from '../benh-nhan/benh-nhan.entity.js';
import { BacSi } from '../bac-si/bac-si.entity.js';

export enum TrangThaiTaiKhoan {
  ACTIVE = 'ACTIVE',
  LOCKED = 'LOCKED',
}

@Entity('tai_khoan')
export class TaiKhoan {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'vai_tro_id' })
  vaiTroId: number;

  @Column({ name: 'ten_dang_nhap', length: 50, unique: true })
  tenDangNhap: string;

  // Không bao giờ trả cột này ra ngoài – chỉ dùng trong AuthService
  @Column({ name: 'mat_khau_hash', length: 255, select: false })
  matKhauHash: string;

  @Column({ length: 100, unique: true })
  email: string;

  @Column({ name: 'ho_ten', length: 100 })
  hoTen: string;

  @Column({
    name: 'trang_thai',
    type: 'enum',
    enum: TrangThaiTaiKhoan,
    default: TrangThaiTaiKhoan.ACTIVE,
  })
  trangThai: TrangThaiTaiKhoan;

  @Column({ name: 'lan_dang_nhap_cuoi', type: 'datetime', nullable: true })
  lanDangNhapCuoi: Date | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @ManyToOne(() => VaiTro, (vt) => vt.danhSachTaiKhoan)
  @JoinColumn({ name: 'vai_tro_id' })
  vaiTro: Relation<VaiTro>;

  @OneToOne(() => BenhNhan, (bn) => bn.taiKhoan)
  benhNhan: Relation<BenhNhan>;

  @OneToOne(() => BacSi, (bs) => bs.taiKhoan)
  bacSi: Relation<BacSi>;
}
