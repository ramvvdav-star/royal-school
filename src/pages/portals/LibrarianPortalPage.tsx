import React, { useState } from 'react';
import { BookOpen, Calendar, FolderLock, Megaphone, User } from 'lucide-react';
import { DocumentManagementModule } from '../../components/erp/DocumentManagementModule';
import { LibraryManagementModule } from '../../components/erp/LibraryManagementModule';
import { SchoolCalendarModule } from '../../components/erp/SchoolCalendarModule';
import { SeoHead } from '../../components/SeoHead';
import { useAuth } from '../../context/AuthContext';
import { useSchoolData } from '../../context/SchoolDataContext';
import { PortalLayout, type PortalNavItem } from '../../layouts/PortalLayout';

type LibrarianTab = 'library' | 'calendar' | 'documents' | 'notices';

export const LibrarianPortalPage: React.FC = () => {
  const { user } = useAuth();
  const { data } = useSchoolData();
  const [activeTab, setActiveTab] = useState<LibrarianTab>('library');

  const librarian =
    data.employees.find((e) => e.id === user?.linkedEntityId || e.user_id === user?.id) ||
    data.employees.find((e) => e.designation.toLowerCase().includes('librarian')) ||
    data.employees[0];

  const overdueIssuesCount = data.libraryIssues.filter((i) => i.status === 'Overdue').length;

  const navItems: PortalNavItem[] = [
    {
      id: 'library',
      label: 'Catalog, Barcodes & Circulation',
      icon: BookOpen,
      badge: overdueIssuesCount > 0 ? overdueIssuesCount : undefined,
    },
    { id: 'calendar', label: 'School Calendar', icon: Calendar },
    { id: 'documents', label: 'Library Documents', icon: FolderLock },
    { id: 'notices', label: 'Notices & Profile', icon: Megaphone },
  ];

  return (
    <PortalLayout
      portalTitle="Librarian Portal"
      portalSubtitle={`${librarian?.full_name || user?.fullName || 'School Librarian'} · Central Library & Circulation Desk`}
      navItems={navItems}
      activeTab={activeTab}
      onSelectTab={(id) => setActiveTab(id as LibrarianTab)}
    >
      <SeoHead
        title={`Librarian Portal | ${data.settings.school_name}`}
        description="Manage school library book catalog, barcodes, student and staff circulation, overdue tracking, and fine settlements."
      />

      {activeTab === 'library' && <LibraryManagementModule mode="librarian" />}

      {activeTab === 'calendar' && <SchoolCalendarModule role="librarian" canEdit={false} />}

      {activeTab === 'documents' && (
        <DocumentManagementModule role="librarian" canVerify={false} />
      )}

      {activeTab === 'notices' && (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="rounded-2xl border border-[#0F294A]/12 bg-white p-6 space-y-3 text-xs">
            <h2 className="flex items-center gap-2 font-serif text-lg font-bold text-[#0F294A]">
              <User className="h-4 w-4 text-[#D4AD60]" />
              Librarian Profile
            </h2>
            <dl className="space-y-2">
              <div className="flex justify-between border-b border-slate-100 py-1.5">
                <dt className="text-slate-500">Full Name</dt>
                <dd className="font-semibold text-[#0F294A]">
                  {librarian?.full_name || user?.fullName}
                </dd>
              </div>
              <div className="flex justify-between border-b border-slate-100 py-1.5">
                <dt className="text-slate-500">Employee Code</dt>
                <dd className="font-mono">{librarian?.employee_code || 'EMP-LIB'}</dd>
              </div>
              <div className="flex justify-between border-b border-slate-100 py-1.5">
                <dt className="text-slate-500">Designation</dt>
                <dd>{librarian?.designation || 'Senior Librarian'}</dd>
              </div>
              <div className="flex justify-between py-1.5">
                <dt className="text-slate-500">Email</dt>
                <dd className="font-mono">{user?.email}</dd>
              </div>
            </dl>
          </div>

          <div className="rounded-2xl border border-[#0F294A]/12 bg-white p-6 space-y-3 text-xs">
            <h2 className="font-serif text-lg font-bold text-[#0F294A]">School Notices</h2>
            {data.announcements
              .filter((a) => a.status === 'published')
              .slice(0, 5)
              .map((a) => (
                <div key={a.id} className="rounded-xl bg-[#F7F6F1] p-3 space-y-0.5">
                  <div className="font-mono text-[11px] text-[#B68F43]">
                    {a.published_at} · {a.category}
                  </div>
                  <div className="font-semibold text-[#0F294A]">{a.title}</div>
                  <div className="text-slate-600">{a.summary}</div>
                </div>
              ))}
          </div>
        </div>
      )}
    </PortalLayout>
  );
};
