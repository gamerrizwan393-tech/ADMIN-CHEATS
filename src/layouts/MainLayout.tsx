import React from 'react';
import { BottomNav } from '../components/BottomNav';
import { Footer } from '../components/Footer';
import { Header } from '../components/Header';
import { OfflineBanner } from '../components/OfflineBanner';

export function MainLayout({
  children,
  hideFooter = false,
}: {
  children: React.ReactNode;
  hideFooter?: boolean;
}) {
  return (
    <div id="top" className="min-h-screen flex flex-col bg-[#f4f6fb] dark:bg-[#090f1e] text-slate-900 dark:text-slate-100 transition-colors duration-200">
      <Header />
      <OfflineBanner />
      <main className="flex-1 w-full mx-auto max-w-7xl px-3.5 sm:px-6 pt-4 pb-24">
        {children}
      </main>
      {!hideFooter && <Footer />}
      <BottomNav />
    </div>
  );
}
