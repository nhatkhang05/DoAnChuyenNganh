import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  OneToMany,
  OneToOne,
  PrimaryGeneratedColumn,
  type Relation,
} from 'typeorm';
import { TaiKhoan } from '../tai-khoan/tai-khoan.entity.js';
import { LichHen } from '../lich-hen/lich-hen.entity.js';

export enum GioiTinh {
  NAM = 'NAM',
  NU = 'NU',
}

@Entity('benh_nhan')
export class BenhNhan {
  @PrimaryGeneratedColumn()
  id: number;


  @Column({ name: 'tai_khoan_id', type: 'int', nullable: true, unique: true })
  taiKhoanId: number | null;

  @Column({ name: 'ho_ten', length: 100 })
  hoTen: string;

  @Column({ name: 'nam_sinh', type: 'smallint', nullable: true })
  namSinh: number | null;

  @Column({ name: 'gioi_tinh', type: 'enum', enum: GioiTinh, nullable: true })
  gioiTinh: GioiTinh | null;

  @Column({ name: 'so_dien_thoai', length: 15 })
  soDienThoai: string;


  @Column({ name: 'cccd', type: 'varchar', length: 12, nullable: true, unique: true })
  cccd: string | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;


  @OneToOne(() => TaiKhoan, (tk) => tk.benhNhan)
  @JoinColumn({ name: 'tai_khoan_id' })
  taiKhoan: Relation<TaiKhoan>;

  @OneToMany(() => LichHen, (lh) => lh.benhNhan)
  danhSachLichHen: Relation<LichHen[]>;
}
