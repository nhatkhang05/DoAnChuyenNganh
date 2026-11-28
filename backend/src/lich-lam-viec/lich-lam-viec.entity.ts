import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
  type Relation
} from 'typeorm';
import { BacSi } from '../bac-si/bac-si.entity.js';

export enum TrangThaiCa {
  LAM = 'LAM',
  NGHI = 'NGHI',
}

@Unique('uq_llv', ['bacSiId', 'ngay', 'gioBatDau'])
@Entity('lich_lam_viec')
export class LichLamViec {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'bac_si_id' })
  bacSiId: number;

  @Column({ name: 'ngay', type: 'date' })
  ngay: string;


  @Column({ name: 'gio_bat_dau', type: 'time' })
  gioBatDau: string;

  @Column({ name: 'gio_ket_thuc', type: 'time' })
  gioKetThuc: string;

  @Column({ name: 'thoi_luong_phut', type: 'int' })
  thoiLuongPhut: number;

  @Column({
    name: 'trang_thai',
    type: 'enum',
    enum: TrangThaiCa,
    default: TrangThaiCa.LAM,
  })
  trangThai: TrangThaiCa;

  @Column({ name: 'ly_do_nghi', type: 'varchar', length: 255, nullable: true })
  lyDoNghi: string | null;

  @ManyToOne(() => BacSi)
  @JoinColumn({ name: 'bac_si_id' })
  bacSi: Relation<BacSi>;

}
