/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { SchoolDataProvider } from './context/SchoolDataContext';
import { PublicLayout } from './layouts/PublicLayout';
import { AboutPage } from './pages/AboutPage';
import { AcademicsPage } from './pages/AcademicsPage';
import { AcademicStagePage } from './pages/AcademicStagePage';
import { ActivitiesPage } from './pages/ActivitiesPage';
import { AdmissionsPage } from './pages/AdmissionsPage';
import { AnnouncementDetailPage } from './pages/AnnouncementDetailPage';
import { AnnouncementsPage } from './pages/AnnouncementsPage';
import { BeyondAcademicsPage } from './pages/BeyondAcademicsPage';
import { ContactPage } from './pages/ContactPage';
import { FacilitiesPage } from './pages/FacilitiesPage';
import { GalleryPage } from './pages/GalleryPage';
import { HomePage } from './pages/HomePage';
import { PrivacyPolicyPage, TermsConditionsPage } from './pages/LegalPages';
import { MandatoryDisclosuresPage } from './pages/MandatoryDisclosuresPage';
import { PrincipalMessagePage } from './pages/PrincipalMessagePage';
import { VisionMissionPage } from './pages/VisionMissionPage';
import { AdminDashboardPage } from './pages/admin/AdminDashboardPage';
import { AdminLoginPage } from './pages/admin/AdminLoginPage';

const ScrollToTop: React.FC = () => {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
};

const ProtectedAdminRoute: React.FC = () => {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen bg-[#F6F4EC] flex items-center justify-center text-sm text-[#525957]">
        Verifying administrator session...
      </div>
    );
  }
  return user ? <AdminDashboardPage /> : <AdminLoginPage />;
};

export default function App() {
  return (
    <SchoolDataProvider>
      <AuthProvider>
        <BrowserRouter>
          <ScrollToTop />
          <Routes>
            {/* Admin Portal */}
            <Route path="/admin" element={<ProtectedAdminRoute />} />

            {/* Public Institutional Website (20+ routes) */}
            <Route
              path="/"
              element={
                <PublicLayout>
                  <HomePage />
                </PublicLayout>
              }
            />
            <Route
              path="/about"
              element={
                <PublicLayout>
                  <AboutPage />
                </PublicLayout>
              }
            />
            <Route
              path="/vision-mission"
              element={
                <PublicLayout>
                  <VisionMissionPage />
                </PublicLayout>
              }
            />
            <Route
              path="/principal-message"
              element={
                <PublicLayout>
                  <PrincipalMessagePage />
                </PublicLayout>
              }
            />
            <Route
              path="/academics"
              element={
                <PublicLayout>
                  <AcademicsPage />
                </PublicLayout>
              }
            />
            <Route
              path="/academics/:slug"
              element={
                <PublicLayout>
                  <AcademicStagePage />
                </PublicLayout>
              }
            />
            <Route
              path="/admissions"
              element={
                <PublicLayout>
                  <AdmissionsPage />
                </PublicLayout>
              }
            />
            <Route
              path="/facilities"
              element={
                <PublicLayout>
                  <FacilitiesPage />
                </PublicLayout>
              }
            />
            <Route
              path="/beyond-academics"
              element={
                <PublicLayout>
                  <BeyondAcademicsPage />
                </PublicLayout>
              }
            />
            <Route
              path="/activities"
              element={
                <PublicLayout>
                  <ActivitiesPage />
                </PublicLayout>
              }
            />
            <Route
              path="/gallery"
              element={
                <PublicLayout>
                  <GalleryPage />
                </PublicLayout>
              }
            />
            <Route
              path="/announcements"
              element={
                <PublicLayout>
                  <AnnouncementsPage />
                </PublicLayout>
              }
            />
            <Route
              path="/announcements/:id"
              element={
                <PublicLayout>
                  <AnnouncementDetailPage />
                </PublicLayout>
              }
            />
            <Route
              path="/mandatory-public-disclosures"
              element={
                <PublicLayout>
                  <MandatoryDisclosuresPage />
                </PublicLayout>
              }
            />
            <Route
              path="/contact"
              element={
                <PublicLayout>
                  <ContactPage />
                </PublicLayout>
              }
            />
            <Route
              path="/privacy-policy"
              element={
                <PublicLayout>
                  <PrivacyPolicyPage />
                </PublicLayout>
              }
            />
            <Route
              path="/terms-and-conditions"
              element={
                <PublicLayout>
                  <TermsConditionsPage />
                </PublicLayout>
              }
            />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </SchoolDataProvider>
  );
}
