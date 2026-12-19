import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Download,
  Lock,
  Plus,
  ReceiptIndianRupee,
  TrendingDown,
  TrendingUp,
  Upload,
  XCircle,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useSchoolData } from '../../context/SchoolDataContext';
import type { DepartmentBudget, ExpenseCategory, ExpenseRecord } from '../../types/school';

const EXPENSE_CATEGORIES: ExpenseCategory[] = [
  'Electricity',
  'Water',
  'Internet',
  'Maintenance',
  'Transportation',
  'Stationery',
  'Salaries',
  'Equipment Purchase',
  'Building Maintenance',
  'Other',
];

export const ExpenseManagementModule: React.FC = () => {
  const { user, isSupabaseMode } = useAuth();
  const isDemoMode = !isSupabaseMode;
  const { data, upsertExpense, reviewExpense, upsertDepartmentBudget } = useSchoolData();

  const canAccess = user?.role === 'super_admin' || user?.role === 'accountant';
  const [tab, setTab] = useState<'expenses' | 'budgets' | 'pnl'>('expenses');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [banner, setBanner] = useState<{ ok: boolean; text: string } | null>(null);

  // New Expense Form
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<ExpenseCategory>('Electricity');
  const [departmentId, setDepartmentId] = useState(data.departments[0]?.id || 'dept-1');
  const [vendorName, setVendorName] = useState('');
  const [amount, setAmount] = useState(12500);
  const [expenseDate, setExpenseDate] = useState(new Date().toISOString().slice(0, 10));
  const [paymentMethod, setPaymentMethod] =
    useState<ExpenseRecord['payment_method']>('Bank Transfer');
  const [referenceNumber, setReferenceNumber] = useState('');
  const [billFileName, setBillFileName] = useState('');
  const [billPreviewUrl, setBillPreviewUrl] = useState('');
  const [notes, setNotes] = useState('');

  // Budget Form
  const [budgetDeptId, setBudgetDeptId] = useState(data.departments[0]?.id || 'dept-1');
  const [budgetCategory, setBudgetCategory] = useState<ExpenseCategory>('Electricity');
  const [budgetAmount, setBudgetAmount] = useState(250000);
  const [budgetNotes, setBudgetNotes] = useState('');

  const actorEmail = user?.email || '';
  const actorRole = user?.role || 'accountant';
  const actorName = user?.fullName || 'Finance Officer';

  const deptMap = useMemo(
    () => new Map(data.departments.map((d) => [d.id, d.name])),
    [data.departments]
  );

  const activeSession = useMemo(
    () => data.academicSessions.find((s) => s.is_current) || data.academicSessions[0],
    [data.academicSessions]
  );

  const filteredExpenses = useMemo(() => {
    return data.expenses.filter((e) => {
      if (categoryFilter !== 'all' && e.category !== categoryFilter) return false;
      if (statusFilter !== 'all' && e.approval_status !== statusFilter) return false;
      return true;
    });
  }, [data.expenses, categoryFilter, statusFilter]);

  const pnlSummary = useMemo(() => {
    const feeIncome = data.feeReceipts
      .filter((r) => r.status === 'Issued')
      .reduce((s, r) => s + r.total_paid, 0);
    const approvedExpenses = data.expenses
      .filter((e) => e.approval_status === 'Approved' || e.approval_status === 'Paid')
      .reduce((s, e) => s + e.amount, 0);
    const pendingExpenses = data.expenses
      .filter((e) => e.approval_status === 'Pending Approval')
      .reduce((s, e) => s + e.amount, 0);
    const payrollOutflow = data.payrollRuns
      .filter((p) => p.approval_status !== 'Draft')
      .reduce((s, p) => s + p.net_salary, 0);
    const totalOutflow = approvedExpenses + payrollOutflow;
    const netSurplus = feeIncome - totalOutflow;

    const categoryTotals = EXPENSE_CATEGORIES.map((cat) => {
      const actual = data.expenses
        .filter(
          (e) =>
            e.category === cat &&
            (e.approval_status === 'Approved' || e.approval_status === 'Paid')
        )
        .reduce((s, e) => s + e.amount, 0);
      const allocated = data.departmentBudgets
        .filter((b) => b.category === cat)
        .reduce((s, b) => s + b.allocated_amount, 0);
      return { category: cat, actual, allocated };
    }).filter((row) => row.actual > 0 || row.allocated > 0);

    return {
      feeIncome,
      approvedExpenses,
      pendingExpenses,
      payrollOutflow,
      totalOutflow,
      netSurplus,
      categoryTotals,
    };
  }, [data.feeReceipts, data.expenses, data.payrollRuns, data.departmentBudgets]);

  if (!canAccess) {
    return (
      <div className="rounded-lg border border-rose-200 bg-rose-50 p-6 text-sm text-rose-900">
        <div className="flex items-center gap-2 font-bold">
          <Lock className="h-4 w-4" />
          Restricted Financial Governance Module
        </div>
        <p className="mt-1 text-xs">
          Expense approvals, school P&L comparisons, and department budgets are strictly restricted
          to the Super Admin (School Owner) and Accountant roles.
        </p>
      </div>
    );
  }

  const handleBillFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBillFileName(file.name);
    setBillPreviewUrl(URL.createObjectURL(file));
  };

  const handleCreateExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !vendorName.trim()) return;
    try {
      const exp: ExpenseRecord = {
        id: `exp-${Date.now()}`,
        expense_number: `EXP-${new Date().getFullYear()}-${String(data.expenses.length + 1).padStart(
          4,
          '0'
        )}`,
        category,
        department_id: departmentId,
        title: title.trim(),
        vendor_name: vendorName.trim(),
        amount: Math.max(1, Number(amount)),
        expense_date: expenseDate,
        payment_method: paymentMethod,
        reference_number: referenceNumber.trim() || `REF-${Date.now().toString().slice(-6)}`,
        bill_attachment_name: billFileName || 'vendor_invoice_recorded.pdf',
        bill_attachment_url: billPreviewUrl || '',
        approval_status: 'Pending Approval',
        recorded_by: actorName,
        approved_by: '',
        rejection_reason: '',
        notes: notes.trim(),
        created_at: new Date().toISOString(),
      };
      await upsertExpense(exp, actorEmail, actorRole);
      setBanner({
        ok: true,
        text: `Submitted expense "${exp.title}" (${exp.expense_number}) for approval.`,
      });
      setTitle('');
      setVendorName('');
      setReferenceNumber('');
      setBillFileName('');
      setBillPreviewUrl('');
      setNotes('');
    } catch (err) {
      setBanner({ ok: false, text: err instanceof Error ? err.message : 'Unable to save expense.' });
    }
  };

  const handleReviewExpense = async (
    expenseId: string,
    status: ExpenseRecord['approval_status']
  ) => {
    try {
      await reviewExpense({
        expenseId,
        status,
        rejectionReason: status === 'Rejected' ? 'Rejected during finance verification' : undefined,
        actorName,
        actorEmail,
        actorRole,
      });
      setBanner({ ok: true, text: `Expense status updated to ${status}.` });
    } catch (err) {
      setBanner({ ok: false, text: err instanceof Error ? err.message : 'Action failed.' });
    }
  };

  const handleSaveBudget = async (e: React.FormEvent) => {
    e.preventDefault();
    const budget: DepartmentBudget = {
      id: `bud-${budgetDeptId}-${budgetCategory.toLowerCase().replace(/[^a-z0-9]/g, '')}`,
      academic_session_id: activeSession?.id || 'sess-2026',
      category: budgetCategory,
      department_id: budgetDeptId,
      allocated_amount: Math.max(0, Number(budgetAmount)),
      notes: budgetNotes.trim(),
    };
    await upsertDepartmentBudget(budget, actorEmail, actorRole);
    setBanner({
      ok: true,
      text: `Saved ₹${budget.allocated_amount.toLocaleString('en-IN')} budget for ${budgetCategory}.`,
    });
    setBudgetNotes('');
  };

  const handleExportCsv = () => {
    const header =
      'Expense Number,Date,Category,Department,Title,Vendor,Amount (INR),Payment Method,Reference,Approval Status';
    const rows = filteredExpenses.map((e) =>
      [
        e.expense_number,
        e.expense_date,
        `"${e.category}"`,
        `"${deptMap.get(e.department_id) || e.department_id}"`,
        `"${e.title.replace(/"/g, '""')}"`,
        `"${e.vendor_name.replace(/"/g, '""')}"`,
        e.amount,
        e.payment_method,
        e.reference_number,
        e.approval_status,
      ].join(',')
    );
    const blob = new Blob([[header, ...rows].join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ris_expenses_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white p-5">
        <div>
          <h2 className="flex items-center gap-2 font-serif text-xl font-bold text-[#0F294A]">
            <ReceiptIndianRupee className="h-5 w-5 text-[#D4AD60]" />
            School Expense, Budget & P&L Governance
          </h2>
          <p className="mt-1 text-xs text-slate-600">
            Restricted strictly to Super Admin & Accountant. Track operational bills, department
            budgets vs actuals, and fee revenue vs expenditure comparisons.
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-[#0F294A] hover:bg-slate-50"
        >
          <Download className="h-3.5 w-3.5" />
          Export Expenses CSV
        </button>
      </div>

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

      {/* Executive Financial Strip */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            <TrendingUp className="h-3.5 w-3.5 text-emerald-600" />
            Fee Collections (Issued)
          </div>
          <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-emerald-700">
            ₹{pnlSummary.feeIncome.toLocaleString('en-IN')}
          </div>
          <div className="mt-1 text-xs text-slate-600">From Fee Receipt Ledger</div>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            <TrendingDown className="h-3.5 w-3.5 text-rose-600" />
            Approved Operating Expenses
          </div>
          <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-[#0F294A]">
            ₹{pnlSummary.approvedExpenses.toLocaleString('en-IN')}
          </div>
          <div className="mt-1 text-xs text-slate-600">
            ₹{pnlSummary.pendingExpenses.toLocaleString('en-IN')} pending approval
          </div>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Recorded Payroll Outflow
          </div>
          <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-[#0F294A]">
            ₹{pnlSummary.payrollOutflow.toLocaleString('en-IN')}
          </div>
          <div className="mt-1 text-xs text-slate-600">
            {isDemoMode ? 'Includes Demo simulated runs' : 'Live payroll runs'}
          </div>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Net Operating Balance
          </div>
          <div
            className={`mt-1 font-mono text-2xl font-bold tabular-nums ${
              pnlSummary.netSurplus >= 0 ? 'text-emerald-700' : 'text-rose-700'
            }`}
          >
            ₹{pnlSummary.netSurplus.toLocaleString('en-IN')}
          </div>
          <div className="mt-1 text-xs text-slate-600">Revenue minus Expenses & Payroll</div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        <button
          type="button"
          onClick={() => setTab('expenses')}
          className={`shrink-0 whitespace-nowrap rounded-md px-3.5 py-2 text-xs font-semibold ${
            tab === 'expenses'
              ? 'bg-[#0F294A] text-white'
              : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
          }`}
        >
          Expense Register & Approvals ({data.expenses.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('budgets')}
          className={`shrink-0 whitespace-nowrap rounded-md px-3.5 py-2 text-xs font-semibold ${
            tab === 'budgets'
              ? 'bg-[#0F294A] text-white'
              : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
          }`}
        >
          Department Budgets vs Actuals ({data.departmentBudgets.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('pnl')}
          className={`shrink-0 whitespace-nowrap rounded-md px-3.5 py-2 text-xs font-semibold ${
            tab === 'pnl'
              ? 'bg-[#0F294A] text-white'
              : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
          }`}
        >
          Income vs Expense Comparison
        </button>
      </div>

      {tab === 'expenses' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-8">
            <div className="flex flex-wrap gap-3 rounded-lg border border-slate-200 bg-white p-4">
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="rounded-md border border-slate-300 px-2.5 py-1.5 text-xs"
              >
                <option value="all">All 10 Expense Categories</option>
                {EXPENSE_CATEGORIES.map((c) => (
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
                <option value="all">All Approval Statuses</option>
                <option value="Pending Approval">Pending Approval</option>
                <option value="Approved">Approved</option>
                <option value="Paid">Paid</option>
                <option value="Rejected">Rejected</option>
              </select>
            </div>

            <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                  <tr>
                    <th className="px-3 py-2.5 font-semibold">Voucher & Title</th>
                    <th className="px-3 py-2.5 font-semibold">Vendor & Category</th>
                    <th className="px-3 py-2.5 font-semibold">Amount</th>
                    <th className="px-3 py-2.5 font-semibold">Status</th>
                    <th className="px-3 py-2.5 font-semibold">Workflow</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredExpenses.map((exp) => (
                    <tr key={exp.id}>
                      <td className="px-3 py-3">
                        <div className="font-mono text-[11px] font-semibold text-slate-500">
                          {exp.expense_number} • {exp.expense_date}
                        </div>
                        <div className="font-semibold text-[#0F294A]">{exp.title}</div>
                        {exp.bill_attachment_name && (
                          <div className="text-[11px] text-slate-500">
                            Bill: {exp.bill_attachment_name}
                          </div>
                        )}
                      </td>
                      <td className="px-3 py-3">
                        <div className="font-medium text-slate-800">{exp.vendor_name}</div>
                        <div className="text-[11px] text-slate-500">
                          {exp.category} • {deptMap.get(exp.department_id) || 'General'}
                        </div>
                      </td>
                      <td className="px-3 py-3 font-mono font-bold tabular-nums text-[#0F294A]">
                        ₹{exp.amount.toLocaleString('en-IN')}
                        <div className="text-[10px] font-normal text-slate-500">
                          {exp.payment_method}
                        </div>
                      </td>
                      <td className="px-3 py-3">
                        <span
                          className={`inline-flex rounded px-2 py-0.5 text-[11px] font-semibold ${
                            exp.approval_status === 'Paid' || exp.approval_status === 'Approved'
                              ? 'bg-emerald-50 text-emerald-700'
                              : exp.approval_status === 'Rejected'
                                ? 'bg-rose-50 text-rose-700'
                                : 'bg-amber-50 text-amber-900'
                          }`}
                        >
                          {exp.approval_status}
                        </span>
                      </td>
                      <td className="px-3 py-3">
                        <div className="flex flex-wrap gap-1">
                          {exp.approval_status === 'Pending Approval' && (
                            <>
                              <button
                                type="button"
                                onClick={() => handleReviewExpense(exp.id, 'Approved')}
                                className="inline-flex items-center gap-1 rounded bg-emerald-700 px-2 py-1 text-[10px] font-semibold text-white"
                              >
                                <CheckCircle2 className="h-3 w-3" />
                                Approve
                              </button>
                              <button
                                type="button"
                                onClick={() => handleReviewExpense(exp.id, 'Rejected')}
                                className="inline-flex items-center gap-1 rounded border border-rose-200 px-2 py-1 text-[10px] font-semibold text-rose-700"
                              >
                                <XCircle className="h-3 w-3" />
                                Reject
                              </button>
                            </>
                          )}
                          {exp.approval_status === 'Approved' && (
                            <button
                              type="button"
                              onClick={() => handleReviewExpense(exp.id, 'Paid')}
                              className="rounded bg-[#0F294A] px-2 py-1 text-[10px] font-semibold text-white"
                            >
                              Mark Paid
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Record New Expense */}
          <form
            onSubmit={handleCreateExpense}
            className="space-y-3 self-start rounded-lg border border-slate-200 bg-white p-5 lg:col-span-4"
          >
            <h3 className="flex items-center gap-2 font-serif text-base font-bold text-[#0F294A]">
              <Plus className="h-4 w-4 text-[#D4AD60]" />
              Record School Expense
            </h3>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Expense Description *
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Monthly BSES Electricity Bill"
                className="w-full rounded-md border border-slate-300 px-3 py-1.5 text-xs"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Category</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as ExpenseCategory)}
                  className="w-full rounded-md border border-slate-300 px-2 py-1.5 text-xs"
                >
                  {EXPENSE_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Department
                </label>
                <select
                  value={departmentId}
                  onChange={(e) => setDepartmentId(e.target.value)}
                  className="w-full rounded-md border border-slate-300 px-2 py-1.5 text-xs"
                >
                  {data.departments.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Vendor / Payee *
              </label>
              <input
                type="text"
                required
                value={vendorName}
                onChange={(e) => setVendorName(e.target.value)}
                className="w-full rounded-md border border-slate-300 px-3 py-1.5 text-xs"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Amount (₹) *
                </label>
                <input
                  type="number"
                  min={1}
                  required
                  value={amount}
                  onChange={(e) => setAmount(Number(e.target.value))}
                  className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 font-mono text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Date</label>
                <input
                  type="date"
                  value={expenseDate}
                  onChange={(e) => setExpenseDate(e.target.value)}
                  className="w-full rounded-md border border-slate-300 px-2 py-1.5 font-mono text-xs"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Payment Mode
                </label>
                <select
                  value={paymentMethod}
                  onChange={(e) =>
                    setPaymentMethod(e.target.value as ExpenseRecord['payment_method'])
                  }
                  className="w-full rounded-md border border-slate-300 px-2 py-1.5 text-xs"
                >
                  <option value="Bank Transfer">Bank Transfer</option>
                  <option value="UPI">UPI</option>
                  <option value="Cheque">Cheque</option>
                  <option value="Cash Office">Cash Office</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Ref / Bill No.
                </label>
                <input
                  type="text"
                  value={referenceNumber}
                  onChange={(e) => setReferenceNumber(e.target.value)}
                  className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 font-mono text-xs"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Upload Bill / Receipt Copy ({isDemoMode ? 'Demo Metadata' : 'Attachment'})
              </label>
              <label className="flex cursor-pointer items-center gap-2 rounded-md border border-dashed border-slate-300 bg-slate-50 px-3 py-2 text-xs text-slate-600 hover:bg-slate-100">
                <Upload className="h-3.5 w-3.5 text-[#0F294A]" />
                <span className="truncate">{billFileName || 'Choose PDF / JPG invoice...'}</span>
                <input
                  type="file"
                  accept=".pdf,image/*"
                  onChange={handleBillFileSelect}
                  className="hidden"
                />
              </label>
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
              Submit Expense Voucher
            </button>
          </form>
        </div>
      )}

      {tab === 'budgets' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white lg:col-span-8">
            <div className="border-b border-slate-200 px-4 py-3">
              <h3 className="font-serif text-base font-bold text-[#0F294A]">
                Department & Category Budget Utilization ({activeSession?.name})
              </h3>
            </div>
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">Category</th>
                  <th className="px-4 py-2.5 font-semibold">Allocated Budget</th>
                  <th className="px-4 py-2.5 font-semibold">Actual Spent</th>
                  <th className="px-4 py-2.5 font-semibold">Remaining & Utilization</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {pnlSummary.categoryTotals.map((row) => {
                  const pct =
                    row.allocated > 0 ? Math.min(100, Math.round((row.actual / row.allocated) * 100)) : 0;
                  const remaining = row.allocated - row.actual;
                  return (
                    <tr key={row.category}>
                      <td className="px-4 py-3 font-semibold text-[#0F294A]">{row.category}</td>
                      <td className="px-4 py-3 font-mono tabular-nums">
                        ₹{row.allocated.toLocaleString('en-IN')}
                      </td>
                      <td className="px-4 py-3 font-mono tabular-nums text-slate-800">
                        ₹{row.actual.toLocaleString('en-IN')}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-between text-[11px] font-mono">
                          <span className={remaining < 0 ? 'font-bold text-rose-700' : 'text-emerald-700'}>
                            ₹{remaining.toLocaleString('en-IN')} left
                          </span>
                          <span>{pct}%</span>
                        </div>
                        <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                          <div
                            className={`h-full ${
                              pct >= 90 ? 'bg-rose-600' : pct >= 70 ? 'bg-amber-500' : 'bg-[#0F294A]'
                            }`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <form
            onSubmit={handleSaveBudget}
            className="space-y-3 self-start rounded-lg border border-slate-200 bg-white p-5 lg:col-span-4"
          >
            <h3 className="font-serif text-base font-bold text-[#0F294A]">
              Allocate / Update Budget
            </h3>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Department</label>
              <select
                value={budgetDeptId}
                onChange={(e) => setBudgetDeptId(e.target.value)}
                className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs"
              >
                {data.departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Category</label>
              <select
                value={budgetCategory}
                onChange={(e) => setBudgetCategory(e.target.value as ExpenseCategory)}
                className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs"
              >
                {EXPENSE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Annual Allocation (₹)
              </label>
              <input
                type="number"
                min={0}
                value={budgetAmount}
                onChange={(e) => setBudgetAmount(Number(e.target.value))}
                className="w-full rounded-md border border-slate-300 px-3 py-1.5 font-mono text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Notes</label>
              <input
                type="text"
                value={budgetNotes}
                onChange={(e) => setBudgetNotes(e.target.value)}
                className="w-full rounded-md border border-slate-300 px-3 py-1.5 text-xs"
              />
            </div>
            <button
              type="submit"
              className="w-full rounded-md bg-[#0F294A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#193b68]"
            >
              Save Budget Allocation
            </button>
          </form>
        </div>
      )}

      {tab === 'pnl' && (
        <div className="rounded-lg border border-slate-200 bg-white p-6">
          <h3 className="font-serif text-lg font-bold text-[#0F294A]">
            Executive Income vs Expenditure Comparison
          </h3>
          <p className="mt-1 text-xs text-slate-600">
            Live computation from issued student fee receipts, approved operating expenses, and
            processed monthly payroll.
          </p>

          <div className="mt-5 grid gap-4 md:grid-cols-3">
            <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-4">
              <div className="text-xs font-semibold text-emerald-800">Total Fee Revenue</div>
              <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-emerald-900">
                ₹{pnlSummary.feeIncome.toLocaleString('en-IN')}
              </div>
            </div>
            <div className="rounded-lg border border-rose-200 bg-rose-50/70 p-4">
              <div className="text-xs font-semibold text-rose-800">
                Total Outflow (Expenses + Payroll)
              </div>
              <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-rose-900">
                ₹{pnlSummary.totalOutflow.toLocaleString('en-IN')}
              </div>
            </div>
            <div className="rounded-lg border border-[#D4AD60] bg-[#F7F6F1] p-4">
              <div className="text-xs font-semibold text-[#0F294A]">Net Position</div>
              <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-[#0F294A]">
                ₹{pnlSummary.netSurplus.toLocaleString('en-IN')}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
