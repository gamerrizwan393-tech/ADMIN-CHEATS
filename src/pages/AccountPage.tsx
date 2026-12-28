import React, { useState } from 'react';
import {
  Bell,
  Box,
  Check,
  ChevronRight,
  Coins,
  Copy,
  Diamond,
  Headphones,
  History,
  LogOut,
  MailCheck,
  ShieldCheck,
  UserPen,
  Wallet,
  X,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { DiamondWalletCard } from '../components/DiamondWalletCard';
import { PWAInstallButton } from '../components/PWAInstallButton';
import { useAuth } from '../hooks/useAuth';
import { useMarketplace } from '../hooks/useMarketplace';

export function AccountPage() {
  const { profile, firebaseUser, isDemoMode, isAdmin, logout, resendVerification, updateUserProfile } = useAuth();
  const { orders, diamondTxs, unreadNotificationsCount } = useMarketplace();
  const navigate = useNavigate();

  const [copied, setCopied] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [editName, setEditName] = useState(profile?.fullName || '');
  const [editUsername, setEditUsername] = useState(profile?.username || '');
  const [saving, setSaving] = useState(false);
  const [verifySent, setVerifySent] = useState(false);
  const [feedback, setFeedback] = useState('');

  if (!profile) {
    return (
      <div className="mx-auto max-w-md py-8 text-center animate-ac-fade">
        <div className="ac-card rounded-3xl p-7">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-gradient-to-br from-blue-500 to-violet-600 text-white shadow-lg">
            <Wallet className="h-8 w-8" />
          </div>
          <h1 className="mt-4 font-display text-2xl font-extrabold text-slate-900 dark:text-white">
            Your ADMIN CHEATS Account
          </h1>
          <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
            Sign in to view your Support ID, Order History, Diamond Wallet, and notifications.
          </p>
          <div className="mt-6 flex flex-col gap-2.5">
            <Link to="/login" className="inline-flex h-11 items-center justify-center rounded-xl ac-btn-gradient text-sm font-bold text-white">
              Sign In
            </Link>
            <Link
              to="/register"
              className="inline-flex h-11 items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-bold text-slate-800 dark:text-slate-100"
            >
              Create Account
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const lifetimeOrders = Math.max(profile.lifetimeOrders || 0, orders.length);
  const totalSpending =
    orders.length > 0
      ? orders.filter((o) => o.status !== 'Cancelled' && o.status !== 'Refunded').reduce((acc, o) => acc + o.price, 0)
      : profile.totalSpent || 0;
  const availableDiamonds = Math.max(
    profile.diamondBalance || 0,
    diamondTxs.reduce((acc, t) => acc + t.amount, 0)
  );

  const copySupportId = async () => {
    try {
      await navigator.clipboard.writeText(profile.supportId);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFeedback('');
    try {
      await updateUserProfile({ fullName: editName, username: editUsername });
      setEditOpen(false);
      setFeedback('Profile updated.');
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Update failed.');
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  return (
    <div className="mx-auto max-w-3xl space-y-4 animate-ac-fade">
      {/* Unverified Email Reminder */}
      {!isDemoMode && firebaseUser && !firebaseUser.emailVerified && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-2xl border border-amber-200 dark:border-amber-500/30 bg-amber-50 dark:bg-amber-500/10 p-3.5 text-xs text-amber-800 dark:text-amber-200">
          <div className="flex items-center gap-2">
            <MailCheck className="h-4 w-4 shrink-0" />
            <span>{verifySent ? 'Verification email sent!' : 'Verify your email address to unlock full account security.'}</span>
          </div>
          {!verifySent && (
            <button
              type="button"
              onClick={async () => {
                await resendVerification();
                setVerifySent(true);
              }}
              className="rounded-lg bg-amber-600 px-3 py-1.5 font-bold text-white hover:bg-amber-700 whitespace-nowrap"
            >
              Resend Email
            </button>
          )}
        </div>
      )}

      {/* Centered Avatar Header matching Screenshot 5 */}
      <div className="flex flex-col items-center text-center pt-2 pb-1">
        <div className="relative flex h-24 w-24 items-center justify-center rounded-full bg-gradient-to-br from-blue-500 via-blue-600 to-indigo-600 text-4xl font-display font-extrabold text-white shadow-xl shadow-blue-500/30 ring-4 ring-white dark:ring-slate-800">
          {profile.fullName.charAt(0).toUpperCase()}
        </div>
        <h1 className="mt-3.5 font-display text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
          {profile.fullName}
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">{profile.email}</p>
        <button
          type="button"
          onClick={() => {
            setEditName(profile.fullName);
            setEditUsername(profile.username);
            setEditOpen(true);
          }}
          className="mt-1.5 text-xs font-bold text-[#e11d2e] hover:underline"
        >
          Edit Profile
        </button>
        {feedback && <p className="mt-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400">{feedback}</p>}
      </div>

      {/* Support ID Card */}
      <div className="ac-card flex items-center justify-between gap-3 rounded-2xl px-4 py-3.5">
        <div className="min-w-0">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Support ID
          </p>
          <p className="mt-0.5 font-mono text-base font-bold text-slate-900 dark:text-white tracking-wide">
            {profile.supportId}
          </p>
        </div>
        <button
          type="button"
          onClick={copySupportId}
          className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition"
        >
          {copied ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>

      {/* Three Stat Cards matching Screenshot 5 */}
      <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
        <div className="rounded-2xl border border-slate-200/80 dark:border-slate-700/60 bg-white dark:bg-[#131c31] p-3.5 text-center shadow-sm">
          <span className="mx-auto flex h-9 w-9 items-center justify-center rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
            <Box className="h-4 w-4" />
          </span>
          <p className="mt-2 text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Lifetime Orders
          </p>
          <p className="mt-1 font-display text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white tabular-nums">
            {lifetimeOrders}
          </p>
        </div>

        <div className="rounded-2xl border border-violet-200/80 dark:border-violet-500/30 bg-violet-50/70 dark:bg-violet-500/12 p-3.5 text-center shadow-sm">
          <span className="mx-auto flex h-9 w-9 items-center justify-center rounded-full bg-violet-100 dark:bg-violet-500/20 text-violet-700 dark:text-violet-300">
            <Coins className="h-4 w-4" />
          </span>
          <p className="mt-2 text-[10px] font-bold uppercase tracking-wider text-violet-700/80 dark:text-violet-200/80">
            Total Spending
          </p>
          <p className="mt-1 font-display text-lg sm:text-xl font-extrabold text-violet-800 dark:text-violet-300 tabular-nums">
            ${totalSpending.toFixed(2)}
          </p>
        </div>

        <div className="rounded-2xl border border-emerald-200/80 dark:border-emerald-500/30 bg-emerald-50/80 dark:bg-emerald-500/12 p-3.5 text-center shadow-sm">
          <span className="mx-auto flex h-9 w-9 items-center justify-center rounded-full bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300">
            <Diamond className="h-4 w-4" />
          </span>
          <p className="mt-2 text-[10px] font-bold uppercase tracking-wider text-emerald-700/80 dark:text-emerald-200/80">
            Available Rewards
          </p>
          <p className="mt-1 font-display text-lg sm:text-xl font-extrabold text-emerald-700 dark:text-emerald-300 tabular-nums">
            {availableDiamonds}
          </p>
        </div>
      </div>

      {/* Diamond Wallet Section */}
      <DiamondWalletCard balance={availableDiamonds} transactions={diamondTxs} />

      {/* Install App Button (Hidden when standalone) */}
      <PWAInstallButton />

      {/* Account Menu List matching Screenshot 4 */}
      <div className="ac-card overflow-hidden rounded-3xl divide-y divide-slate-100 dark:divide-slate-800">
        {isAdmin && (
          <Link to="/admin" className="flex items-center justify-between px-4 py-3.5 bg-red-50/60 dark:bg-red-500/10 hover:bg-red-50 dark:hover:bg-red-500/15 transition">
            <span className="flex items-center gap-3 text-sm font-bold text-[#e11d2e] dark:text-red-300">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-red-100 dark:bg-red-500/20">
                <ShieldCheck className="h-4 w-4" />
              </span>
              Admin Dashboard
            </span>
            <ChevronRight className="h-4 w-4 text-red-400" />
          </Link>
        )}

        <button
          type="button"
          onClick={() => {
            setEditName(profile.fullName);
            setEditUsername(profile.username);
            setEditOpen(true);
          }}
          className="flex w-full items-center justify-between px-4 py-3.5 text-left hover:bg-slate-50 dark:hover:bg-slate-800/60 transition"
        >
          <span className="flex items-center gap-3 text-sm font-bold text-slate-800 dark:text-slate-100">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
              <UserPen className="h-4 w-4" />
            </span>
            Edit Profile
          </span>
          <ChevronRight className="h-4 w-4 text-slate-400" />
        </button>

        <Link to="/history" className="flex items-center justify-between px-4 py-3.5 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition">
          <span className="flex items-center gap-3 text-sm font-bold text-slate-800 dark:text-slate-100">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-red-50 dark:bg-red-500/15 text-[#e11d2e]">
              <History className="h-4 w-4" />
            </span>
            Order History
          </span>
          <ChevronRight className="h-4 w-4 text-slate-400" />
        </Link>

        <Link to="/rewards" className="flex items-center justify-between px-4 py-3.5 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition">
          <span className="flex items-center gap-3 text-sm font-bold text-slate-800 dark:text-slate-100">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-indigo-50 dark:bg-indigo-500/15 text-indigo-600 dark:text-indigo-300">
              <Diamond className="h-4 w-4" />
            </span>
            Diamond Rewards
          </span>
          <ChevronRight className="h-4 w-4 text-slate-400" />
        </Link>

        <Link to="/notifications" className="flex items-center justify-between px-4 py-3.5 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition">
          <span className="flex items-center gap-3 text-sm font-bold text-slate-800 dark:text-slate-100">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-amber-50 dark:bg-amber-500/15 text-amber-600 dark:text-amber-300">
              <Bell className="h-4 w-4" />
            </span>
            Notifications
          </span>
          <span className="flex items-center gap-2">
            {unreadNotificationsCount > 0 && (
              <span className="rounded-full bg-[#e11d2e] px-2 py-0.5 text-[10px] font-bold text-white">
                {unreadNotificationsCount}
              </span>
            )}
            <ChevronRight className="h-4 w-4 text-slate-400" />
          </span>
        </Link>

        <Link to="/support" className="flex items-center justify-between px-4 py-3.5 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition">
          <span className="flex items-center gap-3 text-sm font-bold text-emerald-700 dark:text-emerald-400">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-50 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
              <Headphones className="h-4 w-4" />
            </span>
            Customer Support
          </span>
          <ChevronRight className="h-4 w-4 text-slate-400" />
        </Link>

        <button
          type="button"
          onClick={handleLogout}
          className="flex w-full items-center gap-3 bg-blue-50/75 dark:bg-blue-500/10 px-4 py-3.5 text-left text-sm font-bold text-blue-700 dark:text-blue-300 hover:bg-blue-100/70 dark:hover:bg-blue-500/20 transition"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-blue-100 dark:bg-blue-500/20">
            <LogOut className="h-4 w-4" />
          </span>
          {isDemoMode ? 'Exit Demo Mode' : 'Log Out'}
        </button>
      </div>

      {/* Edit Profile Modal */}
      {editOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <form onSubmit={handleSaveProfile} className="w-full max-w-sm rounded-3xl ac-card p-6 animate-ac-fade space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-extrabold text-slate-900 dark:text-white">Edit Profile</h3>
              <button
                type="button"
                onClick={() => setEditOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Full Name</label>
              <input
                type="text"
                required
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                className="h-10 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Username</label>
              <input
                type="text"
                required
                value={editUsername}
                onChange={(e) => setEditUsername(e.target.value)}
                className="h-10 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm text-slate-900 dark:text-white"
              />
            </div>
            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setEditOpen(false)}
                className="h-10 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-bold text-slate-700 dark:text-slate-200"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="h-10 rounded-xl ac-btn-gradient text-sm font-bold text-white"
              >
                {saving ? 'Saving...' : 'Save'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
