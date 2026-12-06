import React, { useCallback, useEffect, useState } from 'react';
import {
  Award,
  BookOpen,
  CalendarCheck,
  CreditCard,
  Globe,
  GraduationCap,
  Inbox,
  LayoutDashboard,
  Megaphone,
  Users,
  UserCheck,
} from 'lucide-react';
import { SeoHead } from '../../components/SeoHead';
import { useSchoolData } from '../../context/SchoolDataContext';
import { PortalLayout, type PortalNavItem } from '../../layouts/PortalLayout';
import { schoolRepository } from '../../services/repository';
import type { AdmissionEnquiry, ContactEnquiry } from '../../types/school';
import { AdminAcademicPeopleTab } from './admin/AdminAcademicPeopleTab';
import { AdminOperationsTab } from './admin/AdminOperationsTab';
import { AdminOverviewTab } from './admin/AdminOverviewTab';
import { AdminWebsiteCmsTab } from './admin/AdminWebsiteCmsTab';

type AdminTab =
  | 'overview'
  | 'students'
  | 'teachers'
  | 'parents'
  | 'academics'
  | 'attendance'
  | 'fees'
  | 'exams'
  | 'cms'
  | 'communication'
  | 'enquiries';

export const AdminPortalPage: React.FC = () => {
  const { data } = useSchoolData();
  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [toast, setToast] = useState<string | null>(null);
  const [admissionEnquiries, setAdmissionEnquiries] = useState<AdmissionEnquiry[]>([]);
  const [contactEnquiries, setContactEnquiries] = useState<ContactEnquiry[]>([]);

  const loadEnquiries = useCallback(async () => {
    try {
      const res = await schoolRepository.fetchAdminEnquiries();
      setAdmissionEnquiries(res.admissionEnquiries);
      setContactEnquiries(res.contactEnquiries);
    } catch {
      // Handled gracefully
    }
  }, []);

  useEffect(() => {
    void loadEnquiries();
  }, [loadEnquiries]);

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  const newEnquiryCount =
    admissionEnquiries.filter((e) => e.status === 'New').length +
    contactEnquiries.filter((e) => e.status === 'New').length;

  const navItems: PortalNavItem[] = [
    { id: 'overview', label: 'Overview & Reports', icon: LayoutDashboard },
    { id: 'students', label: 'Students', icon: Users, badge: data.students.length },
    { id: 'teachers', label: 'Teachers', icon: GraduationCap, badge: data.teachers.length },
    { id: 'parents', label: 'Parents', icon: UserCheck, badge: data.parents.length },
    { id: 'academics', label: 'Classes & Timetable', icon: BookOpen },
    { id: 'attendance', label: 'Attendance Monitor', icon: CalendarCheck },
    { id: 'fees', label: 'Fees & Receipts', icon: CreditCard },
    { id: 'exams', label: 'Exams & Results', icon: Award },
    { id: 'cms', label: 'Website CMS', icon: Globe },
    { id: 'communication', label: 'Communication Centre', icon: Megaphone },
    { id: 'enquiries', label: 'Enquiries', icon: Inbox, badge: newEnquiryCount },
  ];

  return (
    <PortalLayout
      portalTitle="Administrator Portal"
      portalSubtitle={`${data.settings.school_name} · Central School ERP & Website Control`}
      navItems={navItems}
      activeTab={activeTab}
      onSelectTab={(id) => setActiveTab(id as AdminTab)}
    >
      <SeoHead
        title={`Administrator Portal | ${data.settings.school_name}`}
        description="Complete school administration, student/teacher/parent management, fees, exams, and CMS."
      />

      {toast && (
        <div
          role="status"
          className="mb-5 px-4 py-3 rounded-xl bg-[#0F294A] text-white text-xs font-medium flex items-center justify-between shadow-md no-print"
        >
          <span>{toast}</span>
        </div>
      )}

      {activeTab === 'overview' && (
        <AdminOverviewTab
          data={data}
          admissionEnquiries={admissionEnquiries}
          contactEnquiries={contactEnquiries}
          onSwitchTab={(t) => setActiveTab(t as AdminTab)}
        />
      )}

      {(activeTab === 'students' ||
        activeTab === 'teachers' ||
        activeTab === 'parents' ||
        activeTab === 'academics') && (
        <AdminAcademicPeopleTab sectionView={activeTab} notify={notify} />
      )}

      {(activeTab === 'attendance' || activeTab === 'fees' || activeTab === 'exams') && (
        <AdminOperationsTab sectionView={activeTab} notify={notify} />
      )}

      {(activeTab === 'cms' || activeTab === 'communication' || activeTab === 'enquiries') && (
        <AdminWebsiteCmsTab
          sectionView={activeTab}
          admissionEnquiries={admissionEnquiries}
          contactEnquiries={contactEnquiries}
          onReloadEnquiries={loadEnquiries}
          notify={notify}
        />
      )}
    </PortalLayout>
  );
};
