export type UserRole = 'user' | 'admin';

export interface UserProfile {
  uid: string;
  fullName: string;
  username: string;
  email: string;
  supportId: string;
  avatarUrl?: string;
  role: UserRole;
  isSuspended: boolean;
  walletBalance: number;
  diamondBalance: number;
  discountPercent?: number;
  lifetimeOrders: number;
  totalSpent: number;
  lastOrderId?: string;
  createdAt?: string | number | unknown;
  updatedAt?: string | number | unknown;
}

export interface ProductPackage {
  id: string;
  label: string;
  durationHours: number;
  originalPrice: number;
  discountedPrice: number;
  discountPercent: number;
}

export type ProductAvailability = 'In Stock' | 'Limited' | 'Out of Stock';
export type BadgeTone = 'amber' | 'purple' | 'red' | 'blue';
export type ProductCurrency = 'USD' | 'BDT';

export interface Product {
  id: string;
  name: string;
  category: string;
  description: string;
  imageUrl: string;
  imageStyle: 'square' | 'wide';
  currency?: ProductCurrency;
  badgeLabel?: string;
  badgeTone?: BadgeTone;
  discountPercent: number;
  availability: ProductAvailability;
  deliveryInfo: string;
  isPopular: boolean;
  isRecent: boolean;
  packages: ProductPackage[];
  createdAt?: string | number | unknown;
  updatedAt?: string | number | unknown;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  sortOrder: number;
  active: boolean;
}

export type OrderStatus = 'Pending' | 'Processing' | 'Completed' | 'Cancelled' | 'Refunded';

export interface Order {
  id: string;
  orderCode: string;
  userId: string;
  userEmail?: string;
  productId: string;
  productName: string;
  productImage?: string;
  packageLabel: string;
  originalPrice?: number;
  price: number;
  currency?: ProductCurrency;
  amountBdt?: number;
  paymentMethod?: 'Wallet' | 'bKash' | 'Nagad';
  paymentStatus?: 'Paid' | 'Pending' | 'Verified' | 'Rejected';
  transactionId?: string;
  senderNumber?: string;
  discountPercent?: number;
  diamondsEarned?: number;
  status: OrderStatus;
  note?: string;
  deliveryCode?: string;
  idempotencyKey: string;
  createdAt: string | number | unknown;
  updatedAt?: string | number | unknown;
}

export interface DiamondTransaction {
  id: string;
  userId: string;
  type: 'earn' | 'redeem' | 'bonus' | 'adjustment';
  amount: number;
  description: string;
  orderId?: string;
  createdAt: string | number | unknown;
}

export interface Banner {
  id: string;
  title: string;
  subtitle?: string;
  imageUrl: string;
  ctaText?: string;
  ctaLink?: string;
  sortOrder: number;
  active: boolean;
}

export interface Tutorial {
  id: string;
  title: string;
  category: string;
  description: string;
  thumbnailUrl?: string;
  videoUrl?: string;
  duration?: string;
  steps: string[];
  createdAt?: string | number | unknown;
}

export interface NotificationItem {
  id: string;
  userId: string;
  title: string;
  message: string;
  type: 'order' | 'reward' | 'announcement' | 'support' | 'payment';
  read: boolean;
  createdAt: string | number | unknown;
}

export interface SupportRequest {
  id: string;
  userId: string;
  supportId: string;
  email?: string;
  subject: string;
  message: string;
  status: 'Open' | 'In Progress' | 'Resolved';
  adminReply?: string;
  createdAt: string | number | unknown;
}

export interface SiteSettings {
  siteName: string;
  tagline: string;
  domainLabel: string;
  logoUrl?: string;
  accentColor?: string;
  announcement?: string;
  footerDescription?: string;
  copyrightText?: string;
  searchPlaceholder?: string;
  footerExploreTitle?: string;
  footerAccountTitle?: string;
  footerBrowseLabel?: string;
  footerTutorialsLabel?: string;
  footerAccountLabel?: string;
  footerOrdersLabel?: string;
  footerSupportLabel?: string;
  globalDiscountPercent?: number;
  earnDiamondsPerDollar: number;
  redeemRateDiamonds: number;
  redeemValueUsd?: number;
  whatsappUrl?: string;
  whatsappSub?: string;
  telegramUrl?: string;
  telegramSub?: string;
  discordUrl?: string;
  discordSub?: string;
  instagramUrl?: string;
  instagramSub?: string;
  youtubeUrl?: string;
  youtubeSub?: string;
  facebookUrl?: string;
  supportEmail?: string;
  emailSub?: string;
  supportWhatsappUrl?: string;
  supportTelegramUrl?: string;
  supportDiscordUrl?: string;
  bkashNumber?: string;
  bkashAccountType?: string;
  nagadNumber?: string;
  nagadAccountType?: string;
  paymentInstructions?: string;
  minAddMoneyAmount?: number;
  usdToBdtRate?: number;
}

export type PaymentMethod = 'bKash' | 'Nagad';
export type PaymentProvider = 'manual' | 'bkash_api' | 'nagad_api';
export type PaymentStatus = 'Pending' | 'Approved' | 'Rejected';

export interface PaymentRequest {
  id: string;
  userId: string;
  userEmail?: string;
  userName?: string;
  supportId?: string;
  method: PaymentMethod;
  provider: PaymentProvider;
  amount: number;
  currency: 'BDT';
  senderNumber?: string;
  transactionId: string;
  status: PaymentStatus;
  adminNote?: string;
  reviewedBy?: string;
  reviewedAt?: string | number | unknown;
  gatewayRef?: string;
  createdAt: string | number | unknown;
  updatedAt?: string | number | unknown;
}

export interface WalletTransaction {
  id: string;
  userId: string;
  type: 'deposit' | 'order' | 'refund' | 'adjustment';
  method: 'bKash' | 'Nagad' | 'Wallet' | 'Admin';
  amount: number;
  currency: 'BDT';
  balanceAfter: number;
  description: string;
  referenceId: string;
  transactionId?: string;
  createdAt: string | number | unknown;
}

export interface AdminAuditLog {
  id: string;
  actorUid: string;
  actorEmail?: string;
  action: string;
  target: string;
  createdAt: string | number | unknown;
}
