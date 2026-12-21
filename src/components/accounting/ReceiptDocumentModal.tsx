import React, { useState } from 'react';
import { CheckCircle2, Copy, Mail, Printer, Share2, X, XCircle } from 'lucide-react';
import { SchoolCrest } from '../SchoolCrest';
import { useAuth } from '../../context/AuthContext';
import { useSchoolData } from '../../context/SchoolDataContext';
import { canRoleMutateAccounting, formatINR } from '../../services/accountingEngine';
import { buildWhatsAppUrl } from '../../services/repository';
import type { FeeReceipt } from '../../types/school';

export const ReceiptDocumentModal: React.FC<{
  receipt: FeeReceipt;
  onClose: () => void;
  onNotify?: (msg: string) => void;
}> = ({ receipt, onClose, onNotify }) => {
  const { user } = useAuth();
  const { data, cancelFeeReceipt } = useSchoolData();
  const [cancelMode, setCancelMode] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [submittingCancel, setSubmittingCancel] = useState(false);
  const [copied, setCopied] = useState(false);

  const student = data.students.find((s) => s.id === receipt.student_id);
  const studentClass = data.classes.find((c) => c.id === student?.class_id);
  const studentSection = data.sections.find((s) => s.id === student?.section_id);
  const session = data.academicSessions.find((s) => s.id === receipt.academic_session_id);
  const parentLink = data.studentParents.find((sp) => sp.student_id === student?.id);
  const parent = parentLink ? data.parents.find((p) => p.id === parentLink.parent_id) : undefined;

  const canMutate = user ? canRoleMutateAccounting(user.role) : false;

  const shareSummaryText = [
    `${data.settings.school_name} — Official Fee Receipt`,
    `Receipt No: ${receipt.receipt_number}`,
    `Status: ${receipt.status}`,
    `Student: ${student?.full_name || receipt.student_id} (Adm: ${student?.admission_number || 'N/A'})`,
    `Class: ${studentClass?.name || ''} – Section ${studentSection?.name || ''}`,
    `Session: ${session?.name || receipt.academic_session_id}`,
    `Payment Date: ${receipt.payment_date}`,
    `Method & Ref: ${receipt.payment_method} (${receipt.transaction_ref || 'N/A'})`,
    `Amount Paid: ${formatINR(receipt.total_paid)}`,
    `Remaining Balance: ${formatINR(receipt.remaining_balance)}`,
    `Verified By: ${receipt.verified_by}`,
  ].join('\n');

  const handleCopyShare = async () => {
    try {
      await navigator.clipboard.writeText(shareSummaryText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
      onNotify?.('Receipt summary copied to clipboard.');
    } catch {
      onNotify?.('Copy unavailable in this browser context.');
    }
  };

  const handleCancelReceipt = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !cancelReason.trim()) return;
    setSubmittingCancel(true);
    try {
      await cancelFeeReceipt(receipt.id, cancelReason, user.fullName, user.email, user.role);
      onNotify?.(`Receipt ${receipt.receipt_number} cancelled and balances reversed.`);
      setCancelMode(false);
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Could not cancel receipt.');
    } finally {
      setSubmittingCancel(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#091B33]/65 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={`Fee Receipt ${receipt.receipt_number}`}
    >
      <div className="bg-white w-full max-w-3xl rounded-2xl border-2 border-[#0F294A] shadow-2xl overflow-hidden my-6">
        {/* Top Action Bar (hidden on print) */}
        <div className="px-6 py-3 bg-[#F7F6F1] border-b border-[#0F294A]/12 flex flex-wrap items-center justify-between gap-2 no-print">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#0F294A]">
            <CheckCircle2
              className={`w-4 h-4 ${
                receipt.status === 'Issued' ? 'text-emerald-700' : 'text-red-700'
              }`}
              aria-hidden="true"
            />
            <span>Official Verified School Receipt · {receipt.status}</span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0F294A] text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Print / PDF</span>
            </button>
            <button
              type="button"
              onClick={handleCopyShare}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#0F294A]/20 bg-white text-[#0F294A] text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{copied ? 'Copied' : 'Copy Details'}</span>
            </button>
            <a
              href={buildWhatsAppUrl(
                data.settings.whatsapp_number || data.settings.phone,
                shareSummaryText
              )}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#0F294A]/20 bg-white text-[#0F294A] text-xs font-semibold whitespace-nowrap shrink-0"
            >
              <Share2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>WhatsApp</span>
            </a>
            <a
              href={`mailto:${encodeURIComponent(parent?.email || student?.email || '')}?subject=${encodeURIComponent(`Fee Receipt ${receipt.receipt_number} - ${data.settings.school_name}`)}&body=${encodeURIComponent(shareSummaryText)}`}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#0F294A]/20 bg-white text-[#0F294A] text-xs font-semibold whitespace-nowrap shrink-0"
            >
              <Mail className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Email</span>
            </a>
            {canMutate && receipt.status === 'Issued' && (
              <button
                type="button"
                onClick={() => setCancelMode((prev) => !prev)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-red-300 bg-red-50 text-red-800 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
              >
                <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Cancel Receipt</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close receipt"
              className="p-1.5 rounded-lg text-[#525B66] hover:bg-[#0F294A]/10 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Printable Receipt Body */}
        <div className="p-6 sm:p-8 space-y-6 text-xs">
          {/* School Header */}
          <div className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-[#0F294A] pb-5">
            <div className="flex items-center gap-4">
              {data.settings.logo_url ? (
                <img
                  src={data.settings.logo_url}
                  alt={data.settings.school_name}
                  className="w-14 h-14 object-contain"
                />
              ) : (
                <SchoolCrest className="w-14 h-14 shrink-0" />
              )}
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-widest text-[#B68F43]">
                  Official Fee Receipt
                </p>
                <h2 className="font-serif text-2xl font-semibold text-[#0F294A]">
                  {data.settings.school_name}
                </h2>
                <p className="text-[#525B66]">
                  {data.settings.address_line}, {data.settings.city} – {data.settings.postal_code}
                </p>
                <p className="font-mono text-[11px] text-[#525B66]">
                  CBSE Aff. No. {data.settings.affiliation_number} · DOE ID{' '}
                  {data.settings.doe_school_id} · Tel: {data.settings.phone}
                </p>
              </div>
            </div>

            <div className="text-left sm:text-right space-y-1">
              <p className="text-[11px] uppercase tracking-wider text-[#525B66]">Receipt Number</p>
              <p className="font-mono text-base font-bold text-[#0F294A]">
                {receipt.receipt_number}
              </p>
              <p className="font-mono text-[#525B66]">Date: {receipt.payment_date}</p>
              <p
                className={`font-semibold ${
                  receipt.status === 'Issued' ? 'text-emerald-700' : 'text-red-700'
                }`}
              >
                Status: {receipt.status}
              </p>
            </div>
          </div>

          {receipt.status === 'Cancelled' && (
            <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-900">
              <p className="font-semibold">
                CANCELLED RECEIPT · Cancelled by {receipt.cancelled_by} on{' '}
                {receipt.cancelled_at.slice(0, 10)}
              </p>
              <p className="mt-0.5">Audit Reason: {receipt.cancellation_reason}</p>
            </div>
          )}

          {/* Student & Parent Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-[#F7F6F1] rounded-xl p-4 border border-[#0F294A]/10">
            <div className="space-y-1.5">
              <p className="text-[11px] uppercase tracking-wider text-[#B68F43] font-semibold">
                Student Particulars
              </p>
              <p className="text-sm font-semibold text-[#0F294A]">
                {student?.full_name || receipt.student_id}
              </p>
              <p className="text-[#525B66]">
                Admission No:{' '}
                <span className="font-mono font-semibold text-[#0F294A]">
                  {student?.admission_number || '—'}
                </span>
              </p>
              <p className="text-[#525B66]">
                Class &amp; Section:{' '}
                <strong className="text-[#0F294A]">
                  {studentClass?.name || '—'} – {studentSection?.name || '—'}
                </strong>{' '}
                · Roll #{student?.roll_number || '—'}
              </p>
              <p className="text-[#525B66]">
                Academic Session:{' '}
                <span className="font-mono font-semibold text-[#0F294A]">
                  {session?.name || receipt.academic_session_id}
                </span>
              </p>
            </div>

            <div className="space-y-1.5">
              <p className="text-[11px] uppercase tracking-wider text-[#B68F43] font-semibold">
                Parent &amp; Payment Reference
              </p>
              <p className="text-sm font-semibold text-[#0F294A]">
                {parent?.full_name || student?.guardian_name || 'Parent / Guardian'}
              </p>
              <p className="text-[#525B66]">
                Contact: <span className="font-mono">{parent?.phone || student?.phone || '—'}</span>{' '}
                · {parent?.email || student?.email || ''}
              </p>
              <p className="text-[#525B66]">
                Payment Mode: <strong className="text-[#0F294A]">{receipt.payment_method}</strong>{' '}
                ({receipt.payment_source})
              </p>
              <p className="text-[#525B66]">
                Transaction / Ref No.:{' '}
                <span className="font-mono font-semibold text-[#0F294A]">
                  {receipt.transaction_ref || '—'}
                </span>
              </p>
            </div>
          </div>

          {/* Fee Component Breakdown */}
          <div className="border border-[#0F294A]/15 rounded-xl overflow-hidden">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#0F294A] text-white">
                  <th className="py-2.5 px-4 font-semibold">#</th>
                  <th className="py-2.5 px-4 font-semibold">Fee Component</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Amount Paid</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#0F294A]/10">
                {receipt.component_breakdown.length === 0 ? (
                  <tr>
                    <td className="py-3 px-4 font-mono">1</td>
                    <td className="py-3 px-4">General Fee Ledger Payment</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold">
                      {formatINR(receipt.total_paid)}
                    </td>
                  </tr>
                ) : (
                  receipt.component_breakdown.map((item, idx) => (
                    <tr key={`${item.assignment_id}-${idx}`}>
                      <td className="py-2.5 px-4 font-mono text-[#525B66]">{idx + 1}</td>
                      <td className="py-2.5 px-4 font-medium text-[#0F294A]">
                        {item.component_name}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums font-semibold text-[#0F294A]">
                        {formatINR(item.allocated_amount)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Balance Summary Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-[#F7F6F1] p-4 rounded-xl border border-[#0F294A]/12">
            <div>
              <p className="text-[11px] uppercase tracking-wider text-[#525B66]">
                Previous Balance
              </p>
              <p className="font-mono tabular-nums text-base font-semibold text-[#0F294A]">
                {formatINR(receipt.previous_balance)}
              </p>
            </div>
            <div>
              <p className="text-[11px] uppercase tracking-wider text-[#525B66]">
                Total Amount Paid
              </p>
              <p className="font-mono tabular-nums text-lg font-bold text-emerald-700">
                {formatINR(receipt.total_paid)}
              </p>
            </div>
            <div>
              <p className="text-[11px] uppercase tracking-wider text-[#525B66]">
                Remaining Balance
              </p>
              <p className="font-mono tabular-nums text-base font-semibold text-[#0F294A]">
                {formatINR(receipt.remaining_balance)}
              </p>
            </div>
          </div>

          {/* Signatory Footer */}
          <div className="pt-4 border-t border-[#0F294A]/15 flex flex-wrap items-end justify-between gap-4 text-[11px] text-[#525B66]">
            <div>
              <p>
                Verified &amp; Issued By:{' '}
                <strong className="text-[#0F294A]">{receipt.verified_by}</strong>
              </p>
              <p className="font-mono">
                Generated Timestamp: {new Date(receipt.created_at).toLocaleString('en-IN')}
              </p>
            </div>
            <p className="italic">
              Computer-generated verified fee receipt · {data.settings.school_name}
            </p>
          </div>

          {/* Authorized Cancellation Form */}
          {cancelMode && canMutate && receipt.status === 'Issued' && (
            <form
              onSubmit={handleCancelReceipt}
              className="p-4 rounded-xl bg-red-50 border border-red-200 space-y-3 no-print"
            >
              <p className="font-semibold text-red-900">
                Cancel Official Receipt (Logged in Immutable Accounting Audit Trail)
              </p>
              <p className="text-red-800">
                Cancelling reverses the credited component balances on the student&apos;s ledger so
                the fee becomes payable again.
              </p>
              <input
                type="text"
                required
                placeholder="Enter mandatory cancellation reason (e.g. duplicate entry, clerical correction)"
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-red-300 bg-white text-xs"
              />
              <div className="flex items-center gap-2">
                <button
                  type="submit"
                  disabled={submittingCancel}
                  className="px-4 py-2 rounded-lg bg-red-700 text-white font-semibold cursor-pointer"
                >
                  {submittingCancel ? 'Cancelling...' : 'Confirm Receipt Cancellation'}
                </button>
                <button
                  type="button"
                  onClick={() => setCancelMode(false)}
                  className="px-4 py-2 rounded-lg border border-[#0F294A]/20 bg-white cursor-pointer"
                >
                  Keep Receipt
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
