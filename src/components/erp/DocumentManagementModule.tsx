import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  FileText,
  FolderLock,
  Search,
  Upload,
  XCircle,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useSchoolData } from '../../context/SchoolDataContext';
import type { ManagedDocument, UserRole } from '../../types/school';

interface DocumentManagementModuleProps {
  role: UserRole;
  scopedOwnerType?: ManagedDocument['owner_type'];
  scopedOwnerId?: string;
  canVerify?: boolean;
}

const DOC_CATEGORIES: ManagedDocument['category'][] = [
  'Admission Record',
  'Birth Certificate',
  'Previous School',
  'Transfer Certificate',
  'Identity Document',
  'Qualification',
  'Employment Agreement',
  'HR Record',
  'Compliance',
];

export const DocumentManagementModule: React.FC<DocumentManagementModuleProps> = ({
  role,
  scopedOwnerType,
  scopedOwnerId,
  canVerify = false,
}) => {
  const { user, isSupabaseMode } = useAuth();
  const isDemoMode = !isSupabaseMode;
  const { data, upsertManagedDocument, verifyOrRejectDocument, logDocumentActivity } =
    useSchoolData();

  const [tab, setTab] = useState<'vault' | 'audit'>('vault');
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [banner, setBanner] = useState<{ ok: boolean; text: string } | null>(null);

  // Upload Form
  const [ownerType, setOwnerType] = useState<ManagedDocument['owner_type']>(
    scopedOwnerType || 'student'
  );
  const [ownerId, setOwnerId] = useState(
    scopedOwnerId || data.students[0]?.id || 'stu-1'
  );
  const [category, setCategory] = useState<ManagedDocument['category']>('Admission Record');
  const [title, setTitle] = useState('');
  const [expiryDate, setExpiryDate] = useState('');
  const [selectedFileName, setSelectedFileName] = useState('');
  const [selectedFileUrl, setSelectedFileUrl] = useState('');
  const [selectedFileSize, setSelectedFileSize] = useState('180 KB');
  const [notes, setNotes] = useState('');

  const actorName = user?.fullName || 'Portal User';

  const ownerOptions = useMemo(() => {
    if (ownerType === 'student') {
      return data.students.map((s) => ({
        id: s.id,
        name: `${s.full_name} (${s.admission_number})`,
      }));
    }
    if (ownerType === 'teacher') {
      return data.teachers.map((t) => ({
        id: t.id,
        name: `${t.full_name} (${t.employee_id})`,
      }));
    }
    if (ownerType === 'employee') {
      return data.employees.map((e) => ({
        id: e.id,
        name: `${e.full_name} (${e.employee_code})`,
      }));
    }
    return [{ id: 'inst-ris', name: 'Royal International School (Institution)' }];
  }, [ownerType, data.students, data.teachers, data.employees]);

  const roleVisibleDocuments = useMemo(() => {
    const isAdminLevel = role === 'super_admin' || role === 'admin' || role === 'principal';
    return data.managedDocuments.filter((doc) => {
      if (scopedOwnerId && doc.owner_id !== scopedOwnerId) return false;
      if (!isAdminLevel && doc.allowed_roles.length > 0 && !doc.allowed_roles.includes(role)) {
        return false;
      }
      return true;
    });
  }, [data.managedDocuments, role, scopedOwnerId]);

  const filteredDocuments = useMemo(() => {
    const q = search.trim().toLowerCase();
    return roleVisibleDocuments.filter((doc) => {
      if (categoryFilter !== 'all' && doc.category !== categoryFilter) return false;
      if (statusFilter !== 'all' && doc.verification_status !== statusFilter) return false;
      if (!q) return true;
      return (
        doc.title.toLowerCase().includes(q) ||
        doc.owner_name.toLowerCase().includes(q) ||
        doc.file_name.toLowerCase().includes(q) ||
        doc.category.toLowerCase().includes(q)
      );
    });
  }, [roleVisibleDocuments, categoryFilter, statusFilter, search]);

  const expiringSoonDocs = useMemo(() => {
    const today = new Date();
    const threshold = new Date(today.getTime() + 30 * 86400000);
    return roleVisibleDocuments.filter((doc) => {
      if (!doc.expiry_date) return false;
      const d = new Date(`${doc.expiry_date}T00:00:00`);
      return d <= threshold;
    });
  }, [roleVisibleDocuments]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSelectedFileName(file.name);
    setSelectedFileUrl(URL.createObjectURL(file));
    setSelectedFileSize(`${Math.max(1, Math.round(file.size / 1024))} KB`);
  };

  const handleUploadDocument = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    const chosenOwner = ownerOptions.find((o) => o.id === ownerId);
    const allowed: UserRole[] =
      ownerType === 'student'
        ? ['super_admin', 'admin', 'principal', 'parent', 'student']
        : ownerType === 'teacher'
          ? ['super_admin', 'admin', 'principal', 'teacher']
          : ownerType === 'employee'
            ? ['super_admin', 'admin', 'principal', 'employee']
            : ['super_admin', 'admin', 'principal'];

    const doc: ManagedDocument = {
      id: `doc-${Date.now()}`,
      owner_type: scopedOwnerType || ownerType,
      owner_id: scopedOwnerId || ownerId,
      owner_name: chosenOwner?.name || actorName,
      category,
      title: title.trim(),
      file_name: selectedFileName || `${title.trim().toLowerCase().replace(/\s+/g, '_')}.pdf`,
      file_url: selectedFileUrl || '',
      file_size_label: selectedFileSize,
      verification_status: canVerify ? 'Verified' : 'Pending Verification',
      expiry_date: expiryDate.trim() || null,
      allowed_roles: allowed,
      uploaded_by: actorName,
      verified_by: canVerify ? actorName : '',
      notes: notes.trim(),
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    await upsertManagedDocument(doc, actorName, role);
    setBanner({
      ok: true,
      text: `Uploaded "${doc.title}" (${doc.file_name}) to the School Document Vault.`,
    });
    setTitle('');
    setSelectedFileName('');
    setSelectedFileUrl('');
    setExpiryDate('');
    setNotes('');
  };

  const handlePreviewOrDownload = async (doc: ManagedDocument) => {
    await logDocumentActivity(
      doc.id,
      doc.file_url ? 'Downloaded' : 'Viewed',
      actorName,
      role,
      `${actorName} opened "${doc.title}"`
    );
    if (doc.file_url) {
      const a = document.createElement('a');
      a.href = doc.file_url;
      a.download = doc.file_name;
      a.click();
    } else {
      setBanner({
        ok: true,
        text: `Previewed metadata for "${doc.title}" (${doc.file_name}, ${doc.file_size_label}). Access logged in Audit History.`,
      });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white p-5">
        <div>
          <h2 className="flex items-center gap-2 font-serif text-xl font-bold text-[#0F294A]">
            <FolderLock className="h-5 w-5 text-[#D4AD60]" />
            School Document Vault & Compliance Records
          </h2>
          <p className="mt-1 text-xs text-slate-600">
            Role-restricted storage for student admission files, CBSE compliance, staff credentials,
            expiry monitoring, verification workflows, and access logs.
          </p>
        </div>
      </div>

      {expiringSoonDocs.length > 0 && (
        <div className="flex items-start gap-2.5 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-900">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
          <div>
            <strong>Expiry Watch:</strong> {expiringSoonDocs.length} document(s) have expired or
            are expiring within 30 days ({expiringSoonDocs.map((d) => d.title).join(', ')}).
          </div>
        </div>
      )}

      {banner && (
        <div
          className={`flex items-center justify-between rounded-lg border px-4 py-3 text-xs font-medium ${
            banner.ok
              ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
              : 'border-rose-200 bg-rose-50 text-rose-900'
          }`}
        >
          <span>{banner.text}</span>
          <button type="button" onClick={() => setBanner(null)} className="underline">
            Dismiss
          </button>
        </div>
      )}

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        <button
          type="button"
          onClick={() => setTab('vault')}
          className={`shrink-0 whitespace-nowrap rounded-md px-3.5 py-2 text-xs font-semibold ${
            tab === 'vault'
              ? 'bg-[#0F294A] text-white'
              : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
          }`}
        >
          Document Records ({roleVisibleDocuments.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('audit')}
          className={`shrink-0 whitespace-nowrap rounded-md px-3.5 py-2 text-xs font-semibold ${
            tab === 'audit'
              ? 'bg-[#0F294A] text-white'
              : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
          }`}
        >
          Activity & Access History ({data.documentActivityLogs.length})
        </button>
      </div>

      {tab === 'vault' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-8">
            <div className="flex flex-wrap items-center gap-3 rounded-lg border border-slate-200 bg-white p-4">
              <div className="relative min-w-[200px] flex-1">
                <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search document title, student, staff, or file name..."
                  className="w-full rounded-md border border-slate-300 py-1.5 pl-8 pr-3 text-xs"
                />
              </div>
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="rounded-md border border-slate-300 px-2.5 py-1.5 text-xs"
              >
                <option value="all">All Categories</option>
                {DOC_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="rounded-md border border-slate-300 px-2.5 py-1.5 text-xs"
              >
                <option value="all">All Statuses</option>
                <option value="Pending Verification">Pending Verification</option>
                <option value="Verified">Verified</option>
                <option value="Rejected">Rejected</option>
                <option value="Expired">Expired</option>
              </select>
            </div>

            <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                  <tr>
                    <th className="px-3 py-2.5 font-semibold">Document & Owner</th>
                    <th className="px-3 py-2.5 font-semibold">Category & File</th>
                    <th className="px-3 py-2.5 font-semibold">Status & Expiry</th>
                    <th className="px-3 py-2.5 font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredDocuments.map((doc) => (
                    <tr key={doc.id}>
                      <td className="px-3 py-3">
                        <div className="flex items-center gap-1.5 font-semibold text-[#0F294A]">
                          <FileText className="h-3.5 w-3.5 text-[#D4AD60]" />
                          {doc.title}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {doc.owner_name} ({doc.owner_type})
                        </div>
                      </td>
                      <td className="px-3 py-3">
                        <div className="font-medium text-slate-800">{doc.category}</div>
                        <div className="font-mono text-[11px] text-slate-500">
                          {doc.file_name} • {doc.file_size_label}
                        </div>
                      </td>
                      <td className="px-3 py-3">
                        <span
                          className={`inline-flex rounded px-2 py-0.5 text-[11px] font-semibold ${
                            doc.verification_status === 'Verified'
                              ? 'bg-emerald-50 text-emerald-700'
                              : doc.verification_status === 'Rejected' ||
                                  doc.verification_status === 'Expired'
                                ? 'bg-rose-50 text-rose-700'
                                : 'bg-amber-50 text-amber-900'
                          }`}
                        >
                          {doc.verification_status}
                        </span>
                        {doc.expiry_date && (
                          <div className="mt-0.5 font-mono text-[10px] text-slate-500">
                            Exp: {doc.expiry_date}
                          </div>
                        )}
                      </td>
                      <td className="px-3 py-3">
                        <div className="flex flex-wrap gap-1.5">
                          <button
                            type="button"
                            onClick={() => handlePreviewOrDownload(doc)}
                            className="inline-flex items-center gap-1 rounded border border-slate-300 px-2 py-1 text-[10px] font-semibold text-[#0F294A] hover:bg-slate-50"
                          >
                            <Eye className="h-3 w-3" />
                            Open
                          </button>
                          {canVerify && doc.verification_status === 'Pending Verification' && (
                            <>
                              <button
                                type="button"
                                onClick={() =>
                                  verifyOrRejectDocument({
                                    documentId: doc.id,
                                    status: 'Verified',
                                    actorName,
                                    actorRole: role,
                                  })
                                }
                                className="inline-flex items-center gap-1 rounded bg-emerald-700 px-2 py-1 text-[10px] font-semibold text-white"
                              >
                                <CheckCircle2 className="h-3 w-3" />
                                Verify
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  verifyOrRejectDocument({
                                    documentId: doc.id,
                                    status: 'Rejected',
                                    notes: 'Document requires clearer scan',
                                    actorName,
                                    actorRole: role,
                                  })
                                }
                                className="inline-flex items-center gap-1 rounded border border-rose-200 px-2 py-1 text-[10px] font-semibold text-rose-700"
                              >
                                <XCircle className="h-3 w-3" />
                                Reject
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                  {filteredDocuments.length === 0 && (
                    <tr>
                      <td colSpan={4} className="px-4 py-8 text-center text-slate-500">
                        No documents matched your filters or access scope.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Upload Form */}
          <form
            onSubmit={handleUploadDocument}
            className="space-y-3 self-start rounded-lg border border-slate-200 bg-white p-5 lg:col-span-4"
          >
            <h3 className="flex items-center gap-2 font-serif text-base font-bold text-[#0F294A]">
              <Upload className="h-4 w-4 text-[#D4AD60]" />
              Upload New Document
            </h3>
            {isDemoMode && (
              <p className="rounded bg-[#F7F6F1] px-2.5 py-1.5 text-[11px] text-slate-600">
                Demo Mode: File metadata & local preview are stored safely in IndexedDB without
                external cloud storage.
              </p>
            )}

            {!scopedOwnerType && (
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Record Group
                  </label>
                  <select
                    value={ownerType}
                    onChange={(e) => {
                      const next = e.target.value as ManagedDocument['owner_type'];
                      setOwnerType(next);
                      if (next === 'student') setOwnerId(data.students[0]?.id || 'stu-1');
                      else if (next === 'teacher') setOwnerId(data.teachers[0]?.id || 'tch-1');
                      else if (next === 'employee') setOwnerId(data.employees[0]?.id || 'emp-1');
                      else setOwnerId('inst-ris');
                    }}
                    className="w-full rounded-md border border-slate-300 px-2 py-1.5 text-xs"
                  >
                    <option value="student">Student</option>
                    <option value="teacher">Teacher</option>
                    <option value="employee">Staff / Employee</option>
                    <option value="institution">Institution</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">Owner</label>
                  <select
                    value={ownerId}
                    onChange={(e) => setOwnerId(e.target.value)}
                    className="w-full rounded-md border border-slate-300 px-2 py-1.5 text-xs"
                  >
                    {ownerOptions.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as ManagedDocument['category'])}
                className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs"
              >
                {DOC_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Document Title *
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Birth Certificate / B.Ed Degree"
                className="w-full rounded-md border border-slate-300 px-3 py-1.5 text-xs"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Select File (PDF / Image)
              </label>
              <label className="flex cursor-pointer items-center gap-2 rounded-md border border-dashed border-slate-300 bg-slate-50 px-3 py-2 text-xs text-slate-600 hover:bg-slate-100">
                <Upload className="h-3.5 w-3.5 text-[#0F294A]" />
                <span className="truncate">{selectedFileName || 'Attach file from device...'}</span>
                <input
                  type="file"
                  accept=".pdf,image/*"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </label>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Expiry Date (optional)
              </label>
              <input
                type="date"
                value={expiryDate}
                onChange={(e) => setExpiryDate(e.target.value)}
                className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 font-mono text-xs"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Notes</label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full rounded-md border border-slate-300 px-3 py-1.5 text-xs"
              />
            </div>

            <button
              type="submit"
              className="w-full rounded-md bg-[#0F294A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#193b68]"
            >
              Upload to Vault
            </button>
          </form>
        </div>
      )}

      {tab === 'audit' && (
        <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
          <div className="border-b border-slate-200 px-4 py-3">
            <h3 className="font-serif text-base font-bold text-[#0F294A]">
              Document Verification & Access Audit Trail
            </h3>
          </div>
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
              <tr>
                <th className="px-4 py-2.5 font-semibold">Timestamp</th>
                <th className="px-4 py-2.5 font-semibold">Actor & Role</th>
                <th className="px-4 py-2.5 font-semibold">Action</th>
                <th className="px-4 py-2.5 font-semibold">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.documentActivityLogs.map((log) => (
                <tr key={log.id}>
                  <td className="px-4 py-2.5 font-mono text-slate-500">
                    {new Date(log.created_at).toLocaleString('en-IN')}
                  </td>
                  <td className="px-4 py-2.5 font-semibold text-[#0F294A]">
                    {log.actor_name}{' '}
                    <span className="font-normal text-slate-500">({log.actor_role})</span>
                  </td>
                  <td className="px-4 py-2.5">
                    <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-semibold">
                      {log.action}
                    </span>
                  </td>
                  <td className="px-4 py-2.5 text-slate-600">{log.details}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
