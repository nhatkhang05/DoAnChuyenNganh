import { Column, Entity, OneToMany, PrimaryGeneratedColumn, type Relation } from 'typeorm';
import { ChiTietDonThuoc } from '../chi-tiet-don-thuoc/chi-tiet-don-thuoc.entity.js';

const decimalTransformer = {
  to: (v: number) => v,
  from: (v: string) => Number(v),
};

@Entity('thuoc')
export class Thuoc {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'ten_thuoc', length: 150 })
  tenThuoc: string;

  @Column({ name: 'don_vi', length: 30 })
  donVi: string;

  @Column({
    type: 'decimal',
    precision: 12,
    scale: 0,
    transformer: decimalTransformer,
  })
  gia: number;

  // FALSE = ngừng bán
  @Column({ name: 'con_ban', default: true })
  conBan: boolean;

  @OneToMany(() => ChiTietDonThuoc, (ct) => ct.thuoc)
  danhSachChiTiet: Relation<ChiTietDonThuoc[]>;
}
