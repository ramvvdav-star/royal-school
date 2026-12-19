import React, { useState } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  Eye,
  FileUp,
  Plus,
  QrCode,
  X,
  XCircle,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useSchoolData } from '../../context/SchoolDataContext';
import { formatINR } from '../../services/accountingEngine';
import { sanitizeUrl, schoolRepository } from '../../services/repository';
import type { FeeReceipt, PaymentSubmission, UpiPaymentConfig } from '../../types/school';

export const PaymentVerificationTab: React.FC<{
  canMutate: boolean;
  onViewReceipt: (receipt: FeeReceipt) => void;
  notify: (msg: string) => void;
}> = ({ canMutate, onViewReceipt, notify }) => {
  const { user } = useAuth();
  const { data, saveUpiConfig, approveUpiPayment, rejectUpiPayment } = useSchoolData();

  // UPI Config Editor
  const [upiDraft, setUpiDraft] = useState<UpiPaymentConfig>(
    data.upiConfigs[0] || {
      id: `upi-${Date.now()}`,
      label: 'Primary School Fee UPI Account',
      upi_id: '',
      merchant_name: data.settings.school_name,
      qr_image_url: '',
      payment_link: '',
      is_active: true,
      notes: '',
      updated_at: new Date().toISOString(),
    }
  );
  const [uploadingQr, setUploadingQr] = useState(false);

  // Verification Queue State
  const [statusFilter, setStatusFilter] = useState<
    'All' | 'Pending Verification' | 'Approved' | 'Rejected'
  >('Pending Verification');
  const [previewSubmission, setPreviewSubmission] = useState<PaymentSubmission | null>(null);
  const [resolvedScreenshotUrl, setResolvedScreenshotUrl] = useState<string>('');
  const [rejectTargetId, setRejectTargetId] = useState<string | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [processingId, setProcessingId] = useState<string | null>(null);

  const filteredSubmissions = data.paymentSubmissions.filter(
    (s) => statusFilter === 'All' || s.status === statusFilter
  );

  const handleOpenPreview = async (sub: PaymentSubmission) => {
    setPreviewSubmission(sub);
    setResolvedScreenshotUrl(sub.screenshot_url);
    if (sub.screenshot_path) {
      const signed = await schoolRepository.getSignedScreenshotUrl(
        sub.screenshot_path,
        sub.screenshot_url
      );
      setResolvedScreenshotUrl(signed);
    }
  };

  const handleSaveUpiConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !canMutate) return;
    try {
      await saveUpiConfig(upiDraft, user.email, user.role);
      notify(`UPI payment configuration "${upiDraft.label}" saved.`);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to save UPI configuration.');
    }
  };

  const handleApprove = async (sub: PaymentSubmission) => {
    if (!user || !canMutate) return;
    setProcessingId(sub.id);
    try {
      const receipt = await approveUpiPayment(sub.id, user.fullName, user.role, user.email);
      notify(`Verified & approved. Official Receipt ${receipt.receipt_number} issued.`);
      onViewReceipt(receipt);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Approval failed.');
    } finally {
      setProcessingId(null);
    }
  };

  const handleReject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !canMutate || !rejectTargetId) return;
    setProcessingId(rejectTargetId);
    try {
      await rejectUpiPayment(rejectTargetId, rejectionReason, user.fullName, user.role, user.email);
      notify('Payment submission rejected and parent notified with reason.');
      setRejectTargetId(null);
      setRejectionReason('');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Rejection failed.');
    } finally {
      setProcessingId(null);
    }
  };

  return (
    <div className="space-y-6 text-xs">
      {/* 1. School UPI QR & Payment Links Setup */}
      <div className="bg-white border border-[#0F294A]/12 rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-serif text-lg font-semibold text-[#0F294A] flex items-center gap-2">
              <QrCode className="w-5 h-5 text-[#B68F43]" aria-hidden="true" />
              <span>School UPI QR Code &amp; Payment Links</span>
            </h3>
            <p className="text-[#525B66]">
              Configure one or multiple official UPI accounts &amp; QR images visible to parents in
              the Parent Fee Portal.
            </p>
          </div>
          {canMutate && (
            <button
              type="button"
              onClick={() =>
                setUpiDraft({
                  id: `upi-${Date.now()}`,
                  label: '',
                  upi_id: '',
                  merchant_name: data.settings.school_name,
                  qr_image_url: '',
                  payment_link: '',
                  is_active: true,
                  notes: '',
                  updated_at: new Date().toISOString(),
                })
              }
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#0F294A]/20 text-[#0F294A] font-semibold whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>New UPI Slot</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Existing Configured UPI Accounts */}
          <div className="lg:col-span-5 space-y-3">
            {data.upiConfigs.map((cfg) => (
              <div
                key={cfg.id}
                className={`p-3.5 rounded-xl border ${
                  cfg.id === upiDraft.id
                    ? 'border-[#0F294A] bg-[#F7F6F1]'
                    : 'border-[#0F294A]/12 bg-white'
                } space-y-2`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-semibold text-[#0F294A]">{cfg.label}</p>
                    <p className="font-mono text-[#1B4170]">{cfg.upi_id}</p>
                    <p className={cfg.is_active ? 'text-emerald-700 font-semibold' : 'text-[#525B66]'}>
                      {cfg.is_active ? 'Active for Parents' : 'Disabled'}
                    </p>
                  </div>
                  {cfg.qr_image_url && (
                    <img
                      src={cfg.qr_image_url}
                      alt={cfg.label}
                      className="w-14 h-14 object-contain rounded border border-[#0F294A]/15 bg-white"
                    />
                  )}
                </div>
                {canMutate && (
                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setUpiDraft(cfg)}
                      className="px-2.5 py-1 rounded border border-[#0F294A]/20 font-semibold text-[#0F294A] cursor-pointer"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        if (!user) return;
                        await saveUpiConfig(
                          { ...cfg, is_active: !cfg.is_active },
                          user.email,
                          user.role
                        );
                        notify(`UPI slot "${cfg.label}" ${cfg.is_active ? 'disabled' : 'enabled'}.`);
                      }}
                      className="px-2.5 py-1 rounded border border-[#0F294A]/20 text-[#0F294A] cursor-pointer"
                    >
                      {cfg.is_active ? 'Disable' : 'Activate'}
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* Edit / Upload UPI Form */}
          {canMutate && (
            <form
              onSubmit={handleSaveUpiConfig}
              className="lg:col-span-7 bg-[#F7F6F1] rounded-xl p-4 space-y-3"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-[#525B66] mb-1">Account Label *</label>
                  <input
                    type="text"
                    required
                    value={upiDraft.label}
                    onChange={(e) => setUpiDraft({ ...upiDraft, label: e.target.value })}
                    placeholder="e.g. Tuition Fee SBI UPI"
                    className="w-full px-3 py-2 rounded-lg border border-[#0F294A]/20 bg-white"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#525B66] mb-1">School UPI ID *</label>
                  <input
                    type="text"
                    required
                    value={upiDraft.upi_id}
                    onChange={(e) => setUpiDraft({ ...upiDraft, upi_id: e.target.value })}
                    placeholder="e.g. risdelhi@sbi"
                    className="w-full px-3 py-2 rounded-lg border border-[#0F294A]/20 bg-white font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-[#525B66] mb-1">Merchant Name</label>
                  <input
                    type="text"
                    value={upiDraft.merchant_name}
                    onChange={(e) => setUpiDraft({ ...upiDraft, merchant_name: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-[#0F294A]/20 bg-white"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#525B66] mb-1">
                    UPI / Payment Link (optional)
                  </label>
                  <input
                    type="text"
                    value={upiDraft.payment_link}
                    onChange={(e) => setUpiDraft({ ...upiDraft, payment_link: e.target.value })}
                    placeholder="upi://pay?pa=... or https://..."
                    className="w-full px-3 py-2 rounded-lg border border-[#0F294A]/20 bg-white font-mono"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <label className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-[#0F294A]/20 bg-white cursor-pointer font-semibold text-[#0F294A]">
                  <FileUp className="w-4 h-4" aria-hidden="true" />
                  <span>{uploadingQr ? 'Uploading QR...' : 'Upload UPI QR Image'}</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="sr-only"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      setUploadingQr(true);
                      try {
                        const url = await schoolRepository.uploadFile('school-media', file);
                        setUpiDraft((prev) => ({ ...prev, qr_image_url: url }));
                        notify('UPI QR image uploaded.');
                      } catch (err) {
                        notify(err instanceof Error ? err.message : 'Upload failed.');
                      } finally {
                        setUploadingQr(false);
                      }
                    }}
                  />
                </label>
                {upiDraft.qr_image_url && (
                  <img
                    src={upiDraft.qr_image_url}
                    alt="QR Preview"
                    className="w-12 h-12 rounded border border-[#0F294A]/20 object-contain bg-white"
                  />
                )}
                <label className="inline-flex items-center gap-1.5 text-[#0F294A] font-medium ml-auto">
                  <input
                    type="checkbox"
                    checked={upiDraft.is_active}
                    onChange={(e) => setUpiDraft({ ...upiDraft, is_active: e.target.checked })}
                  />
                  <span>Active for Parents</span>
                </label>
              </div>

              <input
                type="text"
                value={upiDraft.notes}
                onChange={(e) => setUpiDraft({ ...upiDraft, notes: e.target.value })}
                placeholder="Instructions shown to parents before uploading screenshot"
                className="w-full px-3 py-2 rounded-lg border border-[#0F294A]/20 bg-white"
              />

              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-[#0F294A] text-white font-semibold cursor-pointer"
              >
                Save UPI Configuration
              </button>
            </form>
          )}
        </div>
      </div>

      {/* 2. Pending Verification Queue & Review */}
      <div className="bg-white border border-[#0F294A]/12 rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-serif text-lg font-semibold text-[#0F294A]">
              Parent UPI Payment Verification Queue
            </h3>
            <p className="text-[#525B66]">
              Submissions do NOT credit student balances until manually verified against screenshot &amp;
              bank/UPI records.
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {(['Pending Verification', 'Approved', 'Rejected', 'All'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setStatusFilter(tab)}
                className={`px-3 py-1.5 rounded-lg font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                  statusFilter === tab
                    ? 'bg-[#0F294A] text-white'
                    : 'bg-[#F7F6F1] text-[#525B66] hover:text-[#0F294A]'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>

        {filteredSubmissions.length === 0 ? (
          <p className="p-6 text-center rounded-xl bg-[#F7F6F1] text-[#525B66]">
            No payment submissions matching &ldquo;{statusFilter}&rdquo;.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#F7F6F1] border-b border-[#0F294A]/12 text-[#525B66]">
                  <th className="py-2.5 px-3">Date</th>
                  <th className="py-2.5 px-3">Student &amp; Class</th>
                  <th className="py-2.5 px-3">TXN ID / UPI Ref</th>
                  <th className="py-2.5 px-3">Amount</th>
                  <th className="py-2.5 px-3">Screenshot</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3 text-right">Verification Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#0F294A]/10">
                {filteredSubmissions.map((sub) => {
                  const stu = data.students.find((s) => s.id === sub.student_id);
                  const cls = data.classes.find((c) => c.id === stu?.class_id);
                  const linkedReceipt = data.feeReceipts.find(
                    (r) => r.payment_source === 'UPI Submission' && r.source_id === sub.id
                  );
                  return (
                    <tr key={sub.id}>
                      <td className="py-2.5 px-3 font-mono">{sub.payment_date}</td>
                      <td className="py-2.5 px-3">
                        <p className="font-semibold text-[#0F294A]">
                          {stu?.full_name || sub.student_id}
                        </p>
                        <p className="text-[#525B66]">
                          {cls?.name} · Adm {stu?.admission_number}
                        </p>
                      </td>
                      <td className="py-2.5 px-3 font-mono">
                        <p className="font-semibold text-[#0F294A]">{sub.transaction_id || '—'}</p>
                        <p className="text-[#525B66]">UTR: {sub.upi_reference_number || '—'}</p>
                      </td>
                      <td className="py-2.5 px-3 font-mono tabular-nums font-bold text-[#0F294A]">
                        {formatINR(sub.amount)}
                      </td>
                      <td className="py-2.5 px-3">
                        <button
                          type="button"
                          onClick={() => void handleOpenPreview(sub)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[#0F294A]/20 text-[#0F294A] font-semibold cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Inspect Proof</span>
                        </button>
                      </td>
                      <td className="py-2.5 px-3">
                        <p
                          className={`font-semibold ${
                            sub.status === 'Approved'
                              ? 'text-emerald-700'
                              : sub.status === 'Rejected'
                              ? 'text-red-700'
                              : 'text-amber-700'
                          }`}
                        >
                          {sub.status}
                        </p>
                        {sub.rejection_reason && (
                          <p className="text-red-700 max-w-[200px]">{sub.rejection_reason}</p>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-right space-x-2 whitespace-nowrap">
                        {canMutate && sub.status === 'Pending Verification' && (
                          <>
                            <button
                              type="button"
                              disabled={processingId === sub.id}
                              onClick={() => void handleApprove(sub)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-700 text-white font-semibold cursor-pointer"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Approve &amp; Receipt</span>
                            </button>
                            <button
                              type="button"
                              disabled={processingId === sub.id}
                              onClick={() => {
                                setRejectTargetId(sub.id);
                                setRejectionReason('');
                              }}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-red-50 border border-red-300 text-red-800 font-semibold cursor-pointer"
                            >
                              <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Reject</span>
                            </button>
                          </>
                        )}
                        {linkedReceipt && (
                          <button
                            type="button"
                            onClick={() => onViewReceipt(linkedReceipt)}
                            className="px-2.5 py-1 rounded bg-[#0F294A] text-white font-semibold cursor-pointer"
                          >
                            View Receipt
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Rejection Reason Modal */}
        {rejectTargetId && canMutate && (
          <form
            onSubmit={handleReject}
            className="p-4 rounded-xl bg-red-50 border border-red-200 space-y-3"
          >
            <p className="font-semibold text-red-900">
              Reject Payment Submission (Mandatory Reason Required)
            </p>
            <input
              type="text"
              required
              value={rejectionReason}
              onChange={(e) => setRejectionReason(e.target.value)}
              placeholder="e.g. UTR number not reflected in school bank statement / unreadable screenshot"
              className="w-full px-3 py-2 rounded-lg border border-red-300 bg-white"
            />
            <div className="flex gap-2">
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-red-700 text-white font-semibold cursor-pointer"
              >
                Confirm Rejection
              </button>
              <button
                type="button"
                onClick={() => setRejectTargetId(null)}
                className="px-4 py-2 rounded-lg border border-[#0F294A]/20 bg-white cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Screenshot Inspection Lightbox */}
      {previewSubmission && (
        <div
          className="fixed inset-0 z-50 bg-[#091B33]/75 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white max-w-xl w-full rounded-2xl border border-[#0F294A]/20 overflow-hidden shadow-2xl">
            <div className="px-5 py-3 bg-[#0F294A] text-white flex items-center justify-between">
              <div>
                <p className="font-serif text-base font-semibold">Payment Proof Inspection</p>
                <p className="font-mono text-[11px] text-[#D4AD60]">
                  TXN: {previewSubmission.transaction_id} · Amount:{' '}
                  {formatINR(previewSubmission.amount)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewSubmission(null)}
                className="p-1 hover:text-[#D4AD60] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              {resolvedScreenshotUrl ? (
                <div className="bg-[#F7F6F1] rounded-xl p-3 flex flex-col items-center gap-2">
                  {resolvedScreenshotUrl.startsWith('data:application/pdf') ? (
                    <a
                      href={sanitizeUrl(resolvedScreenshotUrl)}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 text-[#0F294A] font-semibold underline"
                    >
                      <ExternalLink className="w-4 h-4" aria-hidden="true" />
                      <span>Open Submitted PDF Proof</span>
                    </a>
                  ) : (
                    <img
                      src={resolvedScreenshotUrl}
                      alt="Submitted UPI payment proof"
                      className="max-h-96 object-contain rounded-lg"
                    />
                  )}
                </div>
              ) : (
                <p className="text-[#525B66]">No screenshot image attached.</p>
              )}

              <div className="text-xs space-y-1 bg-[#F7F6F1] p-3 rounded-xl">
                <p>
                  <strong>Allocated Components:</strong>{' '}
                  {previewSubmission.component_allocations
                    .map((a) => `${a.component_name} (${formatINR(a.allocated_amount)})`)
                    .join(' · ') || 'Auto-FIFO'}
                </p>
                <p>
                  <strong>Parent Notes:</strong> {previewSubmission.notes || '—'}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
