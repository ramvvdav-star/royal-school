import type {
  ComponentAssignmentStatus,
  DiscountConcession,
  FeeReceipt,
  OfflinePayment,
  PaymentAllocation,
  PaymentSubmission,
  RefundRequest,
  StudentFeeAssignment,
  UserRole,
} from '../types/school';

export function roundCurrency(n: number): number {
  return Math.round((Number(n) + Number.EPSILON) * 100) / 100;
}

export function formatINR(amount: number): string {
  return `₹${roundCurrency(amount).toLocaleString('en-IN', {
    minimumFractionDigits: amount % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

export function getAssignmentNetPayable(a: StudentFeeAssignment): number {
  return roundCurrency(Math.max(0, a.base_amount + a.late_fee_amount - a.discount_amount));
}

export function getAssignmentRemaining(a: StudentFeeAssignment): number {
  return roundCurrency(Math.max(0, getAssignmentNetPayable(a) - a.amount_paid));
}

export function computeAssignmentStatus(
  a: StudentFeeAssignment,
  referenceDate = new Date().toISOString().slice(0, 10)
): ComponentAssignmentStatus {
  const net = getAssignmentNetPayable(a);
  if (a.amount_paid >= net && net > 0) return 'Paid';
  if (net === 0) return 'Paid';
  if (a.amount_paid > 0) {
    return a.due_date < referenceDate ? 'Overdue' : 'Partial';
  }
  if (a.is_carried_forward && a.due_date >= referenceDate) {
    return 'Carried Forward';
  }
  return a.due_date < referenceDate ? 'Overdue' : 'Pending';
}

export function allocatePaymentAcrossComponents(
  assignments: StudentFeeAssignment[],
  amount: number,
  explicitAllocations?: PaymentAllocation[]
): { allocations: PaymentAllocation[]; totalAllocated: number; remainingUnallocated: number } {
  if (amount <= 0) {
    throw new Error('Payment amount must be greater than ₹0.');
  }

  const byId = new Map(assignments.map((a) => [a.id, a]));
  const allocations: PaymentAllocation[] = [];
  let remaining = roundCurrency(amount);

  if (explicitAllocations && explicitAllocations.length > 0) {
    for (const item of explicitAllocations) {
      if (item.allocated_amount <= 0) continue;
      const target = byId.get(item.assignment_id);
      if (!target) continue;
      const due = getAssignmentRemaining(target);
      if (due <= 0) continue;
      const apply = roundCurrency(Math.min(item.allocated_amount, due, remaining));
      if (apply > 0) {
        allocations.push({
          assignment_id: target.id,
          component_name: target.component_name,
          allocated_amount: apply,
        });
        remaining = roundCurrency(remaining - apply);
      }
    }
    const totalAllocated = roundCurrency(
      allocations.reduce((sum, a) => sum + a.allocated_amount, 0)
    );
    return { allocations, totalAllocated, remainingUnallocated: remaining };
  }

  // FIFO allocation ordered by due_date ascending
  const ordered = [...assignments]
    .filter((a) => getAssignmentRemaining(a) > 0)
    .sort((a, b) => a.due_date.localeCompare(b.due_date));

  for (const a of ordered) {
    if (remaining <= 0) break;
    const due = getAssignmentRemaining(a);
    const apply = roundCurrency(Math.min(due, remaining));
    if (apply > 0) {
      allocations.push({
        assignment_id: a.id,
        component_name: a.component_name,
        allocated_amount: apply,
      });
      remaining = roundCurrency(remaining - apply);
    }
  }

  const totalAllocated = roundCurrency(
    allocations.reduce((sum, a) => sum + a.allocated_amount, 0)
  );
  return { allocations, totalAllocated, remainingUnallocated: remaining };
}

export function isDuplicateTransactionReference(
  submissions: PaymentSubmission[],
  offlinePayments: OfflinePayment[],
  transactionId: string,
  upiRef: string,
  ignoreSubmissionId?: string
): { isDuplicate: boolean; reason: string } {
  const cleanTxn = transactionId.trim().toLowerCase();
  const cleanUpi = upiRef.trim().toLowerCase();

  if (!cleanTxn && !cleanUpi) {
    return { isDuplicate: true, reason: 'Transaction ID or UPI reference number is required.' };
  }

  const dupSubmission = submissions.find(
    (s) =>
      s.id !== ignoreSubmissionId &&
      s.status !== 'Rejected' &&
      ((cleanTxn && s.transaction_id.trim().toLowerCase() === cleanTxn) ||
        (cleanUpi && s.upi_reference_number.trim().toLowerCase() === cleanUpi))
  );

  if (dupSubmission) {
    return {
      isDuplicate: true,
      reason: `Duplicate transaction reference detected (already submitted under ${dupSubmission.transaction_id} / ${dupSubmission.status}).`,
    };
  }

  const dupOffline = offlinePayments.find(
    (o) =>
      o.cheque_status !== 'Bounced' &&
      ((cleanTxn && o.reference_number.trim().toLowerCase() === cleanTxn) ||
        (cleanUpi && o.reference_number.trim().toLowerCase() === cleanUpi))
  );

  if (dupOffline) {
    return {
      isDuplicate: true,
      reason: `Reference number matches an existing offline entry (${dupOffline.reference_number}).`,
    };
  }

  return { isDuplicate: false, reason: '' };
}

export function calculateStudentLedgerSummary(
  assignments: StudentFeeAssignment[],
  discounts: DiscountConcession[],
  refunds: RefundRequest[],
  studentId: string,
  sessionId?: string
) {
  const filtered = assignments.filter(
    (a) => a.student_id === studentId && (!sessionId || a.academic_session_id === sessionId)
  );
  const totalBase = roundCurrency(filtered.reduce((sum, a) => sum + a.base_amount, 0));
  const totalLateFee = roundCurrency(filtered.reduce((sum, a) => sum + a.late_fee_amount, 0));
  const totalDiscount = roundCurrency(filtered.reduce((sum, a) => sum + a.discount_amount, 0));
  const totalNetDue = roundCurrency(filtered.reduce((sum, a) => sum + getAssignmentNetPayable(a), 0));
  const totalPaid = roundCurrency(filtered.reduce((sum, a) => sum + a.amount_paid, 0));
  const totalOutstanding = roundCurrency(filtered.reduce((sum, a) => sum + getAssignmentRemaining(a), 0));
  const totalOverdue = roundCurrency(
    filtered
      .filter((a) => computeAssignmentStatus(a) === 'Overdue')
      .reduce((sum, a) => sum + getAssignmentRemaining(a), 0)
  );
  const activeDiscounts = discounts.filter(
    (d) => d.student_id === studentId && d.is_active && (!sessionId || d.academic_session_id === sessionId)
  );
  const processedRefunds = roundCurrency(
    refunds
      .filter(
        (r) =>
          r.student_id === studentId &&
          (r.status === 'Approved' || r.status === 'Processed') &&
          (!sessionId || r.academic_session_id === sessionId)
      )
      .reduce((sum, r) => sum + r.amount, 0)
  );

  return {
    totalBase,
    totalLateFee,
    totalDiscount,
    totalNetDue,
    totalPaid,
    totalOutstanding,
    totalOverdue,
    activeDiscounts,
    processedRefunds,
  };
}

export function computeAccountingDashboardMetrics(params: {
  assignments: StudentFeeAssignment[];
  submissions: PaymentSubmission[];
  offlinePayments: OfflinePayment[];
  receipts: FeeReceipt[];
  refunds: RefundRequest[];
  sessionId?: string;
}) {
  const { assignments, submissions, offlinePayments, receipts, refunds, sessionId } = params;
  const scopedAssignments = sessionId
    ? assignments.filter((a) => a.academic_session_id === sessionId)
    : assignments;
  const scopedReceipts = sessionId
    ? receipts.filter((r) => r.academic_session_id === sessionId && r.status === 'Issued')
    : receipts.filter((r) => r.status === 'Issued');
  const scopedRefunds = sessionId
    ? refunds.filter((r) => r.academic_session_id === sessionId)
    : refunds;

  const today = new Date().toISOString().slice(0, 10);
  const nowMs = Date.now();
  const weekAgo = new Date(nowMs - 7 * 86400000).toISOString().slice(0, 10);
  const monthPrefix = today.slice(0, 7);

  const totalExpected = roundCurrency(
    scopedAssignments.reduce((s, a) => s + getAssignmentNetPayable(a), 0)
  );
  const totalCollected = roundCurrency(
    scopedAssignments.reduce((s, a) => s + a.amount_paid, 0)
  );
  const totalOutstanding = roundCurrency(
    scopedAssignments.reduce((s, a) => s + getAssignmentRemaining(a), 0)
  );
  const totalOverdue = roundCurrency(
    scopedAssignments
      .filter((a) => computeAssignmentStatus(a, today) === 'Overdue')
      .reduce((s, a) => s + getAssignmentRemaining(a), 0)
  );
  const totalDiscounts = roundCurrency(
    scopedAssignments.reduce((s, a) => s + a.discount_amount, 0)
  );
  const totalRefunds = roundCurrency(
    scopedRefunds
      .filter((r) => r.status === 'Approved' || r.status === 'Processed')
      .reduce((s, r) => s + r.amount, 0)
  );

  const todayCollection = roundCurrency(
    scopedReceipts
      .filter((r) => r.payment_date.slice(0, 10) === today)
      .reduce((s, r) => s + r.total_paid, 0)
  );
  const weekCollection = roundCurrency(
    scopedReceipts
      .filter((r) => r.payment_date.slice(0, 10) >= weekAgo && r.payment_date.slice(0, 10) <= today)
      .reduce((s, r) => s + r.total_paid, 0)
  );
  const monthCollection = roundCurrency(
    scopedReceipts
      .filter((r) => r.payment_date.slice(0, 7) === monthPrefix)
      .reduce((s, r) => s + r.total_paid, 0)
  );
  const yearCollection = roundCurrency(
    scopedReceipts.reduce((s, r) => s + r.total_paid, 0)
  );

  const pendingVerifications = submissions.filter((s) => s.status === 'Pending Verification').length;
  const pendingVerificationAmount = roundCurrency(
    submissions
      .filter((s) => s.status === 'Pending Verification')
      .reduce((s, x) => s + x.amount, 0)
  );
  const rejectedPayments = submissions.filter((s) => s.status === 'Rejected').length;

  const upiCollection = roundCurrency(
    scopedReceipts
      .filter((r) => r.payment_method.toLowerCase().includes('upi'))
      .reduce((s, r) => s + r.total_paid, 0)
  );
  const cashCollection = roundCurrency(
    scopedReceipts
      .filter((r) => r.payment_method === 'Cash')
      .reduce((s, r) => s + r.total_paid, 0)
  );
  const chequeCollection = roundCurrency(
    scopedReceipts
      .filter((r) => r.payment_method === 'Cheque')
      .reduce((s, r) => s + r.total_paid, 0)
  );
  const otherCollection = roundCurrency(
    scopedReceipts
      .filter(
        (r) =>
          !r.payment_method.toLowerCase().includes('upi') &&
          r.payment_method !== 'Cash' &&
          r.payment_method !== 'Cheque'
      )
      .reduce((s, r) => s + r.total_paid, 0)
  );

  const unclearedChequeCount = offlinePayments.filter(
    (o) => o.payment_method === 'Cheque' && o.cheque_status === 'Pending Clearance'
  ).length;

  return {
    totalExpected,
    totalCollected,
    totalOutstanding,
    totalOverdue,
    totalDiscounts,
    totalRefunds,
    todayCollection,
    weekCollection,
    monthCollection,
    yearCollection,
    pendingVerifications,
    pendingVerificationAmount,
    rejectedPayments,
    upiCollection,
    cashCollection,
    chequeCollection,
    otherCollection,
    unclearedChequeCount,
  };
}

export function canRoleAccessAccounting(
  role: UserRole,
  teacherCanAccessFinance?: boolean
): boolean {
  if (role === 'super_admin' || role === 'admin' || role === 'accountant' || role === 'principal') {
    return true;
  }
  if (role === 'teacher' && teacherCanAccessFinance) return true;
  return false;
}

export function canRoleMutateAccounting(role: UserRole): boolean {
  return role === 'super_admin' || role === 'admin' || role === 'accountant';
}

export function canRoleConfigureStructuresOrApproveSpecial(role: UserRole): boolean {
  return role === 'super_admin' || role === 'admin' || role === 'accountant';
}
