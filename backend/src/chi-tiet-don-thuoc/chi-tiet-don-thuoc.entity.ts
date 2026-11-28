import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
  type Relation
} from 'typeorm';
import { DonThuoc } from '../don-thuoc/don-thuoc.entity.js';
import { Thuoc } from '../thuoc/thuoc.entity.js';

const decimalTransformer = {
  to: (v: number) => v,
  from: (v: string) => Number(v),
};

@Unique('uq_ctdt', ['donThuocId', 'thuocId'])
@Entity('chi_tiet_don_thuoc')
export class ChiTietDonThuoc {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'don_thuoc_id' })
  donThuocId: number;

  @Column({ name: 'thuoc_id' })
  thuocId: number;

  @Column({ name: 'so_luong', type: 'int' })
  soLuong: number;

  @Column({ name: 'cach_dung', type: 'varchar', length: 255, nullable: true })
  cachDung: string | null;

  // Giá thuốc tại thời điểm kê đơn – chụp lại, không phụ thuộc giá hiện tại
  @Column({
    name: 'don_gia',
    type: 'decimal',
    precision: 12,
    scale: 0,
    transformer: decimalTransformer,
  })
  donGia: number;

  @ManyToOne(() => DonThuoc, (dt) => dt.danhSachChiTiet)
  @JoinColumn({ name: 'don_thuoc_id' })
  donThuoc: Relation<DonThuoc>;

  @ManyToOne(() => Thuoc, (t) => t.danhSachChiTiet)
  @JoinColumn({ name: 'thuoc_id' })
  thuoc: Relation<Thuoc>;
}
