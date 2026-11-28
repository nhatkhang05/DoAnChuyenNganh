import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  OneToOne,
  PrimaryGeneratedColumn,
  type Relation,
} from 'typeorm';
import { LichHen } from '../lich-hen/lich-hen.entity.js';
import { DonThuoc } from '../don-thuoc/don-thuoc.entity.js';
import { HoaDon } from '../hoa-don/hoa-don.entity.js';

@Entity('phieu_kham')
export class PhieuKham {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'lich_hen_id', unique: true })
  lichHenId: number;

  @Column({ name: 'trieu_chung', type: 'text', nullable: true })
  trieuChung: string | null;

  @Column({ name: 'chan_doan', type: 'text', nullable: true })
  chanDoan: string | null;

  @Column({ name: 'ket_qua_kham', type: 'text', nullable: true })
  ketQuaKham: string | null;


  @Column({ name: 'ngay_tai_kham', type: 'date', nullable: true })
  ngayTaiKham: string | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @OneToOne(() => LichHen, (lh) => lh.phieuKham)
  @JoinColumn({ name: 'lich_hen_id' })
  lichHen: Relation<LichHen>;

  @OneToOne(() => DonThuoc, (dt) => dt.phieuKham)
  donThuoc: Relation<DonThuoc>;

  @OneToOne(() => HoaDon, (hd) => hd.phieuKham)
  hoaDon: Relation<HoaDon>;
}
