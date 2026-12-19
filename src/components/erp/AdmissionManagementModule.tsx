import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Download,
  FileCheck2,
  Plus,
  Search,
  UserCheck,
  XCircle,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useSchoolData } from '../../context/SchoolDataContext';
import { exportCsvReport } from '../../services/repository';
import type { AdmissionApplication } from '../../types/school';
import { PaginationBar } from './PaginationBar';

export const AdmissionManagementModule: React.FC = () => {
  const { user } = useAuth();
  const { data, upsertAdmissionApplication, approveAdmissionAndRegisterStudent } = useSchoolData();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [page, setPage] = useState(1);
  const [banner, setBanner] = useState<{ ok: boolean; text: string } | null>(null);

  // New Application modal/form
  const [showForm, setShowForm] = useState(false);
  const [studentName, setStudentName] = useState('');
  const [dob, setDob] = useState('2015-05-10');
  const [gender, setGender] = useState('Male');
  const [targetClassId, setTargetClassId] = useState(data.classes[0]?.id || '');
  const [parentName, setParentName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [prevSchool, setPrevSchool] = useState('');
  const [address, setAddress] = useState('');

  // Approve & register modal state
  const [approvingId, setApprovingId] = useState<string | null>(null);
  const [regClassId, setRegClassId] = useState(data.classes[0]?.id || '');
  const [regSectionId, setRegSectionId] = useState(data.sections[0]?.id || '');
  const [regRoll, setRegRoll] = useState('');

  const actorEmail = user?.email || 'admin@royalinternationalschooldelhi.in';
  const actorRole = user?.role || 'admin';

  const filteredApps = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.admissionApplications.filter((app) => {
      if (statusFilter !== 'ALL' && app.status !== statusFilter) return false;
      if (!q) return true;
      return (
        app.student_name.toLowerCase().includes(q) ||
        app.application_number.toLowerCase().includes(q) ||
        app.parent_name.toLowerCase().includes(q) ||
        app.phone.toLowerCase().includes(q)
      );
    });
  }, [data.admissionApplications, search, statusFilter]);

  const pageSize = 10;
  const pagedApps = useMemo(() => {
    const start = (page - 1) * pageSize;
    return filteredApps.slice(start, start + pageSize);
  }, [filteredApps, page]);

  const handleCreateApplication = async (e: React.FormEvent) => {
    e.preventDefault();
    const clsName =
      data.classes.find((c) => c.id === targetClassId)?.name || 'Class VI';
    const appNo = `RIS-APP-${new Date().getFullYear()}-${String(
      data.admissionApplications.length + 101
    ).padStart(3, '0')}`;
    const now = new Date().toISOString();
    const record: AdmissionApplication = {
      id: `adm-app-${Date.now()}`,
      application_number: appNo,
      student_name: studentName.trim(),
      date_of_birth: dob,
      gender,
      class_applying_for: clsName,
      target_class_id: targetClassId,
      parent_name: parentName.trim(),
      phone: phone.trim(),
      email: email.trim().toLowerCase(),
      previous_school: prevSchool.trim() || 'Fresh Admission',
      address: address.trim() || 'New Delhi',
      documents: [
        { title: 'Birth Certificate', verified: false },
        { title: 'Parent ID & Address Proof', verified: false },
        { title: 'Previous School Report Card / TC', verified: false },
      ],
      status: 'Submitted',
      reviewer_notes: '',
      registered_student_id: null,
      created_at: now,
      updated_at: now,
    };
    await upsertAdmissionApplication(record, actorEmail, actorRole);
    setShowForm(false);
    setStudentName('');
    setParentName('');
    setPhone('');
    setEmail('');
    setPrevSchool('');
    setAddress('');
    setBanner({ ok: true, text: `Created admission application ${appNo}.` });
  };

  const toggleDocument = async (app: AdmissionApplication, docIndex: number) => {
    const nextDocs = app.documents.map((d, idx) =>
      idx === docIndex ? { ...d, verified: !d.verified } : d
    );
    const allVerified = nextDocs.every((d) => d.verified);
    await upsertAdmissionApplication(
      {
        ...app,
        documents: nextDocs,
        status:
          allVerified && app.status !== 'Approved' ? 'Documents Verified' : app.status,
      },
      actorEmail,
      actorRole
    );
  };

  const handleConfirmApprove = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!approvingId) return;
    try {
      const res = await approveAdmissionAndRegisterStudent({
        applicationId: approvingId,
        classId: regClassId,
        sectionId: regSectionId,
        rollNumber: regRoll,
        actorEmail,
        actorRole,
      });
      setApprovingId(null);
      setRegRoll('');
      setBanner({
        ok: true,
        text: `Approved & auto-registered ${res.student.full_name} (Admission No. ${res.student.admission_number}).`,
      });
    } catch (err) {
      setBanner({
        ok: false,
        text: err instanceof Error ? err.message : 'Unable to register student.',
      });
    }
  };

  const metrics = useMemo(() => {
    const apps = data.admissionApplications;
    return {
      totalEnquiries: data.admissionEnquiries.length,
      totalApps: apps.length,
      verifiedOrReview: apps.filter(
        (a) =>
          a.status === 'Submitted' ||
          a.status === 'Under Review' ||
          a.status === 'Documents Verified'
      ).length,
      approved: apps.filter((a) => a.status === 'Approved').length,
    };
  }, [data.admissionApplications, data.admissionEnquiries]);

  return (
    <div className="space-y-6">
      {banner && (
        <div
          className={`flex items-center justify-between rounded-lg border px-4 py-3 text-sm ${
            banner.ok
              ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
              : 'border-rose-200 bg-rose-50 text-rose-900'
          }`}
        >
          <span>{banner.text}</span>
          <button type="button" onClick={() => setBanner(null)} className="text-xs underline">
            Dismiss
          </button>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-4">
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="text-xs font-semibold text-slate-500">Public Enquiries</div>
          <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-[#0F294A]">
            {metrics.totalEnquiries}
          </div>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="text-xs font-semibold text-slate-500">Formal Applications</div>
          <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-[#0F294A]">
            {metrics.totalApps}
          </div>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="text-xs font-semibold text-slate-500">In Verification Queue</div>
          <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-amber-700">
            {metrics.verifiedOrReview}
          </div>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="text-xs font-semibold text-slate-500">Converted to Students</div>
          <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-emerald-700">
            {metrics.approved}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search applicant, parent, app #..."
              className="rounded-md border border-slate-300 bg-white py-1.5 pl-8 pr-3 text-xs"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs"
          >
            <option value="ALL">All Statuses</option>
            <option value="Submitted">Submitted</option>
            <option value="Under Review">Under Review</option>
            <option value="Documents Verified">Documents Verified</option>
            <option value="Approved">Approved</option>
            <option value="Rejected">Rejected</option>
          </select>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() =>
              exportCsvReport(
                'ris-admissions-pipeline.csv',
                ['App #', 'Student', 'Class', 'Parent', 'Phone', 'Status', 'Registered Student ID'],
                data.admissionApplications.map((a) => [
                  a.application_number,
                  a.student_name,
                  a.class_applying_for,
                  a.parent_name,
                  a.phone,
                  a.status,
                  a.registered_student_id || 'Pending',
                ])
              )
            }
            className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-[#0F294A] hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={() => setShowForm((v) => !v)}
            className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-md bg-[#0F294A] px-3 py-2 text-xs font-semibold text-white hover:bg-[#173b69]"
          >
            <Plus className="h-3.5 w-3.5" />
            New Application
          </button>
        </div>
      </div>

      {showForm && (
        <form
          onSubmit={handleCreateApplication}
          className="grid gap-3 rounded-lg border border-slate-200 bg-white p-5 md:grid-cols-3"
        >
          <h3 className="font-serif text-lg font-bold text-[#0F294A] md:col-span-3">
            Register Formal Admission Application
          </h3>
          <input
            type="text"
            value={studentName}
            onChange={(e) => setStudentName(e.target.value)}
            placeholder="Student Full Name"
            className="rounded-md border border-slate-300 px-3 py-2 text-sm"
            required
          />
          <input
            type="date"
            value={dob}
            onChange={(e) => setDob(e.target.value)}
            className="rounded-md border border-slate-300 px-3 py-2 font-mono text-sm"
            required
          />
          <select
            value={gender}
            onChange={(e) => setGender(e.target.value)}
            className="rounded-md border border-slate-300 px-3 py-2 text-sm"
          >
            <option value="Male">Male</option>
            <option value="Female">Female</option>
            <option value="Other">Other</option>
          </select>
          <select
            value={targetClassId}
            onChange={(e) => setTargetClassId(e.target.value)}
            className="rounded-md border border-slate-300 px-3 py-2 text-sm"
          >
            {data.classes.map((c) => (
              <option key={c.id} value={c.id}>
                Applying for {c.name}
              </option>
            ))}
          </select>
          <input
            type="text"
            value={parentName}
            onChange={(e) => setParentName(e.target.value)}
            placeholder="Parent / Guardian Name"
            className="rounded-md border border-slate-300 px-3 py-2 text-sm"
            required
          />
          <input
            type="text"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="Phone Number"
            className="rounded-md border border-slate-300 px-3 py-2 text-sm"
            required
          />
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Parent Email"
            className="rounded-md border border-slate-300 px-3 py-2 text-sm"
            required
          />
          <input
            type="text"
            value={prevSchool}
            onChange={(e) => setPrevSchool(e.target.value)}
            placeholder="Previous School (if any)"
            className="rounded-md border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            type="text"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder="Residential Address"
            className="rounded-md border border-slate-300 px-3 py-2 text-sm"
          />
          <div className="flex justify-end gap-2 md:col-span-3">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="rounded-md border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-md bg-[#0F294A] px-4 py-2 text-xs font-semibold text-white"
            >
              Save Application
            </button>
          </div>
        </form>
      )}

      {approvingId && (
        <form
          onSubmit={handleConfirmApprove}
          className="rounded-lg border border-emerald-300 bg-emerald-50/70 p-5 space-y-3"
        >
          <h4 className="font-serif text-base font-bold text-[#0F294A]">
            Approve Application & Auto-Register Student
          </h4>
          <div className="grid gap-3 md:grid-cols-4">
            <select
              value={regClassId}
              onChange={(e) => setRegClassId(e.target.value)}
              className="rounded-md border border-slate-300 bg-white px-3 py-2 text-xs"
            >
              {data.classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <select
              value={regSectionId}
              onChange={(e) => setRegSectionId(e.target.value)}
              className="rounded-md border border-slate-300 bg-white px-3 py-2 text-xs"
            >
              {data.sections
                .filter((s) => s.class_id === regClassId)
                .map((s) => (
                  <option key={s.id} value={s.id}>
                    Section {s.name}
                  </option>
                ))}
            </select>
            <input
              type="text"
              value={regRoll}
              onChange={(e) => setRegRoll(e.target.value)}
              placeholder="Roll No. (auto if blank)"
              className="rounded-md border border-slate-300 bg-white px-3 py-2 font-mono text-xs"
            />
            <div className="flex gap-2">
              <button
                type="submit"
                className="flex-1 rounded-md bg-emerald-700 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
              >
                Confirm & Register
              </button>
              <button
                type="button"
                onClick={() => setApprovingId(null)}
                className="rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700"
              >
                Cancel
              </button>
            </div>
          </div>
        </form>
      )}

      <div className="rounded-lg border border-slate-200 bg-white">
        <div className="divide-y divide-slate-200">
          {pagedApps.map((app) => (
            <div key={app.id} className="p-5 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-bold text-[#0F294A]">
                      {app.application_number}
                    </span>
                    <span className="text-base font-bold text-slate-900">{app.student_name}</span>
                    <span className="text-xs font-semibold text-slate-600">
                      • {app.class_applying_for}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-600">
                    Parent: <strong>{app.parent_name}</strong> ({app.phone} • {app.email}) • DOB:{' '}
                    <span className="font-mono">{app.date_of_birth}</span>
                  </p>
                  <p className="text-xs text-slate-500">Previous School: {app.previous_school}</p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`font-mono text-xs font-bold ${
                      app.status === 'Approved'
                        ? 'text-emerald-700'
                        : app.status === 'Rejected'
                        ? 'text-rose-700'
                        : 'text-amber-700'
                    }`}
                  >
                    {app.status.toUpperCase()}
                  </span>
                  {app.status !== 'Approved' && app.status !== 'Rejected' && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setApprovingId(app.id);
                          setRegClassId(app.target_class_id || data.classes[0]?.id || '');
                        }}
                        className="inline-flex items-center gap-1 whitespace-nowrap shrink-0 rounded-md bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800"
                      >
                        <UserCheck className="h-3.5 w-3.5" />
                        Approve & Register Student
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          upsertAdmissionApplication(
                            { ...app, status: 'Rejected' },
                            actorEmail,
                            actorRole
                          )
                        }
                        className="inline-flex items-center gap-1 whitespace-nowrap shrink-0 rounded-md border border-rose-300 px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50"
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        Reject
                      </button>
                    </>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 border-t border-slate-100 pt-2.5 text-xs">
                <span className="flex items-center gap-1 font-semibold text-slate-700">
                  <FileCheck2 className="h-3.5 w-3.5 text-[#0F294A]" />
                  Documents Checklist:
                </span>
                {app.documents.map((doc, idx) => (
                  <button
                    key={doc.title}
                    type="button"
                    onClick={() => toggleDocument(app, idx)}
                    className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[11px] font-medium ${
                      doc.verified
                        ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                        : 'border-slate-300 bg-slate-50 text-slate-600'
                    }`}
                  >
                    <CheckCircle2 className="h-3 w-3" />
                    {doc.title}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
        <PaginationBar
          totalItems={filteredApps.length}
          pageSize={pageSize}
          currentPage={page}
          onPageChange={setPage}
          label="applications"
        />
      </div>
    </div>
  );
};
