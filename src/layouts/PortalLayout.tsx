import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { ExternalLink, LogOut, Menu, ShieldCheck, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useSchoolData } from '../context/SchoolDataContext';
import { NotificationCentre } from '../components/NotificationCentre';
import { ConnectionBadge, OfflineStatusBanner, PWAInstallButton } from '../components/PwaControls';
import { SchoolCrest } from '../components/SchoolCrest';
import { AccountSecurityPanel } from '../components/auth/AccountSecurityPanel';

export interface PortalNavItem {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: string | number;
}

interface PortalLayoutProps {
  portalTitle: string;
  portalSubtitle: string;
  navItems: PortalNavItem[];
  activeTab: string;
  onSelectTab: (tabId: string) => void;
  headerRightExtra?: React.ReactNode;
  children: React.ReactNode;
}

export const PortalLayout: React.FC<PortalLayoutProps> = ({
  portalTitle,
  portalSubtitle,
  navItems,
  activeTab,
  onSelectTab,
  headerRightExtra,
  children,
}) => {
  const { user, signOut, isSupabaseMode, isSensitiveRole } = useAuth();
  const { data, syncErpForRole, erpLoadErrors, dismissErpLoadErrors } = useSchoolData();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [securityOpen, setSecurityOpen] = useState(false);
  const syncedRoleRef = useRef<string | null>(null);

  useEffect(() => {
    if (user && syncedRoleRef.current !== `${user.role}:${user.mode}`) {
      syncedRoleRef.current = `${user.role}:${user.mode}`;
      if (user.mode === 'supabase') {
        const matchedTeacher =
          user.role === 'teacher'
            ? data.teachers.find((t) => t.id === user.linkedEntityId || t.user_id === user.id)
            : undefined;
        void syncErpForRole(user.role, Boolean(matchedTeacher?.can_access_finance));
      }
    }
  }, [user, syncErpForRole, data.teachers]);

  const roleLabels: Record<string, string> = {
    super_admin: 'Super Admin Command Center',
    admin: 'Administrator Portal',
    accountant: 'Accountant Portal',
    principal: 'Principal Oversight Portal',
    teacher: 'Teacher Portal',
    parent: 'Parent Portal',
    student: 'Student Portal',
    librarian: 'Librarian Portal',
    employee: 'Employee & HR Portal',
  };

  return (
    <div className="min-h-screen bg-[#F7F6F1] text-[#1E242B] flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-72 lg:flex-col bg-[#091B33] text-[#F7F6F1] shrink-0 border-r border-[#D4AD60]/20">
        <div className="p-5 border-b border-white/10 flex items-center gap-3">
          <SchoolCrest className="w-9 h-9 shrink-0" />
          <div className="min-w-0">
            <p className="font-serif text-base font-semibold text-white truncate">
              {data.settings.school_name}
            </p>
            <p className="text-[11px] uppercase tracking-wider text-[#D4AD60] truncate">
              {user ? roleLabels[user.role] : portalTitle}
            </p>
          </div>
        </div>

        <nav
          aria-label={`${portalTitle} navigation`}
          className="flex-1 p-3 space-y-1 overflow-y-auto"
        >
          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#D4AD60] text-[#091B33] font-semibold shadow-sm'
                    : 'text-[#F7F6F1]/80 hover:bg-white/[0.07] hover:text-white'
                }`}
              >
                <span className="inline-flex items-center gap-3 min-w-0">
                  <item.icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.badge !== undefined && Number(item.badge) > 0 && (
                  <span
                    className={`px-2 py-0.5 rounded-full text-[11px] font-mono tabular-nums ${
                      active ? 'bg-[#091B33] text-white' : 'bg-white/15 text-[#D4AD60]'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-white/10 space-y-2.5 text-xs">
          <div className="px-2 py-1.5 rounded-lg bg-white/[0.05]">
            <p className="font-semibold text-white truncate">{user?.fullName}</p>
            <p className="text-[#F7F6F1]/65 truncate font-mono text-[11px]">{user?.email}</p>
          </div>
          <Link
            to="/"
            className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-lg border border-white/20 text-[#F7F6F1] hover:bg-white/10 transition-colors"
          >
            <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Public Website</span>
          </Link>
          <button
            type="button"
            onClick={() => void signOut()}
            className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-white/10 hover:bg-red-700/80 text-white transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        <OfflineStatusBanner />
        {/* Top Portal Header */}
        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-[#0F294A]/12 px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open portal navigation"
              className="lg:hidden w-10 h-10 rounded-lg inline-flex items-center justify-center text-[#0F294A] hover:bg-[#F7F6F1] cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h1 className="font-serif text-lg sm:text-xl font-semibold text-[#0F294A] truncate">
                {portalTitle}
              </h1>
              <p className="text-xs text-[#525B66] truncate hidden sm:block">{portalSubtitle}</p>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {headerRightExtra}
            <div className="hidden md:flex items-center gap-2">
              <ConnectionBadge />
              <PWAInstallButton compact />
            </div>
            {user && (
              <NotificationCentre
                role={user.role}
                onNavigateTab={() => {
                  // Sub-portals can navigate cleanly from tabs
                }}
              />
            )}
            {user && (
              <button
                type="button"
                onClick={() => setSecurityOpen(true)}
                title="Account Security & MFA"
                className={`inline-flex items-center gap-1.5 px-2.5 py-2 rounded-lg text-xs font-semibold border cursor-pointer ${
                  isSupabaseMode && isSensitiveRole(user.role) && user.aal !== 'aal2'
                    ? 'border-amber-400 bg-amber-50 text-amber-900 hover:bg-amber-100'
                    : 'border-[#0F294A]/15 text-[#0F294A] hover:bg-[#F7F6F1]'
                }`}
              >
                <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Security</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => void signOut()}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold border border-[#0F294A]/15 text-[#0F294A] hover:bg-[#F7F6F1] cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Sign Out</span>
            </button>
          </div>
        </header>

        {/* Demo Mode vs Production Mode Notice */}
        {user && user.mode !== 'supabase' && (
          <div className="bg-[#ECE9DF] border-b border-[#D4AD60]/40 px-4 sm:px-6 lg:px-8 py-2 text-xs text-[#0F294A] flex flex-wrap items-center justify-between gap-2 no-print">
            <p className="flex flex-wrap items-center gap-2">
              <span className="rounded bg-[#0F294A] px-2 py-0.5 font-mono text-[10px] font-bold tracking-wider text-[#D4AD60]">
                DEMO MODE
              </span>
              <span>
                Local persistent demo database active across all 9 roles. Simulated payments,
                simulated payroll runs, and simulated RFID events are marked accordingly.
              </span>
            </p>
            <div className="flex items-center gap-3">
              <Link
                to="/demo-accounts"
                className="font-semibold underline underline-offset-4 whitespace-nowrap"
              >
                Demo Accounts
              </Link>
              <Link
                to="/config"
                className="font-semibold underline underline-offset-4 whitespace-nowrap"
              >
                Production Setup
              </Link>
            </div>
          </div>
        )}

        {user && user.mode === 'supabase' && erpLoadErrors.length > 0 && (
          <div
            role="alert"
            className="bg-red-50 border-b border-red-200 px-4 sm:px-6 lg:px-8 py-2.5 text-xs text-red-900 flex flex-wrap items-center justify-between gap-2 no-print"
          >
            <p>
              <strong>Database Sync Error ({erpLoadErrors.length}):</strong>{' '}
              {erpLoadErrors
                .slice(0, 3)
                .map((e) => `${e.module}.${e.table}: ${e.message}`)
                .join(' · ')}
            </p>
            <button
              type="button"
              onClick={dismissErpLoadErrors}
              className="font-semibold underline underline-offset-4 cursor-pointer shrink-0"
            >
              Dismiss
            </button>
          </div>
        )}

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">{children}</main>
      </div>

      {/* Mobile Sidebar Drawer */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/60 lg:hidden flex"
            onClick={() => setMobileMenuOpen(false)}
          >
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              className="w-72 bg-[#091B33] text-[#F7F6F1] h-full flex flex-col"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="p-4 border-b border-white/10 flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <SchoolCrest className="w-8 h-8" />
                  <span className="font-serif text-sm font-semibold">{portalTitle}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label="Close drawer"
                  className="p-1.5 text-white/75 hover:text-white cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
                {navItems.map((item) => {
                  const active = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        onSelectTab(item.id);
                        setMobileMenuOpen(false);
                      }}
                      className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium cursor-pointer ${
                        active
                          ? 'bg-[#D4AD60] text-[#091B33] font-semibold'
                          : 'text-[#F7F6F1]/80 hover:bg-white/[0.08]'
                      }`}
                    >
                      <span className="inline-flex items-center gap-3">
                        <item.icon className="w-4 h-4" aria-hidden="true" />
                        <span>{item.label}</span>
                      </span>
                      {item.badge !== undefined && Number(item.badge) > 0 && (
                        <span className="px-2 py-0.5 rounded-full text-[11px] font-mono bg-white/15">
                          {item.badge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </nav>
              <div className="p-4 border-t border-white/10 space-y-2 text-xs">
                <Link
                  to="/"
                  className="block w-full text-center px-3 py-2 rounded-lg border border-white/20 text-white"
                >
                  Public Website
                </Link>
                <button
                  type="button"
                  onClick={() => void signOut()}
                  className="block w-full text-center px-3 py-2 rounded-lg bg-white/10 text-white cursor-pointer"
                >
                  Sign Out
                </button>
              </div>
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>
      <AccountSecurityPanel open={securityOpen} onClose={() => setSecurityOpen(false)} />
    </div>
  );
};
