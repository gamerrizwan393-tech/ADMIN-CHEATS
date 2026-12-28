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
  DEMO_DIAMOND_TXS,
  DEMO_NOTIFICATIONS,
  DEMO_ORDERS,
  DEMO_TICKETS,
  SEED_BANNERS,
  SEED_CATEGORIES,
  SEED_PRODUCTS,
  SEED_TUTORIALS,
} from '../assets/seedData';
import { db, isFirebaseConfigured } from '../firebase/config';
import { handleFirestoreError, OperationType } from '../firebase/errors';
import type {
  AdminAuditLog,
  Banner,
  Category,
  DiamondTransaction,
  NotificationItem,
  Order,
  OrderStatus,
  Product,
  ProductPackage,
  SiteSettings,
  SupportRequest,
  Tutorial,
  UserProfile,
} from '../types';
import { useAuth } from './useAuth';

const STORAGE_KEYS = {
  products: 'ac-demo-products',
  categories: 'ac-demo-categories',
  banners: 'ac-demo-banners',
  tutorials: 'ac-demo-tutorials',
  settings: 'ac-demo-settings',
  orders: 'ac-demo-orders',
  txs: 'ac-demo-txs',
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
  diamondTxs: DiamondTransaction[];
  notifications: NotificationItem[];
  tickets: SupportRequest[];
  auditLogs: AdminAuditLog[];
  loading: boolean;
  unreadNotificationsCount: number;
  selectedCategory: string;
  setSelectedCategory: (cat: string) => void;
  placeOrder: (product: Product, pkg: ProductPackage, idempotencyKey: string, note?: string) => Promise<PlaceOrderResult>;
  cancelOrder: (orderId: string) => Promise<void>;
  markNotificationRead: (id: string) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
  submitSupportTicket: (subject: string, message: string) => Promise<SupportRequest>;
  // Admin actions
  upsertProduct: (product: Product) => Promise<void>;
  deleteProduct: (id: string) => Promise<void>;
  upsertCategory: (cat: Category) => Promise<void>;
  deleteCategory: (id: string) => Promise<void>;
  upsertBanner: (banner: Banner) => Promise<void>;
  deleteBanner: (id: string) => Promise<void>;
  upsertTutorial: (tut: Tutorial) => Promise<void>;
  deleteTutorial: (id: string) => Promise<void>;
  updateOrderStatus: (orderId: string, status: OrderStatus, deliveryCode?: string, note?: string) => Promise<void>;
  updateSettings: (next: SiteSettings) => Promise<void>;
  publishAnnouncement: (title: string, message: string) => Promise<void>;
  toggleUserSuspended: (uid: string, next: boolean) => Promise<void>;
  replySupportTicket: (ticketId: string, status: 'Open' | 'In Progress' | 'Resolved', reply: string) => Promise<void>;
  seedFirestoreCatalog: () => Promise<void>;
  refreshAdminData: () => Promise<void>;
}

const MarketplaceContext = createContext<MarketplaceContextValue | null>(null);

