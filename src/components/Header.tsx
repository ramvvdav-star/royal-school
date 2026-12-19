import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { ChevronDown, Menu, UserCheck, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { getPortalPathForRole } from '../context/AuthContext';
import { useSchoolData } from '../context/SchoolDataContext';
import { SchoolCrest } from './SchoolCrest';
import { PWAInstallButton } from './PwaControls';

interface NavGroup {
  label: string;
  to?: string;
  items?: Array<{ label: string; to: string }>;
}

const NAV_GROUPS: NavGroup[] = [
  {
    label: 'About',
    items: [
      { label: 'About Our School', to: '/about' },
      { label: "Principal's Message", to: '/principal-message' },
      { label: 'Vision & Mission', to: '/vision-mission' },
      { label: 'Our Faculty', to: '/faculty' },
      { label: 'Mandatory Public Disclosures', to: '/mandatory-public-disclosures' },
    ],
  },
  {
    label: 'Academics',
    items: [
      { label: 'Academic Overview', to: '/academics' },
      { label: 'Pre-Primary Education', to: '/academics/pre-primary' },
      { label: 'Primary Education', to: '/academics/primary' },
      { label: 'Middle School', to: '/academics/middle-school' },
      { label: 'Secondary Education', to: '/academics/secondary' },
      { label: 'Senior Secondary Education', to: '/academics/senior-secondary' },
    ],
  },
  {
    label: 'Campus Life',
    items: [
      { label: 'Facilities & Infrastructure', to: '/facilities' },
      { label: 'Beyond Academics', to: '/beyond-academics' },
      { label: 'Events & Activities', to: '/activities' },
      { label: 'Achievements', to: '/achievements' },
      { label: 'Photo Gallery', to: '/gallery' },
    ],
  },
  {
    label: 'Admissions',
    to: '/admissions',
  },
  {
    label: 'Notices',
    to: '/announcements',
  },
  {
    label: 'Contact',
    to: '/contact',
  },
];

export const Header: React.FC = () => {
  const { data } = useSchoolData();
  const { user } = useAuth();
  const location = useLocation();
  const [openDropdown, setOpenDropdown] = useState<string | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const headerRef = useRef<HTMLElement>(null);

  useEffect(() => {
    setOpenDropdown(null);
    setMobileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenDropdown(null);
        setMobileOpen(false);
      }
    };
    const onClickOutside = (e: MouseEvent) => {
      if (headerRef.current && !headerRef.current.contains(e.target as Node)) {
        setOpenDropdown(null);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('mousedown', onClickOutside);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('mousedown', onClickOutside);
    };
  }, []);

  const portalHref = user ? getPortalPathForRole(user.role) : '/login';
  const portalLabel = user ? 'My Portal' : 'Portal Login';

  return (
    <header
      ref={headerRef}
      className="sticky top-0 z-40 bg-[#F7F6F1]/95 backdrop-blur-md border-b border-[#0F294A]/12"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 lg:h-[74px] flex items-center justify-between gap-6">
        {/* Zone 1: Brand Crest + Single-line Wordmark */}
        <Link
          to="/"
          className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 group"
        >
          {data.settings.logo_url ? (
            <img
              src={data.settings.logo_url}
              alt={data.settings.school_name}
              className="w-8 h-8 object-contain"
            />
          ) : (
            <SchoolCrest className="w-8 h-8 shrink-0" />
          )}
          <span className="font-serif text-base sm:text-lg lg:text-xl font-semibold tracking-tight text-[#0F294A] group-hover:text-[#1B4170] transition-colors">
            {data.settings.school_name}
          </span>
        </Link>

        {/* Zone 2: Single-line Desktop Navigation with Animated Dropdowns */}
        <nav aria-label="Primary navigation" className="hidden lg:flex items-center gap-6">
          {NAV_GROUPS.map((group) => {
            if (group.to) {
              const active = location.pathname === group.to;
              return (
                <Link
                  key={group.label}
                  to={group.to}
                  className={`text-sm font-medium whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                    active
                      ? 'text-[#0F294A] border-[#D4AD60]'
                      : 'text-[#1E242B]/80 border-transparent hover:text-[#0F294A] hover:border-[#0F294A]/30'
                  }`}
                >
                  {group.label}
                </Link>
              );
            }

            const isOpen = openDropdown === group.label;
            const hasActiveChild = group.items?.some((item) => location.pathname === item.to);

            return (
              <div key={group.label} className="relative">
                <button
                  type="button"
                  aria-expanded={isOpen}
                  aria-haspopup="menu"
                  onClick={() => setOpenDropdown(isOpen ? null : group.label)}
                  className={`inline-flex items-center gap-1 text-sm font-medium whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer ${
                    hasActiveChild || isOpen
                      ? 'text-[#0F294A] border-[#D4AD60]'
                      : 'text-[#1E242B]/80 border-transparent hover:text-[#0F294A]'
                  }`}
                >
                  <span>{group.label}</span>
                  <ChevronDown
                    className={`w-3.5 h-3.5 transition-transform duration-150 ${
                      isOpen ? 'rotate-180' : ''
                    }`}
                    aria-hidden="true"
                  />
                </button>

                <AnimatePresence>
                  {isOpen && group.items && (
                    <motion.div
                      initial={{ opacity: 0, y: 6, scale: 0.98 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 4, scale: 0.98 }}
                      transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                      role="menu"
                      className="absolute left-0 top-full mt-2 w-64 bg-white rounded-xl border border-[#0F294A]/12 shadow-xl py-2 z-50"
                    >
                      {group.items.map((item) => {
                        const active = location.pathname === item.to;
                        return (
                          <Link
                            key={item.to}
                            to={item.to}
                            role="menuitem"
                            onClick={() => setOpenDropdown(null)}
                            className={`block px-4 py-2.5 text-sm transition-colors ${
                              active
                                ? 'bg-[#F7F6F1] text-[#0F294A] font-semibold'
                                : 'text-[#1E242B] hover:bg-[#F7F6F1] hover:text-[#0F294A]'
                            }`}
                          >
                            {item.label}
                          </Link>
                        );
                      })}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </nav>

        {/* Zone 3: PWA Install + Single Primary Portal CTA + Mobile Drawer Toggle */}
        <div className="flex items-center gap-2.5 shrink-0">
          <div className="hidden md:block">
            <PWAInstallButton compact />
          </div>
          <Link
            to={portalHref}
            className="hidden sm:inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-xs font-semibold tracking-wider uppercase bg-[#0F294A] text-white hover:bg-[#1B4170] transition-colors whitespace-nowrap shrink-0 shadow-sm"
          >
            <UserCheck className="w-3.5 h-3.5 text-[#D4AD60]" aria-hidden="true" />
            <span>{portalLabel}</span>
          </Link>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
            className="lg:hidden inline-flex items-center justify-center w-11 h-11 rounded-lg text-[#0F294A] hover:bg-[#ECE9DF] transition-colors cursor-pointer"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Animated Mobile Navigation Panel */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.22 }}
            className="lg:hidden bg-white border-t border-[#0F294A]/12 overflow-hidden"
          >
            <nav
              aria-label="Mobile navigation"
              className="px-5 py-5 space-y-5 max-h-[82vh] overflow-y-auto"
            >
              {NAV_GROUPS.map((group) => (
                <div
                  key={group.label}
                  className="border-b border-[#0F294A]/10 pb-4 last:border-b-0"
                >
                  {group.to ? (
                    <Link
                      to={group.to}
                      className="block py-2 text-base font-serif font-medium text-[#0F294A]"
                    >
                      {group.label}
                    </Link>
                  ) : (
                    <div>
                      <p className="text-xs uppercase tracking-widest text-[#525B66] mb-2">
                        {group.label}
                      </p>
                      <ul className="space-y-1">
                        {group.items?.map((item) => (
                          <li key={item.to}>
                            <Link
                              to={item.to}
                              className="block py-2 text-sm text-[#1E242B] hover:text-[#0F294A]"
                            >
                              {item.label}
                            </Link>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              ))}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                <Link
                  to={portalHref}
                  className="block w-full text-center px-5 py-3 rounded-lg text-xs font-semibold uppercase tracking-wider bg-[#0F294A] text-white"
                >
                  {portalLabel}
                </Link>
                <Link
                  to="/admissions"
                  className="block w-full text-center px-5 py-3 rounded-lg text-xs font-semibold uppercase tracking-wider bg-[#D4AD60] text-[#091B33]"
                >
                  Apply for Admission
                </Link>
              </div>
            </nav>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
};
