import React, { useMemo, useState } from 'react';
import { Banknote, CheckCircle2, FileText, XCircle } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useSchoolData } from '../../context/SchoolDataContext';
import { formatINR, getAssignmentRemaining } from '../../services/accountingEngine';
import type { FeeReceipt, OfflinePayment } from '../../types/school';

export const OfflinePaymentsTab: React.FC<{
  selectedSessionId: string;
  canMutate: boolean;
  onViewReceipt: (receipt: FeeReceipt) => void;
  notify: (msg: string) => void;
}> = ({ selectedSessionId, canMutate, onViewReceipt, notify }) => {
  const { user } = useAuth();
  const { data, recordOfflinePayment, updateChequeStatus } = useSchoolData();

  const effectiveSessionId =
    selectedSessionId === 'all'
      ? data.academicSessions.find((s) => s.is_current)?.id || data.academicSessions[0]?.id || 'sess-2026-27'
      : selectedSessionId;

  const [form, setForm] = useState({
    student_id: data.students[0]?.id || 'stu-1',
    payment_method: 'Cash' as OfflinePayment['payment_method'],
    method_label: 'Cash at School Counter',
    amount: 1000,
    payment_date: new Date().toISOString().slice(0, 10),
    reference_number: '',
    cheque_number: '',
    bank_name: '',
    cheque_status: 'Pending Clearance' as OfflinePayment['cheque_status'],
    notes: '',
  });
  const [submitting, setSubmitting] = useState(false);

  const studentUnpaidAssignments = useMemo(
    () =>
      data.studentFeeAssignments.filter(
        (a) =>
          a.student_id === form.student_id &&
          a.academic_session_id === effectiveSessionId &&
          getAssignmentRemaining(a) > 0
      ),
    [data.studentFeeAssignments, form.student_id, effectiveSessionId]
  );

  const studentOutstanding = studentUnpaidAssignments.reduce(
    (s, a) => s + getAssignmentRemaining(a),
    0
  );

  const handleRecordOffline = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !canMutate) return;
    setSubmitting(true);
    try {
      const res = await recordOfflinePayment({
        studentId: form.student_id,
        academicSessionId: effectiveSessionId,
        paymentMethod: form.payment_method,
        methodLabel: form.method_label,
        amount: Number(form.amount),
        paymentDate: form.payment_date,
        referenceNumber: form.reference_number,
        chequeNumber: form.cheque_number,
        bankName: form.bank_name,
        chequeStatus: form.payment_method === 'Cheque' ? form.cheque_status : 'N/A',
        notes: form.notes,
        recordedBy: user.fullName,
        recordedByRole: user.role,
        actorEmail: user.email,
      });

      setForm({ ...form, reference_number: '', cheque_number: '', bank_name: '', notes: '' });
      if (res.receipt) {
        notify(`Offline payment recorded. Receipt ${res.receipt.receipt_number} generated.`);
        onViewReceipt(res.receipt);
      } else {
        notify('Cheque recorded as Pending Clearance. Receipt & ledger credit held until cleared.');
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not record offline payment.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6 text-xs">
      {/* Record Offline Payment Form */}
      {canMutate && (
        <form
          onSubmit={handleRecordOffline}
          className="bg-white border border-[#0F294A]/12 rounded-2xl p-5 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-serif text-lg font-semibold text-[#0F294A] flex items-center gap-2">
                <Banknote className="w-5 h-5 text-[#B68F43]" aria-hidden="true" />
                <span>Record Offline Fee Payment (Cash / Counter UPI / Cheque / Other)</span>
              </h3>
              <p className="text-[#525B66]">
                Cash and counter UPI generate instant receipts. Pending-clearance cheques hold
                ledger settlement until cleared.
              </p>
            </div>
            <div className="text-right">
              <span className="text-[#525B66]">Selected Student Outstanding:</span>
              <p className="font-mono tabular-nums text-base font-bold text-[#0F294A]">
                {formatINR(studentOutstanding)}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="block font-semibold text-[#525B66] mb-1">Student *</label>
              <select
                value={form.student_id}
                onChange={(e) => setForm({ ...form, student_id: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-[#0F294A]/20 bg-white"
              >
                {data.students.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.full_name} ({s.admission_number})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-[#525B66] mb-1">Payment Method *</label>
              <select
                value={form.payment_method}
                onChange={(e) => {
                  const method = e.target.value as OfflinePayment['payment_method'];
                  setForm({
                    ...form,
                    payment_method: method,
                    method_label:
                      method === 'Cash'
                        ? 'Cash at School Counter'
                        : method === 'UPI'
                        ? 'UPI Verified at Desk'
                        : method === 'Cheque'
                        ? 'Bank Cheque'
                        : 'NEFT / Demand Draft',
                  });
                }}
                className="w-full px-3 py-2 rounded-lg border border-[#0F294A]/20 bg-white"
              >
                <option value="Cash">Cash</option>
                <option value="UPI">UPI at Accounts Desk</option>
                <option value="Cheque">Cheque</option>
                <option value="Other">Other (NEFT / DD / Card)</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold text-[#525B66] mb-1">Amount (₹) *</label>
              <input
                type="number"
                min={1}
                step="0.01"
                required
                value={form.amount}
                onChange={(e) => setForm({ ...form, amount: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded-lg border border-[#0F294A]/20 font-mono"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#525B66] mb-1">Payment Date *</label>
              <input
                type="date"
                required
                value={form.payment_date}
                onChange={(e) => setForm({ ...form, payment_date: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-[#0F294A]/20 font-mono"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <input
              type="text"
              placeholder={
                form.payment_method === 'UPI' ? 'UPI Reference / UTR *' : 'Receipt / Slip / Reference No.'
              }
              required={form.payment_method === 'UPI'}
              value={form.reference_number}
              onChange={(e) => setForm({ ...form, reference_number: e.target.value })}
              className="px-3 py-2 rounded-lg border border-[#0F294A]/20 font-mono"
            />
            {form.payment_method === 'Cheque' ? (
              <>
                <input
                  type="text"
                  required
                  placeholder="Cheque Number *"
                  value={form.cheque_number}
                  onChange={(e) => setForm({ ...form, cheque_number: e.target.value })}
                  className="px-3 py-2 rounded-lg border border-[#0F294A]/20 font-mono"
                />
                <input
                  type="text"
                  required
                  placeholder="Issuing Bank Name *"
                  value={form.bank_name}
                  onChange={(e) => setForm({ ...form, bank_name: e.target.value })}
                  className="px-3 py-2 rounded-lg border border-[#0F294A]/20"
                />
                <select
                  value={form.cheque_status}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      cheque_status: e.target.value as OfflinePayment['cheque_status'],
                    })
                  }
                  className="px-3 py-2 rounded-lg border border-[#0F294A]/20 bg-white"
                >
                  <option value="Pending Clearance">Pending Clearance (Hold Balance)</option>
                  <option value="Cleared">Cleared Immediately</option>
                </select>
              </>
            ) : (
              <input
                type="text"
                placeholder="Desk Notes / Payer Details"
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                className="px-3 py-2 rounded-lg border border-[#0F294A]/20 sm:col-span-3"
              />
            )}
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="px-5 py-2.5 rounded-lg bg-[#0F294A] text-white font-semibold cursor-pointer"
          >
            {submitting
              ? 'Recording...'
              : form.payment_method === 'Cheque' && form.cheque_status === 'Pending Clearance'
              ? 'Record Cheque (Pending Clearance)'
              : 'Record Payment & Generate Receipt'}
          </button>
        </form>
      )}

      {/* Offline Payments & Cheque Clearance Register */}
      <div className="bg-white border border-[#0F294A]/12 rounded-2xl p-5 space-y-4">
        <h3 className="font-serif text-lg font-semibold text-[#0F294A]">
          Offline Payments &amp; Cheque Clearance Register
        </h3>
        {data.offlinePayments.length === 0 ? (
          <p className="p-6 text-center rounded-xl bg-[#F7F6F1] text-[#525B66]">
            No offline payments recorded yet.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#F7F6F1] border-b border-[#0F294A]/12 text-[#525B66]">
                  <th className="py-2.5 px-3">Date</th>
                  <th className="py-2.5 px-3">Student</th>
                  <th className="py-2.5 px-3">Method &amp; Ref</th>
                  <th className="py-2.5 px-3">Amount</th>
                  <th className="py-2.5 px-3">Cheque / Settlement Status</th>
                  <th className="py-2.5 px-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#0F294A]/10">
                {data.offlinePayments.map((op) => {
                  const stu = data.students.find((s) => s.id === op.student_id);
                  const linkedReceipt = data.feeReceipts.find(
                    (r) => r.payment_source === 'Offline Payment' && r.source_id === op.id
                  );
                  return (
                    <tr key={op.id}>
                      <td className="py-2.5 px-3 font-mono">{op.payment_date}</td>
                      <td className="py-2.5 px-3 font-semibold text-[#0F294A]">
                        {stu?.full_name || op.student_id}
                      </td>
                      <td className="py-2.5 px-3">
                        <p className="font-semibold text-[#0F294A]">{op.method_label}</p>
                        <p className="font-mono text-[#525B66]">
                          {op.payment_method === 'Cheque'
                            ? `Cheque #${op.cheque_number} · ${op.bank_name}`
                            : op.reference_number || 'Counter Entry'}
                        </p>
                      </td>
                      <td className="py-2.5 px-3 font-mono tabular-nums font-bold text-[#0F294A]">
                        {formatINR(op.amount)}
                      </td>
                      <td className="py-2.5 px-3">
                        {op.payment_method === 'Cheque' ? (
                          <span
                            className={`font-semibold ${
                              op.cheque_status === 'Cleared'
                                ? 'text-emerald-700'
                                : op.cheque_status === 'Bounced'
                                ? 'text-red-700'
                                : 'text-amber-700'
                            }`}
                          >
                            {op.cheque_status}
                          </span>
                        ) : (
                          <span className="text-emerald-700 font-semibold">Settled</span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-right space-x-2 whitespace-nowrap">
                        {canMutate &&
                          op.payment_method === 'Cheque' &&
                          op.cheque_status === 'Pending Clearance' && (
                            <>
                              <button
                                type="button"
                                onClick={async () => {
                                  if (!user) return;
                                  const rcp = await updateChequeStatus(
                                    op.id,
                                    'Cleared',
                                    'Cleared in bank',
                                    user.fullName,
                                    user.email,
                                    user.role
                                  );
                                  notify('Cheque marked Cleared and official receipt issued.');
                                  if (rcp) onViewReceipt(rcp);
                                }}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-700 text-white font-semibold cursor-pointer"
                              >
                                <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                                <span>Mark Cleared</span>
                              </button>
                              <button
                                type="button"
                                onClick={async () => {
                                  if (!user) return;
                                  await updateChequeStatus(
                                    op.id,
                                    'Bounced',
                                    'Cheque returned unpaid by bank',
                                    user.fullName,
                                    user.email,
                                    user.role
                                  );
                                  notify('Cheque marked Bounced. Parent notified.');
                                }}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-red-50 border border-red-300 text-red-800 font-semibold cursor-pointer"
                              >
                                <XCircle className="w-3 h-3" aria-hidden="true" />
                                <span>Mark Bounced</span>
                              </button>
                            </>
                          )}
                        {linkedReceipt && (
                          <button
                            type="button"
                            onClick={() => onViewReceipt(linkedReceipt)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#0F294A] text-white font-semibold cursor-pointer"
                          >
                            <FileText className="w-3 h-3" aria-hidden="true" />
                            <span>Receipt</span>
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
      </div>
    </div>
  );
};
