import React, { useState } from 'react';
import { AlertCircle, CheckCircle2, FileSpreadsheet, Scale } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useSchoolData } from '../../context/SchoolDataContext';
import { formatINR } from '../../services/accountingEngine';
import type { ReconciliationRecord } from '../../types/school';

export const ReconciliationTab: React.FC<{
  canMutate: boolean;
  notify: (msg: string) => void;
}> = ({ canMutate, notify }) => {
  const { user } = useAuth();
  const { data, importBankStatementReconciliation, upsertReconciliationRecord } = useSchoolData();

  const [manualLine, setManualLine] = useState({
    bankRef: '',
    amount: 0,
    date: new Date().toISOString().slice(0, 10),
  });

  const handleCsvUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user || !canMutate) return;
    try {
      const text = await file.text();
      const lines = text
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);
      const parsed: Array<{ bankRef: string; amount: number; date: string }> = [];
      for (let i = 0; i < lines.length; i++) {
        const cols = lines[i].split(',').map((c) => c.replace(/^"|"$/g, '').trim());
        if (i === 0 && cols.some((c) => /ref|utr|amount/i.test(c))) continue; // skip header
        if (cols.length >= 2) {
          const bankRef = cols[0];
          const amount = Number(cols[1].replace(/[^\d.-]/g, ''));
          const date = cols[2] || new Date().toISOString().slice(0, 10);
          if (bankRef && Number.isFinite(amount) && amount > 0) {
            parsed.push({ bankRef, amount, date });
          }
        }
      }
      if (parsed.length === 0) {
        notify('No valid rows found. Expected CSV columns: Reference, Amount, Date (YYYY-MM-DD).');
        return;
      }
      const res = await importBankStatementReconciliation(parsed, user.fullName, user.email, user.role);
      notify(
        `Statement processed: ${res.matched} matched, ${res.unmatched} unmatched/review, ${res.duplicates} duplicate(s).`
      );
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to parse CSV statement.');
    }
  };

  const handleManualReconcile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !canMutate) return;
    try {
      const res = await importBankStatementReconciliation(
        [manualLine],
        user.fullName,
        user.email,
        user.role
      );
      setManualLine({ ...manualLine, bankRef: '', amount: 0 });
      notify(
        `Bank reference checked: ${res.matched} matched, ${res.unmatched} unmatched, ${res.duplicates} duplicate.`
      );
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Reconciliation check failed.');
    }
  };

  const matchedCount = data.reconciliationRecords.filter((r) => r.status === 'Matched').length;
  const unmatchedCount = data.reconciliationRecords.filter(
    (r) => r.status === 'Unmatched' || r.status === 'Needs Investigation'
  ).length;
  const dupCount = data.reconciliationRecords.filter(
    (r) => r.status === 'Duplicate Flagged'
  ).length;

  // Find issued receipts not yet reconciled
  const reconciledSourceIds = new Set(data.reconciliationRecords.map((r) => r.source_id));
  const unreconciledReceipts = data.feeReceipts.filter(
    (r) => r.status === 'Issued' && !reconciledSourceIds.has(r.source_id)
  );

  return (
    <div className="space-y-6 text-xs">
      {/* Honest Statement Import Notice */}
      <div className="bg-[#F7F6F1] border border-[#0F294A]/15 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-0.5">
          <p className="font-semibold text-[#0F294A] flex items-center gap-2">
            <Scale className="w-4 h-4 text-[#B68F43]" aria-hidden="true" />
            <span>Bank &amp; UPI Statement Reconciliation Workspace</span>
          </p>
          <p className="text-[#525B66]">
            Import exported bank/UPI CSV statements (columns: <span className="font-mono">UTR/Ref, Amount, YYYY-MM-DD</span>)
            to reconcile against verified receipts. Live direct bank API polling is not connected
            until bank gateway credentials are configured.
          </p>
        </div>
        {canMutate && (
          <label className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#0F294A] text-white font-semibold cursor-pointer whitespace-nowrap shrink-0">
            <FileSpreadsheet className="w-4 h-4 text-[#D4AD60]" aria-hidden="true" />
            <span>Import Bank CSV Statement</span>
            <input type="file" accept=".csv,text/csv" className="sr-only" onChange={handleCsvUpload} />
          </label>
        )}
      </div>

      {/* Daily Reconciliation Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <div className="bg-white border border-[#0F294A]/12 rounded-2xl p-4">
          <p className="text-[#525B66]">Matched Entries</p>
          <p className="font-mono tabular-nums text-2xl font-bold text-emerald-700">
            {matchedCount}
          </p>
        </div>
        <div className="bg-white border border-[#0F294A]/12 rounded-2xl p-4">
          <p className="text-[#525B66]">Unmatched / Investigation</p>
          <p className="font-mono tabular-nums text-2xl font-bold text-amber-700">
            {unmatchedCount}
          </p>
        </div>
        <div className="bg-white border border-[#0F294A]/12 rounded-2xl p-4">
          <p className="text-[#525B66]">Duplicate Flagged</p>
          <p className="font-mono tabular-nums text-2xl font-bold text-red-700">{dupCount}</p>
        </div>
        <div className="bg-white border border-[#0F294A]/12 rounded-2xl p-4">
          <p className="text-[#525B66]">Receipts Awaiting Check</p>
          <p className="font-mono tabular-nums text-2xl font-bold text-[#0F294A]">
            {unreconciledReceipts.length}
          </p>
        </div>
      </div>

      {/* Manual Single Entry Check */}
      {canMutate && (
        <form
          onSubmit={handleManualReconcile}
          className="bg-white border border-[#0F294A]/12 rounded-2xl p-5 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end"
        >
          <div>
            <label className="block font-semibold text-[#525B66] mb-1">Bank / UPI UTR Ref *</label>
            <input
              type="text"
              required
              value={manualLine.bankRef}
              onChange={(e) => setManualLine({ ...manualLine, bankRef: e.target.value })}
              placeholder="e.g. UTR623491082"
              className="w-full px-3 py-2 rounded-lg border border-[#0F294A]/20 font-mono"
            />
          </div>
          <div>
            <label className="block font-semibold text-[#525B66] mb-1">Amount (₹) *</label>
            <input
              type="number"
              min={1}
              step="0.01"
              required
              value={manualLine.amount || ''}
              onChange={(e) => setManualLine({ ...manualLine, amount: Number(e.target.value) })}
              className="w-full px-3 py-2 rounded-lg border border-[#0F294A]/20 font-mono"
            />
          </div>
          <div>
            <label className="block font-semibold text-[#525B66] mb-1">Settlement Date *</label>
            <input
              type="date"
              required
              value={manualLine.date}
              onChange={(e) => setManualLine({ ...manualLine, date: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-[#0F294A]/20 font-mono"
            />
          </div>
          <button
            type="submit"
            className="px-4 py-2 rounded-lg bg-[#D4AD60] text-[#091B33] font-semibold cursor-pointer"
          >
            Match Against Receipts
          </button>
        </form>
      )}

      {/* Unreconciled Verified Receipts Quick Action */}
      {unreconciledReceipts.length > 0 && canMutate && (
        <div className="bg-white border border-[#0F294A]/12 rounded-2xl p-5 space-y-3">
          <h3 className="font-serif text-base font-semibold text-[#0F294A]">
            Verified Receipts Not Yet Reconciled
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#F7F6F1] border-b border-[#0F294A]/12 text-[#525B66]">
                  <th className="py-2 px-3">Receipt No.</th>
                  <th className="py-2 px-3">Payment Date</th>
                  <th className="py-2 px-3">Method &amp; Ref</th>
                  <th className="py-2 px-3">Amount</th>
                  <th className="py-2 px-3 text-right">Mark Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#0F294A]/10">
                {unreconciledReceipts.map((r) => (
                  <tr key={r.id}>
                    <td className="py-2 px-3 font-mono font-semibold text-[#0F294A]">
                      {r.receipt_number}
                    </td>
                    <td className="py-2 px-3 font-mono">{r.payment_date}</td>
                    <td className="py-2 px-3 font-mono">
                      {r.payment_method} · {r.transaction_ref || 'N/A'}
                    </td>
                    <td className="py-2 px-3 font-mono tabular-nums font-bold">
                      {formatINR(r.total_paid)}
                    </td>
                    <td className="py-2 px-3 text-right space-x-2">
                      <button
                        type="button"
                        onClick={async () => {
                          if (!user) return;
                          await upsertReconciliationRecord(
                            {
                              id: `rec-${r.id}`,
                              payment_source: r.payment_source,
                              source_id: r.source_id,
                              transaction_ref: r.transaction_ref,
                              bank_statement_ref: r.transaction_ref,
                              amount: r.total_paid,
                              transaction_date: r.payment_date,
                              status: 'Matched',
                              reconciled_by: user.fullName,
                              reconciled_at: new Date().toISOString(),
                              notes: `Manually matched to Receipt ${r.receipt_number}`,
                            },
                            user.email,
                            user.role
                          );
                          notify(`Marked ${r.receipt_number} as Matched.`);
                        }}
                        className="px-2.5 py-1 rounded bg-emerald-700 text-white font-semibold cursor-pointer"
                      >
                        Mark Matched
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          if (!user) return;
                          await upsertReconciliationRecord(
                            {
                              id: `rec-${r.id}`,
                              payment_source: r.payment_source,
                              source_id: r.source_id,
                              transaction_ref: r.transaction_ref,
                              bank_statement_ref: '',
                              amount: r.total_paid,
                              transaction_date: r.payment_date,
                              status: 'Needs Investigation',
                              reconciled_by: user.fullName,
                              reconciled_at: new Date().toISOString(),
                              notes: `Flagged for bank verification (${r.receipt_number})`,
                            },
                            user.email,
                            user.role
                          );
                          notify(`Flagged ${r.receipt_number} for investigation.`);
                        }}
                        className="px-2.5 py-1 rounded border border-amber-400 text-amber-800 font-semibold cursor-pointer"
                      >
                        Flag Investigation
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Reconciliation History Table */}
      <div className="bg-white border border-[#0F294A]/12 rounded-2xl p-5 space-y-3">
        <h3 className="font-serif text-lg font-semibold text-[#0F294A]">
          Reconciliation History Log
        </h3>
        {data.reconciliationRecords.length === 0 ? (
          <p className="p-6 text-center rounded-xl bg-[#F7F6F1] text-[#525B66]">
            No reconciliation entries recorded yet.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#F7F6F1] border-b border-[#0F294A]/12 text-[#525B66]">
                  <th className="py-2.5 px-3">Date</th>
                  <th className="py-2.5 px-3">Bank Ref / Receipt Ref</th>
                  <th className="py-2.5 px-3">Amount</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3">Notes &amp; Reviewer</th>
                  {canMutate && <th className="py-2.5 px-3 text-right">Update</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#0F294A]/10">
                {data.reconciliationRecords.map((rec: ReconciliationRecord) => (
                  <tr key={rec.id}>
                    <td className="py-2.5 px-3 font-mono">{rec.transaction_date}</td>
                    <td className="py-2.5 px-3 font-mono">
                      <p className="font-semibold text-[#0F294A]">{rec.bank_statement_ref || '—'}</p>
                      <p className="text-[#525B66]">Ledger: {rec.transaction_ref || '—'}</p>
                    </td>
                    <td className="py-2.5 px-3 font-mono tabular-nums font-bold text-[#0F294A]">
                      {formatINR(rec.amount)}
                    </td>
                    <td className="py-2.5 px-3">
                      <span
                        className={`inline-flex items-center gap-1 font-semibold ${
                          rec.status === 'Matched'
                            ? 'text-emerald-700'
                            : rec.status === 'Duplicate Flagged'
                            ? 'text-red-700'
                            : 'text-amber-700'
                        }`}
                      >
                        {rec.status === 'Matched' ? (
                          <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                        ) : (
                          <AlertCircle className="w-3.5 h-3.5" aria-hidden="true" />
                        )}
                        <span>{rec.status}</span>
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-[#525B66]">
                      <p>{rec.notes}</p>
                      <p className="text-[11px]">By {rec.reconciled_by}</p>
                    </td>
                    {canMutate && (
                      <td className="py-2.5 px-3 text-right">
                        <select
                          value={rec.status}
                          onChange={async (e) => {
                            if (!user) return;
                            await upsertReconciliationRecord(
                              {
                                ...rec,
                                status: e.target.value as ReconciliationRecord['status'],
                                reconciled_by: user.fullName,
                                reconciled_at: new Date().toISOString(),
                              },
                              user.email,
                              user.role
                            );
                            notify('Reconciliation status updated.');
                          }}
                          className="px-2 py-1 rounded border border-[#0F294A]/20 bg-white"
                        >
                          <option value="Matched">Matched</option>
                          <option value="Unmatched">Unmatched</option>
                          <option value="Needs Investigation">Needs Investigation</option>
                          <option value="Duplicate Flagged">Duplicate Flagged</option>
                        </select>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
