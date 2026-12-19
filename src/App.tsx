/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { Suspense, lazy, useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { LoadingScreen } from './components/MotionPrimitives';
import { PWAUpdateToast } from './components/PwaControls';
import { AuthProvider, getPortalPathForRole, useAuth } from './context/AuthContext';
import { SchoolDataProvider } from './context/SchoolDataContext';
import { PublicLayout } from './layouts/PublicLayout';
import { HomePage } from './pages/HomePage';
import type { UserRole } from './types/school';

// Lazy-loaded public pages for faster initial load on mobile networks
const AboutPage = lazy(() => import('./pages/AboutPage').then((m) => ({ default: m.AboutPage })));
const AcademicsPage = lazy(() => import('./pages/AcademicsPage').then((m) => ({ default: m.AcademicsPage })));
const AcademicStagePage = lazy(() =>
  import('./pages/AcademicStagePage').then((m) => ({ default: m.AcademicStagePage }))
);
const AchievementsPage = lazy(() =>
  import('./pages/AchievementsPage').then((m) => ({ default: m.AchievementsPage }))
);
const ActivitiesPage = lazy(() =>
  import('./pages/ActivitiesPage').then((m) => ({ default: m.ActivitiesPage }))
);
const AdmissionsPage = lazy(() =>
  import('./pages/AdmissionsPage').then((m) => ({ default: m.AdmissionsPage }))
);
const AnnouncementDetailPage = lazy(() =>
  import('./pages/AnnouncementDetailPage').then((m) => ({ default: m.AnnouncementDetailPage }))
);
const AnnouncementsPage = lazy(() =>
  import('./pages/AnnouncementsPage').then((m) => ({ default: m.AnnouncementsPage }))
);
const BeyondAcademicsPage = lazy(() =>
  import('./pages/BeyondAcademicsPage').then((m) => ({ default: m.BeyondAcademicsPage }))
);
const ContactPage = lazy(() => import('./pages/ContactPage').then((m) => ({ default: m.ContactPage })));
const FacilitiesPage = lazy(() =>
  import('./pages/FacilitiesPage').then((m) => ({ default: m.FacilitiesPage }))
);
const FacultyPage = lazy(() => import('./pages/FacultyPage').then((m) => ({ default: m.FacultyPage })));
const GalleryPage = lazy(() => import('./pages/GalleryPage').then((m) => ({ default: m.GalleryPage })));
const PrivacyPolicyPage = lazy(() =>
  import('./pages/LegalPages').then((m) => ({ default: m.PrivacyPolicyPage }))
);
const TermsConditionsPage = lazy(() =>
  import('./pages/LegalPages').then((m) => ({ default: m.TermsConditionsPage }))
);
const MandatoryDisclosuresPage = lazy(() =>
  import('./pages/MandatoryDisclosuresPage').then((m) => ({ default: m.MandatoryDisclosuresPage }))
);
const PrincipalMessagePage = lazy(() =>
  import('./pages/PrincipalMessagePage').then((m) => ({ default: m.PrincipalMessagePage }))
);
const VisionMissionPage = lazy(() =>
  import('./pages/VisionMissionPage').then((m) => ({ default: m.VisionMissionPage }))
);

// Lazy-loaded Auth & Config pages
const DemoAccountsPage = lazy(() =>
  import('./pages/auth/DemoAccountsPage').then((m) => ({ default: m.DemoAccountsPage }))
);
const PortalLoginPage = lazy(() =>
  import('./pages/auth/PortalLoginPage').then((m) => ({ default: m.PortalLoginPage }))
);
const SystemConfigPage = lazy(() =>
  import('./pages/auth/SystemConfigPage').then((m) => ({ default: m.SystemConfigPage }))
);

// Lazy-loaded 9-Role ERP Portals (code-split into separate chunks)
const AccountantPortalPage = lazy(() =>
  import('./pages/portals/AccountantPortalPage').then((m) => ({ default: m.AccountantPortalPage }))
);
const AdminPortalPage = lazy(() =>
  import('./pages/portals/AdminPortalPage').then((m) => ({ default: m.AdminPortalPage }))
);
const EmployeePortalPage = lazy(() =>
  import('./pages/portals/EmployeePortalPage').then((m) => ({ default: m.EmployeePortalPage }))
);
const LibrarianPortalPage = lazy(() =>
  import('./pages/portals/LibrarianPortalPage').then((m) => ({ default: m.LibrarianPortalPage }))
);
const ParentPortalPage = lazy(() =>
  import('./pages/portals/ParentPortalPage').then((m) => ({ default: m.ParentPortalPage }))
);
const PrincipalPortalPage = lazy(() =>
  import('./pages/portals/PrincipalPortalPage').then((m) => ({ default: m.PrincipalPortalPage }))
);
const StudentPortalPage = lazy(() =>
  import('./pages/portals/StudentPortalPage').then((m) => ({ default: m.StudentPortalPage }))
);
const SuperAdminPortalPage = lazy(() =>
  import('./pages/portals/SuperAdminPortalPage').then((m) => ({ default: m.SuperAdminPortalPage }))
);
const TeacherPortalPage = lazy(() =>
  import('./pages/portals/TeacherPortalPage').then((m) => ({ default: m.TeacherPortalPage }))
);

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
          <PWAUpdateToast />
          <Suspense fallback={<LoadingScreen label="Loading module..." />}>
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
          </Suspense>
        </BrowserRouter>
      </AuthProvider>
    </SchoolDataProvider>
  );
}
