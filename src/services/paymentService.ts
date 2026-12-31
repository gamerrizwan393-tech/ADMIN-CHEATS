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
  Order,
  PaymentMethod,
  PaymentProvider,
  PaymentRequest,
  Product,
  ProductCurrency,
  ProductPackage,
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

export interface PaidOrderInput {
  uid: string;
  userEmail?: string;
  product: Product;
  pkg: ProductPackage;
  finalPrice: number;
  originalPrice: number;
  discountPercent: number;
  currency: ProductCurrency;
  amountBdt: number;
  paymentMethod: 'Wallet' | 'bKash' | 'Nagad';
  transactionId?: string;
  senderNumber?: string;
  note?: string;
  idempotencyKey: string;
}

/**
 * Atomic product checkout supporting:
 * - Website Wallet (deducts balance + creates Paid order + writes ledger debit)
 * - bKash / Nagad (locks unique TrxID globally + creates Pending order)
 */
export async function placeProductOrderAtomic(input: PaidOrderInput): Promise<{
  order: Order;
  newBalance?: number;
}> {
  const orderId = input.idempotencyKey.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128) || makePaymentId('ord');
  const amountBdt = roundMoney(input.amountBdt);
  const finalPrice = roundMoney(input.finalPrice);
  const originalPrice = roundMoney(Math.max(finalPrice, input.originalPrice));

  if (!Number.isFinite(amountBdt) || amountBdt <= 0) {
    throw new Error('Invalid order amount.');
  }

  const orderCode = `AC-${Date.now().toString(36).toUpperCase().slice(-5)}${Math.random()
    .toString(36)
    .toUpperCase()
    .slice(2, 5)}`;

  const orderRef = doc(db, 'orders', orderId);
  const cleanNote = (input.note || '').trim().slice(0, 500);
  const cleanSender = sanitizeSenderNumber(input.senderNumber);

  if (input.paymentMethod === 'Wallet') {
    const userRef = doc(db, 'users', input.uid);
    const wtxId = `wtx_${orderId}`.slice(0, 128);
    const wtxRef = doc(db, 'walletTransactions', wtxId);

    const orderPayload: Record<string, unknown> = {
      id: orderId,
      orderCode,
      userId: input.uid,
      productId: input.product.id,
      productName: (input.product.name || 'Product').trim().slice(0, 80),
      packageLabel: (input.pkg.label || 'Plan').trim().slice(0, 32),
      originalPrice,
      price: finalPrice,
      currency: input.currency,
      amountBdt,
      paymentMethod: 'Wallet',
      paymentStatus: 'Paid',
      discountPercent: Math.min(95, Math.max(0, Number(input.discountPercent) || 0)),
      diamondsEarned: 0,
      status: 'Pending',
      idempotencyKey: orderId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (input.userEmail?.trim()) orderPayload.userEmail = input.userEmail.trim().slice(0, 120);
    if (input.product.imageUrl?.trim()) orderPayload.productImage = input.product.imageUrl.trim().slice(0, 350000);
    if (cleanNote) orderPayload.note = cleanNote;

    try {
      const result = await runTransaction(db, async (tx) => {
        const userSnap = await tx.get(userRef);
        if (!userSnap.exists()) throw new Error('USER_NOT_FOUND');
        const existingOrder = await tx.get(orderRef);
        if (existingOrder.exists()) {
          return { existingOrder: existingOrder.data() as Order, newBalance: undefined };
        }
        const userData = userSnap.data() as UserProfile;
        const currentBalance = roundMoney(Number(userData.walletBalance) || 0);
        if (currentBalance < amountBdt) {
          throw new Error('INSUFFICIENT_BALANCE');
        }
        const newBalance = roundMoney(currentBalance - amountBdt);
        const nextLifetimeOrders = (Number(userData.lifetimeOrders) || 0) + 1;
        const nextTotalSpent = roundMoney((Number(userData.totalSpent) || 0) + amountBdt);

        tx.update(userRef, {
          walletBalance: newBalance,
          lifetimeOrders: nextLifetimeOrders,
          totalSpent: nextTotalSpent,
          lastOrderId: orderId,
          updatedAt: serverTimestamp(),
        });
        tx.set(orderRef, orderPayload);
        tx.set(wtxRef, {
          id: wtxId,
          userId: input.uid,
          type: 'order',
          method: 'Wallet',
          amount: -amountBdt,
          currency: 'BDT',
          balanceAfter: newBalance,
          description: `Order ${orderCode}: ${input.product.name} (${input.pkg.label})`.slice(0, 240),
          referenceId: orderId,
          createdAt: serverTimestamp(),
        });

        return { existingOrder: null, newBalance };
      });

      if (result.existingOrder) {
        return { order: result.existingOrder, newBalance: result.newBalance };
      }

      return {
        newBalance: result.newBalance,
        order: {
          id: orderId,
          orderCode,
          userId: input.uid,
          userEmail: input.userEmail?.trim(),
          productId: input.product.id,
          productName: input.product.name,
          productImage: input.product.imageUrl,
          packageLabel: input.pkg.label,
          originalPrice,
          price: finalPrice,
          currency: input.currency,
          amountBdt,
          paymentMethod: 'Wallet',
          paymentStatus: 'Paid',
          discountPercent: input.discountPercent,
          diamondsEarned: 0,
          status: 'Pending',
          note: cleanNote || undefined,
          idempotencyKey: orderId,
          createdAt: Date.now(),
          updatedAt: Date.now(),
        },
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes('INSUFFICIENT_BALANCE')) {
        throw new Error('Insufficient wallet balance. Please Add Money first or pay with bKash/Nagad.');
      }
      if (msg.includes('USER_NOT_FOUND')) {
        throw new Error('User profile not found. Please sign in again.');
      }
      throw new Error(getFriendlyErrorMessage(err));
    }
  }

  // Manual bKash or Nagad checkout with global anti-duplicate TrxID lock
  const trxKey = normalizeTrxId(input.transactionId || '');
  if (trxKey.length < 4 || trxKey.length > 40) {
    throw new Error('Please enter a valid Transaction ID (4–40 letters/numbers).');
  }
  const trxRef = doc(db, 'transactionIndex', trxKey);
  const method: PaymentMethod = input.paymentMethod === 'Nagad' ? 'Nagad' : 'bKash';

  const orderPayload: Record<string, unknown> = {
    id: orderId,
    orderCode,
    userId: input.uid,
    productId: input.product.id,
    productName: (input.product.name || 'Product').trim().slice(0, 80),
    packageLabel: (input.pkg.label || 'Plan').trim().slice(0, 32),
    originalPrice,
    price: finalPrice,
    currency: input.currency,
    amountBdt,
    paymentMethod: method,
    paymentStatus: 'Pending',
    transactionId: trxKey,
    discountPercent: Math.min(95, Math.max(0, Number(input.discountPercent) || 0)),
    diamondsEarned: 0,
    status: 'Pending',
    idempotencyKey: orderId,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (input.userEmail?.trim()) orderPayload.userEmail = input.userEmail.trim().slice(0, 120);
  if (input.product.imageUrl?.trim()) orderPayload.productImage = input.product.imageUrl.trim().slice(0, 350000);
  if (cleanSender) orderPayload.senderNumber = cleanSender;
  if (cleanNote) orderPayload.note = cleanNote;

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
        requestId: orderId,
        createdAt: serverTimestamp(),
      });
      tx.set(orderRef, orderPayload);
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes('DUPLICATE_TRX_ID')) {
      throw new Error('This Transaction ID has already been used. Please check your TrxID.');
    }
    throw new Error(getFriendlyErrorMessage(err));
  }

  return {
    order: {
      id: orderId,
      orderCode,
      userId: input.uid,
      userEmail: input.userEmail?.trim(),
      productId: input.product.id,
      productName: input.product.name,
      productImage: input.product.imageUrl,
      packageLabel: input.pkg.label,
      originalPrice,
      price: finalPrice,
      currency: input.currency,
      amountBdt,
      paymentMethod: method,
      paymentStatus: 'Pending',
      transactionId: trxKey,
      senderNumber: cleanSender || undefined,
      discountPercent: input.discountPercent,
      diamondsEarned: 0,
      status: 'Pending',
      note: cleanNote || undefined,
      idempotencyKey: orderId,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    },
  };
}

