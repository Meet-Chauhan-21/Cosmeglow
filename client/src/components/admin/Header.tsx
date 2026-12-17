import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Bell, LogOut, Menu, ExternalLink } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../../context/AuthContext';
import { useStore } from '../../context/StoreContext';
import { API_BASE_URL } from '../../config';
import { formatPrice, timeAgo } from '../../util/format.util';
import IconButton from './IconButton';
import SearchInput from './SearchInput';
import Thumb from './Thumb';

interface HeaderProps {
  title: string;
  onOpenMenu: () => void;
  onLogout: () => void;
}

interface AdminNotification {
  _id: string;
  title: string;
  message: string;
  isRead: boolean;
  link?: string;
  createdAt: string;
}

const MAX_SEARCH_RESULTS = 8;

/** Closes a popup on a click outside of it or on Escape. */
const useDismiss = (open: boolean, close: () => void) => {
  const ref = useRef<HTMLDivElement>(null);
  const closeRef = useRef(close);
  useEffect(() => {
    closeRef.current = close;
  });

  useEffect(() => {
    if (!open) return;
    const onMouseDown = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) closeRef.current();
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeRef.current();
    };
    document.addEventListener('mousedown', onMouseDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onMouseDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  return ref;
};

const popupClass = 'absolute right-0 top-full mt-2 bg-white rounded-xl border border-slate-200 shadow-lg z-50 overflow-hidden';

export const Header: React.FC<HeaderProps> = ({ title, onOpenMenu, onLogout }) => {
  const { user, accessToken } = useAuth();
  const { products } = useStore();
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [notifications, setNotifications] = useState<AdminNotification[]>([]);
  const [bellOpen, setBellOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const query = search.trim().toLowerCase();
  const searchRef = useDismiss(Boolean(query), () => setSearch(''));
  const bellRef = useDismiss(bellOpen, () => setBellOpen(false));
  const profileRef = useDismiss(profileOpen, () => setProfileOpen(false));

  useEffect(() => {
    if (!accessToken) return;
    const fetchNotifications = async () => {
      try {
        const response = await fetch(`${API_BASE_URL}/admin/notifications`, {
          headers: { Authorization: `Bearer ${accessToken}` },
        });
        if (response.ok) setNotifications((await response.json()).notifications || []);
      } catch (err) {
        console.error('Error fetching notifications:', err);
      }
    };
    fetchNotifications();
    const timer = setInterval(fetchNotifications, 30000);
    return () => clearInterval(timer);
  }, [accessToken]);

  const searchResults = query
    ? products
        .filter((p) => p.name.toLowerCase().includes(query) || p.category?.toLowerCase().includes(query))
        .slice(0, MAX_SEARCH_RESULTS)
    : [];

  const openNotification = (notif: AdminNotification) => {
    setBellOpen(false);
    if (!notif.isRead) {
      setNotifications((prev) => prev.map((n) => (n._id === notif._id ? { ...n, isRead: true } : n)));
      fetch(`${API_BASE_URL}/admin/notifications/${notif._id}/read`, {
        method: 'PUT',
        headers: { Authorization: `Bearer ${accessToken}` },
      }).catch((err) => console.error('Error marking notification as read:', err));
    }
    if (notif.link) navigate(notif.link);
  };

  const clearNotifications = async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/admin/notifications`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (!response.ok) throw new Error('Request failed');
      setNotifications([]);
    } catch (err) {
      console.error(err);
      toast.error('Failed to clear notifications');
    }
  };

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  return (
    <header className="sticky top-0 z-20 h-16 bg-white border-b border-slate-200 flex items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
      <div className="flex items-center gap-2 min-w-0">
        <IconButton icon={Menu} label="Open menu" onClick={onOpenMenu} className="lg:hidden -ml-1.5" />
        <h1 className="text-base font-semibold text-slate-900 truncate">{title}</h1>
      </div>

      <div className="flex items-center gap-1 sm:gap-2 shrink-0">
        <div className="relative hidden md:block mr-1" ref={searchRef}>
          <SearchInput value={search} onChange={setSearch} placeholder="Search products" className="w-56 xl:w-72" />
          {query && (
            <div className={`${popupClass} w-full min-w-72 max-h-96 overflow-y-auto p-1.5`}>
              {searchResults.length > 0 ? (
                searchResults.map((product) => (
                  <Link
                    key={product.id}
                    to={`/admin/products/${product.id}`}
                    onClick={() => setSearch('')}
                    className="flex items-center gap-3 p-2 rounded-lg hover:bg-slate-50"
                  >
                    <Thumb src={product.image} className="w-9 h-9 rounded-md" />
                    <span className="flex-1 min-w-0">
                      <span className="block text-sm text-slate-900 truncate">{product.name}</span>
                      <span className="block text-xs text-slate-500 truncate">{product.category}</span>
                    </span>
                    <span className="text-sm text-slate-700">{formatPrice(product.price)}</span>
                  </Link>
                ))
              ) : (
                <p className="px-4 py-6 text-center text-sm text-slate-500">No products found</p>
              )}
            </div>
          )}
        </div>

        <a
          href="/"
          target="_blank"
          rel="noreferrer"
          title="Open the store in a new tab"
          className="inline-flex items-center gap-1.5 h-8 pointer-coarse:h-10 px-2 sm:px-2.5 rounded-lg text-sm text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors"
        >
          <ExternalLink size={16} />
          <span className="hidden sm:inline">View store</span>
          <span className="sr-only sm:hidden">View store</span>
        </a>

        <div className="relative" ref={bellRef}>
          <IconButton
            icon={Bell}
            label={unreadCount ? `Notifications, ${unreadCount} unread` : 'Notifications'}
            aria-expanded={bellOpen}
            onClick={() => setBellOpen(!bellOpen)}
          />
          {unreadCount > 0 && (
            <span className="absolute top-1 right-1 w-2 h-2 bg-red-500 rounded-full ring-2 ring-white pointer-events-none" />
          )}
          {bellOpen && (
            <div className={`${popupClass} w-[min(22rem,calc(100vw-2rem))] max-sm:fixed max-sm:right-4 max-sm:top-14`}>
              <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100">
                <p className="text-sm font-semibold text-slate-900">Notifications</p>
                {notifications.length > 0 && (
                  <button
                    type="button"
                    onClick={clearNotifications}
                    className="text-xs text-slate-500 hover:text-slate-900 cursor-pointer"
                  >
                    Clear all
                  </button>
                )}
              </div>
              <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                {notifications.length > 0 ? (
                  notifications.map((notif) => (
                    <button
                      key={notif._id}
                      type="button"
                      onClick={() => openNotification(notif)}
                      className="w-full text-left px-4 py-3 flex gap-3 hover:bg-slate-50 transition-colors cursor-pointer"
                    >
                      <span
                        className={`mt-1.5 w-1.5 h-1.5 rounded-full shrink-0 ${notif.isRead ? 'bg-transparent' : 'bg-red-500'}`}
                      />
                      <span className="min-w-0">
                        <span className="block text-sm font-medium text-slate-900">{notif.title}</span>
                        <span className="block text-xs text-slate-600 mt-0.5 break-words">{notif.message}</span>
                        <span className="block text-xs text-slate-500 mt-1">{timeAgo(notif.createdAt)}</span>
                      </span>
                    </button>
                  ))
                ) : (
                  <p className="py-8 text-center text-sm text-slate-500">No notifications</p>
                )}
              </div>
            </div>
          )}
        </div>

        <div className="relative" ref={profileRef}>
          <button
            type="button"
            onClick={() => setProfileOpen(!profileOpen)}
            aria-label="Account menu"
            aria-expanded={profileOpen}
            className="w-8 h-8 pointer-coarse:w-10 pointer-coarse:h-10 rounded-full bg-slate-900 text-white text-xs font-medium flex items-center justify-center cursor-pointer"
          >
            {user?.name?.charAt(0).toUpperCase() || 'A'}
          </button>
          {profileOpen && (
            <div className={`${popupClass} w-56`}>
              <div className="px-4 py-3 border-b border-slate-100">
                <p className="text-sm font-medium text-slate-900 truncate">{user?.name}</p>
                <p className="text-xs text-slate-500 truncate">{user?.email}</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setProfileOpen(false);
                  onLogout();
                }}
                className="w-full px-4 h-10 flex items-center gap-2.5 text-sm text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                <LogOut size={16} />
                Log out
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};

export default Header;
