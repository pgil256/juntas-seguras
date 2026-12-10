import { getServerSession } from "next-auth/next";
import { getToken } from "next-auth/jwt";
import { NextRequest } from "next/server";
import { authOptions } from "../app/api/auth/[...nextauth]/options";
import type { Session } from "next-auth";
import { User, UserDocument } from "./db/models/user";
import connectToDatabase from "./db/connect";
import { isValidObjectId } from "./utils/objectId";

export async function getSession(): Promise<Session | null> {
  return await getServerSession(authOptions);
}

export async function isAuthenticated(): Promise<boolean> {
  const session = await getSession();
  return !!session;
}

export async function getCurrentUserId(): Promise<string | undefined> {
  const session = await getSession();
  return session?.user?.id;
}

export async function getAuthToken(req: NextRequest) {
  return await getToken({ req });
}

export async function verifyAuth() {
  const session = await getSession();
  if (!session) {
    return { error: "Unauthorized", status: 401 };
  }
  return { userId: session.user.id };
}

export function addAuthHeader(headers: HeadersInit = {}) {
  return async () => {
    const session = await getSession();
    if (session?.user?.id) {
      return {
        ...headers,
        'user-id': session.user.id,
        'Authorization': `Bearer ${session.user.id}`,
      };
    }
    return headers;
  };
}

export type GetCurrentUserResult =
  | { user: UserDocument; error: null }
  | { user: null; error: { message: string; status: number } };

export interface GetCurrentUserOptions {
  /** Only set true for MFA verification/resend endpoints that must run while MFA is pending. */
  allowPendingMfa?: boolean;
  /** Also reject unverified temporary sign-up users. */
  requireCompletedSignIn?: boolean;
}

export async function getCurrentUser(
  options: GetCurrentUserOptions = {}
): Promise<GetCurrentUserResult> {
  const session = await getSession();

  if (!session) {
    return {
      user: null,
      error: { message: 'Not authenticated', status: 401 },
    };
  }

  if (!session.user) {
    return {
      user: null,
      error: { message: 'Invalid session: no user data', status: 401 },
    };
  }

  if ((!options.allowPendingMfa || options.requireCompletedSignIn) && session.requiresMfa) {
    return {
      user: null,
      error: { message: 'MFA verification required', status: 403 },
    };
  }

  await connectToDatabase();

  const userId = session.user.id;
  let user: UserDocument | null = null;

  if (isValidObjectId(userId)) {
    try {
      user = await User.findById(userId);
    } catch (error) {
      console.error('Error finding user by ObjectId:', error);
    }
  }

  if (!user && session.user.email) {
    try {
      user = await User.findOne({ email: session.user.email.toLowerCase() });
    } catch (error) {
      console.error('Error finding user by email:', error);
    }
  }

  if (!user) {
    return {
      user: null,
      error: { message: 'User not found or invalid session', status: 401 },
    };
  }

  if (options.requireCompletedSignIn && user.isTemporary) {
    return {
      user: null,
      error: { message: 'Verify your email first', status: 403 },
    };
  }

  if ((!options.allowPendingMfa || options.requireCompletedSignIn) && user.pendingMfaVerification) {
    return {
      user: null,
      error: { message: 'MFA verification required', status: 403 },
    };
  }

  return { user, error: null };
}

export function isSystemAdmin(email?: string | null): boolean {
  if (!email) return false;
  const adminEmails = (process.env.ADMIN_EMAILS || '')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  return adminEmails.includes(email.trim().toLowerCase());
}

export async function requireCurrentUser(): Promise<UserDocument> {
  const result = await getCurrentUser();
  if (result.error) {
    const error = new Error(result.error.message) as Error & { status: number };
    error.status = result.error.status;
    throw error;
  }
  return result.user;
}
