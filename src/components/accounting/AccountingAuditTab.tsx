import React, { useMemo, useState } from 'react';
import { History, Search } from 'lucide-react';
import { useSchoolData } from '../../context/SchoolDataContext';

export const AccountingAuditTab: React.FC = () => {
  const { data } = useSchoolData();
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return data.accountingAuditLogs;
    return data.accountingAuditLogs.filter(
      (l) =>
        l.actor_email.toLowerCase().includes(q) ||
        l.action.toLowerCase().includes(q) ||
        l.details.toLowerCase().includes(q) ||
        l.entity_type.toLowerCase().includes(q)
    );
  }, [data.accountingAuditLogs, query]);

  return (
    <div className="bg-white border border-[#0F294A]/12 rounded-2xl p-5 space-y-4 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-serif text-lg font-semibold text-[#0F294A] flex items-center gap-2">
            <History className="w-5 h-5 text-[#B68F43]" aria-hidden="true" />
            <span>Immutable Financial &amp; Accounting Audit Logs</span>
          </h3>
          <p className="text-[#525B66]">
            Append-only log capturing actor, role, previous value, updated value, and timestamp for
            all fee structures, discounts, verifications, cancellations, refunds, and carry-forwards.
          </p>
        </div>

        <div className="relative min-w-[240px]">
          <Search
            className="w-3.5 h-3.5 text-[#525B66] absolute left-3 top-1/2 -translate-y-1/2"
            aria-hidden="true"
          />
          <input
            type="text"
            placeholder="Search audit logs..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="w-full pl-8 pr-3 py-2 rounded-lg border border-[#0F294A]/20"
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <p className="p-6 text-center rounded-xl bg-[#F7F6F1] text-[#525B66]">
          No accounting audit entries recorded yet.
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#F7F6F1] border-b border-[#0F294A]/12 text-[#525B66]">
                <th className="py-2.5 px-3">Timestamp</th>
                <th className="py-2.5 px-3">Actor &amp; Role</th>
                <th className="py-2.5 px-3">Action</th>
                <th className="py-2.5 px-3">Previous → Updated</th>
                <th className="py-2.5 px-3">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#0F294A]/10">
              {filtered.map((log) => (
                <tr key={log.id}>
                  <td className="py-2.5 px-3 font-mono whitespace-nowrap">
                    {new Date(log.created_at).toLocaleString('en-IN')}
                  </td>
                  <td className="py-2.5 px-3">
                    <p className="font-semibold text-[#0F294A]">{log.actor_email}</p>
                    <p className="uppercase text-[11px] text-[#B68F43] font-semibold">
                      {log.actor_role}
                    </p>
                  </td>
                  <td className="py-2.5 px-3 font-mono font-semibold text-[#0F294A]">
                    {log.action}
                  </td>
                  <td className="py-2.5 px-3 font-mono text-[#525B66]">
                    {log.previous_value || '—'} →{' '}
                    <span className="text-[#0F294A] font-semibold">{log.updated_value || '—'}</span>
                  </td>
                  <td className="py-2.5 px-3 text-[#1E242B]">{log.details}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
