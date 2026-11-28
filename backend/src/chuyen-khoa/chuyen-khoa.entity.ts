import { Column, Entity, OneToMany, PrimaryGeneratedColumn, type Relation } from 'typeorm';
import { BacSi } from '../bac-si/bac-si.entity.js';

@Entity('chuyen_khoa')
export class ChuyenKhoa {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'ten_chuyen_khoa', length: 100, unique: true })
  tenChuyenKhoa: string;

  // FALSE = ngưng dùng (không xóa vật lý)
  @Column({ name: 'hoat_dong', default: true })
  hoatDong: boolean;

  @OneToMany(() => BacSi, (bs) => bs.chuyenKhoa)
  danhSachBacSi: Relation<BacSi[]>;
}
