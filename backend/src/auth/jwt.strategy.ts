import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { TaiKhoan, TrangThaiTaiKhoan } from '../tai-khoan/tai-khoan.entity.js';

export interface JwtPayload {
  sub: number;
  role: string;
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    config: ConfigService,
    @InjectRepository(TaiKhoan) private readonly repoTaiKhoan: Repository<TaiKhoan>,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      secretOrKey: config.get<string>('JWT_SECRET')!,
      ignoreExpiration: false,
    });
  }

  async validate(payload: JwtPayload) {
    const taiKhoan = await this.repoTaiKhoan.findOne({
      where: { id: payload.sub },
      relations: { vaiTro: true },
    });
    if (!taiKhoan || taiKhoan.trangThai === TrangThaiTaiKhoan.LOCKED) {
      throw new UnauthorizedException('Tài khoản không hợp lệ hoặc đã bị khóa.');
    }
    return { id: taiKhoan.id, role: taiKhoan.vaiTro?.maVaiTro };
  }
}
