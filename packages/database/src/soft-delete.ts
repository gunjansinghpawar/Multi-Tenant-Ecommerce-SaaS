/**
 * Soft-Delete Query Helpers
 * 
 * Centralized utilities for consistent soft-delete behavior across all repositories.
 * These helpers make it structurally difficult to accidentally return deleted records.
 */

/**
 * Standard filter clause that excludes soft-deleted records.
 * Use this in EVERY query unless explicitly overridden for admin purposes.
 */
export function excludeDeleted(): { isDeleted: false } {
  return { isDeleted: false };
}

/**
 * Conditionally includes deleted records.
 * Only authorized super-admin requests should set `includeDeleted = true`.
 */
export function includeDeletedIf(includeDeleted: boolean): { isDeleted?: false } {
  return includeDeleted ? {} : { isDeleted: false };
}

/**
 * Standard active-record filter for tenant-scoped queries.
 * Combines tenant isolation with soft-delete filtering.
 */
export function activeWhere(tenantId: string, includeDeleted = false): Record<string, unknown> {
  return {
    tenantId,
    ...includeDeletedIf(includeDeleted),
  };
}

/**
 * Builds the data payload for a soft-delete operation.
 */
export function softDeleteData(actorId?: string, reason?: string): Record<string, unknown> {
  const data: Record<string, unknown> = {
    isDeleted: true,
    deletedAt: new Date(),
  };
  if (actorId) data.updatedById = actorId;
  if (reason) data.deleteReason = reason;
  return data;
}

/**
 * Builds the data payload for a restore operation.
 */
export function restoreData(actorId?: string): Record<string, unknown> {
  const data: Record<string, unknown> = {
    isDeleted: false,
    deletedAt: null,
    deleteReason: null,
  };
  if (actorId) data.updatedById = actorId;
  return data;
}

/**
 * For models with a `status` field, use this to set DELETED status along with soft-delete fields.
 */
export function softDeleteWithStatus(actorId?: string, reason?: string): Record<string, unknown> {
  return {
    ...softDeleteData(actorId, reason),
    status: 'DELETED',
  };
}

/**
 * Frees unique constraints on soft-deleted records by appending a timestamp suffix.
 * Use this for fields like slug, email, domain, code, SKU that must allow re-creation.
 * 
 * @param currentValue - The current value of the unique field
 * @returns A modified value that won't conflict with new records
 */
export function freeUniqueConstraint(currentValue: string): string {
  // Don't double-suffix already-deleted values
  if (currentValue.includes('-deleted-')) return currentValue;
  return `${currentValue}-deleted-${Date.now()}`;
}

/**
 * Type-safe set of status values for lifecycle management.
 */
export const EntityStatus = {
  ACTIVE: 'ACTIVE',
  INACTIVE: 'INACTIVE',
  ARCHIVED: 'ARCHIVED',
  SUSPENDED: 'SUSPENDED',
  DELETED: 'DELETED',
} as const;

export type EntityStatusType = typeof EntityStatus[keyof typeof EntityStatus];
