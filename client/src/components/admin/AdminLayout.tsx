import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { toast } from 'sonner';
import Sidebar from './Sidebar';
import Header from './Header';
import ConfirmDialog from './ConfirmDialog';
import { findNavItem } from './navigation';

interface AdminLayoutProps {
  children: React.ReactNode;
  /** Page heading; the menu name is used when left out */
  title?: string;
}

const COLLAPSED_KEY = 'adminMenuCollapsed';

export const AdminLayout: React.FC<AdminLayoutProps> = ({ children, title }) => {
  // Every admin page mounts its own layout, so the choice is remembered in the browser
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem(COLLAPSED_KEY) === '1');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
  const { user, loading, logout } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();

  useEffect(() => {
    if (!loading) {
      if (!user) {
        toast.error('Please login to access the admin portal');
        navigate('/login');
      } else if (user.role !== 'admin') {
        toast.error('Access Denied. Admin privileges required');
        navigate('/');
      }
    }
  }, [user, loading, navigate]);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => e.key === 'Escape' && setMobileMenuOpen(false);
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [mobileMenuOpen]);

  const toggleCollapsed = () => {
    localStorage.setItem(COLLAPSED_KEY, collapsed ? '0' : '1');
    setCollapsed(!collapsed);
  };

  if (loading || !user || user.role !== 'admin') {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-slate-200 border-t-slate-700 rounded-full animate-spin" />
      </div>
    );
  }

  const confirmLogout = () => {
    logout();
    toast.success('Logged out successfully');
    navigate('/login');
  };

  return (
    <div className="min-h-screen admin-theme font-sans">
      <Sidebar
        collapsed={collapsed}
        onToggleCollapsed={toggleCollapsed}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className={`transition-[padding] duration-200 ${collapsed ? 'lg:pl-16' : 'lg:pl-60'}`}>
        <Header
          title={title || findNavItem(pathname)?.label || 'Admin'}
          onOpenMenu={() => setMobileMenuOpen(true)}
          onLogout={() => setShowLogoutConfirm(true)}
        />
        <main className="min-h-[calc(100dvh-4rem)] flex flex-col p-4 sm:p-6 lg:p-8 max-w-[1440px] mx-auto">{children}</main>
      </div>

      <ConfirmDialog
        open={showLogoutConfirm}
        title="Log out"
        message="Are you sure you want to log out? Any unsaved changes will be lost."
        confirmLabel="Log out"
        tone="primary"
        onConfirm={confirmLogout}
        onCancel={() => setShowLogoutConfirm(false)}
      />
    </div>
  );
};

export default AdminLayout;
