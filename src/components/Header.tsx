import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ChevronDown, Menu, X } from 'lucide-react';
import { useSchoolData } from '../context/SchoolDataContext';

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
      { label: 'Vision & Mission', to: '/vision-mission' },
      { label: "Principal's Message", to: '/principal-message' },
      { label: 'Mandatory Public Disclosure', to: '/mandatory-public-disclosures' },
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
      { label: 'Campus & Facilities', to: '/facilities' },
      { label: 'Beyond Academics', to: '/beyond-academics' },
      { label: 'Activities & Events', to: '/activities' },
      { label: 'Photo Gallery', to: '/gallery' },
    ],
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

  return (
    <header
      ref={headerRef}
      className="sticky top-0 z-40 bg-[#F6F4EC]/95 backdrop-blur-sm border-b border-[#252A29]/12"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 lg:h-[72px] flex items-center justify-between gap-8">
        {/* Zone 1: Single-line Brand Wordmark */}
        <Link
          to="/"
          className="font-serif text-lg sm:text-xl font-semibold tracking-tight text-[#183F35] whitespace-nowrap shrink-0 hover:text-[#192B43] transition-colors"
        >
          {data.settings.school_name}
        </Link>

        {/* Zone 2: Concise single-line desktop navigation links with accessible dropdowns */}
        <nav aria-label="Primary navigation" className="hidden lg:flex items-center gap-7">
          {NAV_GROUPS.map((group) => {
            if (group.to) {
              const active = location.pathname === group.to;
              return (
                <Link
                  key={group.label}
                  to={group.to}
                  className={`text-sm font-medium whitespace-nowrap shrink-0 py-1 border-b transition-colors ${
                    active
                      ? 'text-[#183F35] border-[#183F35]'
                      : 'text-[#252A29]/80 border-transparent hover:text-[#183F35] hover:border-[#183F35]/40'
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
                  className={`inline-flex items-center gap-1 text-sm font-medium whitespace-nowrap shrink-0 py-1 border-b transition-colors cursor-pointer ${
                    hasActiveChild || isOpen
                      ? 'text-[#183F35] border-[#183F35]'
                      : 'text-[#252A29]/80 border-transparent hover:text-[#183F35]'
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

                {isOpen && group.items && (
                  <div
                    role="menu"
                    className="absolute left-0 top-full mt-2 w-64 bg-white border border-[#252A29]/12 shadow-lg py-2 z-50"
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
                              ? 'bg-[#F6F4EC] text-[#183F35] font-semibold'
                              : 'text-[#252A29] hover:bg-[#F6F4EC] hover:text-[#183F35]'
                          }`}
                        >
                          {item.label}
                        </Link>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </nav>

        {/* Zone 3: Primary CTA Button + Mobile Drawer Toggle */}
        <div className="flex items-center gap-3 shrink-0">
          <Link
            to="/admissions"
            className="hidden sm:inline-flex items-center justify-center px-5 py-2.5 text-xs font-semibold tracking-wider uppercase bg-[#183F35] text-[#F6F4EC] hover:bg-[#112D26] transition-colors whitespace-nowrap shrink-0"
          >
            Admissions Enquiry
          </Link>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
            className="lg:hidden inline-flex items-center justify-center w-11 h-11 text-[#183F35] hover:bg-[#ECE8DA] transition-colors"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Panel */}
      {mobileOpen && (
        <div className="lg:hidden bg-white border-t border-[#252A29]/12 max-h-[82vh] overflow-y-auto">
          <nav aria-label="Mobile navigation" className="px-5 py-5 space-y-5">
            {NAV_GROUPS.map((group) => (
              <div key={group.label} className="border-b border-[#252A29]/10 pb-4 last:border-b-0">
                {group.to ? (
                  <Link
                    to={group.to}
                    className="block py-2 text-base font-serif font-medium text-[#183F35]"
                  >
                    {group.label}
                  </Link>
                ) : (
                  <div>
                    <p className="text-xs uppercase tracking-widest text-[#525957] mb-2">
                      {group.label}
                    </p>
                    <ul className="space-y-1">
                      {group.items?.map((item) => (
                        <li key={item.to}>
                          <Link
                            to={item.to}
                            className="block py-2 text-sm text-[#252A29] hover:text-[#183F35]"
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
            <Link
              to="/admissions"
              className="block w-full text-center px-5 py-3 text-xs font-semibold uppercase tracking-wider bg-[#183F35] text-[#F6F4EC]"
            >
              Admissions Enquiry
            </Link>
          </nav>
        </div>
      )}
    </header>
  );
};
