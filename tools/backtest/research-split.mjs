// Fixed research split for the EGX redesign program (2026-12-11). Decided before any redesign result was read.
//
//   DISCOVERY  = EGX30/EGX70 (UNIVERSE), trades opened before 2020-01-01   -> build and tune here only
//   CONFIRM-1  = EGX30/EGX70, trades opened 2020-01-01 onward             -> check, no tuning
//   CONFIRM-2  = OPEN half of the extra stocks (data/egx-div-extra)       -> check, no tuning
//   EXAM       = EXAM half of the extra stocks                            -> run ONCE, at the end, by the coordinator only
//
// The split is a deterministic hash of the symbol, so nobody chose which stocks went where.
import fs from 'node:fs';
import crypto from 'node:crypto';
import { UNIVERSE } from './scan-core.mjs';

export const SALT = 'egx-exam-2026-12-11';
export const CUT = '2020-01-01';
export const isExam = (sym) => crypto.createHash('sha256').update(SALT + sym).digest()[0] < 128;

export function extraSymbols(dir) {
  return fs.readdirSync(dir).filter((f) => f.endsWith('.csv') && !f.startsWith('_')).map((f) => f.slice(0, -4)).filter((s) => !UNIVERSE.includes(s)).sort();
}
export function splitExtra(dir) {
  const all = extraSymbols(dir);
  return { open: all.filter((s) => !isExam(s)), exam: all.filter(isExam) };
}
