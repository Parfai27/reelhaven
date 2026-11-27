import 'server-only';
import { createHmac, randomBytes, scrypt as scryptCb, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { prisma } from '@/lib/prisma';

const scrypt = promisify(scryptCb) as (pw: string, salt: Buffer, len: number) => Promise<Buffer>;

export const COOKIE = 'rh_admin';
export const MIN_PASSWORD = 12;
const SESSION_HOURS = 12;
const REMEMBER_DAYS = 30;
const PASSWORD_KEY = 'admin_password';
const EPOCH_KEY = 'session_epoch';

/* ---------- password ---------- */

async function storedHash() {
  return (await prisma.setting.findUnique({ where: { key: PASSWORD_KEY } }))?.value ?? null;
}

async function hashPassword(pw: string) {
  const salt = randomBytes(16);
  const hash = await scrypt(pw, salt, 64);
  return `scrypt:${salt.toString('hex')}:${hash.toString('hex')}`;
}

const sha = (s: string) => createHmac('sha256', 'rh-compare').update(s).digest();

/** Checks the password against the dashboard-set password, or ADMIN_SECRET until one is set. */
export async function verifyPassword(pw: string) {
  const stored = await storedHash();
  if (stored) {
    const [, saltHex, hashHex] = stored.split(':');
    const hash = await scrypt(pw, Buffer.from(saltHex, 'hex'), 64);
    return timingSafeEqual(hash, Buffer.from(hashHex, 'hex'));
  }
  const env = process.env.ADMIN_SECRET;
  if (!env || env.length < MIN_PASSWORD) return false;
  return timingSafeEqual(sha(pw), sha(env));
}

export async function setPassword(pw: string) {
  const value = await hashPassword(pw);
  await prisma.setting.upsert({ where: { key: PASSWORD_KEY }, update: { value }, create: { key: PASSWORD_KEY, value } });
  await bumpEpoch(); // signs every other session out
}

export async function passwordSource(): Promise<'dashboard' | 'env' | 'missing'> {
  if (await storedHash()) return 'dashboard';
  const env = process.env.ADMIN_SECRET;
  return env && env.length >= MIN_PASSWORD ? 'env' : 'missing';
}

/* ---------- sessions ---------- */

async function epoch() {
  return (await prisma.setting.findUnique({ where: { key: EPOCH_KEY } }))?.value ?? '0';
}

export async function bumpEpoch() {
  const value = String(Date.now());
  await prisma.setting.upsert({ where: { key: EPOCH_KEY }, update: { value }, create: { key: EPOCH_KEY, value } });
}

/** Sessions are signed with ADMIN_SECRET + the password hash + an epoch, so changing the password
 *  or pressing "Sign out everywhere" ends all sessions. */
async function signingKey() {
  const base = process.env.ADMIN_SECRET || process.env.CRON_SECRET || '';
  return `${base}|${(await storedHash()) ?? ''}|${await epoch()}`;
}

async function sign(payload: string) {
  return createHmac('sha256', await signingKey()).update(payload).digest('base64url');
}

export async function startSession(remember: boolean) {
  const exp = Date.now() + (remember ? REMEMBER_DAYS * 864e5 : SESSION_HOURS * 36e5);
  const payload = `admin.${exp}`;
  (await cookies()).set(COOKIE, `${payload}.${await sign(payload)}`, {
    httpOnly: true,
    sameSite: 'strict',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    expires: new Date(exp),
  });
}

export async function endSession() {
  (await cookies()).delete(COOKIE);
}

export async function isAdmin() {
  const raw = (await cookies()).get(COOKIE)?.value;
  if (!raw) return false;
  const [who, exp, sig] = raw.split('.');
  if (who !== 'admin' || !exp || !sig || Number(exp) < Date.now()) return false;
  const expected = await sign(`${who}.${exp}`);
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function requireAdmin() {
  if (!(await isAdmin())) redirect('/admin/login');
}

/* ---------- sign-in throttling ---------- */

type Attempt = { fails: number; lockedUntil: number };
const attempts = new Map<string, Attempt>();

export async function clientKey() {
  const h = await headers();
  return (h.get('x-forwarded-for') ?? h.get('x-real-ip') ?? 'local').split(',')[0].trim();
}

/** Seconds left on a lockout, or 0. */
export function lockedFor(key: string) {
  const a = attempts.get(key);
  return a && a.lockedUntil > Date.now() ? Math.ceil((a.lockedUntil - Date.now()) / 1000) : 0;
}

/** After 5 wrong passwords: locked for 1 minute, doubling each time, up to 15 minutes. */
export function recordFailure(key: string) {
  const a = attempts.get(key) ?? { fails: 0, lockedUntil: 0 };
  a.fails += 1;
  if (a.fails >= 5) {
    const step = a.fails - 4;
    a.lockedUntil = Date.now() + Math.min(15 * 60, 60 * 2 ** (step - 1)) * 1000;
  }
  attempts.set(key, a);
}

export function clearFailures(key: string) {
  attempts.delete(key);
}

/* ---------- activity log ---------- */

export async function logActivity(action: string, detail?: string) {
  await prisma.adminLog.create({ data: { action, detail: detail?.slice(0, 2000) } }).catch(() => null);
}
