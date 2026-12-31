import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  DEFAULT_SETTINGS,
  DEMO_NOTIFICATIONS,
  DEMO_ORDERS,
  DEMO_TICKETS,
  SEED_BANNERS,
  SEED_CATEGORIES,
  SEED_PRODUCTS,
  SEED_TUTORIALS,
} from '../assets/seedData';
import { db, isFirebaseConfigured } from '../firebase/config';
import { getFriendlyErrorMessage, handleFirestoreError, OperationType } from '../firebase/errors';
import {
  adjustUserWalletAtomic,
  approvePaymentRequestAtomic,
  fetchAllPaymentRequests,
  fetchUserPayments,
  getPaymentAdapter,
  placeProductOrderAtomic,
  rejectPaymentRequestAtomic,
} from '../services/paymentService';
import type {
  AdminAuditLog,
  Banner,
  Category,
  NotificationItem,
  Order,
  OrderStatus,
  PaymentMethod,
  PaymentRequest,
  Product,
  ProductPackage,
  SiteSettings,
  SupportRequest,
  Tutorial,
  UserProfile,
  WalletTransaction,
} from '../types';
import { useAuth } from './useAuth';

const STORAGE_KEYS = {
  products: 'ac-demo-products',
  categories: 'ac-demo-categories',
  banners: 'ac-demo-banners',
  tutorials: 'ac-demo-tutorials',
  settings: 'ac-demo-settings',
  orders: 'ac-demo-orders',
  notifications: 'ac-demo-notifications',
  tickets: 'ac-demo-tickets',
  audit: 'ac-demo-audit',
};

function loadLocal<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function saveLocal<T>(key: string, value: T) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore quota errors
  }
}

function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

function stripLegacyAnnouncement(text?: string): string {
  const val = (text || '').trim();
  if (/earn\s+\d+\s+diamonds/i.test(val)) return '';
  return val;
}

function clampDiscount(value: unknown): number {
  const num = Number(value);
  if (!Number.isFinite(num)) return 0;
  return Math.min(90, Math.max(0, Math.round(num * 100) / 100));
}

function throwFriendlyFirestoreError(err: unknown, op: OperationType, path: string): never {
  try {
    handleFirestoreError(err, op, path);
  } catch (wrapped) {
    throw new Error(getFriendlyErrorMessage(wrapped));
  }
}

function buildCleanProductPayload(product: Product): Product {
  const id = (product.id || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128) || makeId('prod');
  const clean: Product = {
    id,
    name: (product.name || 'Untitled Product').trim().slice(0, 80) || 'Untitled Product',
    category: (product.category || 'General').trim().slice(0, 48) || 'General',
    description: (product.description || '').trim().slice(0, 1200),
    imageUrl: (product.imageUrl || '').trim().slice(0, 350000),
    imageStyle: product.imageStyle === 'wide' ? 'wide' : 'square',
    currency: product.currency === 'BDT' ? 'BDT' : 'USD',
    badgeTone:
      product.badgeTone && ['amber', 'purple', 'red', 'blue'].includes(product.badgeTone)
        ? product.badgeTone
        : 'amber',
    discountPercent: Math.min(95, Math.max(0, Number(product.discountPercent) || 0)),
    availability:
      product.availability && ['In Stock', 'Limited', 'Out of Stock'].includes(product.availability)
        ? product.availability
        : 'In Stock',
    deliveryInfo: (product.deliveryInfo || 'Instant digital delivery').trim().slice(0, 160),
    isPopular: Boolean(product.isPopular),
    isRecent: Boolean(product.isRecent),
    packages: (product.packages || []).slice(0, 20).map((pkg, idx) => {
      const discountedPrice = Math.max(0, Number(pkg.discountedPrice) || 0);
      const originalPrice = Math.max(discountedPrice, Number(pkg.originalPrice) || discountedPrice);
      const discountPercent =
        originalPrice > discountedPrice && originalPrice > 0
          ? Math.min(95, Math.round(((originalPrice - discountedPrice) / originalPrice) * 100))
          : 0;
      return {
        id: (pkg.id || `pkg-${idx + 1}`).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 32) || `pkg-${idx + 1}`,
        label: (pkg.label || `Plan ${idx + 1}`).trim().slice(0, 32),
        durationHours: Math.max(1, Number(pkg.durationHours) || 24),
        originalPrice,
        discountedPrice,
        discountPercent,
      };
    }),
  };
  const badge = (product.badgeLabel || '').trim().slice(0, 24);
  if (badge) {
    clean.badgeLabel = badge;
  }
  return clean;
}

function buildCleanCategoryPayload(cat: Category): Category {
  const id = (cat.id || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128) || makeId('cat');
  const name = (cat.name || '').trim().slice(0, 48) || 'Category';
  return {
    id,
    name,
    slug: ((cat.slug || name).trim().slice(0, 48)) || name,
    sortOrder: Number.isFinite(Number(cat.sortOrder)) ? Number(cat.sortOrder) : 1,
    active: Boolean(cat.active),
  };
}

function buildCleanBannerPayload(banner: Banner): Banner {
  const id = (banner.id || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128) || makeId('ban');
  return {
    id,
    title: (banner.title || 'Banner').trim().slice(0, 80) || 'Banner',
    subtitle: (banner.subtitle || '').trim().slice(0, 140),
    imageUrl: (banner.imageUrl || '').trim().slice(0, 350000),
    ctaText: (banner.ctaText || '').trim().slice(0, 32),
    ctaLink: (banner.ctaLink || '').trim().slice(0, 200),
    sortOrder: Number.isFinite(Number(banner.sortOrder)) ? Number(banner.sortOrder) : 1,
    active: Boolean(banner.active),
  };
}

function buildCleanTutorialPayload(tut: Tutorial): Tutorial {
  const id = (tut.id || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128) || makeId('tut');
  return {
    id,
    title: (tut.title || 'Tutorial').trim().slice(0, 100) || 'Tutorial',
    category: (tut.category || 'Getting Started').trim().slice(0, 48) || 'Getting Started',
    description: (tut.description || '').trim().slice(0, 800),
    thumbnailUrl: (tut.thumbnailUrl || '').trim().slice(0, 350000),
    videoUrl: (tut.videoUrl || '').trim().slice(0, 500),
    duration: (tut.duration || '').trim().slice(0, 20),
    steps: (tut.steps || [])
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 20),
  };
}

