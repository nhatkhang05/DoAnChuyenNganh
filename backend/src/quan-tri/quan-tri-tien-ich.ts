// Các hàm tiện ích dùng chung trong module quản trị

export function boDau(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D');
}

export function lamSachTen(s: string): string {
  return s.trim().replace(/\s+/g, ' ');
}

export function laLoiTrungDb(err: unknown): { trung: boolean; message: string } {
  const loiDb = err as {
    code?: string;
    errno?: number;
    message?: string;
    driverError?: { code?: string; errno?: number; message?: string };
  };
  const code = loiDb?.code ?? loiDb?.driverError?.code;
  const errno = loiDb?.errno ?? loiDb?.driverError?.errno;
  const message = String(loiDb?.driverError?.message ?? loiDb?.message ?? '');
  return { trung: code === 'ER_DUP_ENTRY' || errno === 1062, message };
}
