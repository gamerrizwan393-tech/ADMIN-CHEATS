import { auth } from './config';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export function getFriendlyErrorMessage(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes('email-already-in-use')) return 'An account with this email already exists.';
  if (raw.includes('invalid-credential') || raw.includes('wrong-password') || raw.includes('user-not-found')) {
    return 'Incorrect email or password. Please try again.';
  }
  if (raw.includes('weak-password')) return 'Password must be at least 6 characters long.';
  if (raw.includes('invalid-email')) return 'Please enter a valid email address.';
  if (raw.includes('too-many-requests')) return 'Too many attempts. Please wait a moment and try again.';
  if (raw.includes('popup-closed-by-user')) return 'Google sign-in popup was closed before finishing.';
  if (raw.includes('popup-blocked')) return 'Popup was blocked by your browser. Please allow popups and try again.';
  if (raw.includes('unauthorized-domain')) {
    return 'This domain is not authorized yet. Add it in Firebase Console → Authentication → Settings → Authorized domains.';
  }
  if (raw.includes('account-exists-with-different-credential')) {
    return 'An account already exists with this email using a different sign-in method.';
  }
  if (raw.includes('DB_TIMEOUT') || raw.includes('auth/internal-error')) {
    return 'Browser storage timed out. Please refresh the page and try again.';
  }
  if (raw.includes('operation-not-allowed')) {
    return 'This sign-in method is not yet enabled in Firebase Console under Authentication > Sign-in method.';
  }
  if (raw.includes('Quota exceeded')) {
    return 'Daily database quota exceeded. Quota resets at midnight Pacific time.';
  }
  if (raw.includes('Missing or insufficient permissions') || raw.includes('permission-denied')) {
    return 'You do not have permission to perform this action.';
  }
  return raw.length > 160 ? 'Something went wrong. Please try again.' : raw;
}