export function MarketplaceProvider({ children }: { children: React.ReactNode }) {
  const { profile, authReady, isDemoMode, isAdmin, firebaseUser } = useAuth();

  const [products, setProducts] = useState<Product[]>(() => loadLocal(STORAGE_KEYS.products, SEED_PRODUCTS));
  const [categories, setCategories] = useState<Category[]>(() => loadLocal(STORAGE_KEYS.categories, SEED_CATEGORIES));
  const [banners, setBanners] = useState<Banner[]>(() => loadLocal(STORAGE_KEYS.banners, SEED_BANNERS));
  const [tutorials, setTutorials] = useState<Tutorial[]>(() => loadLocal(STORAGE_KEYS.tutorials, SEED_TUTORIALS));
  const [settings, setSettings] = useState<SiteSettings>(() => loadLocal(STORAGE_KEYS.settings, DEFAULT_SETTINGS));
  const [orders, setOrders] = useState<Order[]>(() => loadLocal(STORAGE_KEYS.orders, DEMO_ORDERS));
  const [allOrders, setAllOrders] = useState<Order[]>(() => loadLocal(STORAGE_KEYS.orders, DEMO_ORDERS));
  const [allUsers, setAllUsers] = useState<UserProfile[]>([
    {
      uid: 'demo-user-01',
      fullName: 'Rizwan Gamer',
      username: 'rizwan_ff',
      email: 'demo@admincheats.store',
      supportId: 'AC-DEMO92',
      role: 'admin',
      isSuspended: false,
      walletBalance: 12.5,
      diamondBalance: 79,
      lifetimeOrders: 2,
      totalSpent: 4.69,
    },
    {
      uid: 'demo-user-02',
      fullName: 'Tariq Hassan',
      username: 'tariq_pro',
      email: 'tariq@example.com',
      supportId: 'AC-TRQ441',
      role: 'user',
      isSuspended: false,
      walletBalance: 3.0,
      diamondBalance: 120,
      lifetimeOrders: 5,
      totalSpent: 14.2,
    },
  ]);
  const [diamondTxs, setDiamondTxs] = useState<DiamondTransaction[]>(() => loadLocal(STORAGE_KEYS.txs, DEMO_DIAMOND_TXS));
  const [notifications, setNotifications] = useState<NotificationItem[]>(() => loadLocal(STORAGE_KEYS.notifications, DEMO_NOTIFICATIONS));
  const [tickets, setTickets] = useState<SupportRequest[]>(() => loadLocal(STORAGE_KEYS.tickets, DEMO_TICKETS));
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
      saveLocal(STORAGE_KEYS.txs, diamondTxs);
      saveLocal(STORAGE_KEYS.notifications, notifications);
      saveLocal(STORAGE_KEYS.tickets, tickets);
      saveLocal(STORAGE_KEYS.audit, auditLogs);
    }
  }, [isDemoMode, products, categories, banners, tutorials, settings, orders, diamondTxs, notifications, tickets, auditLogs]);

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
        if (!prodSnap.empty) setProducts(prodSnap.docs.map((d) => d.data() as Product));
        if (!catSnap.empty) setCategories(catSnap.docs.map((d) => d.data() as Category));
        if (!banSnap.empty) setBanners(banSnap.docs.map((d) => d.data() as Banner));
        if (!tutSnap.empty) setTutorials(tutSnap.docs.map((d) => d.data() as Tutorial));
        if (!setSnap.empty) setSettings(setSnap.docs[0].data() as SiteSettings);
      } catch {
        // Fallback to bundled seed catalog for browsing while offline or unseeded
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
        setDiamondTxs([]);
        setNotifications(DEMO_NOTIFICATIONS.filter((n) => n.userId === 'all'));
        setTickets([]);
      }
      return;
    }
    let active = true;
    const loadPrivate = async () => {
      setLoading(true);
      try {
        const [ordSnap, txSnap, notifSnap, tktSnap] = await Promise.all([
          getDocs(query(collection(db, 'orders'), where('userId', '==', firebaseUser.uid), limit(50))),
          getDocs(query(collection(db, 'diamondTransactions'), where('userId', '==', firebaseUser.uid), limit(50))),
          getDocs(query(collection(db, 'notifications'), where('userId', 'in', [firebaseUser.uid, 'all']), limit(30))),
          getDocs(query(collection(db, 'supportRequests'), where('userId', '==', firebaseUser.uid), limit(30))),
        ]);
        if (!active) return;
        setOrders(ordSnap.docs.map((d) => d.data() as Order));
        setDiamondTxs(txSnap.docs.map((d) => d.data() as DiamondTransaction));
        setNotifications(notifSnap.docs.map((d) => d.data() as NotificationItem));
        setTickets(tktSnap.docs.map((d) => d.data() as SupportRequest));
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

  const refreshAdminData = async () => {
    if (isDemoMode) {
      setAllOrders(orders);
      return;
    }
    if (!isAdmin || !firebaseUser) return;
    try {
      const [uSnap, oSnap, tSnap, aSnap] = await Promise.all([
        getDocs(query(collection(db, 'users'), limit(100))),
        getDocs(query(collection(db, 'orders'), limit(100))),
        getDocs(query(collection(db, 'supportRequests'), limit(50))),
        getDocs(query(collection(db, 'adminAuditLogs'), limit(50))),
      ]);
      setAllUsers(uSnap.docs.map((d) => d.data() as UserProfile));
      setAllOrders(oSnap.docs.map((d) => d.data() as Order));
      setTickets(tSnap.docs.map((d) => d.data() as SupportRequest));
      setAuditLogs(aSnap.docs.map((d) => d.data() as AdminAuditLog));
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'admin-dashboard');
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

    const earnedDiamonds = Math.max(0, Math.round(pkg.discountedPrice * settings.earnDiamondsPerDollar));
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
      diamondsEarned: earnedDiamonds,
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
      handleFirestoreError(err, OperationType.CREATE, `orders/${safeKey}`);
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
      handleFirestoreError(err, OperationType.UPDATE, `orders/${orderId}`);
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
      handleFirestoreError(err, OperationType.CREATE, `supportRequests/${ticket.id}`);
    }
  };

  // --- Admin Mutations ---
  const upsertProduct = async (product: Product) => {
    const clean: Product = { ...product, id: product.id.replace(/[^a-zA-Z0-9_-]/g, '') || makeId('prod') };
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
      handleFirestoreError(err, OperationType.WRITE, `products/${clean.id}`);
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
      handleFirestoreError(err, OperationType.DELETE, `products/${id}`);
    }
  };

  const upsertCategory = async (cat: Category) => {
    const clean: Category = { ...cat, id: cat.id.replace(/[^a-zA-Z0-9_-]/g, '') || makeId('cat') };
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
      handleFirestoreError(err, OperationType.WRITE, `categories/${clean.id}`);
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
      handleFirestoreError(err, OperationType.DELETE, `categories/${id}`);
    }
  };

  const upsertBanner = async (banner: Banner) => {
    const clean: Banner = { ...banner, id: banner.id.replace(/[^a-zA-Z0-9_-]/g, '') || makeId('ban') };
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
      handleFirestoreError(err, OperationType.WRITE, `banners/${clean.id}`);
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
      handleFirestoreError(err, OperationType.DELETE, `banners/${id}`);
    }
  };

  const upsertTutorial = async (tut: Tutorial) => {
    const clean: Tutorial = { ...tut, id: tut.id.replace(/[^a-zA-Z0-9_-]/g, '') || makeId('tut') };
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
      handleFirestoreError(err, OperationType.WRITE, `tutorials/${clean.id}`);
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
      handleFirestoreError(err, OperationType.DELETE, `tutorials/${id}`);
    }
  };

  const updateOrderStatus = async (
    orderId: string,
    status: OrderStatus,
    deliveryCode?: string,
    note?: string
  ) => {
    const target = allOrders.find((o) => o.id === orderId) || orders.find((o) => o.id === orderId);
    if (isDemoMode) {
      const patch = (o: Order): Order =>
        o.id === orderId
          ? {
              ...o,
              status,
              deliveryCode: deliveryCode !== undefined ? deliveryCode : o.deliveryCode,
              note: note !== undefined ? note : o.note,
              updatedAt: Date.now(),
            }
          : o;
      setOrders((prev) => prev.map(patch));
      setAllOrders((prev) => prev.map(patch));
      if (target && status === 'Completed' && target.status !== 'Completed') {
        const amt = target.diamondsEarned || Math.round(target.price * settings.earnDiamondsPerDollar);
        setDiamondTxs((prev) => [
          {
            id: makeId('tx'),
            userId: target.userId,
            type: 'earn',
            amount: amt,
            description: `Order ${target.orderCode} completed (${target.productName})`,
            orderId: target.id,
            createdAt: Date.now(),
          },
          ...prev,
        ]);
      }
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
      await updateDoc(doc(db, 'orders', orderId), updatePayload);
      setAllOrders((prev) => prev.map((o) => (o.id === orderId ? { ...o, status, deliveryCode: deliveryCode ?? o.deliveryCode, note: note ?? o.note, updatedAt: Date.now() } : o)));
      setOrders((prev) => prev.map((o) => (o.id === orderId ? { ...o, status, deliveryCode: deliveryCode ?? o.deliveryCode, note: note ?? o.note, updatedAt: Date.now() } : o)));
      await logAudit('update_order_status', `${orderId} -> ${status}`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `orders/${orderId}`);
    }
  };

  const updateSettings = async (next: SiteSettings) => {
    if (isDemoMode) {
      setSettings(next);
      await logAudit('update_settings', next.siteName);
      return;
    }
    try {
      await setDoc(doc(db, 'settings', 'global'), next);
      setSettings(next);
      await logAudit('update_settings', next.siteName);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'settings/global');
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
    if (isDemoMode) {
      setNotifications((prev) => [{ ...item, createdAt: Date.now() }, ...prev]);
      setSettings((prev) => ({ ...prev, announcement: `${item.title}: ${item.message}`.slice(0, 280) }));
      await logAudit('publish_announcement', item.title);
      return;
    }
    try {
      await setDoc(doc(db, 'notifications', item.id), item);
      setNotifications((prev) => [{ ...item, createdAt: Date.now() }, ...prev]);
      await logAudit('publish_announcement', item.title);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `notifications/${item.id}`);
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
      handleFirestoreError(err, OperationType.UPDATE, `users/${uid}`);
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
      handleFirestoreError(err, OperationType.UPDATE, `supportRequests/${ticketId}`);
    }
  };

  const seedFirestoreCatalog = async () => {
    if (isDemoMode || !isAdmin) return;
    await Promise.all([
      ...SEED_CATEGORIES.map((c) => setDoc(doc(db, 'categories', c.id), c)),
      ...SEED_BANNERS.map((b) => setDoc(doc(db, 'banners', b.id), b)),
      ...SEED_PRODUCTS.slice(0, 8).map((p) => setDoc(doc(db, 'products', p.id), p)),
      ...SEED_TUTORIALS.map((t) => setDoc(doc(db, 'tutorials', t.id), t)),
      setDoc(doc(db, 'settings', 'global'), DEFAULT_SETTINGS),
    ]);
    await logAudit('seed_catalog', 'Initial sample catalog seeded');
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
        diamondTxs,
        notifications,
        tickets,
        auditLogs,
        loading,
        unreadNotificationsCount,
        selectedCategory,
        setSelectedCategory,
        placeOrder,
        cancelOrder,
        markNotificationRead,
        markAllNotificationsRead,
        submitSupportTicket,
        upsertProduct,
        deleteProduct,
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
        replySupportTicket,
        seedFirestoreCatalog,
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
