import {
  collection,
  doc,
  getDocs,
  limit,
  query,
  runTransaction,
  serverTimestamp,
  where,
} from 'firebase/firestore';
import { db } from '../firebase/config';
import { getFriendlyErrorMessage } from '../firebase/errors';
import type {
  PaymentMethod,
  PaymentProvider,
  PaymentRequest,
  UserProfile,
  WalletTransaction,
} from '../types';

export interface ManualPaymentInput {
  uid: string;
  userEmail?: string;
  userName?: string;
  supportId?: string;
  method: PaymentMethod;
  amount: number;
  minAmount?: number;
  senderNumber?: string;
  transactionId: string;
}

export interface PaymentSubmitResult {
  request: PaymentRequest;
}

/**
 * Gateway-ready adapter contract so future API integrations
 * (e.g. bkash_api, nagad_api) can plug in without changing UI or Firestore schema.
 */
export interface PaymentProviderAdapter {
  readonly providerId: PaymentProvider;
  submit(input: ManualPaymentInput): Promise<PaymentSubmitResult>;
}

export function normalizeTrxId(raw: string): string {
  return (raw || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 40);
}

export function sanitizeSenderNumber(raw?: string): string {
  return (raw || '').replace(/[^\d+]/g, '').slice(0, 24);
}

export function roundMoney(val: number): number {
  return Math.round((Number(val) || 0) * 100) / 100;
}

