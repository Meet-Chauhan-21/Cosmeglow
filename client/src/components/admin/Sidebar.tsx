import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { PanelLeftClose, PanelLeftOpen, X } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import StoreLogo from '../common/StoreLogo';
import IconButton from './IconButton';
import { NAV_SECTIONS, isNavItemActive } from './navigation';

interface SidebarProps {
  /** Icons only (desktop) */
  collapsed: boolean;
  onToggleCollapsed: () => void;
  /** Slide-in menu (phones and tablets) */
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ collapsed, onToggleCollapsed, mobileOpen, onCloseMobile }) => {
  const { pathname } = useLocation();
  const { settings } = useStore();
  // The phone menu is always full width, so labels are hidden on desktop only
  const hideWhenCollapsed = collapsed ? 'lg:hidden' : '';

  return (
    <>
      <div
        className={`fixed inset-0 z-30 bg-slate-900/40 transition-opacity lg:hidden ${
          mobileOpen ? 'opacity-100' : 'opacity-0 pointer-events-none'
        }`}
        onClick={onCloseMobile}
        aria-hidden="true"
      />

      <aside
        className={`fixed left-0 top-0 z-40 h-dvh w-64 flex flex-col bg-white border-r border-slate-200 transition-[transform,width,visibility] duration-200 lg:visible lg:translate-x-0 ${
          mobileOpen ? 'translate-x-0' : 'invisible -translate-x-full'
        } ${collapsed ? 'lg:w-16' : 'lg:w-60'}`}
      >
        <div
          className={`h-16 shrink-0 flex items-center justify-between gap-2 px-4 border-b border-slate-200 ${
            collapsed ? 'lg:justify-center lg:px-0' : ''
          }`}
        >
          <Link to="/admin" className="flex items-center gap-2.5 min-w-0" aria-label="CosmeGlow dashboard">
            <StoreLogo src={settings?.logo} alt="" className="w-8 h-8 object-contain shrink-0" />
            <span className={`text-[15px] font-semibold text-slate-900 truncate ${hideWhenCollapsed}`}>CosmeGlow</span>
          </Link>
          <IconButton icon={X} label="Close menu" onClick={onCloseMobile} className="lg:hidden" />
        </div>

        <nav className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-3 py-2 space-y-3 [@media(min-height:730px)]:space-y-4 [scrollbar-width:thin]" aria-label="Admin">
          {NAV_SECTIONS.map((section, i) => (
            <div key={section.title}>
              <p className={`px-2.5 mb-0.5 [@media(min-height:680px)]:mb-1 text-xs font-medium text-slate-500 ${hideWhenCollapsed}`}>{section.title}</p>
              {collapsed && i > 0 && <hr className="hidden lg:block mb-3 border-slate-100" />}
              {/* Roomier on tall screens; tighter on low ones, so the menu fits without scrolling */}
              <ul className="[@media(min-height:680px)]:space-y-1">
                {section.items.map((item) => {
                  const active = isNavItemActive(item, pathname);
                  return (
                    <li key={item.path}>
                      <Link
                        to={item.path}
                        title={collapsed ? item.label : undefined}
                        aria-label={item.label}
                        aria-current={active ? 'page' : undefined}
                        className={`flex items-center gap-3 h-8 [@media(min-height:730px)]:h-9 pointer-coarse:h-11 px-2.5 rounded-lg text-sm transition-colors ${
                          active
                            ? 'bg-slate-100 font-medium text-slate-900'
                            : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                        } ${collapsed ? 'lg:justify-center lg:px-0' : ''}`}
                      >
                        <item.icon size={18} strokeWidth={1.75} className="shrink-0" />
                        <span className={hideWhenCollapsed}>{item.label}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        <div className="hidden lg:block shrink-0 px-3 py-2 border-t border-slate-200">
          <button
            type="button"
            onClick={onToggleCollapsed}
            title={collapsed ? 'Expand menu' : undefined}
            aria-label={collapsed ? 'Expand menu' : 'Collapse menu'}
            className={`w-full flex items-center gap-3 h-8 px-2.5 rounded-lg text-sm text-slate-500 hover:bg-slate-50 hover:text-slate-900 transition-colors cursor-pointer ${
              collapsed ? 'justify-center px-0' : ''
            }`}
          >
            {collapsed ? (
              <PanelLeftOpen size={18} strokeWidth={1.75} />
            ) : (
              <>
                <PanelLeftClose size={18} strokeWidth={1.75} className="shrink-0" />
                Collapse
              </>
            )}
          </button>
        </div>
      </aside>
    </>
  );
};

export default Sidebar;
