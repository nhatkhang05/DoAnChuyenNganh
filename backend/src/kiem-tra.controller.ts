import { Controller, Get } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { Public } from './auth/public.decorator.js';

@Controller('health')
export class KiemTraController {
    constructor(private readonly csdl: DataSource) { }



    @Public()
    @Get()
    async kiemTra() {
        const dong = await this.csdl.query('SELECT COUNT(*) AS soBang FROM information_schema.tables WHERE table_schema = DATABASE()');
        return { ok: true, soBang: Number(dong[0].soBang) };
    }
}