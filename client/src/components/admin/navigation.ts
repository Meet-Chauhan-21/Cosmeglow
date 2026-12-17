import {
  LayoutDashboard,
  Package,
  Folder,
  ShoppingCart,
  MessageSquareText,
  Users,
  Mail,
  Settings,
  Image,
  FileText,
  Plug,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

export interface NavItem {
  label: string;
  path: string;
  icon: LucideIcon;
}

export const NAV_SECTIONS: { title: string; items: NavItem[] }[] = [
  {
    title: 'Overview',
    items: [{ label: 'Dashboard', path: '/admin', icon: LayoutDashboard }],
  },
  {
    title: 'Catalog',
    items: [
      { label: 'Products', path: '/admin/products', icon: Package },
      { label: 'Categories', path: '/admin/categories', icon: Folder },
    ],
  },
  {
    title: 'Sales',
    items: [
      { label: 'Orders', path: '/admin/orders', icon: ShoppingCart },
      { label: 'Reviews', path: '/admin/reviews', icon: MessageSquareText },
    ],
  },
  {
    title: 'Customers',
    items: [
      { label: 'Users', path: '/admin/users', icon: Users },
      { label: 'Send Email', path: '/admin/send-email', icon: Mail },
    ],
  },
  {
    title: 'Store',
    items: [
      { label: 'Homepage', path: '/admin/homepage-images', icon: Image },
      { label: 'Legal Pages', path: '/admin/legal', icon: FileText },
      { label: 'Integrations', path: '/admin/api-metrics', icon: Plug },
      { label: 'Settings', path: '/admin/settings', icon: Settings },
    ],
  },
];

/** True for the item's own page and the pages below it, e.g. /admin/orders/123 → Orders. */
export const isNavItemActive = (item: NavItem, pathname: string) =>
  pathname === item.path || (item.path !== '/admin' && pathname.startsWith(`${item.path}/`));

export const findNavItem = (pathname: string) =>
  NAV_SECTIONS.flatMap((section) => section.items).find((item) => isNavItemActive(item, pathname));