function buildCleanSettingsPayload(input: SiteSettings): SiteSettings {
  return {
    siteName: (input.siteName || 'ADMIN CHEATS').trim().slice(0, 60) || 'ADMIN CHEATS',
    tagline: (input.tagline || '').trim().slice(0, 140),
    domainLabel: (input.domainLabel || '').trim().slice(0, 100),
    logoUrl: (input.logoUrl || '').trim().slice(0, 350000),
    accentColor: (input.accentColor || '#e11d2e').trim().slice(0, 32),
    announcement: stripLegacyAnnouncement(input.announcement).slice(0, 400),
    footerDescription: (input.footerDescription || '').trim().slice(0, 500),
    copyrightText: (input.copyrightText || '').trim().slice(0, 160),
    searchPlaceholder: (input.searchPlaceholder || '').trim().slice(0, 140),
    footerExploreTitle: (input.footerExploreTitle || '').trim().slice(0, 60),
    footerAccountTitle: (input.footerAccountTitle || '').trim().slice(0, 60),
    footerBrowseLabel: (input.footerBrowseLabel || '').trim().slice(0, 60),
    footerTutorialsLabel: (input.footerTutorialsLabel || '').trim().slice(0, 60),
    footerAccountLabel: (input.footerAccountLabel || '').trim().slice(0, 60),
    footerOrdersLabel: (input.footerOrdersLabel || '').trim().slice(0, 60),
    footerSupportLabel: (input.footerSupportLabel || '').trim().slice(0, 60),
    globalDiscountPercent: clampDiscount(input.globalDiscountPercent),
    earnDiamondsPerDollar: 0,
    redeemRateDiamonds: 1,
    redeemValueUsd: 0,
    whatsappUrl: (input.whatsappUrl || '').trim().slice(0, 300),
    whatsappSub: (input.whatsappSub || '').trim().slice(0, 80),
    telegramUrl: (input.telegramUrl || '').trim().slice(0, 300),
    telegramSub: (input.telegramSub || '').trim().slice(0, 80),
    discordUrl: (input.discordUrl || '').trim().slice(0, 300),
    discordSub: (input.discordSub || '').trim().slice(0, 80),
    instagramUrl: (input.instagramUrl || '').trim().slice(0, 300),
    instagramSub: (input.instagramSub || '').trim().slice(0, 80),
    youtubeUrl: (input.youtubeUrl || '').trim().slice(0, 300),
    youtubeSub: (input.youtubeSub || '').trim().slice(0, 80),
    facebookUrl: (input.facebookUrl || '').trim().slice(0, 300),
    supportEmail: (input.supportEmail || '').trim().slice(0, 120),
    emailSub: (input.emailSub || '').trim().slice(0, 80),
    supportWhatsappUrl: (input.supportWhatsappUrl || '').trim().slice(0, 300),
    supportTelegramUrl: (input.supportTelegramUrl || '').trim().slice(0, 300),
    supportDiscordUrl: (input.supportDiscordUrl || '').trim().slice(0, 300),
    bkashNumber: (input.bkashNumber || '').trim().slice(0, 32),
    bkashAccountType: (input.bkashAccountType || 'Personal (Send Money)').trim().slice(0, 40),
    nagadNumber: (input.nagadNumber || '').trim().slice(0, 32),
    nagadAccountType: (input.nagadAccountType || 'Personal (Send Money)').trim().slice(0, 40),
    paymentInstructions: (input.paymentInstructions || '').trim().slice(0, 600),
    minAddMoneyAmount: Math.min(100000, Math.max(1, Math.round(Number(input.minAddMoneyAmount) || 10))),
    usdToBdtRate: Math.min(1000, Math.max(1, Math.round((Number(input.usdToBdtRate) || 120) * 100) / 100)),
  };
}

interface PlaceOrderResult {
  order: Order;
  isDuplicate: boolean;
}

interface MarketplaceContextValue {
  products: Product[];
  categories: Category[];
  banners: Banner[];
  tutorials: Tutorial[];
  settings: SiteSettings;
  orders: Order[];
  allOrders: Order[];
  allUsers: UserProfile[];
  notifications: NotificationItem[];
  tickets: SupportRequest[];
  paymentRequests: PaymentRequest[];
  allPaymentRequests: PaymentRequest[];
  walletTxs: WalletTransaction[];
  auditLogs: AdminAuditLog[];
  loading: boolean;
  unreadNotificationsCount: number;
  selectedCategory: string;
  setSelectedCategory: (cat: string) => void;
  placeOrder: (product: Product, pkg: ProductPackage, idempotencyKey: string, note?: string) => Promise<PlaceOrderResult>;
  placePaidOrder: (payload: {
    product: Product;
    pkg: ProductPackage;
    finalPrice: number;
    originalPrice: number;
    discountPercent: number;
    amountBdt: number;
    paymentMethod: 'Wallet' | 'bKash' | 'Nagad';
    transactionId?: string;
    senderNumber?: string;
    note?: string;
    idempotencyKey: string;
  }) => Promise<PlaceOrderResult>;
  cancelOrder: (orderId: string) => Promise<void>;
  submitAddMoneyRequest: (payload: {
    method: PaymentMethod;
    amount: number;
    senderNumber?: string;
    transactionId: string;
  }) => Promise<PaymentRequest>;
  refreshPayments: () => Promise<void>;
  markNotificationRead: (id: string) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
  submitSupportTicket: (subject: string, message: string) => Promise<SupportRequest>;
  // Admin actions
  approvePaymentRequest: (requestId: string, adminNote?: string) => Promise<void>;
  rejectPaymentRequest: (requestId: string, adminNote?: string) => Promise<void>;
  adjustUserWallet: (params: {
    targetUid: string;
    mode: 'credit' | 'debit';
    amount: number;
    reason?: string;
    referenceTrxId?: string;
  }) => Promise<number>;
  upsertProduct: (product: Product) => Promise<void>;
  deleteProduct: (id: string) => Promise<void>;
  deleteAllProducts: () => Promise<void>;
  upsertCategory: (cat: Category) => Promise<void>;
  deleteCategory: (id: string) => Promise<void>;
  upsertBanner: (banner: Banner) => Promise<void>;
  deleteBanner: (id: string) => Promise<void>;
  upsertTutorial: (tut: Tutorial) => Promise<void>;
  deleteTutorial: (id: string) => Promise<void>;
  updateOrderStatus: (
    orderId: string,
    status: OrderStatus,
    deliveryCode?: string,
    note?: string,
    paymentStatus?: Order['paymentStatus']
  ) => Promise<void>;
  updateSettings: (next: SiteSettings) => Promise<void>;
  publishAnnouncement: (title: string, message: string) => Promise<void>;
  toggleUserSuspended: (uid: string, next: boolean) => Promise<void>;
  setUserDiscount: (uid: string, discountPercent: number) => Promise<void>;
  replySupportTicket: (ticketId: string, status: 'Open' | 'In Progress' | 'Resolved', reply: string) => Promise<void>;
  refreshAdminData: () => Promise<void>;
}

