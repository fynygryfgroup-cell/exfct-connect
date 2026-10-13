export const LOCK_AFTER = 5;
export const LOCK_MINUTES = 15;

export function isLocked(u: { lockedUntil: string | null }, at = new Date()): boolean {
  return Boolean(u.lockedUntil && new Date(u.lockedUntil) > at);
}