function makePaymentId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now().toString(36)}-${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

/**
 * Manual bKash / Nagad payment adapter.
 * Uses an atomic Firestore transaction to lock transactionIndex/{trxKey}
 * globally and prevent duplicate Transaction IDs across all users.
 */
export const manualPaymentAdapter: PaymentProviderAdapter = {
  providerId: 'manual',

  async submit(input: ManualPaymentInput): Promise<PaymentSubmitResult> {
    const trxKey = normalizeTrxId(input.transactionId);
    if (trxKey.length < 4 || trxKey.length > 40) {
      throw new Error('Please enter a valid Transaction ID (4–40 letters/numbers).');
    }

    const amount = roundMoney(input.amount);
    const minAmount = Math.max(1, Number(input.minAmount) || 10);
    if (!Number.isFinite(amount) || amount < minAmount) {
      throw new Error(`Minimum Add Money amount is ৳${minAmount}.`);
    }
    if (amount > 1000000) {
      throw new Error('Maximum single request amount is ৳1,000,000.');
    }

    const method: PaymentMethod = input.method === 'Nagad' ? 'Nagad' : 'bKash';
    const senderNumber = sanitizeSenderNumber(input.senderNumber);
    const requestId = makePaymentId('pay');

    const trxRef = doc(db, 'transactionIndex', trxKey);
    const reqRef = doc(db, 'paymentRequests', requestId);

    const requestPayload: Record<string, unknown> = {
      id: requestId,
      userId: input.uid,
      method,
      provider: 'manual' as PaymentProvider,
      amount,
      currency: 'BDT',
      transactionId: trxKey,
      status: 'Pending',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (input.userEmail?.trim()) requestPayload.userEmail = input.userEmail.trim().slice(0, 120);
    if (input.userName?.trim()) requestPayload.userName = input.userName.trim().slice(0, 80);
    if (input.supportId?.trim()) requestPayload.supportId = input.supportId.trim().slice(0, 24);
    if (senderNumber) requestPayload.senderNumber = senderNumber;

    try {
      await runTransaction(db, async (tx) => {
        const existingTrx = await tx.get(trxRef);
        if (existingTrx.exists()) {
          throw new Error('DUPLICATE_TRX_ID');
        }
        tx.set(trxRef, {
          trxKey,
          transactionId: trxKey,
          method,
          userId: input.uid,
          requestId,
          createdAt: serverTimestamp(),
        });
        tx.set(reqRef, requestPayload);
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes('DUPLICATE_TRX_ID')) {
        throw new Error('This Transaction ID has already been submitted.');
      }
      throw new Error(getFriendlyErrorMessage(err));
    }

    return {
      request: {
        id: requestId,
        userId: input.uid,
        userEmail: input.userEmail?.trim().slice(0, 120),
        userName: input.userName?.trim().slice(0, 80),
        supportId: input.supportId?.trim().slice(0, 24),
        method,
        provider: 'manual',
        amount,
        currency: 'BDT',
        senderNumber: senderNumber || undefined,
        transactionId: trxKey,
        status: 'Pending',
        createdAt: Date.now(),
        updatedAt: Date.now(),
      },
    };
  },
};

export function getPaymentAdapter(provider: PaymentProvider = 'manual'): PaymentProviderAdapter {
  // Future gateway adapters (bkash_api, nagad_api) can be registered here.
  switch (provider) {
    case 'manual':
    default:
      return manualPaymentAdapter;
  }
}

/**
 * Atomically approves a Pending payment request (Admin only):
 * - Verifies request status is still Pending (prevents duplicate approvals)
 * - Credits user's walletBalance inside the same transaction
 * - Appends an immutable walletTransactions record
 * - Sends a payment notification to the user
 */
export async function approvePaymentRequestAtomic(
  requestId: string,
  reviewerEmail: string,
  adminNote = ''
): Promise<{ userId: string; newBalance: number; amount: number; method: PaymentMethod; transactionId: string }> {
  const safeId = requestId.replace(/[^a-zA-Z0-9_-]/g, '');
  const reqRef = doc(db, 'paymentRequests', safeId);
  const wtxId = `wtx_${safeId}`.slice(0, 128);
  const wtxRef = doc(db, 'walletTransactions', wtxId);
  const notifId = `notif_${safeId}`.slice(0, 128);
  const notifRef = doc(db, 'notifications', notifId);
  const cleanNote = adminNote.trim().slice(0, 300);
  const cleanReviewer = (reviewerEmail || 'admin').trim().slice(0, 120);

  try {
    return await runTransaction(db, async (tx) => {
      const reqSnap = await tx.get(reqRef);
      if (!reqSnap.exists()) {
        throw new Error('PAYMENT_NOT_FOUND');
      }
      const reqData = reqSnap.data() as PaymentRequest;
      if (reqData.status !== 'Pending') {
        throw new Error('ALREADY_PROCESSED');
      }

      const userRef = doc(db, 'users', reqData.userId);
      const userSnap = await tx.get(userRef);
      if (!userSnap.exists()) {
        throw new Error('USER_NOT_FOUND');
      }
      const userData = userSnap.data() as UserProfile;
      const currentBalance = Number(userData.walletBalance) || 0;
      const amount = roundMoney(reqData.amount);
      if (amount <= 0) {
        throw new Error('INVALID_AMOUNT');
      }
      const newBalance = roundMoney(currentBalance + amount);

      const reqUpdate: Record<string, unknown> = {
        status: 'Approved',
        reviewedBy: cleanReviewer,
        reviewedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (cleanNote) reqUpdate.adminNote = cleanNote;

      tx.update(reqRef, reqUpdate);
      tx.update(userRef, {
        walletBalance: newBalance,
        updatedAt: serverTimestamp(),
      });
      tx.set(wtxRef, {
        id: wtxId,
        userId: reqData.userId,
        type: 'deposit',
        method: reqData.method,
        amount,
        currency: 'BDT',
        balanceAfter: newBalance,
        description: `Add Money approved (${reqData.method} TrxID: ${reqData.transactionId})`.slice(0, 240),
        referenceId: safeId,
        transactionId: reqData.transactionId,
        createdAt: serverTimestamp(),
      });
      tx.set(notifRef, {
        id: notifId,
        userId: reqData.userId,
        title: 'Add Money Approved',
        message: `৳${amount.toFixed(2)} via ${reqData.method} (TrxID: ${reqData.transactionId}) has been added to your wallet. New balance: ৳${newBalance.toFixed(2)}.`.slice(0, 400),
        type: 'payment',
        read: false,
        createdAt: serverTimestamp(),
      });

      return {
        userId: reqData.userId,
        newBalance,
        amount,
        method: reqData.method,
        transactionId: reqData.transactionId,
      };
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes('PAYMENT_NOT_FOUND')) throw new Error('Payment request not found.');
    if (msg.includes('ALREADY_PROCESSED')) throw new Error('This payment request has already been processed.');
    if (msg.includes('USER_NOT_FOUND')) throw new Error('User account not found.');
    if (msg.includes('INVALID_AMOUNT')) throw new Error('Invalid payment amount.');
    throw new Error(getFriendlyErrorMessage(err));
  }
}

/**
 * Atomically rejects a Pending payment request (Admin only):
 * - Verifies request status is still Pending
 * - Marks status Rejected and notifies the user
 */
export async function rejectPaymentRequestAtomic(
  requestId: string,
  reviewerEmail: string,
  adminNote = ''
): Promise<{ userId: string; amount: number; method: PaymentMethod; transactionId: string }> {
  const safeId = requestId.replace(/[^a-zA-Z0-9_-]/g, '');
  const reqRef = doc(db, 'paymentRequests', safeId);
  const notifId = `notif_rej_${safeId}`.slice(0, 128);
  const notifRef = doc(db, 'notifications', notifId);
  const cleanNote = adminNote.trim().slice(0, 300);
  const cleanReviewer = (reviewerEmail || 'admin').trim().slice(0, 120);

  try {
    return await runTransaction(db, async (tx) => {
      const reqSnap = await tx.get(reqRef);
      if (!reqSnap.exists()) {
        throw new Error('PAYMENT_NOT_FOUND');
      }
      const reqData = reqSnap.data() as PaymentRequest;
      if (reqData.status !== 'Pending') {
        throw new Error('ALREADY_PROCESSED');
      }

      const reqUpdate: Record<string, unknown> = {
        status: 'Rejected',
        reviewedBy: cleanReviewer,
        reviewedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (cleanNote) reqUpdate.adminNote = cleanNote;

      tx.update(reqRef, reqUpdate);
      tx.set(notifRef, {
        id: notifId,
        userId: reqData.userId,
        title: 'Add Money Rejected',
        message: `Your ${reqData.method} request of ৳${roundMoney(reqData.amount).toFixed(2)} (TrxID: ${reqData.transactionId}) was rejected.${cleanNote ? ` Reason: ${cleanNote}` : ''}`.slice(0, 400),
        type: 'payment',
        read: false,
        createdAt: serverTimestamp(),
      });

      return {
        userId: reqData.userId,
        amount: roundMoney(reqData.amount),
        method: reqData.method,
        transactionId: reqData.transactionId,
      };
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes('PAYMENT_NOT_FOUND')) throw new Error('Payment request not found.');
    if (msg.includes('ALREADY_PROCESSED')) throw new Error('This payment request has already been processed.');
    throw new Error(getFriendlyErrorMessage(err));
  }
}

export function timestampToMs(ts: unknown): number {
  if (!ts) return 0;
  if (typeof ts === 'number') return ts;
  if (typeof ts === 'string') {
    const parsed = Date.parse(ts);
    return Number.isFinite(parsed) ? parsed : 0;
  }
  if (typeof ts === 'object' && ts !== null && 'seconds' in ts) {
    return Number((ts as { seconds: number }).seconds) * 1000;
  }
  return 0;
}

export async function fetchUserPayments(uid: string): Promise<{
  requests: PaymentRequest[];
  transactions: WalletTransaction[];
}> {
  const [reqSnap, txSnap] = await Promise.all([
    getDocs(query(collection(db, 'paymentRequests'), where('userId', '==', uid), limit(60))),
    getDocs(query(collection(db, 'walletTransactions'), where('userId', '==', uid), limit(60))),
  ]);
  const requests = reqSnap.docs
    .map((d) => d.data() as PaymentRequest)
    .sort((a, b) => timestampToMs(b.createdAt) - timestampToMs(a.createdAt));
  const transactions = txSnap.docs
    .map((d) => d.data() as WalletTransaction)
    .sort((a, b) => timestampToMs(b.createdAt) - timestampToMs(a.createdAt));
  return { requests, transactions };
}

export async function fetchAllPaymentRequests(): Promise<PaymentRequest[]> {
  const snap = await getDocs(query(collection(db, 'paymentRequests'), limit(150)));
  return snap.docs
    .map((d) => d.data() as PaymentRequest)
    .sort((a, b) => timestampToMs(b.createdAt) - timestampToMs(a.createdAt));
}
