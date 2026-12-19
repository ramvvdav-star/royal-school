import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { Footer } from '../components/Footer';
import { Header } from '../components/Header';
import { PageTransition } from '../components/MotionPrimitives';
import { useAuth } from '../context/AuthContext';
import { useSchoolData } from '../context/SchoolDataContext';

export const PublicLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { pathname } = useLocation();
  const { data } = useSchoolData();
  const { isSupabaseMode } = useAuth();
  const isDemoMode = !isSupabaseMode;
  const banner = data.settings.home_content.admissionsOpenBanner;

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F6F1] text-[#1E242B]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:px-4 focus:py-2 focus:bg-[#0F294A] focus:text-white focus:text-sm rounded-md"
      >
        Skip to main content
      </a>

      {banner && (
        <div className="bg-[#091B33] text-[#F7F6F1] text-xs border-b border-[#D4AD60]/25">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2 flex flex-wrap items-center justify-between gap-2">
            <p className="font-medium text-[#F7F6F1]/90">
              <span className="text-[#D4AD60] font-semibold uppercase tracking-wider mr-2">
                Admissions
              </span>
              {banner}
            </p>
            <Link
              to="/admissions"
              className="inline-flex items-center gap-1 text-[#D4AD60] hover:text-white font-semibold whitespace-nowrap shrink-0"
            >
              <span>Apply / Enquire</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>
      )}

      <Header />

      {isDemoMode && (
        <div className="bg-[#ECE9DF] border-b border-[#0F294A]/10 text-[11px] text-[#0F294A]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-1.5 flex flex-wrap items-center justify-between gap-2">
            <p>
              <strong>Demo Mode Active</strong> · Offline-capable school preview persisted locally in
              your browser
            </p>
            <div className="flex items-center gap-3 font-semibold">
              <Link to="/demo-accounts" className="hover:underline whitespace-nowrap shrink-0">
                8 Demo Portals
              </Link>
              <span aria-hidden="true">·</span>
              <Link to="/config" className="hover:underline whitespace-nowrap shrink-0">
                Production Config
              </Link>
            </div>
          </div>
        </div>
      )}

      <main id="main-content" className="flex-1">
        <PageTransition routeKey={pathname}>{children}</PageTransition>
      </main>

      <Footer />
    </div>
  );
};
