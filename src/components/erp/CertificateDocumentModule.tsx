import React, { useState } from 'react';
import {
  Award,
  CheckCircle2,
  FileText,
  Printer,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useSchoolData } from '../../context/SchoolDataContext';
import type { CertificateType, IssuedCertificate } from '../../types/school';

export const CertificateDocumentModule: React.FC<{ canApprove?: boolean }> = ({
  canApprove = true,
}) => {
  const { user } = useAuth();
  const {
    data,
    upsertCertificateTemplate,
    issueOrRequestCertificate,
    updateCertificateStatus,
  } = useSchoolData();

  const [tab, setTab] = useState<'generate' | 'issued' | 'templates'>('generate');
  const [certType, setCertType] = useState<CertificateType>('Bonafide');
  const [targetKind, setTargetKind] = useState<'student' | 'employee'>('student');
  const [targetId, setTargetId] = useState(data.students[0]?.id || '');
  const [purpose, setPurpose] = useState('Passport / Scholarship Application');
  const [issueDate, setIssueDate] = useState(new Date().toISOString().slice(0, 10));
  const [previewCert, setPreviewCert] = useState<IssuedCertificate | null>(
    data.issuedCertificates[0] || null
  );
  const [banner, setBanner] = useState<string | null>(null);

  const actorName = user?.fullName || 'School Administration';
  const actorEmail = user?.email || 'admin@royalinternationalschooldelhi.in';
  const actorRole = user?.role || 'admin';

  const handleTypeChange = (nextType: CertificateType) => {
    setCertType(nextType);
    if (nextType === 'Employee Service') {
      setTargetKind('employee');
      setTargetId(data.employees[0]?.id || '');
      setPurpose('Employment & Service Verification');
    } else {
      setTargetKind('student');
      setTargetId(data.students[0]?.id || '');
    }
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    const cert = await issueOrRequestCertificate({
      certificateType: certType,
      targetKind,
      targetId,
      purpose,
      issueDate,
      actorName,
      actorEmail,
      actorRole,
      initialStatus: canApprove ? 'Issued' : 'Pending Approval',
    });
    setPreviewCert(cert);
    setBanner(`Generated ${cert.certificate_type} (${cert.certificate_number}) [${cert.status}].`);
  };

  return (
    <div className="space-y-6">
      {banner && (
        <div className="flex items-center justify-between rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
          <span>{banner}</span>
          <button type="button" onClick={() => setBanner(null)} className="text-xs underline">
            Dismiss
          </button>
        </div>
      )}

      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        {[
          { id: 'generate', label: 'Generate Certificate', icon: Award },
          { id: 'issued', label: `Issuance & Approvals (${data.issuedCertificates.length})`, icon: ShieldCheck },
          { id: 'templates', label: 'Editable Templates', icon: FileText },
        ].map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id as typeof tab)}
              className={`inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-md px-3 py-2 text-xs font-semibold ${
                active
                  ? 'bg-[#0F294A] text-white'
                  : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {item.label}
            </button>
          );
        })}
      </div>

      {tab === 'generate' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <form
            onSubmit={handleGenerate}
            className="space-y-4 rounded-lg border border-slate-200 bg-white p-5 lg:col-span-5"
          >
            <h3 className="font-serif text-lg font-bold text-[#0F294A]">
              Create Official Certificate
            </h3>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Certificate Type
              </label>
              <select
                value={certType}
                onChange={(e) => handleTypeChange(e.target.value as CertificateType)}
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="Bonafide">Bonafide Certificate</option>
                <option value="Transfer">Transfer / Leaving Certificate</option>
                <option value="Character">Character Certificate</option>
                <option value="Identity">Student Identity Certificate</option>
                <option value="Employee Service">Employee Service Certificate</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                {targetKind === 'student' ? 'Select Student' : 'Select Employee'}
              </label>
              <select
                value={targetId}
                onChange={(e) => setTargetId(e.target.value)}
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              >
                {targetKind === 'student'
                  ? data.students.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.admission_number} — {s.full_name}
                      </option>
                    ))
                  : data.employees.map((emp) => (
                      <option key={emp.id} value={emp.id}>
                        {emp.employee_code} — {emp.full_name}
                      </option>
                    ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Purpose</label>
              <input
                type="text"
                value={purpose}
                onChange={(e) => setPurpose(e.target.value)}
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                required
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Issue Date</label>
              <input
                type="date"
                value={issueDate}
                onChange={(e) => setIssueDate(e.target.value)}
                className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-sm"
                required
              />
            </div>

            <button
              type="submit"
              className="w-full rounded-md bg-[#0F294A] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#173b69]"
            >
              Generate & Preview Certificate
            </button>
          </form>

          <div className="lg:col-span-7">
            {previewCert ? (
              <div className="rounded-lg border-2 border-[#0F294A] bg-[#FBF9F4] p-7 shadow-sm">
                <div className="flex flex-wrap items-start justify-between gap-2 border-b-2 border-[#D4AD60] pb-4">
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-widest text-[#9E782F]">
                      Central Board of Secondary Education • Affiliation No. 2730806
                    </p>
                    <h3 className="mt-1 font-serif text-2xl font-bold text-[#0F294A]">
                      {data.settings.school_name}
                    </h3>
                    <p className="text-xs text-slate-600">
                      {data.settings.address_line}, {data.settings.city}, {data.settings.state} –{' '}
                      {data.settings.postal_code}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="inline-flex items-center gap-1.5 rounded-md border border-[#0F294A] bg-white px-3 py-1.5 text-xs font-semibold text-[#0F294A] hover:bg-slate-50 print:hidden"
                  >
                    <Printer className="h-3.5 w-3.5" />
                    Print / Save PDF
                  </button>
                </div>

                <div className="mt-4 flex flex-wrap justify-between font-mono text-xs text-slate-600">
                  <span>Ref: {previewCert.certificate_number}</span>
                  <span>Date: {previewCert.issue_date}</span>
                </div>

                <h4 className="my-5 text-center font-serif text-xl font-bold uppercase tracking-wide text-[#0F294A] underline decoration-[#D4AD60] underline-offset-8">
                  {previewCert.certificate_type} Certificate
                </h4>

                <p className="whitespace-pre-line text-sm leading-7 text-slate-800">
                  {previewCert.rendered_body}
                </p>

                <div className="mt-10 flex items-end justify-between pt-4 text-xs text-slate-700">
                  <div>
                    <div className="font-mono font-semibold text-emerald-700">
                      Status: {previewCert.status}
                    </div>
                    {previewCert.approved_by && (
                      <div className="text-[11px] text-slate-500">
                        Authorized by {previewCert.approved_by}
                      </div>
                    )}
                  </div>
                  <div className="text-right">
                    <div className="h-8" />
                    <div className="border-t border-slate-400 pt-1 font-semibold text-[#0F294A]">
                      Principal / Authorized Signatory
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="rounded-lg border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
                Select a recipient and click Generate to preview an official certificate.
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'issued' && (
        <div className="rounded-lg border border-slate-200 bg-white overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
              <tr>
                <th className="px-4 py-2.5 font-semibold">Serial #</th>
                <th className="px-4 py-2.5 font-semibold">Type</th>
                <th className="px-4 py-2.5 font-semibold">Recipient</th>
                <th className="px-4 py-2.5 font-semibold">Date</th>
                <th className="px-4 py-2.5 font-semibold">Status</th>
                <th className="px-4 py-2.5 font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.issuedCertificates.map((c) => (
                <tr key={c.id}>
                  <td className="px-4 py-2.5 font-mono font-semibold text-[#0F294A]">
                    {c.certificate_number}
                  </td>
                  <td className="px-4 py-2.5">{c.certificate_type}</td>
                  <td className="px-4 py-2.5">
                    <div className="font-semibold">{c.target_name}</div>
                    <div className="text-[11px] text-slate-500">{c.class_or_dept}</div>
                  </td>
                  <td className="px-4 py-2.5 font-mono tabular-nums">{c.issue_date}</td>
                  <td className="px-4 py-2.5 font-semibold">{c.status}</td>
                  <td className="px-4 py-2.5">
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setPreviewCert(c);
                          setTab('generate');
                        }}
                        className="font-semibold text-[#0F294A] hover:underline"
                      >
                        View / Print
                      </button>
                      {canApprove && c.status === 'Pending Approval' && (
                        <>
                          <button
                            type="button"
                            onClick={() =>
                              updateCertificateStatus({
                                certificateId: c.id,
                                status: 'Issued',
                                approvedBy: actorName,
                                actorEmail,
                                actorRole,
                              })
                            }
                            className="inline-flex items-center gap-0.5 font-semibold text-emerald-700 hover:underline"
                          >
                            <CheckCircle2 className="h-3 w-3" />
                            Approve & Issue
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              updateCertificateStatus({
                                certificateId: c.id,
                                status: 'Revoked',
                                approvedBy: actorName,
                                actorEmail,
                                actorRole,
                              })
                            }
                            className="inline-flex items-center gap-0.5 font-semibold text-rose-700 hover:underline"
                          >
                            <XCircle className="h-3 w-3" />
                            Revoke
                          </button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'templates' && (
        <div className="space-y-4">
          {data.certificateTemplates.map((tpl) => (
            <div key={tpl.id} className="rounded-lg border border-slate-200 bg-white p-5 space-y-2">
              <div className="flex items-center justify-between">
                <h4 className="font-serif text-base font-bold text-[#0F294A]">
                  {tpl.title} ({tpl.certificate_type})
                </h4>
                <span className="font-mono text-[11px] text-slate-500">
                  Tokens: {'{{NAME}}, {{ADMISSION_NO}}, {{GUARDIAN}}, {{CLASS_OR_DEPT}}, {{PURPOSE}}'}
                </span>
              </div>
              <textarea
                rows={3}
                defaultValue={tpl.body_template}
                onBlur={(e) =>
                  upsertCertificateTemplate({ ...tpl, body_template: e.target.value })
                }
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-xs leading-relaxed"
              />
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
