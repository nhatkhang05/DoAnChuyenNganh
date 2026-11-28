import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToMany,
  OneToOne,
  PrimaryGeneratedColumn,
  type Relation
} from 'typeorm';
import { TaiKhoan } from '../tai-khoan/tai-khoan.entity.js';
import { ChuyenKhoa } from '../chuyen-khoa/chuyen-khoa.entity.js';
import { LichHen } from '../lich-hen/lich-hen.entity.js';
import { LichLamViec } from '../lich-lam-viec/lich-lam-viec.entity.js';

// Transformer đổi string DECIMAL(12,0) từ DB sang number trong code
const decimalTransformer = {
  to: (v: number) => v,
  from: (v: string) => Number(v),
};

@Entity('bac_si')
export class BacSi {
  @PrimaryGeneratedColumn()
  id: number;

  @OneToOne(() => TaiKhoan, (tk) => tk.bacSi)
  @JoinColumn({ name: 'tai_khoan_id' })
  taiKhoan: Relation<TaiKhoan>;

  @ManyToOne(() => ChuyenKhoa, (ck) => ck.danhSachBacSi)
  @JoinColumn({ name: 'chuyen_khoa_id' })
  chuyenKhoa: Relation<ChuyenKhoa>;

  @Column({
    name: 'gia_kham',
    type: 'decimal',
    precision: 12,
    scale: 0,
    transformer: decimalTransformer,
  })
  giaKham: number;

  @Column({ name: 'hoc_vi', type: 'varchar', length: 50, nullable: true })
  hocVi: string | null;

  @Column({ name: 'chuc_vu', type: 'varchar', length: 100, nullable: true })
  chucVu: string | null;

  @Column({ name: 'the_manh', type: 'varchar', length: 255, nullable: true })
  theManh: string | null;

  @Column({
    name: 'so_nam_kinh_nghiem',
    type: 'tinyint',
    unsigned: true,
    nullable: true,
  })
  soNamKinhNghiem: number | null;

  @Column({ name: 'gioi_thieu', type: 'varchar', length: 500, nullable: true })
  gioiThieu: string | null;

  @OneToMany(() => LichHen, (lh) => lh.bacSi)
  danhSachLichHen: Relation<LichHen[]>;

  @OneToMany(() => LichLamViec, (llv) => llv.bacSi)
  danhSachLichLamViec: Relation<LichLamViec[]>;
}