const MarketplaceContext = createContext<MarketplaceContextValue | null>(null);

export function MarketplaceProvider({ children }: { children: React.ReactNode }) {
  const { profile, authReady, isDemoMode, isAdmin, firebaseUser } = useAuth();

  const [products, setProducts] = useState<Product[]>(() =>
    isDemoMode ? loadLocal(STORAGE_KEYS.products, SEED_PRODUCTS) : []
  );
  const [categories, setCategories] = useState<Category[]>(() => loadLocal(STORAGE_KEYS.categories, SEED_CATEGORIES));
  const [banners, setBanners] = useState<Banner[]>(() => loadLocal(STORAGE_KEYS.banners, SEED_BANNERS));
  const [tutorials, setTutorials] = useState<Tutorial[]>(() => loadLocal(STORAGE_KEYS.tutorials, SEED_TUTORIALS));
  const [settings, setSettings] = useState<SiteSettings>(() => {
    const loaded = loadLocal(STORAGE_KEYS.settings, DEFAULT_SETTINGS);
    return {
      ...DEFAULT_SETTINGS,
      ...loaded,
      announcement: stripLegacyAnnouncement(loaded.announcement),
    };
  });
  const [orders, setOrders] = useState<Order[]>(() => loadLocal(STORAGE_KEYS.orders, DEMO_ORDERS));
  const [allOrders, setAllOrders] = useState<Order[]>(() => loadLocal(STORAGE_KEYS.orders, DEMO_ORDERS));
  const [allUsers, setAllUsers] = useState<UserProfile[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>(() => loadLocal(STORAGE_KEYS.notifications, DEMO_NOTIFICATIONS));
  const [tickets, setTickets] = useState<SupportRequest[]>(() => loadLocal(STORAGE_KEYS.tickets, DEMO_TICKETS));
  const [paymentRequests, setPaymentRequests] = useState<PaymentRequest[]>([]);
  const [allPaymentRequests, setAllPaymentRequests] = useState<PaymentRequest[]>([]);
  const [walletTxs, setWalletTxs] = useState<WalletTransaction[]>([]);
  const [auditLogs, setAuditLogs] = useState<AdminAuditLog[]>(() => loadLocal(STORAGE_KEYS.audit, []));
  const [loading, setLoading] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<string>('All Products');

  // Persist demo arrays locally when modified
  useEffect(() => {
    if (isDemoMode) {
      saveLocal(STORAGE_KEYS.products, products);
      saveLocal(STORAGE_KEYS.categories, categories);
      saveLocal(STORAGE_KEYS.banners, banners);
      saveLocal(STORAGE_KEYS.tutorials, tutorials);
      saveLocal(STORAGE_KEYS.settings, settings);
      saveLocal(STORAGE_KEYS.orders, orders);
      saveLocal(STORAGE_KEYS.notifications, notifications);
      saveLocal(STORAGE_KEYS.tickets, tickets);
      saveLocal(STORAGE_KEYS.audit, auditLogs);
    }
  }, [isDemoMode, products, categories, banners, tutorials, settings, orders, notifications, tickets, auditLogs]);

  // Load public Firestore catalog (bounded one-time reads)
  useEffect(() => {
    if (!isFirebaseConfigured || isDemoMode) return;
    let active = true;
    const loadCatalog = async () => {
      try {
        const [prodSnap, catSnap, banSnap, tutSnap, setSnap] = await Promise.all([
          getDocs(query(collection(db, 'products'), limit(50))),
          getDocs(query(collection(db, 'categories'), orderBy('sortOrder'), limit(30))),
          getDocs(query(collection(db, 'banners'), orderBy('sortOrder'), limit(15))),
          getDocs(query(collection(db, 'tutorials'), limit(30))),
          getDocs(query(collection(db, 'settings'), limit(5))),
        ]);
        if (!active) return;
        // Always mirror Firestore products (even if empty) so deleted demo items never reappear
        setProducts(prodSnap.docs.map((d) => d.data() as Product));
        if (!catSnap.empty) setCategories(catSnap.docs.map((d) => d.data() as Category));
        if (!banSnap.empty) setBanners(banSnap.docs.map((d) => d.data() as Banner));
        if (!tutSnap.empty) setTutorials(tutSnap.docs.map((d) => d.data() as Tutorial));
        if (!setSnap.empty) {
          const remote = setSnap.docs[0].data() as Partial<SiteSettings>;
          setSettings({
            ...DEFAULT_SETTINGS,
            ...remote,
            logoUrl: remote.logoUrl?.trim() ? remote.logoUrl : DEFAULT_SETTINGS.logoUrl,
            announcement: stripLegacyAnnouncement(remote.announcement),
          });
        }
      } catch {
        // Keep clean defaults while offline
      }
    };
    loadCatalog();
    return () => {
      active = false;
    };
  }, [isDemoMode]);

  // Load authenticated user's private records
  useEffect(() => {
    if (!authReady || isDemoMode || !firebaseUser) {
      if (!isDemoMode && !firebaseUser) {
        setOrders([]);
        setNotifications(DEMO_NOTIFICATIONS.filter((n) => n.userId === 'all'));
        setTickets([]);
        setPaymentRequests([]);
        setWalletTxs([]);
        setAllPaymentRequests([]);
      }
      return;
    }
    let active = true;
    const loadPrivate = async () => {
      setLoading(true);
      try {
        const [ordSnap, notifSnap, tktSnap, payData] = await Promise.all([
          getDocs(query(collection(db, 'orders'), where('userId', '==', firebaseUser.uid), limit(50))),
          getDocs(query(collection(db, 'notifications'), where('userId', 'in', [firebaseUser.uid, 'all']), limit(30))),
          getDocs(query(collection(db, 'supportRequests'), where('userId', '==', firebaseUser.uid), limit(30))),
          fetchUserPayments(firebaseUser.uid).catch(() => ({ requests: [] as PaymentRequest[], transactions: [] as WalletTransaction[] })),
        ]);
        if (!active) return;
        setOrders(ordSnap.docs.map((d) => d.data() as Order));
        setNotifications(notifSnap.docs.map((d) => d.data() as NotificationItem));
        setTickets(tktSnap.docs.map((d) => d.data() as SupportRequest));
        setPaymentRequests(payData.requests);
        setWalletTxs(payData.transactions);
      } catch {
        // Keep clean empty arrays on transient errors without faking data
      } finally {
        if (active) setLoading(false);
      }
    };
    loadPrivate();
    return () => {
      active = false;
    };
  }, [authReady, isDemoMode, firebaseUser]);

  const refreshPayments = async () => {
    if (!firebaseUser || isDemoMode) return;
    const { requests, transactions } = await fetchUserPayments(firebaseUser.uid);
    setPaymentRequests(requests);
    setWalletTxs(transactions);
    if (isAdmin) {
      const allReqs = await fetchAllPaymentRequests();
      setAllPaymentRequests(allReqs);
    }
  };

  const refreshAdminData = async () => {
    if (isDemoMode) {
      setAllOrders(orders);
      return;
    }
    if (!isAdmin || !firebaseUser) return;
    try {
      const [prodSnap, catSnap, banSnap, tutSnap, setSnap, uSnap, oSnap, tSnap, aSnap, pReqs] = await Promise.all([
        getDocs(query(collection(db, 'products'), limit(100))),
        getDocs(query(collection(db, 'categories'), orderBy('sortOrder'), limit(50))),
        getDocs(query(collection(db, 'banners'), orderBy('sortOrder'), limit(25))),
        getDocs(query(collection(db, 'tutorials'), limit(50))),
        getDocs(query(collection(db, 'settings'), limit(5))),
        getDocs(query(collection(db, 'users'), limit(100))),
        getDocs(query(collection(db, 'orders'), limit(100))),
        getDocs(query(collection(db, 'supportRequests'), limit(50))),
        getDocs(query(collection(db, 'adminAuditLogs'), limit(50))),
        fetchAllPaymentRequests(),
      ]);
      setProducts(prodSnap.docs.map((d) => d.data() as Product));
      if (!catSnap.empty) setCategories(catSnap.docs.map((d) => d.data() as Category));
      if (!banSnap.empty) setBanners(banSnap.docs.map((d) => d.data() as Banner));
      if (!tutSnap.empty) setTutorials(tutSnap.docs.map((d) => d.data() as Tutorial));
      if (!setSnap.empty) {
        const remote = setSnap.docs[0].data() as Partial<SiteSettings>;
        setSettings({
          ...DEFAULT_SETTINGS,
          ...remote,
          logoUrl: remote.logoUrl?.trim() ? remote.logoUrl : DEFAULT_SETTINGS.logoUrl,
          announcement: stripLegacyAnnouncement(remote.announcement),
        });
      }
      setAllUsers(uSnap.docs.map((d) => d.data() as UserProfile));
      setAllOrders(oSnap.docs.map((d) => d.data() as Order));
      setTickets(tSnap.docs.map((d) => d.data() as SupportRequest));
      setAuditLogs(aSnap.docs.map((d) => d.data() as AdminAuditLog));
      setAllPaymentRequests(pReqs);
    } catch (err) {
      throwFriendlyFirestoreError(err, OperationType.LIST, 'admin-dashboard');
    }
  };

  useEffect(() => {
    if (isAdmin && !isDemoMode && firebaseUser) {
      refreshAdminData().catch(() => {});
    }
  }, [isAdmin, isDemoMode, firebaseUser]);

  const logAudit = async (action: string, target: string) => {
    const entry: AdminAuditLog = {
      id: makeId('log'),
      actorUid: profile?.uid || 'unknown',
      actorEmail: profile?.email || '',
      action: action.slice(0, 100),
      target: target.slice(0, 200),
      createdAt: isDemoMode ? Date.now() : serverTimestamp(),
    };
    if (isDemoMode) {
      setAuditLogs((prev) => [{ ...entry, createdAt: Date.now() }, ...prev]);
      return;
    }
    try {
      await setDoc(doc(db, 'adminAuditLogs', entry.id), entry);
      setAuditLogs((prev) => [{ ...entry, createdAt: Date.now() }, ...prev]);
    } catch {
      // non-fatal audit log write
    }
  };

  const placeOrder = async (
    product: Product,
    pkg: ProductPackage,
    idempotencyKey: string,
    note = ''
  ): Promise<PlaceOrderResult> => {
    if (!profile) throw new Error('Please sign in to place an order.');
    const safeKey = idempotencyKey.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128);
    const existing = orders.find((o) => o.idempotencyKey === safeKey);
    if (existing) return { order: existing, isDuplicate: true };

    const orderCode = `AC-${Date.now().toString(36).toUpperCase().slice(-5)}${Math.random().toString(36).toUpperCase().slice(2, 5)}`;

    const order: Order = {
      id: safeKey,
      orderCode,
      userId: profile.uid,
      userEmail: profile.email,
      productId: product.id,
      productName: product.name,
      productImage: product.imageUrl,
      packageLabel: pkg.label,
      originalPrice: pkg.originalPrice,
      price: pkg.discountedPrice,
      discountPercent: pkg.discountPercent,
      diamondsEarned: 0,
      status: 'Pending',
      note: note.trim().slice(0, 500),
      idempotencyKey: safeKey,
      createdAt: isDemoMode ? Date.now() : serverTimestamp(),
      updatedAt: isDemoMode ? Date.now() : serverTimestamp(),
    };

    if (isDemoMode) {
      const localOrder: Order = { ...order, createdAt: Date.now(), updatedAt: Date.now() };
      setOrders((prev) => [localOrder, ...prev]);
      setAllOrders((prev) => [localOrder, ...prev]);
      setNotifications((prev) => [
        {
          id: makeId('notif'),
          userId: profile.uid,
          title: 'Order Placed',
          message: `Order ${orderCode} for ${product.name} (${pkg.label}) is now Pending.`,
          type: 'order',
          read: false,
          createdAt: Date.now(),
        },
        ...prev,
      ]);
      return { order: localOrder, isDuplicate: false };
    }

    try {
      await setDoc(doc(db, 'orders', safeKey), order);
      const localOrder: Order = { ...order, createdAt: Date.now(), updatedAt: Date.now() };
      setOrders((prev) => [localOrder, ...prev]);
      return { order: localOrder, isDuplicate: false };
    } catch (err) {
      throwFriendlyFirestoreError(err, OperationType.CREATE, `orders/${safeKey}`);
    }
  };

  const cancelOrder = async (orderId: string) => {
    if (isDemoMode) {
      setOrders((prev) => prev.map((o) => (o.id === orderId && o.status === 'Pending' ? { ...o, status: 'Cancelled', updatedAt: Date.now() } : o)));
      setAllOrders((prev) => prev.map((o) => (o.id === orderId && o.status === 'Pending' ? { ...o, status: 'Cancelled', updatedAt: Date.now() } : o)));
      return;
    }
    try {
      await updateDoc(doc(db, 'orders', orderId), {
        status: 'Cancelled',
        updatedAt: serverTimestamp(),
      });
      setOrders((prev) => prev.map((o) => (o.id === orderId ? { ...o, status: 'Cancelled', updatedAt: Date.now() } : o)));
    } catch (err) {
      throwFriendlyFirestoreError(err, OperationType.UPDATE, `orders/${orderId}`);
    }
  };

  const markNotificationRead = async (id: string) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
    if (isDemoMode || !firebaseUser) return;
    const target = notifications.find((n) => n.id === id);
    if (target && target.userId === firebaseUser.uid) {
      try {
        await updateDoc(doc(db, 'notifications', id), { read: true });
      } catch {
        // ignore if already read
      }
    }
  };

  const markAllNotificationsRead = async () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    if (isDemoMode || !firebaseUser) return;
    await Promise.all(
      notifications
        .filter((n) => !n.read && n.userId === firebaseUser.uid)
        .map((n) => updateDoc(doc(db, 'notifications', n.id), { read: true }).catch(() => {}))
    );
  };

  const submitSupportTicket = async (subject: string, message: string): Promise<SupportRequest> => {
    if (!profile) throw new Error('Please sign in to submit a support request.');
    const ticket: SupportRequest = {
      id: makeId('tkt'),
      userId: profile.uid,
      supportId: profile.supportId,
      email: profile.email,
      subject: subject.trim().slice(0, 120),
      message: message.trim().slice(0, 2000),
      status: 'Open',
      createdAt: isDemoMode ? Date.now() : serverTimestamp(),
    };
    if (isDemoMode) {
      const local = { ...ticket, createdAt: Date.now() };
      setTickets((prev) => [local, ...prev]);
      return local;
    }
    try {
      await setDoc(doc(db, 'supportRequests', ticket.id), ticket);
      const local = { ...ticket, createdAt: Date.now() };
      setTickets((prev) => [local, ...prev]);
      return local;
    } catch (err) {
      throwFriendlyFirestoreError(err, OperationType.CREATE, `supportRequests/${ticket.id}`);
    }
  };

  // --- Admin Mutations (all use explicit allowlisted payloads matching firestore.rules) ---
  const upsertProduct = async (product: Product) => {
    const clean = buildCleanProductPayload(product);
    if (clean.packages.length === 0) {
      throw new Error('Add at least one package with a label and price.');
    }
    if (isDemoMode) {
      setProducts((prev) => {
        const exists = prev.some((p) => p.id === clean.id);
        return exists ? prev.map((p) => (p.id === clean.id ? clean : p)) : [clean, ...prev];
      });
      await logAudit('upsert_product', clean.name);
      return;
    }
    try {
      await setDoc(doc(db, 'products', clean.id), { ...clean, updatedAt: serverTimestamp() });
      setProducts((prev) => {
        const exists = prev.some((p) => p.id === clean.id);
        return exists ? prev.map((p) => (p.id === clean.id ? clean : p)) : [clean, ...prev];
      });
      await logAudit('upsert_product', clean.name);
    } catch (err) {
      throwFriendlyFirestoreError(err, OperationType.WRITE, `products/${clean.id}`);
    }
  };

  const deleteProduct = async (id: string) => {
    if (isDemoMode) {
      setProducts((prev) => prev.filter((p) => p.id !== id));
      await logAudit('delete_product', id);
      return;
    }
    try {
      await deleteDoc(doc(db, 'products', id));
      setProducts((prev) => prev.filter((p) => p.id !== id));
      await logAudit('delete_product', id);
    } catch (err) {
      throwFriendlyFirestoreError(err, OperationType.DELETE, `products/${id}`);
    }
  };

  const deleteAllProducts = async () => {
    if (isDemoMode) {
      setProducts([]);
      saveLocal(STORAGE_KEYS.products, []);
      await logAudit('delete_all_products', 'Cleared all products');
      return;
    }
    try {
      const snap = await getDocs(collection(db, 'products'));
      await Promise.all(snap.docs.map((d) => deleteDoc(d.ref)));
      setProducts([]);
      saveLocal(STORAGE_KEYS.products, []);
      await logAudit('delete_all_products', `Deleted ${snap.docs.length} products`);
    } catch (err) {
      throwFriendlyFirestoreError(err, OperationType.DELETE, 'products/*');
    }
  };

  const upsertCategory = async (cat: Category) => {
    const clean = buildCleanCategoryPayload(cat);
    if (isDemoMode) {
      setCategories((prev) => {
        const exists = prev.some((c) => c.id === clean.id);
        const next = exists ? prev.map((c) => (c.id === clean.id ? clean : c)) : [...prev, clean];
        return next.sort((a, b) => a.sortOrder - b.sortOrder);
      });
      await logAudit('upsert_category', clean.name);
      return;
    }
    try {
      await setDoc(doc(db, 'categories', clean.id), clean);
      setCategories((prev) => {
        const exists = prev.some((c) => c.id === clean.id);
        const next = exists ? prev.map((c) => (c.id === clean.id ? clean : c)) : [...prev, clean];
        return next.sort((a, b) => a.sortOrder - b.sortOrder);
      });
      await logAudit('upsert_category', clean.name);
    } catch (err) {
      throwFriendlyFirestoreError(err, OperationType.WRITE, `categories/${clean.id}`);
    }
  };

  const deleteCategory = async (id: string) => {
    if (isDemoMode) {
      setCategories((prev) => prev.filter((c) => c.id !== id));
      await logAudit('delete_category', id);
      return;
    }
    try {
      await deleteDoc(doc(db, 'categories', id));
      setCategories((prev) => prev.filter((c) => c.id !== id));
      await logAudit('delete_category', id);
    } catch (err) {
      throwFriendlyFirestoreError(err, OperationType.DELETE, `categories/${id}`);
    }
  };

  const upsertBanner = async (banner: Banner) => {
    const clean = buildCleanBannerPayload(banner);
    if (isDemoMode) {
      setBanners((prev) => {
        const exists = prev.some((b) => b.id === clean.id);
        return exists ? prev.map((b) => (b.id === clean.id ? clean : b)) : [...prev, clean];
      });
      await logAudit('upsert_banner', clean.title);
      return;
    }
    try {
      await setDoc(doc(db, 'banners', clean.id), clean);
      setBanners((prev) => {
        const exists = prev.some((b) => b.id === clean.id);
        return exists ? prev.map((b) => (b.id === clean.id ? clean : b)) : [...prev, clean];
      });
      await logAudit('upsert_banner', clean.title);
    } catch (err) {
      throwFriendlyFirestoreError(err, OperationType.WRITE, `banners/${clean.id}`);
    }
  };

  const deleteBanner = async (id: string) => {
    if (isDemoMode) {
      setBanners((prev) => prev.filter((b) => b.id !== id));
      await logAudit('delete_banner', id);
      return;
    }
    try {
      await deleteDoc(doc(db, 'banners', id));
      setBanners((prev) => prev.filter((b) => b.id !== id));
      await logAudit('delete_banner', id);
    } catch (err) {
      throwFriendlyFirestoreError(err, OperationType.DELETE, `banners/${id}`);
    }
  };

  const upsertTutorial = async (tut: Tutorial) => {
    const clean = buildCleanTutorialPayload(tut);
    if (isDemoMode) {
      setTutorials((prev) => {
        const exists = prev.some((t) => t.id === clean.id);
        return exists ? prev.map((t) => (t.id === clean.id ? clean : t)) : [clean, ...prev];
      });
      await logAudit('upsert_tutorial', clean.title);
      return;
    }
    try {
      await setDoc(doc(db, 'tutorials', clean.id), clean);
      setTutorials((prev) => {
        const exists = prev.some((t) => t.id === clean.id);
        return exists ? prev.map((t) => (t.id === clean.id ? clean : t)) : [clean, ...prev];
      });
      await logAudit('upsert_tutorial', clean.title);
    } catch (err) {
      throwFriendlyFirestoreError(err, OperationType.WRITE, `tutorials/${clean.id}`);
    }
  };

  const deleteTutorial = async (id: string) => {
    if (isDemoMode) {
      setTutorials((prev) => prev.filter((t) => t.id !== id));
      await logAudit('delete_tutorial', id);
      return;
    }
    try {
      await deleteDoc(doc(db, 'tutorials', id));
      setTutorials((prev) => prev.filter((t) => t.id !== id));
      await logAudit('delete_tutorial', id);
    } catch (err) {
      throwFriendlyFirestoreError(err, OperationType.DELETE, `tutorials/${id}`);
    }
  };

  const updateOrderStatus = async (
    orderId: string,
    status: OrderStatus,
    deliveryCode?: string,
    note?: string,
    paymentStatus?: Order['paymentStatus']
  ) => {
    if (isDemoMode) {
      const patch = (o: Order): Order =>
        o.id === orderId
          ? {
              ...o,
              status,
              deliveryCode: deliveryCode !== undefined ? deliveryCode : o.deliveryCode,
              note: note !== undefined ? note : o.note,
              paymentStatus: paymentStatus !== undefined ? paymentStatus : o.paymentStatus,
              updatedAt: Date.now(),
            }
          : o;
      setOrders((prev) => prev.map(patch));
      setAllOrders((prev) => prev.map(patch));
      await logAudit('update_order_status', `${orderId} -> ${status}`);
      return;
    }
    try {
      const updatePayload: Record<string, unknown> = {
        status,
        updatedAt: serverTimestamp(),
      };
      if (deliveryCode !== undefined) updatePayload.deliveryCode = deliveryCode.slice(0, 240);
      if (note !== undefined) updatePayload.note = note.slice(0, 500);
      if (paymentStatus !== undefined) updatePayload.paymentStatus = paymentStatus;
      await updateDoc(doc(db, 'orders', orderId), updatePayload);
      const applyPatch = (o: Order): Order =>
        o.id === orderId
          ? {
              ...o,
              status,
              deliveryCode: deliveryCode ?? o.deliveryCode,
              note: note ?? o.note,
              paymentStatus: paymentStatus ?? o.paymentStatus,
              updatedAt: Date.now(),
            }
          : o;
      setAllOrders((prev) => prev.map(applyPatch));
      setOrders((prev) => prev.map(applyPatch));
      await logAudit('update_order_status', `${orderId} -> ${status}${paymentStatus ? ` (${paymentStatus})` : ''}`);
    } catch (err) {
      throwFriendlyFirestoreError(err, OperationType.UPDATE, `orders/${orderId}`);
    }
  };

  const updateSettings = async (next: SiteSettings) => {
    const clean = buildCleanSettingsPayload(next);
    if (isDemoMode) {
      setSettings(clean);
      saveLocal(STORAGE_KEYS.settings, clean);
      await logAudit('update_settings', clean.siteName);
      return;
    }
    try {
      await setDoc(doc(db, 'settings', 'global'), { ...clean, updatedAt: serverTimestamp() });
      setSettings(clean);
      saveLocal(STORAGE_KEYS.settings, clean);
      await logAudit('update_settings', clean.siteName);
    } catch (err) {
      throwFriendlyFirestoreError(err, OperationType.WRITE, 'settings/global');
    }
  };

  const publishAnnouncement = async (title: string, message: string) => {
    const item: NotificationItem = {
      id: makeId('ann'),
      userId: 'all',
      title: title.trim().slice(0, 100),
      message: message.trim().slice(0, 400),
      type: 'announcement',
      read: false,
      createdAt: isDemoMode ? Date.now() : serverTimestamp(),
    };
    const bannerText = `${item.title}: ${item.message}`.slice(0, 400);
    if (isDemoMode) {
      setNotifications((prev) => [{ ...item, createdAt: Date.now() }, ...prev]);
      setSettings((prev) => ({ ...prev, announcement: bannerText }));
      await logAudit('publish_announcement', item.title);
      return;
    }
    try {
      await setDoc(doc(db, 'notifications', item.id), item);
      setNotifications((prev) => [{ ...item, createdAt: Date.now() }, ...prev]);
      const nextSettings = buildCleanSettingsPayload({ ...settings, announcement: bannerText });
      await setDoc(doc(db, 'settings', 'global'), { ...nextSettings, updatedAt: serverTimestamp() });
      setSettings(nextSettings);
      await logAudit('publish_announcement', item.title);
    } catch (err) {
      throwFriendlyFirestoreError(err, OperationType.CREATE, `notifications/${item.id}`);
    }
  };

  const toggleUserSuspended = async (uid: string, next: boolean) => {
    if (isDemoMode) {
      setAllUsers((prev) => prev.map((u) => (u.uid === uid ? { ...u, isSuspended: next } : u)));
      await logAudit(next ? 'suspend_user' : 'activate_user', uid);
      return;
    }
    try {
      await updateDoc(doc(db, 'users', uid), { isSuspended: next, updatedAt: serverTimestamp() });
      setAllUsers((prev) => prev.map((u) => (u.uid === uid ? { ...u, isSuspended: next } : u)));
      await logAudit(next ? 'suspend_user' : 'activate_user', uid);
    } catch (err) {
      throwFriendlyFirestoreError(err, OperationType.UPDATE, `users/${uid}`);
    }
  };

  const setUserDiscount = async (uid: string, discountPercent: number) => {
    const clamped = clampDiscount(discountPercent);
    if (isDemoMode) {
      setAllUsers((prev) => prev.map((u) => (u.uid === uid ? { ...u, discountPercent: clamped } : u)));
      await logAudit('set_user_discount', `${uid} -> ${clamped}%`);
      return;
    }
    try {
      await updateDoc(doc(db, 'users', uid), { discountPercent: clamped, updatedAt: serverTimestamp() });
      setAllUsers((prev) => prev.map((u) => (u.uid === uid ? { ...u, discountPercent: clamped } : u)));
      await logAudit('set_user_discount', `${uid} -> ${clamped}%`);
    } catch (err) {
      throwFriendlyFirestoreError(err, OperationType.UPDATE, `users/${uid}`);
    }
  };

  const replySupportTicket = async (
    ticketId: string,
    status: 'Open' | 'In Progress' | 'Resolved',
    reply: string
  ) => {
    if (isDemoMode) {
      setTickets((prev) => prev.map((t) => (t.id === ticketId ? { ...t, status, adminReply: reply } : t)));
      await logAudit('reply_ticket', `${ticketId} -> ${status}`);
      return;
    }
    try {
      await updateDoc(doc(db, 'supportRequests', ticketId), {
        status,
        adminReply: reply.slice(0, 1000),
      });
      setTickets((prev) => prev.map((t) => (t.id === ticketId ? { ...t, status, adminReply: reply } : t)));
      await logAudit('reply_ticket', `${ticketId} -> ${status}`);
    } catch (err) {
      throwFriendlyFirestoreError(err, OperationType.UPDATE, `supportRequests/${ticketId}`);
    }
  };

  const submitAddMoneyRequest = async (payload: {
    method: PaymentMethod;
    amount: number;
    senderNumber?: string;
    transactionId: string;
  }): Promise<PaymentRequest> => {
    if (!firebaseUser || !profile) {
      throw new Error('Please sign in first to submit an Add Money request.');
    }
    const adapter = getPaymentAdapter('manual');
    const { request } = await adapter.submit({
      uid: firebaseUser.uid,
      userEmail: profile.email,
      userName: profile.fullName,
      supportId: profile.supportId,
      method: payload.method,
      amount: payload.amount,
      minAmount: settings.minAddMoneyAmount || 10,
      senderNumber: payload.senderNumber,
      transactionId: payload.transactionId,
    });
    setPaymentRequests((prev) => [request, ...prev]);
    if (isAdmin) {
      setAllPaymentRequests((prev) => [request, ...prev]);
    }
    return request;
  };

  const approvePaymentRequest = async (requestId: string, adminNote = '') => {
    if (!isAdmin || !firebaseUser) {
      throw new Error('Only authorized admins can approve payment requests.');
    }
    const result = await approvePaymentRequestAtomic(
      requestId,
      firebaseUser.email || profile?.email || 'admin',
      adminNote
    );
    const now = Date.now();
    setAllPaymentRequests((prev) =>
      prev.map((r) =>
        r.id === requestId
          ? {
              ...r,
              status: 'Approved',
              adminNote: adminNote.trim() || r.adminNote,
              reviewedBy: firebaseUser.email || profile?.email || 'admin',
              reviewedAt: now,
              updatedAt: now,
            }
          : r
      )
    );
    setPaymentRequests((prev) =>
      prev.map((r) =>
        r.id === requestId
          ? {
              ...r,
              status: 'Approved',
              adminNote: adminNote.trim() || r.adminNote,
              reviewedBy: firebaseUser.email || profile?.email || 'admin',
              reviewedAt: now,
              updatedAt: now,
            }
          : r
      )
    );
    setAllUsers((prev) =>
      prev.map((u) => (u.uid === result.userId ? { ...u, walletBalance: result.newBalance } : u))
    );
    if (result.userId === firebaseUser.uid) {
      fetchUserPayments(firebaseUser.uid)
        .then(({ transactions }) => setWalletTxs(transactions))
        .catch(() => {});
    }
    await logAudit(
      'approve_payment',
      `${requestId} (+৳${result.amount.toFixed(2)} ${result.method} ${result.transactionId})`
    );
  };

  const rejectPaymentRequest = async (requestId: string, adminNote = '') => {
    if (!isAdmin || !firebaseUser) {
      throw new Error('Only authorized admins can reject payment requests.');
    }
    const result = await rejectPaymentRequestAtomic(
      requestId,
      firebaseUser.email || profile?.email || 'admin',
      adminNote
    );
    const now = Date.now();
    setAllPaymentRequests((prev) =>
      prev.map((r) =>
        r.id === requestId
          ? {
              ...r,
              status: 'Rejected',
              adminNote: adminNote.trim() || r.adminNote,
              reviewedBy: firebaseUser.email || profile?.email || 'admin',
              reviewedAt: now,
              updatedAt: now,
            }
          : r
      )
    );
    setPaymentRequests((prev) =>
      prev.map((r) =>
        r.id === requestId
          ? {
              ...r,
              status: 'Rejected',
              adminNote: adminNote.trim() || r.adminNote,
              reviewedBy: firebaseUser.email || profile?.email || 'admin',
              reviewedAt: now,
              updatedAt: now,
            }
          : r
      )
    );
    await logAudit(
      'reject_payment',
      `${requestId} (৳${result.amount.toFixed(2)} ${result.method} ${result.transactionId})`
    );
  };

  const placePaidOrder = async (payload: {
    product: Product;
    pkg: ProductPackage;
    finalPrice: number;
    originalPrice: number;
    discountPercent: number;
    amountBdt: number;
    paymentMethod: 'Wallet' | 'bKash' | 'Nagad';
    transactionId?: string;
    senderNumber?: string;
    note?: string;
    idempotencyKey: string;
  }): Promise<PlaceOrderResult> => {
    if (!firebaseUser || !profile) {
      throw new Error('Please sign in first to place an order.');
    }
    const existing = orders.find((o) => o.idempotencyKey === payload.idempotencyKey);
    if (existing) return { order: existing, isDuplicate: true };

    const { order } = await placeProductOrderAtomic({
      uid: firebaseUser.uid,
      userEmail: profile.email,
      product: payload.product,
      pkg: payload.pkg,
      finalPrice: payload.finalPrice,
      originalPrice: payload.originalPrice,
      discountPercent: payload.discountPercent,
      currency: payload.product.currency || 'USD',
      amountBdt: payload.amountBdt,
      paymentMethod: payload.paymentMethod,
      transactionId: payload.transactionId,
      senderNumber: payload.senderNumber,
      note: payload.note,
      idempotencyKey: payload.idempotencyKey,
    });

    setOrders((prev) => (prev.some((o) => o.id === order.id) ? prev : [order, ...prev]));
    if (isAdmin) {
      setAllOrders((prev) => (prev.some((o) => o.id === order.id) ? prev : [order, ...prev]));
    }
    if (payload.paymentMethod === 'Wallet') {
      fetchUserPayments(firebaseUser.uid)
        .then(({ transactions }) => setWalletTxs(transactions))
        .catch(() => {});
    }
    return { order, isDuplicate: false };
  };

  const adjustUserWallet = async (params: {
    targetUid: string;
    mode: 'credit' | 'debit';
    amount: number;
    reason?: string;
    referenceTrxId?: string;
  }): Promise<number> => {
    if (!isAdmin || !firebaseUser) {
      throw new Error('Only authorized admins can adjust user wallet balances.');
    }
    const result = await adjustUserWalletAtomic({
      ...params,
      adminEmail: firebaseUser.email || profile?.email || 'admin',
    });
    setAllUsers((prev) =>
      prev.map((u) => (u.uid === params.targetUid ? { ...u, walletBalance: result.newBalance } : u))
    );
    if (params.targetUid === firebaseUser.uid) {
      fetchUserPayments(firebaseUser.uid)
        .then(({ transactions }) => setWalletTxs(transactions))
        .catch(() => {});
    }
    await logAudit(
      params.mode === 'credit' ? 'admin_wallet_credit' : 'admin_wallet_debit',
      `${result.userEmail || params.targetUid} (${result.signedAmount >= 0 ? '+' : ''}৳${result.signedAmount.toFixed(2)} -> ৳${result.newBalance.toFixed(2)})`
    );
    return result.newBalance;
  };

  const unreadNotificationsCount = notifications.filter((n) => !n.read).length;

  return (
    <MarketplaceContext.Provider
      value={{
        products,
        categories,
        banners,
        tutorials,
        settings,
        orders,
        allOrders,
        allUsers,
        notifications,
        tickets,
        paymentRequests,
        allPaymentRequests,
        walletTxs,
        auditLogs,
        loading,
        unreadNotificationsCount,
        selectedCategory,
        setSelectedCategory,
        placeOrder,
        placePaidOrder,
        cancelOrder,
        submitAddMoneyRequest,
        refreshPayments,
        markNotificationRead,
        markAllNotificationsRead,
        submitSupportTicket,
        approvePaymentRequest,
        rejectPaymentRequest,
        adjustUserWallet,
        upsertProduct,
        deleteProduct,
        deleteAllProducts,
        upsertCategory,
        deleteCategory,
        upsertBanner,
        deleteBanner,
        upsertTutorial,
        deleteTutorial,
        updateOrderStatus,
        updateSettings,
        publishAnnouncement,
        toggleUserSuspended,
        setUserDiscount,
        replySupportTicket,
        refreshAdminData,
      }}
    >
      {children}
    </MarketplaceContext.Provider>
  );
}

export function useMarketplace() {
  const ctx = useContext(MarketplaceContext);
  if (!ctx) throw new Error('useMarketplace must be used within MarketplaceProvider');
  return ctx;
}
