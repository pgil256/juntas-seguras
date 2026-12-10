import { v4 as uuidv4 } from 'uuid';
import connectToDatabase from '../db/connect';
import getAuditLogModel from '../db/models/auditLog';
import { ActivityType, ActivityLog } from '../../types/security';
import { AuditLogType } from '../../types/audit';

function toAuditLogType(type: ActivityType): AuditLogType {
  switch (type) {
    case ActivityType.LOGIN:
      return AuditLogType.USER_LOGIN;
    case ActivityType.LOGOUT:
      return AuditLogType.USER_LOGOUT;
    case ActivityType.PASSWORD_CHANGE:
      return AuditLogType.USER_RESET_PASSWORD;
    case ActivityType.TWO_FACTOR_SETUP:
    case ActivityType.TWO_FACTOR_DISABLE:
      return AuditLogType.USER_SET_UP_2FA;
    case ActivityType.PAYMENT_METHOD_ADD:
      return AuditLogType.USER_PAYMENT_METHOD_ADDED;
    case ActivityType.PAYMENT_METHOD_REMOVE:
      return AuditLogType.USER_PAYMENT_METHOD_DELETED;
    case ActivityType.POOL_CREATE:
      return AuditLogType.POOL_CREATE;
    case ActivityType.POOL_JOIN:
      return AuditLogType.POOL_JOIN;
    case ActivityType.PAYMENT_SENT:
    case ActivityType.PAYMENT_RECEIVED:
      return AuditLogType.PAYMENT;
    case ActivityType.SUSPICIOUS_ACTIVITY:
      return AuditLogType.SECURITY_EVENT;
    default:
      return AuditLogType.USER_UPDATE_PROFILE;
  }
}

/**
 * Persist a user security activity log entry in MongoDB (AuditLog collection).
 */
export async function recordActivityLog(
  userId: string,
  type: ActivityType,
  metadata: Record<string, any> = {},
  userEmail = ''
): Promise<ActivityLog | null> {
  try {
    await connectToDatabase();
    const AuditLogModel = getAuditLogModel();

    const id = uuidv4();
    const timestamp = new Date().toISOString();
    const ipAddress =
      typeof metadata.ipAddress === 'string' ? metadata.ipAddress : 'unknown';
    const userAgent =
      typeof metadata.userAgent === 'string' ? metadata.userAgent : undefined;

    await AuditLogModel.create({
      id,
      timestamp,
      userId,
      userEmail: userEmail || `${userId}@internal`,
      type: toAuditLogType(type),
      action: type,
      ip: ipAddress,
      userAgent,
      metadata: {
        ...metadata,
        activityType: type,
      },
      success: type !== ActivityType.SUSPICIOUS_ACTIVITY,
    });

    return {
      id,
      userId,
      type,
      timestamp,
      ipAddress,
      deviceInfo: userAgent ? { browser: userAgent } : undefined,
      metadata,
    };
  } catch (error) {
    console.error('Failed to persist activity log:', error);
    return null;
  }
}

/**
 * Query persisted activity logs for a user from MongoDB with pagination.
 */
export async function fetchActivityLogs(
  userId: string,
  page = 1,
  limit = 20,
  type?: ActivityType
) {
  const safePage = Math.max(1, Number.isFinite(page) ? page : 1);
  const safeLimit = Math.min(100, Math.max(1, Number.isFinite(limit) ? limit : 20));
  const skip = (safePage - 1) * safeLimit;

  try {
    await connectToDatabase();
    const AuditLogModel = getAuditLogModel();

    const query: Record<string, any> = { userId };
    if (type) {
      query.$or = [{ action: type }, { 'metadata.activityType': type }];
    }

    const [totalItems, docs] = await Promise.all([
      AuditLogModel.countDocuments(query),
      AuditLogModel.find(query)
        .sort({ timestamp: -1 })
        .skip(skip)
        .limit(safeLimit)
        .lean(),
    ]);

    const logs: ActivityLog[] = docs.map((doc: any) => ({
      id: doc.id || doc._id.toString(),
      userId: doc.userId,
      type: (doc.metadata?.activityType || doc.action) as ActivityType,
      timestamp: doc.timestamp,
      ipAddress: doc.ip || 'unknown',
      deviceInfo: doc.userAgent ? { browser: doc.userAgent } : undefined,
      metadata: doc.metadata || {},
    }));

    return {
      logs,
      pagination: {
        currentPage: safePage,
        totalPages: Math.ceil(totalItems / safeLimit),
        totalItems,
        itemsPerPage: safeLimit,
      },
    };
  } catch (error) {
    console.error('Failed to query activity logs:', error);
    return {
      logs: [],
      pagination: {
        currentPage: safePage,
        totalPages: 0,
        totalItems: 0,
        itemsPerPage: safeLimit,
      },
    };
  }
}
