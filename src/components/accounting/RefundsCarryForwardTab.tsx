import React, { useState } from 'react';
import { ArrowRightLeft, CalendarRange, RotateCcw, UserMinus } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useSchoolData } from '../../context/SchoolDataContext';
import { formatINR, getAssignmentRemaining } from '../../services/accountingEngine';
import type { AcademicSession, RefundRequest } from '../../types/school';

export const RefundsCarryForwardTab: React.FC<{
  selectedSessionId: string;
  canMutate: boolean;
  notify: (msg: string) => void;
}> = ({ selectedSessionId, canMutate, notify }) => {
  const { user } = useAuth();
  const {
    data,
    createRefundRequest,
    processRefundRequest,
    upsertAcademicSession,
    carryForwardAcademicSession,
    handleStudentWithdrawalOrTransfer,
  } = useSchoolData();

  const activeSessionId =
    selectedSessionId === 'all'
      ? data.academicSessions.find((s) => s.is_current)?.id || data.academicSessions[0]?.id || 'sess-2026-27'
      : selectedSessionId;

  // Refund Form
  const [refundForm, setRefundForm] = useState({
    student_id: data.students[0]?.id || 'stu-1',
    receipt_id: '',
    amount: 500,
    refund_method: 'Bank Transfer' as RefundRequest['refund_method'],
    reason: '',
    refund_date: new Date().toISOString().slice(0, 10),
  });

  // New Academic Session Form
  const [sessionForm, setSessionForm] = useState({
    name: '2028-2029',
    start_date: '2028-04-01',
    end_date: '2029-03-31',
    status: 'Upcoming' as AcademicSession['status'],
  });

  // Carry-Forward Wizard State
  const [cfForm, setCfForm] = useState({
    fromSessionId: data.academicSessions[1]?.id || data.academicSessions[0]?.id || 'sess-2026-27',
    toSessionId: data.academicSessions[2]?.id || data.academicSessions[1]?.id || 'sess-2027-28',
    newDueDate: '2027-04-15',
  });

  // Withdrawal / Transfer Form
  const [transferForm, setTransferForm] = useState({
    student_id: data.students[0]?.id || 'stu-1',
    settleOption: 'Keep Dues' as 'Keep Dues' | 'Waive Remaining',
    reason: '',
  });

  const studentReceipts = data.feeReceipts.filter(
    (r) => r.student_id === refundForm.student_id && r.status === 'Issued'
  );

  const unpaidInSourceCount = data.studentFeeAssignments.filter(
    (a) => a.academic_session_id === cfForm.fromSessionId && getAssignmentRemaining(a) > 0
  ).length;

  const unpaidInSourceTotal = data.studentFeeAssignments
    .filter((a) => a.academic_session_id === cfForm.fromSessionId)
    .reduce((sum, a) => sum + getAssignmentRemaining(a), 0);

  return (
    <div className="space-y-6 text-xs">
      {/* 1. Fee Refunds Management */}
      <div className="bg-white border border-[#0F294A]/12 rounded-2xl p-5 space-y-4">
        <div>
          <h3 className="font-serif text-lg font-semibold text-[#0F294A] flex items-center gap-2">
            <RotateCcw className="w-5 h-5 text-[#B68F43]" aria-hidden="true" />
            <span>Fee Refund Requests &amp; Authorised Processing</span>
          </h3>
          <p className="text-[#525B66]">
            Create and approve student refunds (overpayment, transport cancellation, withdrawal).
            Processed refunds update student paid totals and financial reports.
          </p>
        </div>

        {canMutate && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!user) return;
              try {
                await createRefundRequest(
                  {
                    student_id: refundForm.student_id,
                    academic_session_id: activeSessionId,
                    receipt_id: refundForm.receipt_id,
                    amount: Number(refundForm.amount),
                    reason: refundForm.reason,
                    requested_by: user.fullName,
                    refund_date: refundForm.refund_date,
                    refund_method: refundForm.refund_method,
                    reference_number: '',
                  },
                  user.email,
                  user.role
                );
                setRefundForm({ ...refundForm, reason: '' });
                notify('Refund request submitted for approval.');
              } catch (err) {
                notify(err instanceof Error ? err.message : 'Unable to create refund request.');
              }
            }}
            className="bg-[#F7F6F1] rounded-xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3"
          >
            <select
              value={refundForm.student_id}
              onChange={(e) =>
                setRefundForm({ ...refundForm, student_id: e.target.value, receipt_id: '' })
              }
              className="px-3 py-2 rounded-lg border border-[#0F294A]/20 bg-white"
            >
              {data.students.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.full_name}
                </option>
              ))}
            </select>
            <select
              value={refundForm.receipt_id}
              onChange={(e) => setRefundForm({ ...refundForm, receipt_id: e.target.value })}
              className="px-3 py-2 rounded-lg border border-[#0F294A]/20 bg-white"
            >
              <option value="">Linked Receipt (Optional)</option>
              {studentReceipts.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.receipt_number} ({formatINR(r.total_paid)})
                </option>
              ))}
            </select>
            <input
              type="number"
              min={1}
              step="0.01"
              required
              value={refundForm.amount}
              onChange={(e) => setRefundForm({ ...refundForm, amount: Number(e.target.value) })}
              placeholder="Amount (₹)"
              className="px-3 py-2 rounded-lg border border-[#0F294A]/20 bg-white font-mono"
            />
            <select
              value={refundForm.refund_method}
              onChange={(e) =>
                setRefundForm({
                  ...refundForm,
                  refund_method: e.target.value as RefundRequest['refund_method'],
                })
              }
              className="px-3 py-2 rounded-lg border border-[#0F294A]/20 bg-white"
            >
              <option value="Bank Transfer">Bank Transfer</option>
              <option value="UPI">UPI</option>
              <option value="Cheque">Cheque</option>
              <option value="Cash Office">Cash Office</option>
            </select>
            <input
              type="text"
              required
              placeholder="Refund Reason *"
              value={refundForm.reason}
              onChange={(e) => setRefundForm({ ...refundForm, reason: e.target.value })}
              className="px-3 py-2 rounded-lg border border-[#0F294A]/20 bg-white"
            />
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-[#0F294A] text-white font-semibold cursor-pointer"
            >
              Create Refund Request
            </button>
          </form>
        )}

        {data.refundRequests.length === 0 ? (
          <p className="p-4 text-center rounded-xl bg-[#F7F6F1] text-[#525B66]">
            No refund requests recorded.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#F7F6F1] border-b border-[#0F294A]/12 text-[#525B66]">
                  <th className="py-2.5 px-3">Date</th>
                  <th className="py-2.5 px-3">Student</th>
                  <th className="py-2.5 px-3">Amount &amp; Mode</th>
                  <th className="py-2.5 px-3">Reason</th>
                  <th className="py-2.5 px-3">Status</th>
                  {canMutate && <th className="py-2.5 px-3 text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#0F294A]/10">
                {data.refundRequests.map((ref) => {
                  const stu = data.students.find((s) => s.id === ref.student_id);
                  return (
                    <tr key={ref.id}>
                      <td className="py-2.5 px-3 font-mono">{ref.refund_date}</td>
                      <td className="py-2.5 px-3 font-semibold text-[#0F294A]">
                        {stu?.full_name || ref.student_id}
                      </td>
                      <td className="py-2.5 px-3">
                        <p className="font-mono tabular-nums font-bold text-[#0F294A]">
                          {formatINR(ref.amount)}
                        </p>
                        <p className="text-[#525B66]">{ref.refund_method}</p>
                      </td>
                      <td className="py-2.5 px-3">{ref.reason}</td>
                      <td className="py-2.5 px-3 font-semibold text-[#0F294A]">
                        {ref.status}
                        {ref.approved_by && (
                          <p className="text-[11px] font-normal text-[#525B66]">
                            By {ref.approved_by}
                          </p>
                        )}
                      </td>
                      {canMutate && (
                        <td className="py-2.5 px-3 text-right space-x-2 whitespace-nowrap">
                          {ref.status === 'Requested' && (
                            <>
                              <button
                                type="button"
                                onClick={async () => {
                                  if (!user) return;
                                  await processRefundRequest(
                                    ref.id,
                                    'Approved',
                                    '',
                                    user.fullName,
                                    user.email,
                                    user.role
                                  );
                                  notify('Refund approved. Ready to mark Processed once paid.');
                                }}
                                className="px-2.5 py-1 rounded bg-[#D4AD60] text-[#091B33] font-semibold cursor-pointer"
                              >
                                Approve
                              </button>
                              <button
                                type="button"
                                onClick={async () => {
                                  if (!user) return;
                                  await processRefundRequest(
                                    ref.id,
                                    'Rejected',
                                    '',
                                    user.fullName,
                                    user.email,
                                    user.role
                                  );
                                  notify('Refund request rejected.');
                                }}
                                className="px-2.5 py-1 rounded border border-red-300 text-red-700 font-semibold cursor-pointer"
                              >
                                Reject
                              </button>
                            </>
                          )}
                          {(ref.status === 'Requested' || ref.status === 'Approved') && (
                            <button
                              type="button"
                              onClick={async () => {
                                if (!user) return;
                                await processRefundRequest(
                                  ref.id,
                                  'Processed',
                                  `REF-${Date.now().toString().slice(-6)}`,
                                  user.fullName,
                                  user.email,
                                  user.role
                                );
                                notify('Refund marked Processed and student ledger updated.');
                              }}
                              className="px-2.5 py-1 rounded bg-emerald-700 text-white font-semibold cursor-pointer"
                            >
                              Mark Processed
                            </button>
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* 2. Academic Year Management & Unpaid Dues Carry-Forward */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-[#0F294A]/12 rounded-2xl p-5 space-y-4">
          <h3 className="font-serif text-lg font-semibold text-[#0F294A] flex items-center gap-2">
            <CalendarRange className="w-5 h-5 text-[#B68F43]" aria-hidden="true" />
            <span>Academic Session Ledgers</span>
          </h3>
          <div className="space-y-2">
            {data.academicSessions.map((sess) => (
              <div
                key={sess.id}
                className="p-3 rounded-xl bg-[#F7F6F1] flex flex-wrap items-center justify-between gap-2"
              >
                <div>
                  <p className="font-semibold text-[#0F294A]">
                    Session {sess.name} {sess.is_current && '· Current Active Session'}
                  </p>
                  <p className="font-mono text-[#525B66]">
                    {sess.start_date} to {sess.end_date} · {sess.status}
                  </p>
                </div>
                {canMutate && (
                  <div className="flex items-center gap-2">
                    {!sess.is_current && (
                      <button
                        type="button"
                        onClick={async () => {
                          if (!user) return;
                          await upsertAcademicSession(
                            { ...sess, is_current: true, status: 'Active' },
                            user.email,
                            user.role
                          );
                          notify(`Session ${sess.name} set as Current Active.`);
                        }}
                        className="px-2.5 py-1 rounded bg-[#0F294A] text-white font-semibold cursor-pointer"
                      >
                        Set Active
                      </button>
                    )}
                    {sess.status !== 'Closed' && (
                      <button
                        type="button"
                        onClick={async () => {
                          if (!user) return;
                          await upsertAcademicSession(
                            { ...sess, status: 'Closed', is_current: false },
                            user.email,
                            user.role
                          );
                          notify(`Session ${sess.name} closed; historical statements preserved.`);
                        }}
                        className="px-2.5 py-1 rounded border border-[#0F294A]/20 text-[#0F294A] cursor-pointer"
                      >
                        Close Year
                      </button>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>

          {canMutate && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!user) return;
                await upsertAcademicSession(
                  {
                    id: `sess-${sessionForm.name.trim()}`,
                    name: sessionForm.name.trim(),
                    start_date: sessionForm.start_date,
                    end_date: sessionForm.end_date,
                    is_current: false,
                    status: sessionForm.status,
                  },
                  user.email,
                  user.role
                );
                notify(`Academic session ${sessionForm.name} added.`);
              }}
              className="grid grid-cols-1 sm:grid-cols-4 gap-2 pt-2 border-t border-[#0F294A]/10"
            >
              <input
                type="text"
                required
                value={sessionForm.name}
                onChange={(e) => setSessionForm({ ...sessionForm, name: e.target.value })}
                placeholder="2028-2029"
                className="px-2.5 py-1.5 rounded-lg border border-[#0F294A]/20 font-mono"
              />
              <input
                type="date"
                value={sessionForm.start_date}
                onChange={(e) => setSessionForm({ ...sessionForm, start_date: e.target.value })}
                className="px-2.5 py-1.5 rounded-lg border border-[#0F294A]/20 font-mono"
              />
              <input
                type="date"
                value={sessionForm.end_date}
                onChange={(e) => setSessionForm({ ...sessionForm, end_date: e.target.value })}
                className="px-2.5 py-1.5 rounded-lg border border-[#0F294A]/20 font-mono"
              />
              <button
                type="submit"
                className="px-3 py-1.5 rounded-lg bg-[#D4AD60] text-[#091B33] font-semibold cursor-pointer"
              >
                + Add Session
              </button>
            </form>
          )}
        </div>

        {/* Carry-Forward + Withdrawal/Transfer */}
        <div className="space-y-6">
          {canMutate && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!user) return;
                try {
                  const count = await carryForwardAcademicSession({
                    fromSessionId: cfForm.fromSessionId,
                    toSessionId: cfForm.toSessionId,
                    newDueDate: cfForm.newDueDate,
                    actorEmail: user.email,
                    actorRole: user.role,
                  });
                  notify(`Carried forward ${count} unpaid component balances safely.`);
                } catch (err) {
                  notify(err instanceof Error ? err.message : 'Carry-forward failed.');
                }
              }}
              className="bg-white border border-[#0F294A]/12 rounded-2xl p-5 space-y-3"
            >
              <h3 className="font-serif text-lg font-semibold text-[#0F294A] flex items-center gap-2">
                <ArrowRightLeft className="w-5 h-5 text-[#B68F43]" aria-hidden="true" />
                <span>Carry Forward Unpaid Balances</span>
              </h3>
              <p className="text-[#525B66]">
                Creates Arrears balances in the target session while preserving source session
                statements untouched ({unpaidInSourceCount} unpaid components ·{' '}
                <strong className="font-mono">{formatINR(unpaidInSourceTotal)}</strong>).
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <select
                  value={cfForm.fromSessionId}
                  onChange={(e) => setCfForm({ ...cfForm, fromSessionId: e.target.value })}
                  className="px-3 py-2 rounded-lg border border-[#0F294A]/20 bg-white"
                >
                  {data.academicSessions.map((s) => (
                    <option key={s.id} value={s.id}>
                      From: {s.name}
                    </option>
                  ))}
                </select>
                <select
                  value={cfForm.toSessionId}
                  onChange={(e) => setCfForm({ ...cfForm, toSessionId: e.target.value })}
                  className="px-3 py-2 rounded-lg border border-[#0F294A]/20 bg-white"
                >
                  {data.academicSessions.map((s) => (
                    <option key={s.id} value={s.id}>
                      To: {s.name}
                    </option>
                  ))}
                </select>
                <input
                  type="date"
                  required
                  value={cfForm.newDueDate}
                  onChange={(e) => setCfForm({ ...cfForm, newDueDate: e.target.value })}
                  className="px-3 py-2 rounded-lg border border-[#0F294A]/20 font-mono"
                />
              </div>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-[#0F294A] text-white font-semibold cursor-pointer"
              >
                Carry Forward Unpaid Dues
              </button>
            </form>
          )}

          {canMutate && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!user) return;
                try {
                  await handleStudentWithdrawalOrTransfer({
                    studentId: transferForm.student_id,
                    settleOption: transferForm.settleOption,
                    reason: transferForm.reason,
                    actorName: user.fullName,
                    actorEmail: user.email,
                    actorRole: user.role,
                  });
                  setTransferForm({ ...transferForm, reason: '' });
                  notify('Student transfer/withdrawal recorded in financial & student records.');
                } catch (err) {
                  notify(err instanceof Error ? err.message : 'Unable to process transfer.');
                }
              }}
              className="bg-white border border-[#0F294A]/12 rounded-2xl p-5 space-y-3"
            >
              <h3 className="font-serif text-lg font-semibold text-[#0F294A] flex items-center gap-2">
                <UserMinus className="w-5 h-5 text-[#B68F43]" aria-hidden="true" />
                <span>Student Transfer / Withdrawal Settlement</span>
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <select
                  value={transferForm.student_id}
                  onChange={(e) => setTransferForm({ ...transferForm, student_id: e.target.value })}
                  className="px-3 py-2 rounded-lg border border-[#0F294A]/20 bg-white"
                >
                  {data.students.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.full_name} ({s.is_active ? 'Active' : 'Withdrawn'})
                    </option>
                  ))}
                </select>
                <select
                  value={transferForm.settleOption}
                  onChange={(e) =>
                    setTransferForm({
                      ...transferForm,
                      settleOption: e.target.value as 'Keep Dues' | 'Waive Remaining',
                    })
                  }
                  className="px-3 py-2 rounded-lg border border-[#0F294A]/20 bg-white"
                >
                  <option value="Keep Dues">Keep Unpaid Dues Collectible</option>
                  <option value="Waive Remaining">Waive Remaining Dues on TC</option>
                </select>
              </div>
              <input
                type="text"
                required
                placeholder="TC Number / Transfer or Withdrawal Reason *"
                value={transferForm.reason}
                onChange={(e) => setTransferForm({ ...transferForm, reason: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-[#0F294A]/20"
              />
              <button
                type="submit"
                className="px-4 py-2 rounded-lg border border-red-300 bg-red-50 text-red-800 font-semibold cursor-pointer"
              >
                Mark Withdrawn / Transferred
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