/**
 * Admin-only manual wallet adjustment (credit or debit).
 * Ideal when a user sent money externally or a deposit did not appear automatically.
 * Updates balance, appends an immutable walletTransactions ledger entry, and notifies the user.
 */
export async function adjustUserWalletAtomic(params: {
  targetUid: string;
  mode: 'credit' | 'debit';
  amount: number;
  reason?: string;
  referenceTrxId?: string;
  adminEmail: string;
}): Promise<{ newBalance: number; signedAmount: number; userEmail?: string; userName?: string }> {
  const safeUid = params.targetUid.replace(/[^a-zA-Z0-9_-]/g, '');
  const absAmount = roundMoney(params.amount);
  if (!Number.isFinite(absAmount) || absAmount <= 0) {
    throw new Error('Enter a valid amount greater than ৳0.');
  }
  if (absAmount > 1000000) {
    throw new Error('Maximum single adjustment is ৳1,000,000.');
  }

  const adjId = makePaymentId('adj');
  const userRef = doc(db, 'users', safeUid);
  const wtxId = `wtx_${adjId}`.slice(0, 128);
  const wtxRef = doc(db, 'walletTransactions', wtxId);
  const notifId = `notif_${adjId}`.slice(0, 128);
  const notifRef = doc(db, 'notifications', notifId);
  const signedAmount = params.mode === 'debit' ? -absAmount : absAmount;
  const cleanReason = (params.reason || '').trim().slice(0, 160);
  const cleanRef = normalizeTrxId(params.referenceTrxId || '');

  const description = (
    params.mode === 'credit'
      ? `Admin wallet top-up${cleanRef ? ` (Ref: ${cleanRef})` : ''}${cleanReason ? ` — ${cleanReason}` : ''}`
      : `Admin wallet deduction${cleanRef ? ` (Ref: ${cleanRef})` : ''}${cleanReason ? ` — ${cleanReason}` : ''}`
  ).slice(0, 240);

  try {
    return await runTransaction(db, async (tx) => {
      const userSnap = await tx.get(userRef);
      if (!userSnap.exists()) throw new Error('USER_NOT_FOUND');
      const userData = userSnap.data() as UserProfile;
      const currentBalance = roundMoney(Number(userData.walletBalance) || 0);
      const newBalance = roundMoney(currentBalance + signedAmount);
      if (newBalance < 0) {
        throw new Error('INSUFFICIENT_USER_BALANCE');
      }

      tx.update(userRef, {
        walletBalance: newBalance,
        updatedAt: serverTimestamp(),
      });

      const wtxPayload: Record<string, unknown> = {
        id: wtxId,
        userId: safeUid,
        type: 'adjustment',
        method: 'Admin',
        amount: signedAmount,
        currency: 'BDT',
        balanceAfter: newBalance,
        description,
        referenceId: adjId,
        createdAt: serverTimestamp(),
      };
      if (cleanRef) wtxPayload.transactionId = cleanRef;
      tx.set(wtxRef, wtxPayload);

      tx.set(notifRef, {
        id: notifId,
        userId: safeUid,
        title: params.mode === 'credit' ? 'Wallet Balance Added' : 'Wallet Balance Updated',
        message: (
          params.mode === 'credit'
            ? `Admin added ৳${absAmount.toFixed(2)} to your wallet.${cleanReason ? ` Note: ${cleanReason}` : ''} New balance: ৳${newBalance.toFixed(2)}.`
            : `Admin deducted ৳${absAmount.toFixed(2)} from your wallet.${cleanReason ? ` Note: ${cleanReason}` : ''} New balance: ৳${newBalance.toFixed(2)}.`
        ).slice(0, 400),
        type: 'payment',
        read: false,
        createdAt: serverTimestamp(),
      });

      return {
        newBalance,
        signedAmount,
        userEmail: userData.email,
        userName: userData.fullName,
      };
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes('USER_NOT_FOUND')) throw new Error('User account not found.');
    if (msg.includes('INSUFFICIENT_USER_BALANCE')) {
      throw new Error("Cannot deduct more than the user's current wallet balance.");
    }
    throw new Error(getFriendlyErrorMessage(err));
  }
}
