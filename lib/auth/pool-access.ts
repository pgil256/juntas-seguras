import { Pool } from '../db/models/pool';
import { isValidObjectId } from '../utils/objectId';
import { PoolMemberRole } from '../../types/pool';

/**
 * Build a safe MongoDB filter for looking up a Pool by either custom string `id`
 * or MongoDB `_id` without throwing a CastError on non-ObjectId strings.
 */
export function poolIdFilter(poolId: string): Record<string, unknown> {
  const trimmed = poolId.trim();
  return isValidObjectId(trimmed)
    ? { $or: [{ id: trimmed }, { _id: trimmed }] }
    : { id: trimmed };
}

/**
 * Safely look up a Pool by either its custom string `id` or its MongoDB `_id`
 * without ever throwing a Mongoose CastError on non-ObjectId strings.
 */
export async function findPoolById(poolId: string) {
  if (!poolId || typeof poolId !== 'string') {
    return null;
  }
  const trimmed = poolId.trim();
  if (!trimmed) {
    return null;
  }

  return Pool.findOne(poolIdFilter(trimmed));
}

export interface UserIdentity {
  _id: { toString(): string } | string;
  email?: string | null;
}

/**
 * Find the matching member entry in a pool for a given authenticated user.
 * Matches by userId (ObjectId or string) or case-insensitive email.
 */
export function findPoolMember(pool: any, user: UserIdentity) {
  if (!pool?.members || !Array.isArray(pool.members)) {
    return undefined;
  }
  const userIdStr = typeof user._id === 'string' ? user._id : user._id.toString();
  const userEmail = user.email?.trim().toLowerCase();

  return pool.members.find((m: any) => {
    if (m.userId && m.userId.toString() === userIdStr) {
      return true;
    }
    if (userEmail && typeof m.email === 'string' && m.email.trim().toLowerCase() === userEmail) {
      return true;
    }
    return false;
  });
}

/**
 * Returns true if the user is a member of the pool.
 */
export function isPoolMember(pool: any, user: UserIdentity): boolean {
  return Boolean(findPoolMember(pool, user));
}

/**
 * Returns true if the user is an ADMIN or CREATOR of the pool.
 */
export function isPoolAdmin(pool: any, user: UserIdentity): boolean {
  const member = findPoolMember(pool, user);
  if (!member) return false;
  return (
    member.role === PoolMemberRole.ADMIN ||
    member.role === PoolMemberRole.CREATOR ||
    member.role === 'admin' ||
    member.role === 'creator'
  );
}

/**
 * Escape untrusted strings before interpolating into HTML email templates.
 */
export function escapeHtml(input: string | null | undefined): string {
  if (!input) return '';
  return String(input)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Escape user-provided search strings before passing to MongoDB $regex
 * to prevent ReDoS and regex injection.
 */
export function escapeRegex(input: string): string {
  return input.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
