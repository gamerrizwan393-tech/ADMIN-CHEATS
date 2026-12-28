import React, { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Database,
  DollarSign,
  Image as ImageIcon,
  Layers,
  MailCheck,
  MessageSquare,
  Package,
  Plus,
  RefreshCw,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Trash2,
  Users,
  Video,
} from 'lucide-react';
import { Navigate } from 'react-router-dom';
import { isAdminEmail } from '../firebase/config';
import { useAuth } from '../hooks/useAuth';
import { useMarketplace } from '../hooks/useMarketplace';
import type { Banner, Category, OrderStatus, Product, ProductCurrency, ProductPackage, SiteSettings, Tutorial } from '../types';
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

type AdminTab = 'overview' | 'products' | 'categories' | 'orders' | 'users' | 'banners' | 'tutorials' | 'support' | 'settings';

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
    tickets,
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
  } = useMarketplace();

  const [tab, setTab] = useState<AdminTab>('overview');
  const [notice, setNotice] = useState('');
  const [orderSearch, setOrderSearch] = useState('');
  const [userSearch, setUserSearch] = useState('');

  const createEmptyProductDraft = () => ({
    id: undefined as string | undefined,
    name: '',
    category: categories[0]?.name || 'NON ROOT',
    description: '',
    imageUrl: '',
    imageStyle: 'square' as 'square' | 'wide',
    currency: 'BDT' as ProductCurrency,
    availability: 'In Stock' as Product['availability'],
    deliveryInfo: 'Instant digital license delivered to Order History',
    isPopular: true,
    isRecent: true,
    packages: createDefaultPackageRows(),
  });

  // Form states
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
  const [settingsDraft, setSettingsDraft] = useState<SiteSettings>(settings);
  const [savingSettings, setSavingSettings] = useState(false);

  useEffect(() => {
    setSettingsDraft(settings);
  }, [settings]);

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

  const flash = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice(''), 2800);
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
      flash('Please add at least one package with a label and price.');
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
    try {
      await upsertProduct(prod);
      setEditingProd(createEmptyProductDraft());
      flash(editingProd.id ? `Updated "${prod.name}".` : `Added "${prod.name}".`);
    } catch (err) {
      flash(err instanceof Error ? err.message : 'Failed to save product.');
    }
  };

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCatName.trim()) return;
    const cat: Category = {
      id: newCatName.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 32),
      name: newCatName.trim(),
      slug: newCatName.trim(),
      sortOrder: categories.length + 1,
      active: true,
    };
    await upsertCategory(cat);
    setNewCatName('');
    flash(`Added category "${cat.name}".`);
  };

  const moveCategory = async (cat: Category, dir: -1 | 1) => {
    await upsertCategory({ ...cat, sortOrder: Math.max(1, cat.sortOrder + dir) });
  };

  const handleAddBanner = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bannerForm.title.trim()) return;
    if (!bannerForm.imageUrl.trim()) {
      flash('Please upload or paste a banner image first.');
      return;
    }
    const clean: Banner = {
      ...bannerForm,
      id: bannerForm.id || `ban-${Date.now().toString(36)}`,
    };
    try {
      await upsertBanner(clean);
      setBannerForm({ id: '', title: '', subtitle: '', imageUrl: '', ctaText: 'Browse Catalog', ctaLink: '/#catalog', sortOrder: banners.length + 2, active: true });
      flash('Banner saved.');
    } catch (err) {
      flash(err instanceof Error ? err.message : 'Failed to save banner.');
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
    try {
      await upsertTutorial(tut);
      setTutForm({ id: '', title: '', category: 'Getting Started', duration: '3:00', description: '', thumbnailUrl: '', videoUrl: '', stepsText: '' });
      flash(tutForm.id ? 'Tutorial updated.' : 'Tutorial published.');
    } catch (err) {
      flash(err instanceof Error ? err.message : 'Failed to save tutorial.');
    }
  };

  const tabs: { id: AdminTab; label: string; icon: React.ElementType }[] = [
    { id: 'overview', label: 'Overview', icon: ShieldCheck },
    { id: 'products', label: 'Products', icon: Package },
    { id: 'categories', label: 'Categories', icon: Layers },
    { id: 'orders', label: 'Orders', icon: ShoppingBag },
    { id: 'users', label: 'Users', icon: Users },
    { id: 'banners', label: 'Banners', icon: ImageIcon },
    { id: 'tutorials', label: 'Tutorials', icon: Video },
    { id: 'support', label: 'Tickets', icon: MessageSquare },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  const filteredOrders = allOrders.filter(
    (o) =>
      !orderSearch.trim() ||
      o.orderCode.toLowerCase().includes(orderSearch.toLowerCase()) ||
      o.productName.toLowerCase().includes(orderSearch.toLowerCase()) ||
      (o.userEmail || '').toLowerCase().includes(orderSearch.toLowerCase())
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
            Connected to live Cloud Firestore.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {!isDemoMode && (
            <button
              type="button"
              onClick={async () => {
                await seedFirestoreCatalog();
                flash('Seeded initial catalog to Firestore.');
              }}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 text-xs font-bold text-slate-700 dark:text-slate-200"
            >
              <Database className="h-3.5 w-3.5" />
              Seed Catalog
            </button>
          )}
          <button
            type="button"
            onClick={async () => {
              await refreshAdminData();
              flash('Dashboard refreshed.');
            }}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl ac-btn-gradient px-3.5 text-xs font-bold text-white"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </button>
        </div>
      </div>

      {notice && (
        <div className="rounded-2xl border border-emerald-200 dark:border-emerald-500/30 bg-emerald-50 dark:bg-emerald-500/10 px-4 py-2.5 text-xs font-bold text-emerald-800 dark:text-emerald-200">
          {notice}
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
            </button>
          );
        })}
      </div>

      {/* OVERVIEW */}
      {tab === 'overview' && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {[
            { label: 'Total Users', value: allUsers.length, cls: 'text-slate-900 dark:text-white' },
            { label: 'Total Products', value: products.length, cls: 'text-blue-600 dark:text-blue-400' },
            { label: 'Total Orders', value: allOrders.length, cls: 'text-indigo-600 dark:text-indigo-400' },
            { label: 'Pending Orders', value: pendingOrders, cls: 'text-amber-600 dark:text-amber-400' },
            { label: 'Completed', value: completedOrders, cls: 'text-emerald-600 dark:text-emerald-400' },
            { label: 'Total Sales', value: `$${totalSales.toFixed(2)}`, cls: 'text-[#e11d2e]' },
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

              {/* Quick-Add Preset Buttons */}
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
            <button type="submit" className="h-10 w-full rounded-xl ac-btn-gradient text-xs font-bold text-white flex items-center justify-center gap-1.5">
              <Plus className="h-4 w-4" />
              {editingProd.id ? 'Update Product' : 'Add Product'}
            </button>
          </form>

          <div className="lg:col-span-6 space-y-2.5">
            {products.map((p) => {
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
                      onClick={() => deleteProduct(p.id).then(() => flash('Product deleted.'))}
                      aria-label="Delete product"
                      className="flex h-8 w-8 items-center justify-center rounded-lg bg-red-50 dark:bg-red-500/15 text-red-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              );
            })}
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
            <button type="submit" className="h-10 rounded-xl ac-btn-gradient px-4 text-xs font-bold text-white whitespace-nowrap">
              Add Category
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
                      onClick={() => deleteCategory(c.id).then(() => flash('Category removed.'))}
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
            placeholder="Search orders by code, product, or email..."
            className="h-10 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm"
          />
          {filteredOrders.map((o) => (
            <div key={o.id} className="ac-card rounded-2xl p-4 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-mono text-xs font-bold text-slate-500">{o.orderCode}</span>
                  <h3 className="font-display text-sm font-extrabold text-slate-900 dark:text-white">
                    {o.productName} — {o.packageLabel}
                  </h3>
                  <p className="text-xs text-slate-500">{o.userEmail || o.userId}</p>
                </div>
                <span className="inline-flex items-center gap-1 font-display text-base font-extrabold text-blue-700 dark:text-blue-400 tabular-nums">
                  <DollarSign className="h-4 w-4" />
                  {o.price.toFixed(2)}
                </span>
              </div>

              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  placeholder="Delivery key / license code"
                  value={deliveryDrafts[o.id] ?? o.deliveryCode ?? ''}
                  onChange={(e) => setDeliveryDrafts((d) => ({ ...d, [o.id]: e.target.value }))}
                  className="h-9 flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs font-mono"
                />
                <select
                  value={o.status}
                  onChange={(e) =>
                    updateOrderStatus(o.id, e.target.value as OrderStatus, deliveryDrafts[o.id] ?? o.deliveryCode).then(() =>
                      flash(`Order ${o.orderCode} marked ${e.target.value}.`)
                    )
                  }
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
          ))}
        </div>
      )}

      {/* USERS */}
      {tab === 'users' && (
        <div className="space-y-3">
          <input
            type="text"
            value={userSearch}
            onChange={(e) => setUserSearch(e.target.value)}
            placeholder="Search users by name, email, or Support ID..."
            className="h-10 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm"
          />
          {filteredUsers.map((u) => (
            <div key={u.uid} className="ac-card flex items-center justify-between gap-3 rounded-2xl p-4">
              <div className="min-w-0">
                <p className="font-bold text-sm text-slate-900 dark:text-white truncate">
                  {u.fullName} <span className="font-mono text-[11px] text-slate-500">({u.supportId})</span>
                </p>
                <p className="text-xs text-slate-500 truncate">{u.email} · {u.role} · {u.diamondBalance} diamonds</p>
              </div>
              <button
                type="button"
                onClick={() => toggleUserSuspended(u.uid, !u.isSuspended).then(() => flash('User status updated.'))}
                className={`h-8 shrink-0 rounded-lg px-3 text-xs font-bold ${
                  u.isSuspended
                    ? 'bg-emerald-600 text-white'
                    : 'bg-red-50 text-red-600 dark:bg-red-500/15 dark:text-red-300'
                }`}
              >
                {u.isSuspended ? 'Activate' : 'Suspend'}
              </button>
            </div>
          ))}
        </div>
      )}

      {/* BANNERS */}
      {tab === 'banners' && (
        <div className="space-y-4">
          <form onSubmit={handleAddBanner} className="ac-card rounded-3xl p-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="sm:col-span-2 flex items-center justify-between gap-2">
              <h2 className="font-display text-base font-extrabold text-slate-900 dark:text-white">
                {bannerForm.id ? 'Edit Banner' : 'Add Banner'}
              </h2>
              {bannerForm.id && (
                <button
                  type="button"
                  onClick={() =>
                    setBannerForm({ id: '', title: '', subtitle: '', imageUrl: '', ctaText: 'Browse Catalog', ctaLink: '/#catalog', sortOrder: banners.length + 1, active: true })
                  }
                  className="text-xs font-bold text-slate-500 hover:text-slate-800 dark:hover:text-white"
                >
                  Cancel Edit
                </button>
              )}
            </div>
            <input
              type="text"
              required
              placeholder="Banner Title"
              value={bannerForm.title}
              onChange={(e) => setBannerForm((b) => ({ ...b, title: e.target.value }))}
              className="h-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm"
            />
            <input
              type="text"
              placeholder="Subtitle"
              value={bannerForm.subtitle || ''}
              onChange={(e) => setBannerForm((b) => ({ ...b, subtitle: e.target.value }))}
              className="h-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm"
            />
            <input
              type="text"
              placeholder="Button Text (e.g. Browse Catalog)"
              value={bannerForm.ctaText || ''}
              onChange={(e) => setBannerForm((b) => ({ ...b, ctaText: e.target.value }))}
              className="h-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                placeholder="Button Link (e.g. /categories)"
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
              Active (show on Home page)
            </label>
            <div className="sm:col-span-2">
              <ImageUploadField
                label="Banner Image"
                required
                value={bannerForm.imageUrl}
                onChange={(url) => setBannerForm((b) => ({ ...b, imageUrl: url }))}
                folder="banners"
                maxDim={960}
                aspect="wide"
                placeholder="Or paste banner image URL"
              />
            </div>
            <button type="submit" className="h-10 rounded-xl ac-btn-gradient text-xs font-bold text-white sm:col-span-2">
              {bannerForm.id ? 'Update Banner' : 'Save Banner'}
            </button>
          </form>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {banners.map((b) => (
              <div key={b.id} className="ac-card overflow-hidden rounded-2xl">
                <img src={b.imageUrl.startsWith('/src/assets/') ? `.${b.imageUrl}` : b.imageUrl} alt={b.title} referrerPolicy="no-referrer" className="h-32 w-full object-cover" />
                <div className="p-3 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-bold text-sm truncate">{b.title}</p>
                    <p className="text-[11px] text-slate-500">Order {b.sortOrder} · {b.active ? 'Active' : 'Hidden'}</p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => setBannerForm({ ...b })}
                      className="h-8 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 text-xs font-bold"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteBanner(b.id).then(() => flash('Banner deleted.'))}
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
            <button type="submit" className="h-10 w-full rounded-xl ac-btn-gradient text-xs font-bold text-white">
              {tutForm.id ? 'Update Tutorial' : 'Publish Tutorial'}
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
                    onClick={() => deleteTutorial(t.id).then(() => flash('Tutorial removed.'))}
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
          {tickets.map((t) => (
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
                  onClick={() => replySupportTicket(t.id, 'Resolved', replyDrafts[t.id] || 'Resolved by support.').then(() => flash('Ticket resolved.'))}
                  className="h-9 rounded-xl ac-btn-gradient px-3 text-xs font-bold text-white"
                >
                  Resolve
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* WEBSITE SETTINGS & ANNOUNCEMENTS */}
      {tab === 'settings' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setSavingSettings(true);
              try {
                const payload: SiteSettings = {
                  ...settingsDraft,
                  siteName: settingsDraft.siteName.trim().slice(0, 48) || 'ADMIN CHEATS',
                  tagline: (settingsDraft.tagline || '').trim().slice(0, 120),
                  domainLabel: (settingsDraft.domainLabel || '').trim().slice(0, 80),
                  logoUrl: (settingsDraft.logoUrl || '').trim(),
                  announcement: (settingsDraft.announcement || '').trim().slice(0, 400),
                  footerDescription: (settingsDraft.footerDescription || '').trim().slice(0, 400),
                  copyrightText: (settingsDraft.copyrightText || '').trim().slice(0, 140),
                  searchPlaceholder: (settingsDraft.searchPlaceholder || '').trim().slice(0, 120),
                  earnDiamondsPerDollar: Number(settingsDraft.earnDiamondsPerDollar) || 0,
                  redeemRateDiamonds: Math.max(1, Number(settingsDraft.redeemRateDiamonds) || 1),
                };
                await updateSettings(payload);
                flash('All website settings saved!');
              } catch (err) {
                flash(err instanceof Error ? err.message : 'Failed to save settings.');
              } finally {
                setSavingSettings(false);
              }
            }}
            className="lg:col-span-8 ac-card rounded-3xl p-5 space-y-5"
          >
            {/* Brand & Logo */}
            <div className="space-y-3">
              <h2 className="font-display text-base font-extrabold text-slate-900 dark:text-white">
                Brand, Logo & Footer
              </h2>
              <ImageUploadField
                label="Website Logo (Header & Footer)"
                value={settingsDraft.logoUrl || ''}
                onChange={(url) => setSettingsDraft((s) => ({ ...s, logoUrl: url }))}
                folder="logos"
                maxDim={320}
                aspect="square"
                placeholder="Or paste logo image URL"
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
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
                  <label className="block text-[10px] font-bold text-slate-500 mb-1">Domain / Website Text</label>
                  <input
                    type="text"
                    value={settingsDraft.domainLabel}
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
                  value={settingsDraft.tagline}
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
                <label className="block text-[10px] font-bold text-slate-500 mb-1">Copyright Line (optional)</label>
                <input
                  type="text"
                  value={settingsDraft.copyrightText || ''}
                  onChange={(e) => setSettingsDraft((s) => ({ ...s, copyrightText: e.target.value }))}
                  placeholder={`© ${new Date().getFullYear()} ${settingsDraft.siteName || 'ADMIN CHEATS'}. All rights reserved.`}
                  className="h-10 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs"
                />
              </div>
            </div>

            {/* Home Page Texts */}
            <div className="space-y-3 border-t border-slate-100 dark:border-slate-800 pt-4">
              <h3 className="font-display text-sm font-extrabold text-slate-900 dark:text-white">
                Home Page Text
              </h3>
              <div>
                <label className="block text-[10px] font-bold text-slate-500 mb-1">
                  Top Announcement Banner (leave blank to hide)
                </label>
                <input
                  type="text"
                  value={settingsDraft.announcement || ''}
                  onChange={(e) => setSettingsDraft((s) => ({ ...s, announcement: e.target.value }))}
                  placeholder="Special offer or welcome message..."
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
            </div>

            {/* Social Media & Contact Links */}
            <div className="space-y-3 border-t border-slate-100 dark:border-slate-800 pt-4">
              <div>
                <h3 className="font-display text-sm font-extrabold text-slate-900 dark:text-white">
                  Social Media & Contact Links
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Leave any link blank to hide that card on the website.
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

            {/* Reward Settings */}
            <div className="space-y-2.5 border-t border-slate-100 dark:border-slate-800 pt-4">
              <h3 className="font-display text-sm font-extrabold text-slate-900 dark:text-white">
                Diamond Reward Settings
              </h3>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[10px] font-bold text-slate-500">Earn Diamonds / $1</label>
                  <input
                    type="number"
                    min={0}
                    max={1000}
                    value={settingsDraft.earnDiamondsPerDollar}
                    onChange={(e) => setSettingsDraft((s) => ({ ...s, earnDiamondsPerDollar: Number(e.target.value) }))}
                    className="h-9 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 text-xs"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-slate-500">Redeem Diamonds</label>
                  <input
                    type="number"
                    min={1}
                    max={10000}
                    value={settingsDraft.redeemRateDiamonds}
                    onChange={(e) => setSettingsDraft((s) => ({ ...s, redeemRateDiamonds: Number(e.target.value) }))}
                    className="h-9 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 text-xs"
                  />
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={savingSettings}
              className="h-11 w-full rounded-xl ac-btn-gradient text-xs font-bold text-white disabled:opacity-60"
            >
              {savingSettings ? 'Saving Settings...' : 'Save All Website Settings'}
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
                flash('Announcement broadcast to all users.');
              } catch (err) {
                flash(err instanceof Error ? err.message : 'Failed to publish announcement.');
              }
            }}
            className="lg:col-span-4 ac-card rounded-3xl p-5 space-y-3 h-fit"
          >
            <h2 className="font-display text-base font-extrabold">Publish Announcement</h2>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Sends a notification to all users and updates the top announcement banner.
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
            <button type="submit" className="h-10 w-full rounded-xl bg-[#e11d2e] text-xs font-bold text-white hover:bg-red-600 transition">
              Broadcast Notification
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
