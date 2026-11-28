import type { ClinicDB } from '../types'

export type Outcome<T = undefined> =
  | { db: ClinicDB; value: T }
  | { error: string; db?: ClinicDB }

export function ok(db: ClinicDB): { db: ClinicDB; value: undefined }
export function ok<T>(db: ClinicDB, value: T): { db: ClinicDB; value: T }
export function ok<T>(db: ClinicDB, value?: T) {
  return { db, value }
}

export const fail = (error: string, db?: ClinicDB): { error: string; db?: ClinicDB } => ({ error, db })

export const isFail = <T>(o: Outcome<T>): o is { error: string; db?: ClinicDB } => 'error' in o

export const nextId = (list: { id: number }[]) => list.reduce((m, x) => Math.max(m, x.id), 0) + 1
