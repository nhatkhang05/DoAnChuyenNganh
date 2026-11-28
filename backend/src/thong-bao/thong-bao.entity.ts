import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  type Relation
} from 'typeorm';
import { TaiKhoan } from '../tai-khoan/tai-khoan.entity.js';

@Index('idx_tb_tk_doc', ['taiKhoanId', 'daDoc'])
@Entity('thong_bao')
export class ThongBao {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'tai_khoan_id' })
  taiKhoanId: number;

  // Loại thông báo: DAT_LICH, HUY_LICH, NHAC_TAI_KHAM...
  @Column({ name: 'loai', length: 30 })
  loai: string;

  @Column({ name: 'noi_dung', length: 500 })
  noiDung: string;

  @Column({ name: 'da_doc', default: false })
  daDoc: boolean;

  @Column({ name: 'ngay_tao', type: 'datetime', default: () => 'CURRENT_TIMESTAMP' })
  ngayTao: Date;

  // --- Quan hệ ---
  @ManyToOne(() => TaiKhoan)
  @JoinColumn({ name: 'tai_khoan_id' })
  taiKhoan: Relation<TaiKhoan>;
}
