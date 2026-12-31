import type { Banner, Category, DiamondTransaction, NotificationItem, Order, Product, ProductPackage, SiteSettings, SupportRequest, Tutorial } from '../types';
import IMG_BANNER_MAIN from './images/banner_main_esports_1798431104210.jpg';
import IMG_PROD_PC from './images/prod_pc_suite_1798431107023.jpg';

export const DEFAULT_LOGO_URL = './assets/aistudio/IMG_20261228_192734_789_60be8e10.jpg';

const PACKAGE_TEMPLATES = [
  { id: '1d', label: '1 DAY', durationHours: 24, multiplier: 1.0 },
  { id: '2d', label: '2 DAYS', durationHours: 48, multiplier: 1.8 },
  { id: '7d', label: '7 DAYS', durationHours: 168, multiplier: 5.0 },
  { id: '30d', label: '30 DAYS', durationHours: 720, multiplier: 14.0 },
  { id: 'permanent', label: 'PERMANENT', durationHours: 87600, multiplier: 28.0 },
];

export function buildStandardPackages(baseDayPrice: number, discountPercent = 0): ProductPackage[] {
  return PACKAGE_TEMPLATES.map((tpl) => {
    const orig = Math.max(0.05, Math.round(baseDayPrice * tpl.multiplier * 100) / 100);
    const disc = Math.max(0.05, Math.round(orig * (1 - discountPercent / 100) * 100) / 100);
    return {
      id: tpl.id,
      label: tpl.label,
      durationHours: tpl.durationHours,
      originalPrice: orig,
      discountedPrice: disc,
      discountPercent,
    };
  });
}

export const DEFAULT_SETTINGS: SiteSettings = {
  siteName: 'ADMIN CHEATS',
  tagline: 'Gaming & digital products marketplace',
  domainLabel: 'admincheats.store',
  logoUrl: DEFAULT_LOGO_URL,
  accentColor: '#e11d2e',
  announcement: '',
  footerDescription: 'Choose a gaming product or digital license, select your package duration, and contact us directly to order.',
  copyrightText: '',
  searchPlaceholder: 'Search gaming tools, packages, or categories...',
  footerExploreTitle: 'Explore',
  footerAccountTitle: 'Your Account',
  footerBrowseLabel: 'Browse Products',
  footerTutorialsLabel: 'Guides & Tutorials',
  footerAccountLabel: 'My Account',
  footerOrdersLabel: 'Order History',
  footerSupportLabel: 'Customer Support',
  globalDiscountPercent: 0,
  earnDiamondsPerDollar: 0,
  redeemRateDiamonds: 1,
  redeemValueUsd: 0,
  whatsappUrl: 'https://whatsapp.com',
  whatsappSub: 'Chat with support',
  telegramUrl: 'https://t.me',
  telegramSub: 'Join our channel',
  discordUrl: 'https://discord.com',
  discordSub: 'Join our community',
  instagramUrl: 'https://instagram.com',
  instagramSub: 'Visit our profile',
  youtubeUrl: 'https://youtube.com',
  youtubeSub: 'Watch tutorials',
  facebookUrl: 'https://facebook.com',
  supportEmail: 'support@admincheats.store',
  emailSub: 'Send us a message',
  supportWhatsappUrl: '',
  supportTelegramUrl: '',
  supportDiscordUrl: '',
  bkashNumber: '',
  bkashAccountType: 'Personal (Send Money)',
  nagadNumber: '',
  nagadAccountType: 'Personal (Send Money)',
  paymentInstructions:
    'Send money to the number above, then enter the exact amount and Transaction ID (TrxID) below. Admin will verify manually and add the balance to your wallet.',
  minAddMoneyAmount: 10,
  usdToBdtRate: 120,
};

export const SEED_CATEGORIES: Category[] = [
  { id: 'non-root', name: 'NON ROOT', slug: 'NON ROOT', sortOrder: 1, active: true },
  { id: 'root', name: 'ROOT', slug: 'ROOT', sortOrder: 2, active: true },
  { id: 'ios', name: 'iOS', slug: 'iOS', sortOrder: 3, active: true },
  { id: 'pc', name: 'PC', slug: 'PC', sortOrder: 4, active: true },
  { id: 'ff-guild-bot', name: 'FF Guild Bot', slug: 'FF Guild Bot', sortOrder: 5, active: true },
  { id: 'gaming-tools', name: 'Gaming Tools', slug: 'Gaming Tools', sortOrder: 6, active: true },
  { id: 'digital-products', name: 'Digital Products', slug: 'Digital Products', sortOrder: 7, active: true },
];

export const SEED_BANNERS: Banner[] = [
  {
    id: 'banner-1',
    title: 'ADMIN CHEATS',
    subtitle: 'Verified gaming tools, flexible duration keys, and instant support.',
    imageUrl: IMG_BANNER_MAIN,
    ctaText: 'Browse Catalog',
    ctaLink: '/categories',
    sortOrder: 1,
    active: true,
  },
];

// All demo products removed — admin adds real products from the Admin Panel
export const SEED_PRODUCTS: Product[] = [];

export const SEED_TUTORIALS: Tutorial[] = [
  {
    id: 'tut-pc-setup',
    title: 'Setting Up Your License Key',
    category: 'Getting Started',
    duration: '3:00',
    description: 'Quick guide to ordering through WhatsApp, Telegram, or Discord and activating your product.',
    thumbnailUrl: IMG_PROD_PC,
    videoUrl: '',
    steps: [
      'Open any product card on the Home page to view its Price List.',
      'Tap BUY NOW and choose WhatsApp, Telegram, or Discord.',
      'Send the package name to support and receive your activation key.',
    ],
  },
];

export const DEMO_ORDERS: Order[] = [];
export const DEMO_DIAMOND_TXS: DiamondTransaction[] = [];
export const DEMO_NOTIFICATIONS: NotificationItem[] = [];
export const DEMO_TICKETS: SupportRequest[] = [];
