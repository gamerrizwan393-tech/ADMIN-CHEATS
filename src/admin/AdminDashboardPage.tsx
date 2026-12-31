import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Globe,
  Image as ImageIcon,
  ImagePlus,
  Layers,
  Loader2,
  MailCheck,
  MessageSquare,
  Package,
  Percent,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Trash2,
  Users,
  Video,
  Wallet,
  XCircle,
} from 'lucide-react';
import { Navigate } from 'react-router-dom';
import { DEFAULT_LOGO_URL } from '../assets/seedData';
import { isAdminEmail } from '../firebase/config';
import { uploadImageAsset } from '../firebase/uploadImage';
import { useAuth } from '../hooks/useAuth';
import { useMarketplace } from '../hooks/useMarketplace';
import { timestampToMs } from '../services/paymentService';
import type { Banner, Category, Order, OrderStatus, PaymentStatus, Product, ProductCurrency, ProductPackage, SiteSettings, Tutorial } from '../types';
import { currencySymbol, formatMoney } from '../utils/currency';
import { ImageUploadField } from './ImageUploadField';

interface EditablePackageRow {
  id: string;
  label: string;
  durationHours: number;
  price: string;
  originalPrice: string;
}

const PACKAGE_PRESETS: { id: string; label: string; durationHours: number }[] = [
  { id: '1d', label: '1 DAY', durationHours: 24 },
  { id: '2d', label: '2 DAYS', durationHours: 48 },
  { id: '3d', label: '3 DAYS', durationHours: 72 },
  { id: '7d', label: '7 DAYS', durationHours: 168 },
  { id: '15d', label: '15 DAYS', durationHours: 360 },
  { id: '30d', label: '30 DAYS', durationHours: 720 },
  { id: '50d', label: '50 DAYS', durationHours: 1200 },
  { id: 'permanent', label: 'PERMANENT', durationHours: 87600 },
];

function createDefaultPackageRows(): EditablePackageRow[] {
  return [
    { id: '1d', label: '1 DAY', durationHours: 24, price: '50', originalPrice: '' },
    { id: '2d', label: '2 DAYS', durationHours: 48, price: '90', originalPrice: '' },
    { id: '7d', label: '7 DAYS', durationHours: 168, price: '250', originalPrice: '' },
    { id: '30d', label: '30 DAYS', durationHours: 720, price: '650', originalPrice: '' },
    { id: 'permanent', label: 'PERMANENT', durationHours: 87600, price: '1200', originalPrice: '' },
  ];
}

function packagesToRows(packages: ProductPackage[]): EditablePackageRow[] {
  return packages.map((pkg) => ({
    id: pkg.id,
    label: pkg.label,
    durationHours: pkg.durationHours,
    price: String(pkg.discountedPrice),
    originalPrice: pkg.originalPrice > pkg.discountedPrice ? String(pkg.originalPrice) : '',
  }));
}

function sanitizeDraftAnnouncement(val?: string): string {
  const txt = (val || '').trim();
  return /earn\s+\d+\s+diamonds/i.test(txt) ? '' : txt;
}

type AdminTab =
  | 'overview'
  | 'payments'
  | 'products'
  | 'categories'
  | 'orders'
  | 'users'
  | 'banners'
  | 'tutorials'
  | 'support'
  | 'footer'
  | 'settings';

