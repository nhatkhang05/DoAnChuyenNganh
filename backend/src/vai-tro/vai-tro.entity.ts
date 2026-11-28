import { Column, Entity, OneToMany, PrimaryGeneratedColumn, type Relation } from 'typeorm';
import { TaiKhoan } from '../tai-khoan/tai-khoan.entity.js';

@Entity('vai_tro')
export class VaiTro {
  @PrimaryGeneratedColumn()
  id: number;

  // Dùng cho Guards của NestJS (vd: 'BAC_SI', 'LE_TAN')
  @Column({ name: 'ma_vai_tro', length: 20, unique: true })
  maVaiTro: string;

  @Column({ name: 'ten_vai_tro', length: 50 })
  tenVaiTro: string;

  @OneToMany(() => TaiKhoan, (tk) => tk.vaiTro)
  danhSachTaiKhoan: Relation<TaiKhoan[]>;
}
