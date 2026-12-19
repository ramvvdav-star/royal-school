/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { LoadingScreen } from './components/MotionPrimitives';
import { AuthProvider, getPortalPathForRole, useAuth } from './context/AuthContext';
import { SchoolDataProvider } from './context/SchoolDataContext';
import { PublicLayout } from './layouts/PublicLayout';
import { AboutPage } from './pages/AboutPage';
import { AcademicsPage } from './pages/AcademicsPage';
import { AcademicStagePage } from './pages/AcademicStagePage';
import { AchievementsPage } from './pages/AchievementsPage';
import { ActivitiesPage } from './pages/ActivitiesPage';
import { AdmissionsPage } from './pages/AdmissionsPage';
import { AnnouncementDetailPage } from './pages/AnnouncementDetailPage';
import { AnnouncementsPage } from './pages/AnnouncementsPage';
import { BeyondAcademicsPage } from './pages/BeyondAcademicsPage';
import { ContactPage } from './pages/ContactPage';
import { FacilitiesPage } from './pages/FacilitiesPage';
import { FacultyPage } from './pages/FacultyPage';
import { GalleryPage } from './pages/GalleryPage';
import { HomePage } from './pages/HomePage';
import { PrivacyPolicyPage, TermsConditionsPage } from './pages/LegalPages';
import { MandatoryDisclosuresPage } from './pages/MandatoryDisclosuresPage';
import { PrincipalMessagePage } from './pages/PrincipalMessagePage';
import { VisionMissionPage } from './pages/VisionMissionPage';
import { DemoAccountsPage } from './pages/auth/DemoAccountsPage';
import { PortalLoginPage } from './pages/auth/PortalLoginPage';
import { SystemConfigPage } from './pages/auth/SystemConfigPage';
import { AccountantPortalPage } from './pages/portals/AccountantPortalPage';
import { AdminPortalPage } from './pages/portals/AdminPortalPage';
import { EmployeePortalPage } from './pages/portals/EmployeePortalPage';
import { LibrarianPortalPage } from './pages/portals/LibrarianPortalPage';
import { ParentPortalPage } from './pages/portals/ParentPortalPage';
import { PrincipalPortalPage } from './pages/portals/PrincipalPortalPage';
import { StudentPortalPage } from './pages/portals/StudentPortalPage';
import { SuperAdminPortalPage } from './pages/portals/SuperAdminPortalPage';
import { TeacherPortalPage } from './pages/portals/TeacherPortalPage';
import type { UserRole } from './types/school';

const ScrollToTop: React.FC = () => {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
};

const ProtectedPortalRoute: React.FC<{
  allowedRoles: UserRole[];
  children: React.ReactNode;
}> = ({ allowedRoles, children }) => {
  const { user, loading } = useAuth();
  if (loading) {
    return <LoadingScreen label="Verifying portal access..." />;
  }
  if (!user) {
    return <Navigate to={`/login?role=${allowedRoles[0]}`} replace />;
  }
  if (!allowedRoles.includes(user.role)) {
    return <Navigate to={getPortalPathForRole(user.role)} replace />;
  }
  return <>{children}</>;
};

export default function App() {
  return (
    <SchoolDataProvider>
      <AuthProvider>
        <BrowserRouter>
          <ScrollToTop />
          <Routes>
            {/* Unified Role-Based Login, Demo Directory, System Config & Protected 9-Role ERP */}
            <Route path="/login" element={<PortalLoginPage />} />
            <Route path="/demo-accounts" element={<DemoAccountsPage />} />
            <Route path="/config" element={<SystemConfigPage />} />
            <Route path="/admin" element={<Navigate to="/portal/admin" replace />} />
            <Route
              path="/portal/super-admin"
              element={
                <ProtectedPortalRoute allowedRoles={['super_admin']}>
                  <SuperAdminPortalPage />
                </ProtectedPortalRoute>
              }
            />
            <Route
              path="/portal/admin"
              element={
                <ProtectedPortalRoute allowedRoles={['admin', 'super_admin']}>
                  <AdminPortalPage />
                </ProtectedPortalRoute>
              }
            />
            <Route
              path="/portal/librarian"
              element={
                <ProtectedPortalRoute allowedRoles={['librarian']}>
                  <LibrarianPortalPage />
                </ProtectedPortalRoute>
              }
            />
            <Route
              path="/portal/accountant"
              element={
                <ProtectedPortalRoute allowedRoles={['accountant']}>
                  <AccountantPortalPage />
                </ProtectedPortalRoute>
              }
            />
            <Route
              path="/portal/principal"
              element={
                <ProtectedPortalRoute allowedRoles={['principal']}>
                  <PrincipalPortalPage />
                </ProtectedPortalRoute>
              }
            />
            <Route
              path="/portal/teacher"
              element={
                <ProtectedPortalRoute allowedRoles={['teacher']}>
                  <TeacherPortalPage />
                </ProtectedPortalRoute>
              }
            />
            <Route
              path="/portal/parent"
              element={
                <ProtectedPortalRoute allowedRoles={['parent']}>
                  <ParentPortalPage />
                </ProtectedPortalRoute>
              }
            />
            <Route
              path="/portal/student"
              element={
                <ProtectedPortalRoute allowedRoles={['student']}>
                  <StudentPortalPage />
                </ProtectedPortalRoute>
              }
            />
            <Route
              path="/portal/employee"
              element={
                <ProtectedPortalRoute allowedRoles={['employee']}>
                  <EmployeePortalPage />
                </ProtectedPortalRoute>
              }
            />

            {/* Public Institutional Website */}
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
              path="/faculty"
              element={
                <PublicLayout>
                  <FacultyPage />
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
              path="/admission-enquiry"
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
              path="/events"
              element={
                <PublicLayout>
                  <ActivitiesPage />
                </PublicLayout>
              }
            />
            <Route
              path="/achievements"
              element={
                <PublicLayout>
                  <AchievementsPage />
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
