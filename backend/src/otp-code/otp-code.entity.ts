import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm';

export enum LoaiOtp {
  DANG_KY = 'DANG_KY',
  QUEN_MAT_KHAU = 'QUEN_MAT_KHAU',
}

@Index('idx_otp_email_loai', ['email', 'loai'])
@Entity('otp_code')
export class OtpCode {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ length: 100 })
  email: string;

  @Column({ type: 'enum', enum: LoaiOtp })
  loai: LoaiOtp;

  // OTP 6 số lưu dạng băm – không trả ra ngoài
  @Column({ name: 'ma_hash', length: 255, select: false })
  maHash: string;

  @Column({ name: 'het_han', type: 'datetime' })
  hetHan: Date;

  @Column({ name: 'so_lan_sai', type: 'tinyint', default: 0 })
  soLanSai: number;

  @Column({ name: 'da_dung', default: false })
  daDung: boolean;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;
}
