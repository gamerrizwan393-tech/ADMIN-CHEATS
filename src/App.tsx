import { useEffect } from 'react';
import { HashRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AdminDashboardPage } from './admin/AdminDashboardPage';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AuthProvider } from './hooks/useAuth';
import { MarketplaceProvider } from './hooks/useMarketplace';
import { ThemeProvider } from './hooks/useTheme';
import { MainLayout } from './layouts/MainLayout';
import { AccountPage } from './pages/AccountPage';
import { AddMoneyPage } from './pages/AddMoneyPage';
import { ForgotPasswordPage, LoginPage, RegisterPage } from './pages/AuthPages';
import { CategoriesPage } from './pages/CategoriesPage';
import { HomePage } from './pages/HomePage';
import { NotificationsPage } from './pages/NotificationsPage';
import { OrderHistoryPage } from './pages/OrderHistoryPage';
import { ProductDetailPage } from './pages/ProductDetailPage';
import { SupportPage } from './pages/SupportPage';
import { TutorialPage } from './pages/TutorialPage';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [pathname]);
  return null;
}

export default function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <AuthProvider>
          <MarketplaceProvider>
            <HashRouter>
              <ScrollToTop />
              <Routes>
                <Route path="/" element={<MainLayout><HomePage /></MainLayout>} />
                <Route path="/categories" element={<MainLayout><CategoriesPage /></MainLayout>} />
                <Route path="/product/:id" element={<MainLayout><ProductDetailPage /></MainLayout>} />
                <Route path="/tutorial" element={<MainLayout><TutorialPage /></MainLayout>} />
                <Route path="/history" element={<MainLayout><OrderHistoryPage /></MainLayout>} />
                <Route path="/account" element={<MainLayout><AccountPage /></MainLayout>} />
                <Route path="/add-money" element={<MainLayout><AddMoneyPage /></MainLayout>} />
                <Route path="/rewards" element={<Navigate to="/account" replace />} />
                <Route path="/notifications" element={<MainLayout><NotificationsPage /></MainLayout>} />
                <Route path="/support" element={<MainLayout><SupportPage /></MainLayout>} />
                <Route path="/login" element={<MainLayout hideFooter><LoginPage /></MainLayout>} />
                <Route path="/register" element={<MainLayout hideFooter><RegisterPage /></MainLayout>} />
                <Route path="/forgot-password" element={<MainLayout hideFooter><ForgotPasswordPage /></MainLayout>} />
                <Route path="/admin" element={<MainLayout hideFooter><AdminDashboardPage /></MainLayout>} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </HashRouter>
          </MarketplaceProvider>
        </AuthProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}