export function AdminDashboardPage() {
  const { profile, firebaseUser, authReady, isAdmin, isDemoMode, resendVerification, refreshProfile } = useAuth();
  const {
    products,
    categories,
    banners,
    tutorials,
    settings,
    allOrders,
    allUsers,
    allPaymentRequests,
    tickets,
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
  } = useMarketplace();

  const [tab, setTab] = useState<AdminTab>('overview');
  const [notice, setNotice] = useState('');
  const [noticeTone, setNoticeTone] = useState<'success' | 'error'>('success');
  const noticeTimerRef = useRef<number | null>(null);

  const [orderSearch, setOrderSearch] = useState('');
  const [userSearch, setUserSearch] = useState('');
  const [confirmClearProducts, setConfirmClearProducts] = useState(false);
  const [clearingProducts, setClearingProducts] = useState(false);
  const [savingProduct, setSavingProduct] = useState(false);
  const [savingBanner, setSavingBanner] = useState(false);
  const [bulkUploadingBanners, setBulkUploadingBanners] = useState(false);
  const [bulkBannerStatus, setBulkBannerStatus] = useState('');
  const multiBannerInputRef = useRef<HTMLInputElement>(null);
  const [savingTutorial, setSavingTutorial] = useState(false);
  const [savingSettings, setSavingSettings] = useState(false);
  const [savingDiscountUid, setSavingDiscountUid] = useState<string | null>(null);
  const [discountDrafts, setDiscountDrafts] = useState<Record<string, string>>({});
  const [paymentFilter, setPaymentFilter] = useState<'All' | PaymentStatus>('All');
  const [paymentSearch, setPaymentSearch] = useState('');
  const [paymentNoteDrafts, setPaymentNoteDrafts] = useState<Record<string, string>>({});
  const [actingPaymentId, setActingPaymentId] = useState<string | null>(null);
  const [copiedTrxId, setCopiedTrxId] = useState<string | null>(null);
  const [walletUserFilter, setWalletUserFilter] = useState('');
  const [walletTargetUid, setWalletTargetUid] = useState('');
  const [walletMode, setWalletMode] = useState<'credit' | 'debit'>('credit');
  const [walletAmount, setWalletAmount] = useState('');
  const [walletRefTrx, setWalletRefTrx] = useState('');
  const [walletReason, setWalletReason] = useState('');
  const [walletAdjusting, setWalletAdjusting] = useState(false);
  const [userWalletDrafts, setUserWalletDrafts] = useState<
    Record<string, { mode: 'credit' | 'debit'; amount: string; note: string }>
  >({});
  const [adjustingUserUid, setAdjustingUserUid] = useState<string | null>(null);

  const createEmptyProductDraft = () => ({
    id: undefined as string | undefined,
    name: '',
    category: categories[0]?.name || 'NON ROOT',
    description: '',
    imageUrl: '',
    imageStyle: 'square' as 'square' | 'wide',
    currency: 'BDT' as ProductCurrency,
    availability: 'In Stock' as Product['availability'],
    deliveryInfo: 'Instant digital delivery',
    isPopular: true,
    isRecent: true,
    packages: createDefaultPackageRows(),
  });

  const [editingProd, setEditingProd] = useState<{
    id?: string;
    name: string;
    category: string;
    description: string;
    imageUrl: string;
    imageStyle: 'square' | 'wide';
    currency: ProductCurrency;
    availability: Product['availability'];
    deliveryInfo: string;
    isPopular: boolean;
    isRecent: boolean;
    packages: EditablePackageRow[];
  }>(createEmptyProductDraft);

  const [newCatName, setNewCatName] = useState('');
  const [bannerForm, setBannerForm] = useState<Banner>({
    id: '',
    title: '',
    subtitle: '',
    imageUrl: '',
    ctaText: 'Browse Catalog',
    ctaLink: '/#catalog',
    sortOrder: banners.length + 1,
    active: true,
  });
  const [tutForm, setTutForm] = useState({
    id: '',
    title: '',
    category: 'Getting Started',
    duration: '3:00',
    description: '',
    thumbnailUrl: '',
    videoUrl: '',
    stepsText: '',
  });
  const [settingsDraft, setSettingsDraft] = useState<SiteSettings>(() => ({
    ...settings,
    announcement: sanitizeDraftAnnouncement(settings.announcement),
  }));

  useEffect(() => {
    setSettingsDraft({
      ...settings,
      announcement: sanitizeDraftAnnouncement(settings.announcement),
    });
  }, [settings]);

  useEffect(() => {
    return () => {
      if (noticeTimerRef.current !== null) {
        window.clearTimeout(noticeTimerRef.current);
      }
    };
  }, []);

  const [annTitle, setAnnTitle] = useState('');
  const [annMessage, setAnnMessage] = useState('');
  const [deliveryDrafts, setDeliveryDrafts] = useState<Record<string, string>>({});
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});

  const [verifySent, setVerifySent] = useState(false);
  const [verifyError, setVerifyError] = useState('');

  if (!authReady) {
    return null;
  }

  const isUnverifiedAdminEmail = Boolean(
    !isDemoMode &&
      firebaseUser &&
      !firebaseUser.emailVerified &&
      isAdminEmail(firebaseUser.email)
  );

  if (isUnverifiedAdminEmail) {
    return (
      <div className="mx-auto max-w-md py-10 text-center animate-ac-fade">
        <div className="ac-card rounded-3xl p-7">
          <MailCheck className="mx-auto h-11 w-11 text-amber-500" />
          <h1 className="mt-3 font-display text-2xl font-extrabold text-slate-900 dark:text-white">
            Verify Your Email
          </h1>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
            Verify <strong>{firebaseUser?.email}</strong> to unlock this dashboard.
          </p>
          {verifyError && (
            <p className="mt-3 text-xs font-semibold text-red-600 dark:text-red-400">{verifyError}</p>
          )}
          <div className="mt-5 flex flex-col gap-2.5">
            <button
              type="button"
              disabled={verifySent}
              onClick={async () => {
                setVerifyError('');
                try {
                  await resendVerification();
                  setVerifySent(true);
                } catch (err) {
                  setVerifyError(err instanceof Error ? err.message : 'Unable to send email.');
                }
              }}
              className="h-11 rounded-xl ac-btn-gradient text-sm font-bold text-white disabled:opacity-60"
            >
              {verifySent ? 'Verification Email Sent' : 'Send Verification Email'}
            </button>
            <button
              type="button"
              onClick={() => refreshProfile()}
              className="h-10 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              I&apos;ve Verified — Refresh
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!profile || !isAdmin) {
    return <Navigate to="/" replace />;
  }

  const pendingOrders = allOrders.filter((o) => o.status === 'Pending').length;
  const completedOrders = allOrders.filter((o) => o.status === 'Completed').length;
  const totalSales = allOrders
    .filter((o) => o.status !== 'Cancelled' && o.status !== 'Refunded')
    .reduce((sum, o) => sum + o.price, 0);

  const pendingPaymentsCount = allPaymentRequests.filter((r) => r.status === 'Pending').length;
  const approvedPaymentsCount = allPaymentRequests.filter((r) => r.status === 'Approved').length;
  const rejectedPaymentsCount = allPaymentRequests.filter((r) => r.status === 'Rejected').length;
  const totalApprovedAmount = allPaymentRequests
    .filter((r) => r.status === 'Approved')
    .reduce((sum, r) => sum + (Number(r.amount) || 0), 0);

  const flash = (msg: string, tone: 'success' | 'error' = 'success') => {
    setNotice(msg);
    setNoticeTone(tone);
    if (noticeTimerRef.current !== null) {
      window.clearTimeout(noticeTimerRef.current);
    }
    noticeTimerRef.current = window.setTimeout(() => setNotice(''), tone === 'error' ? 6000 : 3500);
  };

  const handleSaveSettings = async (e: React.FormEvent, successMsg = 'All changes saved!') => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      const payload: SiteSettings = {
        ...settingsDraft,
        siteName: settingsDraft.siteName.trim() || 'ADMIN CHEATS',
        announcement: sanitizeDraftAnnouncement(settingsDraft.announcement),
        globalDiscountPercent: Math.min(90, Math.max(0, Number(settingsDraft.globalDiscountPercent) || 0)),
        earnDiamondsPerDollar: 0,
        redeemRateDiamonds: 1,
        redeemValueUsd: 0,
      };
      await updateSettings(payload);
      flash(successMsg, 'success');
    } catch (err) {
      flash(err instanceof Error ? err.message : 'Failed to save changes.', 'error');
    } finally {
      setSavingSettings(false);
    }
  };

  const handleProductSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedPackages: ProductPackage[] = editingProd.packages
      .map((row, idx) => {
        const label = row.label.trim();
        const price = Math.max(0, Number(row.price) || 0);
        const rawOrig = Number(row.originalPrice);
        const originalPrice = Number.isFinite(rawOrig) && rawOrig > price ? rawOrig : price;
        const discountPercent =
          originalPrice > price && originalPrice > 0
            ? Math.min(95, Math.round(((originalPrice - price) / originalPrice) * 100))
            : 0;
        const safeId =
          row.id.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 24) || `pkg-${idx + 1}`;
        return {
          id: safeId,
          label,
          durationHours: Number(row.durationHours) || 24,
          originalPrice,
          discountedPrice: price,
          discountPercent,
        };
      })
      .filter((pkg) => pkg.label.length > 0 && pkg.discountedPrice >= 0);

    if (cleanedPackages.length === 0) {
      flash('Please add at least one package with a label and price.', 'error');
      return;
    }

    const maxDiscount = Math.max(...cleanedPackages.map((p) => p.discountPercent));
    const id =
      editingProd.id ||
      editingProd.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')
        .slice(0, 32) ||
      `prod-${Date.now()}`;

    const prod: Product = {
      id,
      name: editingProd.name.trim(),
      category: editingProd.category,
      description: editingProd.description.trim() || 'Premium digital license package.',
      imageUrl: editingProd.imageUrl.trim(),
      imageStyle: editingProd.imageStyle,
      currency: editingProd.currency,
      badgeLabel: maxDiscount > 0 ? `${maxDiscount}% OFF` : undefined,
      badgeTone: 'amber',
      discountPercent: maxDiscount,
      availability: editingProd.availability,
      deliveryInfo: editingProd.deliveryInfo.trim() || 'Instant digital delivery',
      isPopular: editingProd.isPopular,
      isRecent: editingProd.isRecent,
      packages: cleanedPackages.slice(0, 20),
    };
    setSavingProduct(true);
    try {
      await upsertProduct(prod);
      setEditingProd(createEmptyProductDraft());
      flash(editingProd.id ? `Updated "${prod.name}".` : `Saved "${prod.name}".`, 'success');
    } catch (err) {
      flash(err instanceof Error ? err.message : 'Failed to save product.', 'error');
    } finally {
      setSavingProduct(false);
    }
  };

  const handleClearAllProducts = async () => {
    setClearingProducts(true);
    try {
      await deleteAllProducts();
      setConfirmClearProducts(false);
      flash('All products deleted.', 'success');
    } catch (err) {
      flash(err instanceof Error ? err.message : 'Failed to delete all products.', 'error');
    } finally {
      setClearingProducts(false);
    }
  };

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCatName.trim()) return;
    const slug = newCatName.trim().slice(0, 48);
    const id =
      slug
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')
        .slice(0, 32) || `cat-${Date.now().toString(36)}`;
    const cat: Category = {
      id,
      name: slug,
      slug,
      sortOrder: categories.length + 1,
      active: true,
    };
    try {
      await upsertCategory(cat);
      setNewCatName('');
      flash(`Saved category "${cat.name}".`, 'success');
    } catch (err) {
      flash(err instanceof Error ? err.message : 'Failed to save category.', 'error');
    }
  };

  const moveCategory = async (cat: Category, dir: -1 | 1) => {
    try {
      await upsertCategory({ ...cat, sortOrder: Math.max(1, cat.sortOrder + dir) });
      flash('Category order saved.', 'success');
    } catch (err) {
      flash(err instanceof Error ? err.message : 'Failed to update category.', 'error');
    }
  };

  const handleAddBanner = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bannerForm.imageUrl.trim()) {
      flash('Please upload or paste a 720×300 banner image first.', 'error');
      return;
    }
    const autoTitle = bannerForm.title.trim() || `Banner ${banners.length + 1}`;
    const clean: Banner = {
      ...bannerForm,
      title: autoTitle,
      subtitle: (bannerForm.subtitle || '').trim(),
      ctaText: (bannerForm.ctaText || '').trim(),
      ctaLink: (bannerForm.ctaLink || '').trim(),
      id: bannerForm.id || `ban-${Date.now().toString(36)}`,
    };
    setSavingBanner(true);
    try {
      await upsertBanner(clean);
      setBannerForm({ id: '', title: '', subtitle: '', imageUrl: '', ctaText: '', ctaLink: '', sortOrder: banners.length + 2, active: true });
      flash('Banner saved.', 'success');
    } catch (err) {
      flash(err instanceof Error ? err.message : 'Failed to save banner.', 'error');
    } finally {
      setSavingBanner(false);
    }
  };

  const handleBulkBannerUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (files.length === 0) return;

    setBulkUploadingBanners(true);
    const maxOrder = banners.reduce((max, b) => Math.max(max, Number(b.sortOrder) || 0), 0);
    let savedCount = 0;

    try {
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        setBulkBannerStatus(`Uploading ${i + 1} of ${files.length}...`);
        const result = await uploadImageAsset(file, 'banners', 960);
        const rawLabel = file.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ').trim();
        const banner: Banner = {
          id: `ban-${Date.now().toString(36)}-${i}`,
          title: (rawLabel || `Banner ${maxOrder + i + 1}`).slice(0, 80),
          subtitle: '',
          imageUrl: result.url,
          ctaText: '',
          ctaLink: '',
          sortOrder: maxOrder + i + 1,
          active: true,
        };
        await upsertBanner(banner);
        savedCount += 1;
      }
      flash(`Saved ${savedCount} banner${savedCount === 1 ? '' : 's'}! Auto-slides every 5 seconds.`, 'success');
    } catch (err) {
      flash(
        savedCount > 0
          ? `Saved ${savedCount} banner(s), then hit an error: ${err instanceof Error ? err.message : 'Upload failed.'}`
          : err instanceof Error
          ? err.message
          : 'Failed to upload banners.',
        'error'
      );
    } finally {
      setBulkUploadingBanners(false);
      setBulkBannerStatus('');
    }
  };

  const moveBanner = async (banner: Banner, dir: -1 | 1) => {
    try {
      await upsertBanner({ ...banner, sortOrder: Math.max(1, (Number(banner.sortOrder) || 1) + dir) });
      flash('Banner order saved.', 'success');
    } catch (err) {
      flash(err instanceof Error ? err.message : 'Failed to reorder banner.', 'error');
    }
  };

  const toggleBannerActive = async (banner: Banner) => {
    try {
      await upsertBanner({ ...banner, active: !banner.active });
      flash(banner.active ? 'Banner hidden.' : 'Banner activated.', 'success');
    } catch (err) {
      flash(err instanceof Error ? err.message : 'Failed to update banner.', 'error');
    }
  };

  const handleAddTutorial = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tutForm.title.trim()) return;
    const tut: Tutorial = {
      id: tutForm.id || `tut-${Date.now().toString(36)}`,
      title: tutForm.title.trim(),
      category: tutForm.category.trim() || 'Getting Started',
      duration: tutForm.duration.trim(),
      description: tutForm.description.trim(),
      thumbnailUrl: tutForm.thumbnailUrl.trim(),
      videoUrl: tutForm.videoUrl.trim(),
      steps: tutForm.stepsText
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean),
    };
    setSavingTutorial(true);
    try {
      await upsertTutorial(tut);
      setTutForm({ id: '', title: '', category: 'Getting Started', duration: '3:00', description: '', thumbnailUrl: '', videoUrl: '', stepsText: '' });
      flash(tutForm.id ? 'Tutorial updated.' : 'Tutorial saved.', 'success');
    } catch (err) {
      flash(err instanceof Error ? err.message : 'Failed to save tutorial.', 'error');
    } finally {
      setSavingTutorial(false);
    }
  };

  const tabs: { id: AdminTab; label: string; icon: React.ElementType; badge?: number }[] = [
    { id: 'overview', label: 'Overview', icon: ShieldCheck },
    { id: 'payments', label: 'Payments', icon: Wallet, badge: pendingPaymentsCount > 0 ? pendingPaymentsCount : undefined },
    { id: 'products', label: 'Products', icon: Package },
    { id: 'categories', label: 'Categories', icon: Layers },
    { id: 'orders', label: 'Orders', icon: ShoppingBag },
    { id: 'users', label: 'Users & %', icon: Users },
    { id: 'banners', label: 'Banners', icon: ImageIcon },
    { id: 'tutorials', label: 'Tutorials', icon: Video },
    { id: 'support', label: 'Tickets', icon: MessageSquare },
    { id: 'footer', label: 'Footer & Links', icon: Globe },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  const filteredPayments = allPaymentRequests.filter((r) => {
    if (paymentFilter !== 'All' && r.status !== paymentFilter) return false;
    const q = paymentSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      r.transactionId.toLowerCase().includes(q) ||
      (r.userEmail || '').toLowerCase().includes(q) ||
      (r.userName || '').toLowerCase().includes(q) ||
      (r.supportId || '').toLowerCase().includes(q) ||
      (r.senderNumber || '').toLowerCase().includes(q)
    );
  });

  const filteredOrders = allOrders.filter(
    (o) =>
      !orderSearch.trim() ||
      o.orderCode.toLowerCase().includes(orderSearch.toLowerCase()) ||
      o.productName.toLowerCase().includes(orderSearch.toLowerCase()) ||
      (o.userEmail || '').toLowerCase().includes(orderSearch.toLowerCase()) ||
      (o.transactionId || '').toLowerCase().includes(orderSearch.toLowerCase()) ||
      (o.paymentMethod || '').toLowerCase().includes(orderSearch.toLowerCase())
  );

  const filteredUsers = allUsers.filter(
    (u) =>
      !userSearch.trim() ||
      u.fullName.toLowerCase().includes(userSearch.toLowerCase()) ||
      u.email.toLowerCase().includes(userSearch.toLowerCase()) ||
      u.supportId.toLowerCase().includes(userSearch.toLowerCase())
  );

  return (
    <div className="space-y-5 animate-ac-fade">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 font-display text-2xl font-extrabold text-slate-900 dark:text-white">
            <ShieldCheck className="h-6 w-6 text-[#e11d2e]" />
            Admin Dashboard
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            Edit any part of your store and click Save to apply live.
          </p>
        </div>
        <button
          type="button"
          onClick={async () => {
            try {
              await refreshAdminData();
              flash('Dashboard refreshed.', 'success');
            } catch (err) {
              flash(err instanceof Error ? err.message : 'Failed to refresh dashboard.', 'error');
            }
          }}
          className="inline-flex h-9 self-start sm:self-auto items-center gap-1.5 rounded-xl ac-btn-gradient px-3.5 text-xs font-bold text-white"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Refresh
        </button>
      </div>

      {/* Prominent Sticky Success / Error Notice */}
      {notice && (
        <div
          role="status"
          className={`sticky top-16 sm:top-20 z-30 flex items-center gap-2.5 rounded-2xl border px-4 py-3 text-xs sm:text-sm font-bold shadow-lg ${
            noticeTone === 'error'
              ? 'border-red-300 dark:border-red-500/40 bg-red-50 dark:bg-red-950/95 text-red-800 dark:text-red-200'
              : 'border-emerald-300 dark:border-emerald-500/40 bg-emerald-50 dark:bg-emerald-950/95 text-emerald-800 dark:text-emerald-200'
          }`}
        >
          {noticeTone === 'error' ? (
            <AlertCircle className="h-4 w-4 shrink-0" />
          ) : (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          )}
          <span className="flex-1">{notice}</span>
        </div>
      )}

      {/* Horizontal Admin Tab Selector */}
      <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
        {tabs.map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl px-3.5 text-xs font-bold transition whitespace-nowrap border ${
                active
                  ? 'border-[#e11d2e] bg-[#e11d2e] text-white shadow-sm'
                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131c31] text-slate-700 dark:text-slate-200'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {t.label}
              {t.badge !== undefined && (
                <span className="ml-0.5 inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-amber-500 px-1 text-[10px] font-extrabold text-white leading-none">
                  {t.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* OVERVIEW */}
      {tab === 'overview' && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {[
            { label: 'Total Users', value: allUsers.length, cls: 'text-slate-900 dark:text-white' },
            { label: 'Total Products', value: products.length, cls: 'text-blue-600 dark:text-blue-400' },
            { label: 'Total Orders', value: allOrders.length, cls: 'text-indigo-600 dark:text-indigo-400' },
            { label: 'Pending Orders', value: pendingOrders, cls: 'text-amber-600 dark:text-amber-400' },
            { label: 'Completed Orders', value: completedOrders, cls: 'text-emerald-600 dark:text-emerald-400' },
            { label: 'Total Sales', value: `$${totalSales.toFixed(2)}`, cls: 'text-[#e11d2e]' },
            { label: 'Pending Deposits', value: pendingPaymentsCount, cls: 'text-amber-600 dark:text-amber-400' },
            { label: 'Approved Deposits', value: `৳${totalApprovedAmount.toFixed(2)}`, cls: 'text-emerald-600 dark:text-emerald-400' },
          ].map((stat) => (
            <div key={stat.label} className="ac-card rounded-2xl p-4 text-center">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {stat.label}
              </p>
              <p className={`mt-1.5 font-display text-2xl font-extrabold tabular-nums ${stat.cls}`}>
                {stat.value}
              </p>
            </div>
          ))}
        </div>
      )}

      {/* PAYMENTS (bKash & Nagad Manual Verification) */}
      {tab === 'payments' && (
        <div className="space-y-5">
          {/* Configurable Payment Numbers */}
          <form
            onSubmit={(e) => handleSaveSettings(e, 'Payment numbers & instructions saved!')}
            className="ac-card rounded-3xl p-5 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
              <div>
                <h2 className="font-display text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                  <Wallet className="h-4 w-4 text-[#e11d2e]" />
                  bKash & Nagad Payment Numbers
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  These numbers appear on the user Add Money page.
                </p>
              </div>
              <button
                type="submit"
                disabled={savingSettings}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl ac-btn-gradient px-4 text-xs font-bold text-white disabled:opacity-60"
              >
                <Save className="h-3.5 w-3.5" />
                {savingSettings ? 'Saving...' : 'Save Payment Settings'}
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[10px] font-bold text-pink-600 dark:text-pink-400 mb-1">
                  bKash Number
                </label>
                <input
                  type="text"
                  value={settingsDraft.bkashNumber || ''}
                  onChange={(e) => setSettingsDraft((s) => ({ ...s, bkashNumber: e.target.value }))}
                  placeholder="01XXXXXXXXX"
                  className="h-10 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm font-mono"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-500 mb-1">
                  bKash Account Type
                </label>
                <input
                  type="text"
                  value={settingsDraft.bkashAccountType || ''}
                  onChange={(e) => setSettingsDraft((s) => ({ ...s, bkashAccountType: e.target.value }))}
                  placeholder="Personal (Send Money)"
                  className="h-10 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-orange-600 dark:text-orange-400 mb-1">
                  Nagad Number
                </label>
                <input
                  type="text"
                  value={settingsDraft.nagadNumber || ''}
                  onChange={(e) => setSettingsDraft((s) => ({ ...s, nagadNumber: e.target.value }))}
                  placeholder="01XXXXXXXXX"
                  className="h-10 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm font-mono"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-500 mb-1">
                  Nagad Account Type
                </label>
                <input
                  type="text"
                  value={settingsDraft.nagadAccountType || ''}
                  onChange={(e) => setSettingsDraft((s) => ({ ...s, nagadAccountType: e.target.value }))}
                  placeholder="Personal (Send Money)"
                  className="h-10 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-500 mb-1">
                  Minimum Add Money Amount (৳)
                </label>
                <input
                  type="number"
                  min={1}
                  max={100000}
                  value={settingsDraft.minAddMoneyAmount ?? 10}
                  onChange={(e) =>
                    setSettingsDraft((s) => ({
                      ...s,
                      minAddMoneyAmount: Math.max(1, Math.round(Number(e.target.value) || 10)),
                    }))
                  }
                  className="h-10 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs font-bold tabular-nums"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-blue-600 dark:text-blue-400 mb-1">
                  USD → BDT Exchange Rate (৳ per $1)
                </label>
                <input
                  type="number"
                  min={1}
                  max={1000}
                  step="0.01"
                  value={settingsDraft.usdToBdtRate ?? 120}
                  onChange={(e) =>
                    setSettingsDraft((s) => ({
                      ...s,
                      usdToBdtRate: Math.max(1, Number(e.target.value) || 120),
                    }))
                  }
                  className="h-10 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs font-bold tabular-nums"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[10px] font-bold text-slate-500 mb-1">
                  Payment Instructions
                </label>
                <textarea
                  rows={2}
                  value={settingsDraft.paymentInstructions || ''}
                  onChange={(e) => setSettingsDraft((s) => ({ ...s, paymentInstructions: e.target.value }))}
                  placeholder="Send money to the number above, then enter the exact amount and TrxID..."
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-3 text-xs"
                />
              </div>
            </div>
          </form>

          {/* Manual User Wallet Credit / Adjustment */}
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!walletTargetUid) {
                flash('Please select a user first.', 'error');
                return;
              }
              const amt = Number(walletAmount);
              if (!Number.isFinite(amt) || amt <= 0) {
                flash('Enter a valid amount greater than ৳0.', 'error');
                return;
              }
              setWalletAdjusting(true);
              try {
                const newBal = await adjustUserWallet({
                  targetUid: walletTargetUid,
                  mode: walletMode,
                  amount: amt,
                  referenceTrxId: walletRefTrx.trim() || undefined,
                  reason: walletReason.trim() || undefined,
                });
                const u = allUsers.find((item) => item.uid === walletTargetUid);
                flash(
                  `${walletMode === 'credit' ? 'Added' : 'Deducted'} ৳${amt.toFixed(2)} ${walletMode === 'credit' ? 'to' : 'from'} ${u?.fullName || u?.email || 'user'}'s wallet. New balance: ৳${newBal.toFixed(2)}`,
                  'success'
                );
                setWalletAmount('');
                setWalletRefTrx('');
                setWalletReason('');
              } catch (err) {
                flash(err instanceof Error ? err.message : 'Wallet adjustment failed.', 'error');
              } finally {
                setWalletAdjusting(false);
              }
            }}
            className="ac-card rounded-3xl p-5 space-y-4 border-blue-200/80 dark:border-blue-500/30"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
              <div>
                <h2 className="font-display text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                  <Plus className="h-4 w-4 text-emerald-500" />
                  Manual Credit / Adjust User Wallet
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  If a user&apos;s payment didn&apos;t show up on the website, directly add (or deduct) money in their website wallet.
                </p>
              </div>
              <div className="flex rounded-xl border border-slate-200 dark:border-slate-700 overflow-hidden">
                <button
                  type="button"
                  onClick={() => setWalletMode('credit')}
                  className={`h-8 px-3 text-xs font-extrabold transition ${
                    walletMode === 'credit'
                      ? 'bg-emerald-600 text-white'
                      : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  + Add ৳
                </button>
                <button
                  type="button"
                  onClick={() => setWalletMode('debit')}
                  className={`h-8 px-3 text-xs font-extrabold transition ${
                    walletMode === 'debit'
                      ? 'bg-red-600 text-white'
                      : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  - Deduct ৳
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[10px] font-bold text-slate-500 mb-1">
                  Find User
                </label>
                <input
                  type="text"
                  value={walletUserFilter}
                  onChange={(e) => setWalletUserFilter(e.target.value)}
                  placeholder="Filter by email, name, or Support ID..."
                  className="h-10 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-500 mb-1">
                  Select User Account *
                </label>
                <select
                  required
                  value={walletTargetUid}
                  onChange={(e) => setWalletTargetUid(e.target.value)}
                  className="h-10 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs font-semibold"
                >
                  <option value="">-- Choose a user --</option>
                  {allUsers
                    .filter((u) => {
                      const q = walletUserFilter.trim().toLowerCase();
                      if (!q) return true;
                      return (
                        u.fullName.toLowerCase().includes(q) ||
                        u.email.toLowerCase().includes(q) ||
                        u.supportId.toLowerCase().includes(q)
                      );
                    })
                    .map((u) => (
                      <option key={u.uid} value={u.uid}>
                        {u.fullName} ({u.email}) — ৳{(Number(u.walletBalance) || 0).toFixed(2)}
                      </option>
                    ))}
                </select>
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-500 mb-1">
                  Amount (BDT ৳) *
                </label>
                <input
                  type="number"
                  required
                  min={0.01}
                  max={1000000}
                  step="0.01"
                  value={walletAmount}
                  onChange={(e) => setWalletAmount(e.target.value)}
                  placeholder="e.g. 500"
                  className="h-10 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm font-bold tabular-nums"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-500 mb-1">
                  Reference / TrxID (optional)
                </label>
                <input
                  type="text"
                  value={walletRefTrx}
                  onChange={(e) => setWalletRefTrx(e.target.value.toUpperCase())}
                  placeholder="e.g. BL94X72KQ1"
                  className="h-10 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs font-mono uppercase"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[10px] font-bold text-slate-500 mb-1">
                  Reason / Note (shown to user)
                </label>
                <input
                  type="text"
                  maxLength={160}
                  value={walletReason}
                  onChange={(e) => setWalletReason(e.target.value)}
                  placeholder="e.g. Verified manual bKash payment that missed sync"
                  className="h-10 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={walletAdjusting || !walletTargetUid || !walletAmount}
              className={`inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl text-xs sm:text-sm font-extrabold text-white transition disabled:opacity-60 ${
                walletMode === 'credit'
                  ? 'bg-emerald-600 hover:bg-emerald-700'
                  : 'bg-red-600 hover:bg-red-700'
              }`}
            >
              {walletAdjusting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : walletMode === 'credit' ? (
                <CheckCircle2 className="h-4 w-4" />
              ) : (
                <XCircle className="h-4 w-4" />
              )}
              {walletAdjusting
                ? 'Updating Wallet...'
                : walletMode === 'credit'
                ? `Add ৳${Number(walletAmount) > 0 ? Number(walletAmount).toFixed(2) : '0.00'} to User Wallet`
                : `Deduct ৳${Number(walletAmount) > 0 ? Number(walletAmount).toFixed(2) : '0.00'} from User Wallet`}
            </button>
          </form>

          {/* Payment Request Summary Stats */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { label: 'Pending', value: pendingPaymentsCount, cls: 'text-amber-600 dark:text-amber-400' },
              { label: 'Approved', value: approvedPaymentsCount, cls: 'text-emerald-600 dark:text-emerald-400' },
              { label: 'Rejected', value: rejectedPaymentsCount, cls: 'text-red-600 dark:text-red-400' },
              { label: 'Total Approved', value: `৳${totalApprovedAmount.toFixed(2)}`, cls: 'text-blue-600 dark:text-blue-400' },
            ].map((s) => (
              <div key={s.label} className="ac-card rounded-2xl p-3.5 text-center">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">{s.label}</p>
                <p className={`mt-1 font-display text-xl font-extrabold tabular-nums ${s.cls}`}>{s.value}</p>
              </div>
            ))}
          </div>

          {/* Search & Status Filters */}
          <div className="space-y-2.5">
            <input
              type="text"
              value={paymentSearch}
              onChange={(e) => setPaymentSearch(e.target.value)}
              placeholder="Search by TrxID, user email, name, Support ID, or sender number..."
              className="h-10 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm"
            />
            <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
              {(['All', 'Pending', 'Approved', 'Rejected'] as ('All' | PaymentStatus)[]).map((st) => {
                const active = paymentFilter === st;
                return (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setPaymentFilter(st)}
                    className={`h-8 shrink-0 rounded-full px-3.5 text-xs font-bold border transition whitespace-nowrap ${
                      active
                        ? 'border-blue-500 bg-blue-50 text-blue-700 dark:border-blue-400 dark:bg-blue-500/20 dark:text-blue-200'
                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131c31] text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {st}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Payment Request Cards */}
          {filteredPayments.length === 0 ? (
            <div className="ac-card rounded-2xl p-8 text-center text-xs text-slate-500">
              No payment requests match this filter.
            </div>
          ) : (
            <div className="space-y-3">
              {filteredPayments.map((req) => {
                const isPending = req.status === 'Pending';
                const isActing = actingPaymentId === req.id;
                const ms = timestampToMs(req.createdAt);
                const whenText = ms
                  ? new Date(ms).toLocaleString(undefined, {
                      month: 'short',
                      day: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    })
                  : 'Just now';

                return (
                  <div key={req.id} className="ac-card rounded-2xl p-4 space-y-3">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`rounded-lg px-2 py-0.5 text-[10px] font-extrabold text-white ${
                              req.method === 'bKash' ? 'bg-pink-600' : 'bg-orange-500'
                            }`}
                          >
                            {req.method}
                          </span>
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                              req.status === 'Approved'
                                ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300'
                                : req.status === 'Rejected'
                                ? 'bg-red-100 text-red-700 dark:bg-red-500/20 dark:text-red-300'
                                : 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300'
                            }`}
                          >
                            {req.status === 'Approved' ? (
                              <CheckCircle2 className="h-3 w-3" />
                            ) : req.status === 'Rejected' ? (
                              <XCircle className="h-3 w-3" />
                            ) : (
                              <Clock className="h-3 w-3" />
                            )}
                            {req.status}
                          </span>
                          <span className="text-[11px] text-slate-500">{whenText}</span>
                        </div>

                        <p className="font-bold text-sm text-slate-900 dark:text-white truncate">
                          {req.userName || 'User'}{' '}
                          {req.supportId && (
                            <span className="font-mono text-xs text-slate-500">({req.supportId})</span>
                          )}
                        </p>
                        <p className="text-xs text-slate-500 truncate">
                          {req.userEmail || req.userId}
                          {req.senderNumber ? ` · Sender: ${req.senderNumber}` : ''}
                        </p>

                        <div className="flex flex-wrap items-center gap-2 pt-0.5">
                          <code className="rounded-lg bg-slate-100 dark:bg-slate-800 px-2.5 py-1 font-mono text-xs font-extrabold text-slate-900 dark:text-white">
                            TrxID: {req.transactionId}
                          </code>
                          <button
                            type="button"
                            onClick={async () => {
                              try {
                                await navigator.clipboard.writeText(req.transactionId);
                                setCopiedTrxId(req.id);
                                window.setTimeout(() => setCopiedTrxId(null), 1500);
                              } catch {
                                setCopiedTrxId(null);
                              }
                            }}
                            className="inline-flex h-7 items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2 text-[11px] font-bold text-slate-600 dark:text-slate-300"
                          >
                            {copiedTrxId === req.id ? (
                              <Check className="h-3 w-3 text-emerald-500" />
                            ) : (
                              <Copy className="h-3 w-3" />
                            )}
                            {copiedTrxId === req.id ? 'Copied' : 'Copy'}
                          </button>
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <p className="font-display text-2xl font-extrabold text-blue-700 dark:text-blue-400 tabular-nums">
                          ৳{Number(req.amount).toFixed(2)}
                        </p>
                        <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                          {req.provider}
                        </p>
                      </div>
                    </div>

                    {isPending ? (
                      <div className="space-y-2 border-t border-slate-100 dark:border-slate-800 pt-3">
                        <input
                          type="text"
                          value={paymentNoteDrafts[req.id] || ''}
                          onChange={(e) =>
                            setPaymentNoteDrafts((prev) => ({ ...prev, [req.id]: e.target.value }))
                          }
                          placeholder="Optional admin note (e.g. Verified in bKash app / Wrong TrxID)"
                          className="h-9 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs"
                        />
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            disabled={isActing}
                            onClick={async () => {
                              setActingPaymentId(req.id);
                              try {
                                await approvePaymentRequest(req.id, paymentNoteDrafts[req.id] || '');
                                flash(
                                  `Approved ৳${Number(req.amount).toFixed(2)} (${req.transactionId}) and added to wallet!`,
                                  'success'
                                );
                              } catch (err) {
                                flash(err instanceof Error ? err.message : 'Approval failed.', 'error');
                              } finally {
                                setActingPaymentId(null);
                              }
                            }}
                            className="inline-flex h-10 flex-1 min-w-[160px] items-center justify-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-4 text-xs font-extrabold text-white transition disabled:opacity-60"
                          >
                            {isActing ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <CheckCircle2 className="h-3.5 w-3.5" />
                            )}
                            Approve & Add ৳{Number(req.amount).toFixed(2)}
                          </button>
                          <button
                            type="button"
                            disabled={isActing}
                            onClick={async () => {
                              setActingPaymentId(req.id);
                              try {
                                await rejectPaymentRequest(req.id, paymentNoteDrafts[req.id] || '');
                                flash(`Rejected payment request ${req.transactionId}.`, 'success');
                              } catch (err) {
                                flash(err instanceof Error ? err.message : 'Rejection failed.', 'error');
                              } finally {
                                setActingPaymentId(null);
                              }
                            }}
                            className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-red-200 dark:border-red-500/35 bg-red-50 dark:bg-red-500/15 px-4 text-xs font-extrabold text-red-700 dark:text-red-300 hover:bg-red-100 transition disabled:opacity-60"
                          >
                            <XCircle className="h-3.5 w-3.5" />
                            Reject
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="border-t border-slate-100 dark:border-slate-800 pt-2.5 text-[11px] text-slate-500 dark:text-slate-400 space-y-0.5">
                        {req.reviewedBy && (
                          <p>
                            Processed by <strong className="text-slate-700 dark:text-slate-200">{req.reviewedBy}</strong>
                          </p>
                        )}
                        {req.adminNote && (
                          <p>
                            Note: <span className="text-slate-700 dark:text-slate-200">{req.adminNote}</span>
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* PRODUCTS */}
      {tab === 'products' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <form onSubmit={handleProductSave} className="lg:col-span-6 ac-card rounded-3xl p-4 sm:p-5 space-y-3.5 h-fit">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-base font-extrabold text-slate-900 dark:text-white">
                {editingProd.id ? 'Edit Product' : 'Add Product'}
              </h2>
              {editingProd.id && (
                <button
                  type="button"
                  onClick={() => setEditingProd(createEmptyProductDraft())}
                  className="text-xs font-bold text-slate-500 hover:text-slate-800 dark:hover:text-white"
                >
                  Cancel Edit
                </button>
              )}
            </div>

            <input
              type="text"
              required
              placeholder="Product Name"
              value={editingProd.name}
              onChange={(e) => setEditingProd((p) => ({ ...p, name: e.target.value }))}
              className="h-10 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm"
            />

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              <select
                value={editingProd.category}
                onChange={(e) => setEditingProd((p) => ({ ...p, category: e.target.value }))}
                className="h-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 text-xs font-semibold"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.name}>{c.name}</option>
                ))}
              </select>
              <select
                value={editingProd.imageStyle}
                onChange={(e) => setEditingProd((p) => ({ ...p, imageStyle: e.target.value as 'square' | 'wide' }))}
                className="h-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 text-xs font-semibold"
              >
                <option value="square">Square Card</option>
                <option value="wide">Wide Banner Card</option>
              </select>
              <select
                value={editingProd.availability}
                onChange={(e) => setEditingProd((p) => ({ ...p, availability: e.target.value as Product['availability'] }))}
                className="h-10 col-span-2 sm:col-span-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 text-xs font-semibold"
              >
                <option value="In Stock">In Stock</option>
                <option value="Limited">Limited</option>
                <option value="Out of Stock">Out of Stock</option>
              </select>
            </div>

            {/* Currency Toggle: BDT (৳) or USD ($) */}
            <div className="space-y-1.5">
              <span className="block text-[11px] font-bold text-slate-600 dark:text-slate-300">
                Currency (টাকা / ডলার)
              </span>
              <div className="grid grid-cols-2 gap-2">
                {(['BDT', 'USD'] as ProductCurrency[]).map((cur) => {
                  const active = editingProd.currency === cur;
                  return (
                    <button
                      key={cur}
                      type="button"
                      onClick={() => setEditingProd((p) => ({ ...p, currency: cur }))}
                      className={`h-10 rounded-xl border text-xs font-extrabold transition ${
                        active
                          ? 'border-blue-600 bg-blue-50 text-blue-700 dark:border-blue-400 dark:bg-blue-500/15 dark:text-blue-200'
                          : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {cur === 'BDT' ? '৳ BDT (Taka)' : '$ USD (Dollar)'}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Editable Packages & Price List */}
            <div className="space-y-2.5 rounded-2xl border border-slate-200 dark:border-slate-700/80 bg-slate-50/70 dark:bg-slate-900/50 p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-extrabold text-slate-800 dark:text-white">
                  Price List ({editingProd.packages.length}/20)
                </span>
                <span className="text-[10px] font-semibold text-slate-500">
                  Original optional (shows % OFF)
                </span>
              </div>

              <div className="space-y-2">
                {editingProd.packages.map((pkg, idx) => (
                  <div
                    key={`${pkg.id}-${idx}`}
                    className="grid grid-cols-12 gap-1.5 items-center rounded-xl bg-white dark:bg-[#131c31] border border-slate-200/80 dark:border-slate-700/80 p-2"
                  >
                    <input
                      type="text"
                      required
                      placeholder="e.g. 1 DAY / PERMANENT"
                      value={pkg.label}
                      onChange={(e) =>
                        setEditingProd((p) => ({
                          ...p,
                          packages: p.packages.map((row, i) =>
                            i === idx ? { ...row, label: e.target.value } : row
                          ),
                        }))
                      }
                      className="col-span-5 h-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2 text-[11px] font-bold"
                    />
                    <div className="relative col-span-3">
                      <span className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 text-[11px] font-bold text-slate-400">
                        {currencySymbol(editingProd.currency)}
                      </span>
                      <input
                        type="number"
                        step="any"
                        min="0"
                        required
                        placeholder="Price"
                        aria-label="Selling price"
                        value={pkg.price}
                        onChange={(e) =>
                          setEditingProd((p) => ({
                            ...p,
                            packages: p.packages.map((row, i) =>
                              i === idx ? { ...row, price: e.target.value } : row
                            ),
                          }))
                        }
                        className="h-8 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 pl-5 pr-1.5 text-[11px] font-bold tabular-nums"
                      />
                    </div>
                    <div className="relative col-span-3">
                      <span className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 text-[10px] font-bold text-slate-400">
                        {currencySymbol(editingProd.currency)}
                      </span>
                      <input
                        type="number"
                        step="any"
                        min="0"
                        placeholder="Old"
                        aria-label="Original price (optional)"
                        value={pkg.originalPrice}
                        onChange={(e) =>
                          setEditingProd((p) => ({
                            ...p,
                            packages: p.packages.map((row, i) =>
                              i === idx ? { ...row, originalPrice: e.target.value } : row
                            ),
                          }))
                        }
                        className="h-8 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 pl-5 pr-1.5 text-[11px] text-slate-500 tabular-nums"
                      />
                    </div>
                    <button
                      type="button"
                      disabled={editingProd.packages.length <= 1}
                      onClick={() =>
                        setEditingProd((p) => ({
                          ...p,
                          packages: p.packages.filter((_, i) => i !== idx),
                        }))
                      }
                      aria-label="Remove package"
                      className="col-span-1 flex h-8 items-center justify-center rounded-lg text-red-500 hover:bg-red-50 dark:hover:bg-red-500/15 disabled:opacity-30"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>

              {editingProd.packages.length < 20 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {PACKAGE_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() =>
                        setEditingProd((p) => ({
                          ...p,
                          packages:
                            p.packages.length >= 20
                              ? p.packages
                              : [
                                  ...p.packages,
                                  {
                                    id: `${preset.id}-${Date.now().toString(36).slice(-3)}`,
                                    label: preset.label,
                                    durationHours: preset.durationHours,
                                    price: '',
                                    originalPrice: '',
                                  },
                                ],
                        }))
                      }
                      className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1 text-[10px] font-bold text-slate-700 dark:text-slate-200 hover:border-blue-500 transition"
                    >
                      + {preset.label}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() =>
                      setEditingProd((p) => ({
                        ...p,
                        packages:
                          p.packages.length >= 20
                            ? p.packages
                            : [
                                ...p.packages,
                                {
                                  id: `custom-${Date.now().toString(36).slice(-4)}`,
                                  label: '',
                                  durationHours: 24,
                                  price: '',
                                  originalPrice: '',
                                },
                              ],
                      }))
                    }
                    className="rounded-lg border border-blue-300 dark:border-blue-500/40 bg-blue-50 dark:bg-blue-500/15 px-2 py-1 text-[10px] font-bold text-blue-700 dark:text-blue-200"
                  >
                    + Custom
                  </button>
                </div>
              )}
            </div>

            <ImageUploadField
              label="Product Image"
              value={editingProd.imageUrl}
              onChange={(url) => setEditingProd((p) => ({ ...p, imageUrl: url }))}
              folder="products"
              maxDim={640}
              aspect={editingProd.imageStyle}
              placeholder="Image URL (optional — auto emblem fallback if blank)"
            />

            <textarea
              rows={2}
              placeholder="Product description"
              value={editingProd.description}
              onChange={(e) => setEditingProd((p) => ({ ...p, description: e.target.value }))}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-3 text-xs"
            />

            <input
              type="text"
              placeholder="Delivery note (e.g. Instant digital delivery)"
              value={editingProd.deliveryInfo}
              onChange={(e) => setEditingProd((p) => ({ ...p, deliveryInfo: e.target.value }))}
              className="h-9 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs"
            />

            <div className="flex items-center gap-4 text-xs font-semibold">
              <label className="inline-flex items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={editingProd.isPopular}
                  onChange={(e) => setEditingProd((p) => ({ ...p, isPopular: e.target.checked }))}
                />
                Popular
              </label>
              <label className="inline-flex items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={editingProd.isRecent}
                  onChange={(e) => setEditingProd((p) => ({ ...p, isRecent: e.target.checked }))}
                />
                Recent
              </label>
            </div>
            <button
              type="submit"
              disabled={savingProduct}
              className="h-11 w-full rounded-xl ac-btn-gradient text-xs font-bold text-white flex items-center justify-center gap-1.5 disabled:opacity-60"
            >
              {editingProd.id ? <Save className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
              {savingProduct ? 'Saving Product...' : editingProd.id ? 'Save Changes' : 'Save Product'}
            </button>
          </form>

          <div className="lg:col-span-6 space-y-2.5">
            {products.length > 0 && (
              <div className="flex items-center justify-between gap-2 pb-1">
                <span className="text-xs font-extrabold text-slate-600 dark:text-slate-300">
                  {products.length} {products.length === 1 ? 'Product' : 'Products'}
                </span>
                {confirmClearProducts ? (
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-bold text-red-600 dark:text-red-400">Delete ALL products?</span>
                    <button
                      type="button"
                      disabled={clearingProducts}
                      onClick={handleClearAllProducts}
                      className="h-8 rounded-lg bg-red-600 px-3 text-[11px] font-bold text-white disabled:opacity-60"
                    >
                      {clearingProducts ? 'Deleting...' : 'Yes, Clear All'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmClearProducts(false)}
                      className="h-8 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 text-[11px] font-bold"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmClearProducts(true)}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-red-200 dark:border-red-500/30 bg-red-50 dark:bg-red-500/10 px-3 text-[11px] font-bold text-red-600 dark:text-red-300 hover:bg-red-100"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Clear All Products
                  </button>
                )}
              </div>
            )}

            {products.length === 0 ? (
              <div className="ac-card rounded-2xl p-8 text-center">
                <Package className="mx-auto h-8 w-8 text-slate-300 dark:text-slate-600" />
                <p className="mt-2 font-display text-sm font-bold text-slate-700 dark:text-slate-200">No products yet</p>
                <p className="mt-1 text-xs text-slate-500">Use the form to add your first real product.</p>
              </div>
            ) : (
              products.map((p) => {
                const minPrice = p.packages.length > 0 ? Math.min(...p.packages.map((k) => k.discountedPrice)) : 0;
                return (
                  <div key={p.id} className="ac-card flex items-center justify-between gap-3 rounded-2xl p-3.5">
                    <div className="flex items-center gap-3 min-w-0">
                      {p.imageUrl ? (
                        <img
                          src={p.imageUrl.startsWith('/src/assets/') ? `.${p.imageUrl}` : p.imageUrl}
                          alt={p.name}
                          referrerPolicy="no-referrer"
                          className="h-11 w-11 shrink-0 rounded-xl object-cover bg-slate-900 border border-slate-200 dark:border-slate-700"
                        />
                      ) : (
                        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-400">
                          <Package className="h-4 w-4" />
                        </div>
                      )}
                      <div className="min-w-0">
                        <p className="font-display text-sm font-extrabold text-slate-900 dark:text-white truncate">{p.name}</p>
                        <p className="text-xs text-slate-500">
                          {p.category} · From {formatMoney(minPrice, p.currency)} · {p.packages.length} plans
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          setEditingProd({
                            id: p.id,
                            name: p.name,
                            category: p.category,
                            description: p.description,
                            imageUrl: p.imageUrl,
                            imageStyle: p.imageStyle,
                            currency: p.currency || 'USD',
                            availability: p.availability,
                            deliveryInfo: p.deliveryInfo,
                            isPopular: p.isPopular,
                            isRecent: p.isRecent,
                            packages: p.packages.length > 0 ? packagesToRows(p.packages) : createDefaultPackageRows(),
                          })
                        }
                        className="h-8 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 text-xs font-bold"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await deleteProduct(p.id);
                            flash('Product deleted.', 'success');
                          } catch (err) {
                            flash(err instanceof Error ? err.message : 'Failed to delete product.', 'error');
                          }
                        }}
                        aria-label="Delete product"
                        className="flex h-8 w-8 items-center justify-center rounded-lg bg-red-50 dark:bg-red-500/15 text-red-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* CATEGORIES */}
      {tab === 'categories' && (
        <div className="space-y-4">
          <form onSubmit={handleAddCategory} className="flex gap-2">
            <input
              type="text"
              value={newCatName}
              onChange={(e) => setNewCatName(e.target.value)}
              placeholder="New category name"
              className="h-10 flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm"
            />
            <button type="submit" className="inline-flex h-10 items-center gap-1.5 rounded-xl ac-btn-gradient px-4 text-xs font-bold text-white whitespace-nowrap">
              <Save className="h-3.5 w-3.5" />
              Save Category
            </button>
          </form>

          <div className="space-y-2">
            {[...categories]
              .sort((a, b) => a.sortOrder - b.sortOrder)
              .map((c) => (
                <div key={c.id} className="ac-card flex items-center justify-between rounded-2xl p-3.5">
                  <div>
                    <p className="font-bold text-sm text-slate-900 dark:text-white">{c.name}</p>
                    <p className="text-[11px] text-slate-500">Sort Order: {c.sortOrder}</p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button type="button" onClick={() => moveCategory(c, -1)} className="h-8 w-8 flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700">
                      <ArrowUp className="h-4 w-4" />
                    </button>
                    <button type="button" onClick={() => moveCategory(c, 1)} className="h-8 w-8 flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700">
                      <ArrowDown className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await deleteCategory(c.id);
                          flash('Category removed.', 'success');
                        } catch (err) {
                          flash(err instanceof Error ? err.message : 'Failed to remove category.', 'error');
                        }
                      }}
                      className="h-8 w-8 flex items-center justify-center rounded-lg bg-red-50 dark:bg-red-500/15 text-red-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
          </div>
        </div>
      )}

      {/* ORDERS */}
      {tab === 'orders' && (
        <div className="space-y-3">
          <input
            type="text"
            value={orderSearch}
            onChange={(e) => setOrderSearch(e.target.value)}
            placeholder="Search orders by code, product, email, method, or TrxID..."
            className="h-10 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm"
          />
          {filteredOrders.length === 0 ? (
            <div className="ac-card rounded-2xl p-8 text-center text-xs text-slate-500">No orders found.</div>
          ) : (
            filteredOrders.map((o) => (
              <div key={o.id} className="ac-card rounded-2xl p-4 space-y-2.5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-mono text-xs font-bold text-slate-500">{o.orderCode}</span>
                      {o.paymentMethod && (
                        <span
                          className={`rounded-md px-2 py-0.5 text-[10px] font-extrabold text-white ${
                            o.paymentMethod === 'bKash'
                              ? 'bg-pink-600'
                              : o.paymentMethod === 'Nagad'
                              ? 'bg-orange-500'
                              : 'bg-blue-600'
                          }`}
                        >
                          {o.paymentMethod}
                        </span>
                      )}
                      {o.paymentStatus && (
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            o.paymentStatus === 'Paid' || o.paymentStatus === 'Verified'
                              ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300'
                              : o.paymentStatus === 'Rejected'
                              ? 'bg-red-100 text-red-700 dark:bg-red-500/20 dark:text-red-300'
                              : 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300'
                          }`}
                        >
                          {o.paymentStatus}
                        </span>
                      )}
                    </div>
                    <h3 className="font-display text-sm font-extrabold text-slate-900 dark:text-white">
                      {o.productName} — {o.packageLabel}
                    </h3>
                    <p className="text-xs text-slate-500 truncate">
                      {o.userEmail || o.userId}
                      {o.senderNumber ? ` · Sender: ${o.senderNumber}` : ''}
                    </p>
                    {o.transactionId && (
                      <div className="flex flex-wrap items-center gap-1.5">
                        <code className="rounded-lg bg-slate-100 dark:bg-slate-800 px-2 py-0.5 font-mono text-[11px] font-extrabold text-slate-900 dark:text-white">
                          TrxID: {o.transactionId}
                        </code>
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              await navigator.clipboard.writeText(o.transactionId!);
                              setCopiedTrxId(`ord-${o.id}`);
                              window.setTimeout(() => setCopiedTrxId(null), 1500);
                            } catch {
                              setCopiedTrxId(null);
                            }
                          }}
                          className="inline-flex h-6 items-center gap-1 rounded-md border border-slate-200 dark:border-slate-700 px-1.5 text-[10px] font-bold text-slate-600 dark:text-slate-300"
                        >
                          {copiedTrxId === `ord-${o.id}` ? <Check className="h-3 w-3 text-emerald-500" /> : <Copy className="h-3 w-3" />}
                          {copiedTrxId === `ord-${o.id}` ? 'Copied' : 'Copy'}
                        </button>
                      </div>
                    )}
                    {o.note && (
                      <p className="text-[11px] text-slate-600 dark:text-slate-300">
                        <strong>Note:</strong> {o.note}
                      </p>
                    )}
                  </div>
                  <div className="text-right shrink-0 tabular-nums">
                    <span className="font-display text-base font-extrabold text-blue-700 dark:text-blue-400">
                      {formatMoney(o.price, o.currency)}
                    </span>
                    {o.currency !== 'BDT' && o.amountBdt ? (
                      <p className="text-[11px] font-bold text-slate-500">
                        ৳{Number(o.amountBdt).toFixed(2)}
                      </p>
                    ) : null}
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row gap-2">
                  <div className="flex flex-1 gap-1.5">
                    <input
                      type="text"
                      placeholder="Delivery key / license code"
                      value={deliveryDrafts[o.id] ?? o.deliveryCode ?? ''}
                      onChange={(e) => setDeliveryDrafts((d) => ({ ...d, [o.id]: e.target.value }))}
                      className="h-9 flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs font-mono"
                    />
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await updateOrderStatus(
                            o.id,
                            o.status,
                            deliveryDrafts[o.id] ?? o.deliveryCode ?? '',
                            undefined,
                            o.paymentStatus
                          );
                          flash(`Saved delivery key for ${o.orderCode}.`, 'success');
                        } catch (err) {
                          flash(err instanceof Error ? err.message : 'Failed to save key.', 'error');
                        }
                      }}
                      className="h-9 shrink-0 rounded-xl ac-btn-gradient px-3 text-xs font-bold text-white"
                    >
                      Save Key
                    </button>
                  </div>

                  {o.paymentMethod && (
                    <select
                      aria-label="Payment status"
                      value={o.paymentStatus || 'Pending'}
                      onChange={async (e) => {
                        const nextPay = e.target.value as NonNullable<Order['paymentStatus']>;
                        try {
                          await updateOrderStatus(
                            o.id,
                            o.status,
                            deliveryDrafts[o.id] ?? o.deliveryCode,
                            undefined,
                            nextPay
                          );
                          flash(`Order ${o.orderCode} payment marked ${nextPay}.`, 'success');
                        } catch (err) {
                          flash(err instanceof Error ? err.message : 'Failed to update payment status.', 'error');
                        }
                      }}
                      className="h-9 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 text-xs font-bold"
                    >
                      <option value="Pending">Pay: Pending</option>
                      <option value="Verified">Pay: Verified</option>
                      <option value="Paid">Pay: Paid</option>
                      <option value="Rejected">Pay: Rejected</option>
                    </select>
                  )}

                  <select
                    aria-label="Order status"
                    value={o.status}
                    onChange={async (e) => {
                      const nextStatus = e.target.value as OrderStatus;
                      try {
                        await updateOrderStatus(
                          o.id,
                          nextStatus,
                          deliveryDrafts[o.id] ?? o.deliveryCode,
                          undefined,
                          o.paymentStatus
                        );
                        flash(`Order ${o.orderCode} marked ${nextStatus}.`, 'success');
                      } catch (err) {
                        flash(err instanceof Error ? err.message : 'Failed to update order.', 'error');
                      }
                    }}
                    className="h-9 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 text-xs font-bold"
                  >
                    <option value="Pending">Pending</option>
                    <option value="Processing">Processing</option>
                    <option value="Completed">Completed</option>
                    <option value="Cancelled">Cancelled</option>
                    <option value="Refunded">Refunded</option>
                  </select>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* USERS & PER-USER DISCOUNT % */}
      {tab === 'users' && (
        <div className="space-y-3">
          <div className="ac-card rounded-2xl p-3.5 text-xs text-slate-600 dark:text-slate-300 flex items-center gap-2">
            <Percent className="h-4 w-4 text-[#e11d2e] shrink-0" />
            <span>
              Set a custom <strong>% discount (0–90%)</strong> for any user. That user automatically sees discounted prices across the entire store.
            </span>
          </div>
          <input
            type="text"
            value={userSearch}
            onChange={(e) => setUserSearch(e.target.value)}
            placeholder="Search users by name, email, or Support ID..."
            className="h-10 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm"
          />
          {filteredUsers.length === 0 ? (
            <div className="ac-card rounded-2xl p-8 text-center text-xs text-slate-500">
              No registered users found yet.
            </div>
          ) : (
            filteredUsers.map((u) => {
              const currentPct = Number(u.discountPercent) || 0;
              const draftVal = discountDrafts[u.uid] ?? String(currentPct);
              return (
                <div key={u.uid} className="ac-card rounded-2xl p-4 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-bold text-sm text-slate-900 dark:text-white truncate flex items-center gap-2">
                        <span className="truncate">{u.fullName}</span>
                        <span className="font-mono text-[11px] text-slate-500 shrink-0">({u.supportId})</span>
                        {currentPct > 0 && (
                          <span className="rounded-full bg-red-100 dark:bg-red-500/20 px-2 py-0.5 text-[10px] font-extrabold text-[#b9091b] dark:text-red-200 shrink-0">
                            {currentPct}% OFF
                          </span>
                        )}
                      </p>
                      <p className="text-xs text-slate-500 truncate">
                        {u.email} · {u.role} ·{' '}
                        <strong className="text-blue-600 dark:text-blue-400 tabular-nums">
                          Wallet: ৳{(Number(u.walletBalance) || 0).toFixed(2)}
                        </strong>
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await toggleUserSuspended(u.uid, !u.isSuspended);
                          flash(`User ${u.isSuspended ? 'activated' : 'suspended'}.`, 'success');
                        } catch (err) {
                          flash(err instanceof Error ? err.message : 'Failed to update user status.', 'error');
                        }
                      }}
                      className={`h-8 shrink-0 rounded-lg px-3 text-xs font-bold ${
                        u.isSuspended
                          ? 'bg-emerald-600 text-white'
                          : 'bg-red-50 text-red-600 dark:bg-red-500/15 dark:text-red-300'
                      }`}
                    >
                      {u.isSuspended ? 'Activate' : 'Suspend'}
                    </button>
                  </div>

                  {/* Per-user Discount Editor */}
                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                    <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
                      User Discount (%):
                    </label>
                    <div className="relative w-24">
                      <input
                        type="number"
                        min={0}
                        max={90}
                        step="1"
                        value={draftVal}
                        onChange={(e) => setDiscountDrafts((prev) => ({ ...prev, [u.uid]: e.target.value }))}
                        className="h-8 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 pl-2.5 pr-6 text-xs font-bold tabular-nums"
                      />
                      <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-[11px] font-bold text-slate-400">
                        %
                      </span>
                    </div>
                    <button
                      type="button"
                      disabled={savingDiscountUid === u.uid}
                      onClick={async () => {
                        const pct = Math.min(90, Math.max(0, Number(draftVal) || 0));
                        setSavingDiscountUid(u.uid);
                        try {
                          await setUserDiscount(u.uid, pct);
                          setDiscountDrafts((prev) => ({ ...prev, [u.uid]: String(pct) }));
                          flash(`Saved ${pct}% discount for ${u.fullName}.`, 'success');
                        } catch (err) {
                          flash(err instanceof Error ? err.message : 'Failed to save user discount.', 'error');
                        } finally {
                          setSavingDiscountUid(null);
                        }
                      }}
                      className="inline-flex h-8 items-center gap-1 rounded-lg ac-btn-gradient px-3 text-xs font-bold text-white disabled:opacity-60"
                    >
                      <Save className="h-3.5 w-3.5" />
                      {savingDiscountUid === u.uid ? 'Saving...' : 'Save %'}
                    </button>
                  </div>

                  {/* Per-user Manual Wallet Add / Deduct */}
                  {(() => {
                    const wd = userWalletDrafts[u.uid] || { mode: 'credit' as const, amount: '', note: '' };
                    const isAdj = adjustingUserUid === u.uid;
                    return (
                      <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                        <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300 flex items-center gap-1">
                          <Wallet className="h-3.5 w-3.5 text-emerald-500" />
                          Wallet (৳):
                        </span>
                        <div className="flex rounded-lg border border-slate-200 dark:border-slate-700 overflow-hidden">
                          <button
                            type="button"
                            onClick={() =>
                              setUserWalletDrafts((prev) => ({
                                ...prev,
                                [u.uid]: { ...wd, mode: 'credit' },
                              }))
                            }
                            className={`h-8 px-2 text-[11px] font-extrabold ${
                              wd.mode === 'credit'
                                ? 'bg-emerald-600 text-white'
                                : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300'
                            }`}
                          >
                            + Add
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setUserWalletDrafts((prev) => ({
                                ...prev,
                                [u.uid]: { ...wd, mode: 'debit' },
                              }))
                            }
                            className={`h-8 px-2 text-[11px] font-extrabold ${
                              wd.mode === 'debit'
                                ? 'bg-red-600 text-white'
                                : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300'
                            }`}
                          >
                            - Deduct
                          </button>
                        </div>
                        <input
                          type="number"
                          min={0.01}
                          step="0.01"
                          value={wd.amount}
                          onChange={(e) =>
                            setUserWalletDrafts((prev) => ({
                              ...prev,
                              [u.uid]: { ...wd, amount: e.target.value },
                            }))
                          }
                          placeholder="Amount ৳"
                          className="h-8 w-24 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 text-xs font-bold tabular-nums"
                        />
                        <input
                          type="text"
                          value={wd.note}
                          onChange={(e) =>
                            setUserWalletDrafts((prev) => ({
                              ...prev,
                              [u.uid]: { ...wd, note: e.target.value },
                            }))
                          }
                          placeholder="Note / TrxID (optional)"
                          className="h-8 flex-1 min-w-[140px] rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 text-xs"
                        />
                        <button
                          type="button"
                          disabled={isAdj || !(Number(wd.amount) > 0)}
                          onClick={async () => {
                            const amt = Number(wd.amount);
                            if (!Number.isFinite(amt) || amt <= 0) {
                              flash('Enter a valid amount greater than ৳0.', 'error');
                              return;
                            }
                            setAdjustingUserUid(u.uid);
                            try {
                              const newBal = await adjustUserWallet({
                                targetUid: u.uid,
                                mode: wd.mode,
                                amount: amt,
                                reason: wd.note.trim() || undefined,
                              });
                              setUserWalletDrafts((prev) => ({
                                ...prev,
                                [u.uid]: { mode: wd.mode, amount: '', note: '' },
                              }));
                              flash(
                                `${wd.mode === 'credit' ? 'Added' : 'Deducted'} ৳${amt.toFixed(2)} for ${u.fullName}. New balance: ৳${newBal.toFixed(2)}`,
                                'success'
                              );
                            } catch (err) {
                              flash(err instanceof Error ? err.message : 'Wallet update failed.', 'error');
                            } finally {
                              setAdjustingUserUid(null);
                            }
                          }}
                          className={`inline-flex h-8 items-center gap-1 rounded-lg px-3 text-xs font-extrabold text-white disabled:opacity-50 ${
                            wd.mode === 'credit'
                              ? 'bg-emerald-600 hover:bg-emerald-700'
                              : 'bg-red-600 hover:bg-red-700'
                          }`}
                        >
                          {isAdj ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Wallet className="h-3.5 w-3.5" />
                          )}
                          {isAdj ? 'Saving...' : wd.mode === 'credit' ? 'Add ৳' : 'Deduct ৳'}
                        </button>
                      </div>
                    );
                  })()}
                </div>
              );
            })
          )}
        </div>
      )}

      {/* BANNERS (720x300 Auto-Slide every 5s) */}
      {tab === 'banners' && (
        <div className="space-y-4">
          {/* Quick Multi-Banner Upload */}
          <div className="ac-card rounded-3xl p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-base font-extrabold text-slate-900 dark:text-white">
                  Upload Banners (720 × 300)
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Pick 2, 3, or more images together. They auto-slide continuously every <strong>5 seconds</strong>.
                </p>
              </div>
              <span className="rounded-full bg-blue-50 dark:bg-blue-500/15 border border-blue-200 dark:border-blue-500/30 px-2.5 py-1 text-[10px] font-extrabold text-blue-700 dark:text-blue-300">
                720 × 300 • 5s Loop
              </span>
            </div>

            <input
              ref={multiBannerInputRef}
              type="file"
              accept="image/*"
              multiple
              onChange={handleBulkBannerUpload}
              className="sr-only"
              aria-label="Upload multiple 720x300 banners"
            />
            <button
              type="button"
              disabled={bulkUploadingBanners}
              onClick={() => multiBannerInputRef.current?.click()}
              className="flex w-full items-center justify-center gap-2.5 rounded-2xl border-2 border-dashed border-blue-300 dark:border-blue-500/40 bg-blue-50/50 dark:bg-blue-500/10 px-4 py-5 text-center hover:border-blue-500 transition disabled:opacity-60"
            >
              {bulkUploadingBanners ? (
                <>
                  <Loader2 className="h-5 w-5 animate-spin text-blue-600 dark:text-blue-400" />
                  <span className="text-xs sm:text-sm font-bold text-slate-800 dark:text-white">
                    {bulkBannerStatus || 'Uploading banners...'}
                  </span>
                </>
              ) : (
                <>
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white shadow-sm">
                    <ImagePlus className="h-5 w-5" />
                  </span>
                  <span className="text-left">
                    <span className="block text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white">
                      Select 2–3+ Banner Images at Once
                    </span>
                    <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                      Recommended size: 720 × 300 px (PNG, JPG, WEBP)
                    </span>
                  </span>
                </>
              )}
            </button>
          </div>

          {/* Single Banner Add / Edit Form */}
          <form onSubmit={handleAddBanner} className="ac-card rounded-3xl p-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="sm:col-span-2 flex items-center justify-between gap-2">
              <h2 className="font-display text-base font-extrabold text-slate-900 dark:text-white">
                {bannerForm.id ? 'Edit Banner' : 'Add Single Banner (Optional Text / Link)'}
              </h2>
              {bannerForm.id && (
                <button
                  type="button"
                  onClick={() =>
                    setBannerForm({ id: '', title: '', subtitle: '', imageUrl: '', ctaText: '', ctaLink: '', sortOrder: banners.length + 1, active: true })
                  }
                  className="text-xs font-bold text-slate-500 hover:text-slate-800 dark:hover:text-white"
                >
                  Cancel Edit
                </button>
              )}
            </div>
            <input
              type="text"
              placeholder="Banner Title (optional)"
              value={bannerForm.title}
              onChange={(e) => setBannerForm((b) => ({ ...b, title: e.target.value }))}
              className="h-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm"
            />
            <input
              type="text"
              placeholder="Subtitle (leave blank for clean image banner)"
              value={bannerForm.subtitle || ''}
              onChange={(e) => setBannerForm((b) => ({ ...b, subtitle: e.target.value }))}
              className="h-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm"
            />
            <input
              type="text"
              placeholder="Button Text (optional)"
              value={bannerForm.ctaText || ''}
              onChange={(e) => setBannerForm((b) => ({ ...b, ctaText: e.target.value }))}
              className="h-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                placeholder="Click Link (optional)"
                value={bannerForm.ctaLink || ''}
                onChange={(e) => setBannerForm((b) => ({ ...b, ctaLink: e.target.value }))}
                className="h-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs"
              />
              <input
                type="number"
                min={1}
                placeholder="Order"
                value={bannerForm.sortOrder}
                onChange={(e) => setBannerForm((b) => ({ ...b, sortOrder: Number(e.target.value) || 1 }))}
                className="h-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs"
              />
            </div>
            <label className="sm:col-span-2 inline-flex items-center gap-2 text-xs font-semibold">
              <input
                type="checkbox"
                checked={bannerForm.active}
                onChange={(e) => setBannerForm((b) => ({ ...b, active: e.target.checked }))}
              />
              Active (include in 5-second rotation)
            </label>
            <div className="sm:col-span-2">
              <ImageUploadField
                label="Banner Image (720 × 300)"
                required
                value={bannerForm.imageUrl}
                onChange={(url) => setBannerForm((b) => ({ ...b, imageUrl: url }))}
                folder="banners"
                maxDim={960}
                aspect="banner"
                placeholder="Or paste 720×300 banner image URL"
              />
            </div>
            <button
              type="submit"
              disabled={savingBanner}
              className="inline-flex h-11 items-center justify-center gap-1.5 rounded-xl ac-btn-gradient text-xs font-bold text-white sm:col-span-2 disabled:opacity-60"
            >
              <Save className="h-4 w-4" />
              {savingBanner ? 'Saving Banner...' : bannerForm.id ? 'Save Banner Changes' : 'Save Banner'}
            </button>
          </form>

          {/* Saved Banners List */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {[...banners]
              .sort((a, b) => a.sortOrder - b.sortOrder)
              .map((b) => (
                <div key={b.id} className="ac-card overflow-hidden rounded-2xl">
                  <div className="aspect-[720/300] w-full bg-black overflow-hidden">
                    <img
                      src={b.imageUrl.startsWith('/src/assets/') ? `.${b.imageUrl}` : b.imageUrl}
                      alt={b.title}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <div className="p-3 flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-bold text-sm truncate">{b.title}</p>
                      <p className="text-[11px] text-slate-500">Order {b.sortOrder} · {b.active ? 'Active' : 'Hidden'}</p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => moveBanner(b, -1)}
                        aria-label="Move banner earlier"
                        className="h-8 w-8 flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveBanner(b, 1)}
                        aria-label="Move banner later"
                        className="h-8 w-8 flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleBannerActive(b)}
                        className={`h-8 rounded-lg px-2 text-[11px] font-bold ${
                          b.active
                            ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
                            : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                        }`}
                      >
                        {b.active ? 'On' : 'Off'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setBannerForm({ ...b })}
                        className="h-8 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 text-xs font-bold"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await deleteBanner(b.id);
                            flash('Banner deleted.', 'success');
                          } catch (err) {
                            flash(err instanceof Error ? err.message : 'Failed to delete banner.', 'error');
                          }
                        }}
                        aria-label="Delete banner"
                        className="h-8 w-8 flex items-center justify-center rounded-lg bg-red-50 dark:bg-red-500/15 text-red-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
          </div>
        </div>
      )}

      {/* TUTORIALS */}
      {tab === 'tutorials' && (
        <div className="space-y-4">
          <form onSubmit={handleAddTutorial} className="ac-card rounded-3xl p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-base font-extrabold text-slate-900 dark:text-white">
                {tutForm.id ? 'Edit Tutorial' : 'Add Tutorial'}
              </h2>
              {tutForm.id && (
                <button
                  type="button"
                  onClick={() =>
                    setTutForm({ id: '', title: '', category: 'Getting Started', duration: '3:00', description: '', thumbnailUrl: '', videoUrl: '', stepsText: '' })
                  }
                  className="text-xs font-bold text-slate-500 hover:text-slate-800 dark:hover:text-white"
                >
                  Cancel Edit
                </button>
              )}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
              <input
                type="text"
                required
                placeholder="Tutorial Title"
                value={tutForm.title}
                onChange={(e) => setTutForm((f) => ({ ...f, title: e.target.value }))}
                className="h-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs sm:col-span-2"
              />
              <input
                type="text"
                placeholder="Category"
                value={tutForm.category}
                onChange={(e) => setTutForm((f) => ({ ...f, category: e.target.value }))}
                className="h-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs"
              />
              <input
                type="text"
                placeholder="Duration (e.g. 4:10)"
                value={tutForm.duration}
                onChange={(e) => setTutForm((f) => ({ ...f, duration: e.target.value }))}
                className="h-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs"
              />
            </div>
            <input
              type="text"
              placeholder="Video URL (YouTube embed or direct link)"
              value={tutForm.videoUrl}
              onChange={(e) => setTutForm((f) => ({ ...f, videoUrl: e.target.value }))}
              className="h-10 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs"
            />
            <ImageUploadField
              label="Thumbnail Image (optional)"
              value={tutForm.thumbnailUrl}
              onChange={(url) => setTutForm((f) => ({ ...f, thumbnailUrl: url }))}
              folder="tutorials"
              maxDim={640}
              aspect="wide"
              placeholder="Or paste thumbnail URL"
            />
            <textarea
              rows={2}
              placeholder="Description"
              value={tutForm.description}
              onChange={(e) => setTutForm((f) => ({ ...f, description: e.target.value }))}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-3 text-xs"
            />
            <textarea
              rows={3}
              placeholder="Steps (one per line)"
              value={tutForm.stepsText}
              onChange={(e) => setTutForm((f) => ({ ...f, stepsText: e.target.value }))}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-3 text-xs"
            />
            <button
              type="submit"
              disabled={savingTutorial}
              className="inline-flex h-11 w-full items-center justify-center gap-1.5 rounded-xl ac-btn-gradient text-xs font-bold text-white disabled:opacity-60"
            >
              <Save className="h-4 w-4" />
              {savingTutorial ? 'Saving Tutorial...' : tutForm.id ? 'Save Tutorial Changes' : 'Save Tutorial'}
            </button>
          </form>

          <div className="space-y-2">
            {tutorials.map((t) => (
              <div key={t.id} className="ac-card flex items-center justify-between gap-2 rounded-2xl p-3.5">
                <div className="min-w-0">
                  <p className="font-bold text-sm truncate">{t.title}</p>
                  <p className="text-xs text-slate-500">{t.category} · {t.steps.length} steps</p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      setTutForm({
                        id: t.id,
                        title: t.title,
                        category: t.category,
                        duration: t.duration || '',
                        description: t.description,
                        thumbnailUrl: t.thumbnailUrl || '',
                        videoUrl: t.videoUrl || '',
                        stepsText: t.steps.join('\n'),
                      })
                    }
                    className="h-8 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 text-xs font-bold"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await deleteTutorial(t.id);
                        flash('Tutorial removed.', 'success');
                      } catch (err) {
                        flash(err instanceof Error ? err.message : 'Failed to remove tutorial.', 'error');
                      }
                    }}
                    aria-label="Delete tutorial"
                    className="h-8 w-8 flex items-center justify-center rounded-lg bg-red-50 dark:bg-red-500/15 text-red-600"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* SUPPORT TICKETS */}
      {tab === 'support' && (
        <div className="space-y-3">
          {tickets.length === 0 ? (
            <div className="ac-card rounded-2xl p-8 text-center text-xs text-slate-500">No support tickets yet.</div>
          ) : (
            tickets.map((t) => (
              <div key={t.id} className="ac-card rounded-2xl p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <p className="font-bold text-sm">{t.subject}</p>
                  <span className="font-mono text-xs text-slate-500">{t.supportId}</span>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300">{t.message}</p>
                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder="Write reply..."
                    value={replyDrafts[t.id] ?? t.adminReply ?? ''}
                    onChange={(e) => setReplyDrafts((r) => ({ ...r, [t.id]: e.target.value }))}
                    className="h-9 flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs"
                  />
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await replySupportTicket(t.id, 'Resolved', replyDrafts[t.id] || 'Resolved by support.');
                        flash('Ticket reply saved & resolved.', 'success');
                      } catch (err) {
                        flash(err instanceof Error ? err.message : 'Failed to save ticket reply.', 'error');
                      }
                    }}
                    className="h-9 rounded-xl ac-btn-gradient px-3 text-xs font-bold text-white"
                  >
                    Save & Resolve
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* FOOTER, BRAND & SOCIAL LINKS */}
      {tab === 'footer' && (
        <form
          onSubmit={(e) => handleSaveSettings(e, 'Footer, logo & social links saved!')}
          className="ac-card rounded-3xl p-5 space-y-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
            <div>
              <h2 className="font-display text-lg font-extrabold text-slate-900 dark:text-white">
                Brand, Logo, Footer & Social Links
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Customize every heading, label, link, logo, and description on your website.
              </p>
            </div>
            <button
              type="submit"
              disabled={savingSettings}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl ac-btn-gradient px-5 text-xs font-bold text-white disabled:opacity-60"
            >
              <Save className="h-4 w-4" />
              {savingSettings ? 'Saving...' : 'Save Footer & Brand'}
            </button>
          </div>

          {/* Brand & Logo */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display text-sm font-extrabold text-slate-900 dark:text-white">Brand & Logo</h3>
              <button
                type="button"
                onClick={() => setSettingsDraft((s) => ({ ...s, logoUrl: DEFAULT_LOGO_URL }))}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 text-[11px] font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Use Default Logo
              </button>
            </div>
            <ImageUploadField
              label="Website Logo (Header, Footer & Banner)"
              value={settingsDraft.logoUrl || ''}
              onChange={(url) => setSettingsDraft((s) => ({ ...s, logoUrl: url }))}
              folder="logos"
              maxDim={320}
              aspect="square"
              placeholder="Leave blank for default ADMIN CHEATS logo, or paste URL"
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[10px] font-bold text-slate-500 mb-1">Website Name</label>
                <input
                  type="text"
                  required
                  value={settingsDraft.siteName}
                  onChange={(e) => setSettingsDraft((s) => ({ ...s, siteName: e.target.value }))}
                  placeholder="ADMIN CHEATS"
                  className="h-10 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-500 mb-1">Domain Label</label>
                <input
                  type="text"
                  value={settingsDraft.domainLabel || ''}
                  onChange={(e) => setSettingsDraft((s) => ({ ...s, domainLabel: e.target.value }))}
                  placeholder="admincheats.store"
                  className="h-10 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs"
                />
              </div>
            </div>
            <div>
              <label className="block text-[10px] font-bold text-slate-500 mb-1">Tagline (under logo in Footer)</label>
              <input
                type="text"
                value={settingsDraft.tagline || ''}
                onChange={(e) => setSettingsDraft((s) => ({ ...s, tagline: e.target.value }))}
                placeholder="Gaming & digital products marketplace"
                className="h-10 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-slate-500 mb-1">Footer Description</label>
              <textarea
                rows={2}
                value={settingsDraft.footerDescription || ''}
                onChange={(e) => setSettingsDraft((s) => ({ ...s, footerDescription: e.target.value }))}
                placeholder="Choose a gaming product or digital license..."
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-3 text-xs"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-slate-500 mb-1">Copyright Line</label>
              <input
                type="text"
                value={settingsDraft.copyrightText || ''}
                onChange={(e) => setSettingsDraft((s) => ({ ...s, copyrightText: e.target.value }))}
                placeholder={`© ${new Date().getFullYear()} ${settingsDraft.siteName || 'ADMIN CHEATS'}. All rights reserved.`}
                className="h-10 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs"
              />
            </div>
          </div>

          {/* Footer Menu Headings & Labels */}
          <div className="space-y-3 border-t border-slate-100 dark:border-slate-800 pt-5">
            <h3 className="font-display text-sm font-extrabold text-slate-900 dark:text-white">
              Footer Headings & Link Labels
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[10px] font-bold text-slate-500 mb-1">Column 1 Heading</label>
                <input
                  type="text"
                  value={settingsDraft.footerExploreTitle || ''}
                  onChange={(e) => setSettingsDraft((s) => ({ ...s, footerExploreTitle: e.target.value }))}
                  placeholder="Explore"
                  className="h-9 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-500 mb-1">Column 2 Heading</label>
                <input
                  type="text"
                  value={settingsDraft.footerAccountTitle || ''}
                  onChange={(e) => setSettingsDraft((s) => ({ ...s, footerAccountTitle: e.target.value }))}
                  placeholder="Your Account"
                  className="h-9 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-500 mb-1">Browse Products Label</label>
                <input
                  type="text"
                  value={settingsDraft.footerBrowseLabel || ''}
                  onChange={(e) => setSettingsDraft((s) => ({ ...s, footerBrowseLabel: e.target.value }))}
                  placeholder="Browse Products"
                  className="h-9 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-500 mb-1">Tutorials Label</label>
                <input
                  type="text"
                  value={settingsDraft.footerTutorialsLabel || ''}
                  onChange={(e) => setSettingsDraft((s) => ({ ...s, footerTutorialsLabel: e.target.value }))}
                  placeholder="Guides & Tutorials"
                  className="h-9 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-500 mb-1">My Account Label</label>
                <input
                  type="text"
                  value={settingsDraft.footerAccountLabel || ''}
                  onChange={(e) => setSettingsDraft((s) => ({ ...s, footerAccountLabel: e.target.value }))}
                  placeholder="My Account"
                  className="h-9 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-500 mb-1">Order History Label</label>
                <input
                  type="text"
                  value={settingsDraft.footerOrdersLabel || ''}
                  onChange={(e) => setSettingsDraft((s) => ({ ...s, footerOrdersLabel: e.target.value }))}
                  placeholder="Order History"
                  className="h-9 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[10px] font-bold text-slate-500 mb-1">Customer Support Label</label>
                <input
                  type="text"
                  value={settingsDraft.footerSupportLabel || ''}
                  onChange={(e) => setSettingsDraft((s) => ({ ...s, footerSupportLabel: e.target.value }))}
                  placeholder="Customer Support"
                  className="h-9 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs"
                />
              </div>
            </div>
          </div>

          {/* Dedicated Customer Support Links (Separate from Social Media Links) */}
          <div className="space-y-3 border-t border-slate-100 dark:border-slate-800 pt-5">
            <div className="rounded-2xl border border-red-200/80 dark:border-red-500/30 bg-red-50/50 dark:bg-red-500/10 p-4 space-y-3">
              <div>
                <h3 className="font-display text-sm font-extrabold text-slate-900 dark:text-white">
                  Support Links (Separate: Need help?, Footer Support &amp; Set Up)
                </h3>
                <p className="text-[11px] text-slate-600 dark:text-slate-300">
                  Set separate WhatsApp, Telegram, and Discord links strictly for Customer Support. If left blank, they automatically fall back to your regular Social Media links below.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-[10px] font-bold text-emerald-700 dark:text-emerald-300 mb-1">
                    Support WhatsApp Link
                  </label>
                  <input
                    type="text"
                    value={settingsDraft.supportWhatsappUrl || ''}
                    onChange={(e) => setSettingsDraft((s) => ({ ...s, supportWhatsappUrl: e.target.value }))}
                    placeholder="https://wa.me/..."
                    className="h-9 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-sky-700 dark:text-sky-300 mb-1">
                    Support Telegram Link
                  </label>
                  <input
                    type="text"
                    value={settingsDraft.supportTelegramUrl || ''}
                    onChange={(e) => setSettingsDraft((s) => ({ ...s, supportTelegramUrl: e.target.value }))}
                    placeholder="https://t.me/..."
                    className="h-9 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-indigo-700 dark:text-indigo-300 mb-1">
                    Support Discord Link
                  </label>
                  <input
                    type="text"
                    value={settingsDraft.supportDiscordUrl || ''}
                    onChange={(e) => setSettingsDraft((s) => ({ ...s, supportDiscordUrl: e.target.value }))}
                    placeholder="https://discord.gg/..."
                    className="h-9 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Social Media & Contact Links */}
          <div className="space-y-3 border-t border-slate-100 dark:border-slate-800 pt-5">
            <div>
              <h3 className="font-display text-sm font-extrabold text-slate-900 dark:text-white">
                Social Media &amp; Community Links
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Used for Homepage social cards, Footer icons, and fallback Set Up / community links. Leave blank to hide.
              </p>
            </div>

            {[
              { label: 'Instagram', urlKey: 'instagramUrl', subKey: 'instagramSub', urlPlaceholder: 'https://instagram.com/...', subPlaceholder: 'Visit our profile' },
              { label: 'Telegram', urlKey: 'telegramUrl', subKey: 'telegramSub', urlPlaceholder: 'https://t.me/...', subPlaceholder: 'Join our channel' },
              { label: 'WhatsApp', urlKey: 'whatsappUrl', subKey: 'whatsappSub', urlPlaceholder: 'https://wa.me/...', subPlaceholder: 'Chat with support' },
              { label: 'Discord', urlKey: 'discordUrl', subKey: 'discordSub', urlPlaceholder: 'https://discord.gg/...', subPlaceholder: 'Join our community' },
              { label: 'YouTube', urlKey: 'youtubeUrl', subKey: 'youtubeSub', urlPlaceholder: 'https://youtube.com/...', subPlaceholder: 'Watch tutorials' },
              { label: 'Support Email', urlKey: 'supportEmail', subKey: 'emailSub', urlPlaceholder: 'support@yourdomain.com', subPlaceholder: 'Send us a message' },
            ].map((item) => (
              <div key={item.urlKey} className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 mb-1">{item.label} Link</label>
                  <input
                    type="text"
                    value={(settingsDraft[item.urlKey as keyof SiteSettings] as string) || ''}
                    onChange={(e) => setSettingsDraft((s) => ({ ...s, [item.urlKey]: e.target.value }))}
                    placeholder={item.urlPlaceholder}
                    className="h-9 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 mb-1">{item.label} Subtitle</label>
                  <input
                    type="text"
                    value={(settingsDraft[item.subKey as keyof SiteSettings] as string) || ''}
                    onChange={(e) => setSettingsDraft((s) => ({ ...s, [item.subKey]: e.target.value }))}
                    placeholder={item.subPlaceholder}
                    className="h-9 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs"
                  />
                </div>
              </div>
            ))}

            <div>
              <label className="block text-[10px] font-bold text-slate-500 mb-1">Facebook Link (Footer)</label>
              <input
                type="text"
                value={settingsDraft.facebookUrl || ''}
                onChange={(e) => setSettingsDraft((s) => ({ ...s, facebookUrl: e.target.value }))}
                placeholder="https://facebook.com/..."
                className="h-9 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={savingSettings}
            className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl ac-btn-gradient text-sm font-bold text-white disabled:opacity-60"
          >
            <Save className="h-4 w-4" />
            {savingSettings ? 'Saving Changes...' : 'Save Footer, Brand & Links'}
          </button>
        </form>
      )}

      {/* SETTINGS & DISCOUNTS */}
      {tab === 'settings' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <form
            onSubmit={(e) => handleSaveSettings(e, 'Website settings saved!')}
            className="lg:col-span-7 ac-card rounded-3xl p-5 space-y-5 h-fit"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-base font-extrabold text-slate-900 dark:text-white">
                Store Settings & Discounts
              </h2>
              <button
                type="submit"
                disabled={savingSettings}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl ac-btn-gradient px-4 text-xs font-bold text-white disabled:opacity-60"
              >
                <Save className="h-3.5 w-3.5" />
                {savingSettings ? 'Saving...' : 'Save'}
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-[10px] font-bold text-slate-500 mb-1">
                  Top Announcement Banner (leave blank to hide)
                </label>
                <input
                  type="text"
                  value={settingsDraft.announcement || ''}
                  onChange={(e) => setSettingsDraft((s) => ({ ...s, announcement: e.target.value }))}
                  placeholder="Optional welcome message or promo..."
                  className="h-10 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-500 mb-1">Search Bar Placeholder</label>
                <input
                  type="text"
                  value={settingsDraft.searchPlaceholder || ''}
                  onChange={(e) => setSettingsDraft((s) => ({ ...s, searchPlaceholder: e.target.value }))}
                  placeholder="Search gaming tools, packages, or categories..."
                  className="h-10 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs"
                />
              </div>
              <div className="rounded-2xl border border-slate-200 dark:border-slate-700/80 bg-slate-50/70 dark:bg-slate-900/50 p-3.5 space-y-1.5">
                <label className="block text-xs font-extrabold text-slate-800 dark:text-white">
                  Global Storewide Discount (%)
                </label>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Applies to every visitor (0 = off). For individual users, set their VIP % in the <strong>Users & %</strong> tab.
                </p>
                <div className="relative w-32 pt-1">
                  <input
                    type="number"
                    min={0}
                    max={90}
                    step="1"
                    value={settingsDraft.globalDiscountPercent ?? 0}
                    onChange={(e) =>
                      setSettingsDraft((s) => ({
                        ...s,
                        globalDiscountPercent: Math.min(90, Math.max(0, Number(e.target.value) || 0)),
                      }))
                    }
                    className="h-10 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 pl-3 pr-8 text-sm font-bold tabular-nums"
                  />
                  <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 pt-1 text-xs font-bold text-slate-400">
                    %
                  </span>
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={savingSettings}
              className="inline-flex h-11 w-full items-center justify-center gap-1.5 rounded-xl ac-btn-gradient text-xs font-bold text-white disabled:opacity-60"
            >
              <Save className="h-4 w-4" />
              {savingSettings ? 'Saving Settings...' : 'Save Settings'}
            </button>
          </form>

          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!annTitle.trim() || !annMessage.trim()) return;
              try {
                await publishAnnouncement(annTitle, annMessage);
                setAnnTitle('');
                setAnnMessage('');
                flash('Announcement published & saved.', 'success');
              } catch (err) {
                flash(err instanceof Error ? err.message : 'Failed to publish announcement.', 'error');
              }
            }}
            className="lg:col-span-5 ac-card rounded-3xl p-5 space-y-3 h-fit"
          >
            <h2 className="font-display text-base font-extrabold">Publish Announcement</h2>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Sends a notification to all users and sets the top announcement banner.
            </p>
            <input
              type="text"
              required
              value={annTitle}
              onChange={(e) => setAnnTitle(e.target.value)}
              placeholder="Announcement Title"
              className="h-10 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs"
            />
            <textarea
              rows={3}
              required
              value={annMessage}
              onChange={(e) => setAnnMessage(e.target.value)}
              placeholder="Write your marketplace announcement..."
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-3 text-xs"
            />
            <button type="submit" className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-xl bg-[#e11d2e] text-xs font-bold text-white hover:bg-red-600 transition">
              <Save className="h-3.5 w-3.5" />
              Save & Broadcast
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
