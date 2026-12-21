import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { INITIAL_SCHOOL_DATA } from '../data/verifiedDefaults';
import { isSupabaseConfigured } from '../lib/supabase';
import {
  allocatePaymentAcrossComponents,
  canRoleMutateAccounting,
  computeAssignmentStatus,
  getAssignmentRemaining,
  isDuplicateTransactionReference,
  roundCurrency,
} from '../services/accountingEngine';
import { buildIssuedCertificate } from '../services/certificateEngine';
import { calculateIssueFine, validateLibraryIssue } from '../services/libraryEngine';
import { computeMonthlyPayrollRun } from '../services/payrollEngine';
import { checkSubstituteAssignmentConflict } from '../services/timetableEngine';
import { schoolRepository } from '../services/repository';
import {
  assignRfidCard,
  processRfidScanEvent,
  replaceOrDeactivateRfidCard,
} from '../services/rfidEngine';
import type {
  AcademicCalendarItem,
  AcademicProgramme,
  AcademicSession,
  AccountingAuditLog,
  AchievementItem,
  AdmissionApplication,
  Announcement,
  AttendanceRecord,
  AuditLogItem,
  CertificateTemplate,
  Department,
  DepartmentBudget,
  DisclosureDocument,
  DiscountConcession,
  DocumentActivityLog,
  EmployeeAttendanceRecord,
  EmployeeRecord,
  EmployeeSalaryStructure,
  EmployeeTask,
  ExaminationItem,
  ExamReportComment,
  ExamScheduleItem,
  ExpenseRecord,
  Facility,
  FacultyProfile,
  FeeComponentCategory,
  FeePayment,
  FeeReceipt,
  FeeRecord,
  FeeReminder,
  FeeStructure,
  GalleryImage,
  HomeworkItem,
  HomeworkSubmission,
  InventoryAsset,
  InventoryTransaction,
  IssuedCertificate,
  LeaveApplication,
  LibraryBook,
  LibraryIssueRecord,
  ManagedDocument,
  MarkRecord,
  NotificationDeliveryLog,
  NotificationItem,
  OfflinePayment,
  ParentRecord,
  PaymentAllocation,
  PaymentSubmission,
  PayrollRunRecord,
  PeriodAttendanceRecord,
  PortalMessage,
  PrincipalMessage,
  PrincipalPermissions,
  ReconciliationRecord,
  RefundRequest,
  RfidAttendanceEvent,
  RfidCard,
  RfidDevice,
  RolePermissionRule,
  SchoolClass,
  SchoolDatabaseSnapshot,
  SchoolEvent,
  SchoolSection,
  SchoolSettings,
  SecurityLoginAttempt,
  StudentFeeAssignment,
  StudentParentLink,
  StudentRecord,
  StudentTransportAssignment,
  StudyMaterialItem,
  SubjectItem,
  TeacherAssignment,
  TeacherRecord,
  TeacherSubstituteAssignment,
  TestimonialItem,
  TimetableConstraintConfig,
  TimetableSlot,
  TransportDriver,
  TransportRoute,
  TransportStop,
  TransportVehicle,
  UpiPaymentConfig,
  UserRole,
} from '../types/school';

export interface AssignFeesInput {
  targetClassId?: string;
  studentIds?: string[];
  feeStructureId: string;
  academicSessionId: string;
  installmentLabel: string;
  dueDate: string;
  selectedItemIds?: string[];
  actorEmail: string;
  actorRole: UserRole;
}

export interface SubmitParentUpiInput {
  studentId: string;
  parentId: string;
  academicSessionId: string;
  upiConfigId: string;
  amount: number;
  paymentDate: string;
  transactionId: string;
  upiRef: string;
  screenshotPath: string;
  screenshotUrl: string;
  explicitAllocations?: PaymentAllocation[];
  notes: string;
  actorEmail: string;
}

export interface RecordOfflinePaymentInput {
  studentId: string;
  academicSessionId: string;
  paymentMethod: OfflinePayment['payment_method'];
  methodLabel?: string;
  amount: number;
  paymentDate: string;
  referenceNumber: string;
  chequeNumber?: string;
  bankName?: string;
  chequeStatus?: OfflinePayment['cheque_status'];
  explicitAllocations?: PaymentAllocation[];
  notes: string;
  recordedBy: string;
  recordedByRole: UserRole;
  actorEmail: string;
}

interface SchoolDataContextValue {
  data: SchoolDatabaseSnapshot;
  loading: boolean;
  error: string | null;
  erpLoadErrors: Array<{ module: string; table: string; message: string }>;
  dismissErpLoadErrors: () => void;
  refresh: () => Promise<void>;
  syncErpForRole: (role: UserRole, teacherCanAccessFinance?: boolean) => Promise<void>;
  // Website CMS actions
  saveSettings: (next: SchoolSettings) => Promise<void>;
  savePrincipal: (next: PrincipalMessage) => Promise<void>;
  saveProgramme: (prog: AcademicProgramme) => Promise<void>;
  saveFacility: (fac: Facility) => Promise<void>;
  saveAnnouncement: (item: Announcement) => Promise<void>;
  removeAnnouncement: (id: string) => Promise<void>;
  saveEvent: (item: SchoolEvent) => Promise<void>;
  removeEvent: (id: string) => Promise<void>;
  saveGalleryImage: (item: GalleryImage) => Promise<void>;
  removeGalleryImage: (id: string) => Promise<void>;
  saveDisclosure: (doc: DisclosureDocument) => Promise<void>;
  saveFaculty: (item: FacultyProfile) => Promise<void>;
  removeFaculty: (id: string) => Promise<void>;
  saveTestimonial: (item: TestimonialItem) => Promise<void>;
  saveAchievement: (item: AchievementItem) => Promise<void>;
  // Unified Central ERP actions
  upsertStudent: (student: StudentRecord) => Promise<void>;
  deleteStudent: (id: string) => Promise<void>;
  upsertTeacher: (teacher: TeacherRecord) => Promise<void>;
  deleteTeacher: (id: string) => Promise<void>;
  upsertParent: (parent: ParentRecord) => Promise<void>;
  linkParentStudent: (link: StudentParentLink) => Promise<void>;
  upsertClass: (cls: SchoolClass) => Promise<void>;
  upsertSection: (sec: SchoolSection) => Promise<void>;
  upsertSubject: (sub: SubjectItem) => Promise<void>;
  upsertTeacherAssignment: (ta: TeacherAssignment) => Promise<void>;
  upsertTimetableSlot: (slot: TimetableSlot) => Promise<void>;
  saveAttendanceBatch: (records: AttendanceRecord[]) => Promise<void>;
  upsertHomework: (hw: HomeworkItem) => Promise<void>;
  submitHomework: (sub: HomeworkSubmission) => Promise<void>;
  gradeHomeworkSubmission: (sub: HomeworkSubmission) => Promise<void>;
  upsertStudyMaterial: (mat: StudyMaterialItem) => Promise<void>;
  upsertExamination: (exam: ExaminationItem) => Promise<void>;
  upsertExamSchedule: (sched: ExamScheduleItem) => Promise<void>;
  upsertMark: (mark: MarkRecord) => Promise<void>;
  upsertFeeStructure: (fs: FeeStructure) => Promise<void>;
  upsertFeeRecord: (fr: FeeRecord) => Promise<void>;
  recordFeePayment: (payment: FeePayment) => Promise<void>;
  sendMessage: (msg: PortalMessage) => Promise<void>;
  pushNotification: (note: NotificationItem) => Promise<void>;
  markNotificationRead: (id: string) => Promise<void>;
  markAllNotificationsRead: (role: UserRole) => Promise<void>;
  recordAudit: (
    actorEmail: string,
    actorRole: UserRole,
    action: string,
    entityType: string,
    details: string
  ) => void;
  // Accounting & Fee Management System actions
  upsertAcademicSession: (
    session: AcademicSession,
    actorEmail: string,
    actorRole: UserRole
  ) => Promise<void>;
  saveUpiConfig: (
    config: UpiPaymentConfig,
    actorEmail: string,
    actorRole: UserRole
  ) => Promise<void>;
  upsertFeeCategory: (
    category: FeeComponentCategory,
    actorEmail: string,
    actorRole: UserRole
  ) => Promise<void>;
  deleteFeeCategory: (id: string, actorEmail: string, actorRole: UserRole) => Promise<void>;
  saveComponentFeeStructure: (
    fs: FeeStructure,
    actorEmail: string,
    actorRole: UserRole
  ) => Promise<void>;
  assignFeesToClassOrStudent: (input: AssignFeesInput) => Promise<number>;
  applyDiscountOrConcession: (params: {
    studentId: string;
    assignmentId: string;
    discountType: DiscountConcession['discount_type'];
    amount: number;
    reason: string;
    actorName: string;
    actorEmail: string;
    actorRole: UserRole;
  }) => Promise<void>;
  applyLateFeeToAssignment: (
    assignmentId: string,
    lateFeeAmount: number,
    actorEmail: string,
    actorRole: UserRole
  ) => Promise<void>;
  submitParentUpiPayment: (input: SubmitParentUpiInput) => Promise<PaymentSubmission>;
  approveUpiPayment: (
    submissionId: string,
    verifiedBy: string,
    verifiedByRole: UserRole,
    actorEmail: string
  ) => Promise<FeeReceipt>;
  rejectUpiPayment: (
    submissionId: string,
    reason: string,
    verifiedBy: string,
    verifiedByRole: UserRole,
    actorEmail: string
  ) => Promise<void>;
  recordOfflinePayment: (
    input: RecordOfflinePaymentInput
  ) => Promise<{ offlinePayment: OfflinePayment; receipt: FeeReceipt | null }>;
  updateChequeStatus: (
    offlinePaymentId: string,
    nextStatus: 'Cleared' | 'Bounced',
    notes: string,
    actorName: string,
    actorEmail: string,
    actorRole: UserRole
  ) => Promise<FeeReceipt | null>;
  cancelFeeReceipt: (
    receiptId: string,
    reason: string,
    actorName: string,
    actorEmail: string,
    actorRole: UserRole
  ) => Promise<void>;
  upsertReconciliationRecord: (
    rec: ReconciliationRecord,
    actorEmail: string,
    actorRole: UserRole
  ) => Promise<void>;
  importBankStatementReconciliation: (
    rows: Array<{ bankRef: string; amount: number; date: string }>,
    actorName: string,
    actorEmail: string,
    actorRole: UserRole
  ) => Promise<{ matched: number; unmatched: number; duplicates: number }>;
  createRefundRequest: (
    req: Omit<RefundRequest, 'id' | 'created_at' | 'status' | 'approved_by'>,
    actorEmail: string,
    actorRole: UserRole
  ) => Promise<RefundRequest>;
  processRefundRequest: (
    refundId: string,
    action: 'Approved' | 'Rejected' | 'Processed',
    referenceNumber: string,
    actorName: string,
    actorEmail: string,
    actorRole: UserRole
  ) => Promise<void>;
  carryForwardAcademicSession: (params: {
    fromSessionId: string;
    toSessionId: string;
    newDueDate: string;
    studentIds?: string[];
    actorEmail: string;
    actorRole: UserRole;
  }) => Promise<number>;
  handleStudentWithdrawalOrTransfer: (params: {
    studentId: string;
    settleOption: 'Keep Dues' | 'Waive Remaining';
    reason: string;
    actorName: string;
    actorEmail: string;
    actorRole: UserRole;
  }) => Promise<void>;
  sendFeeReminder: (params: {
    studentId: string;
    assignmentId?: string | null;
    reminderType: FeeReminder['reminder_type'];
    channel: FeeReminder['channel'];
    message: string;
    actorEmail: string;
    actorRole: UserRole;
  }) => Promise<FeeReminder>;
  // Demo Control & Principal Permissions
  resetDemoWorkspace: (actorEmail: string, actorRole: UserRole) => Promise<void>;
  applyMergedSnapshot: (
    nextSnapshot: SchoolDatabaseSnapshot,
    actorEmail: string,
    actorRole: UserRole,
    auditAction: string,
    auditDetails: string
  ) => Promise<void>;
  updatePrincipalPermissions: (
    perms: PrincipalPermissions,
    actorEmail: string,
    actorRole: UserRole
  ) => Promise<void>;
  // Admissions Workflow
  upsertAdmissionApplication: (
    app: AdmissionApplication,
    actorEmail?: string,
    actorRole?: UserRole
  ) => Promise<void>;
  approveAdmissionAndRegisterStudent: (params: {
    applicationId: string;
    classId: string;
    sectionId: string;
    rollNumber: string;
    actorEmail: string;
    actorRole: UserRole;
  }) => Promise<{ student: StudentRecord; parent: ParentRecord }>;
  // HR & Employee Workflow
  upsertDepartment: (dept: Department) => Promise<void>;
  upsertEmployee: (emp: EmployeeRecord) => Promise<void>;
  saveEmployeeAttendanceBatch: (records: EmployeeAttendanceRecord[]) => Promise<void>;
  submitLeaveApplication: (
    app: Omit<LeaveApplication, 'id' | 'status' | 'reviewed_by' | 'reviewer_notes' | 'created_at'>
  ) => Promise<LeaveApplication>;
  reviewLeaveApplication: (params: {
    leaveId: string;
    status: 'Approved' | 'Rejected';
    reviewerNotes: string;
    reviewerName: string;
    actorEmail: string;
    actorRole: UserRole;
  }) => Promise<void>;
  upsertEmployeeTask: (task: EmployeeTask) => Promise<void>;
  updateEmployeeTaskStatus: (
    taskId: string,
    status: EmployeeTask['status'],
    completionNotes: string,
    attachmentName?: string
  ) => Promise<void>;
  // RFID & Gate Integration Workflow
  upsertRfidDevice: (
    device: RfidDevice,
    actorEmail: string,
    actorRole: UserRole
  ) => Promise<void>;
  assignStudentRfidCard: (params: {
    studentId: string;
    cardUid: string;
    notes?: string;
    actorEmail: string;
    actorRole: UserRole;
  }) => Promise<RfidCard>;
  replaceOrDeactivateStudentRfidCard: (params: {
    cardId: string;
    mode: 'Lost' | 'Deactivated' | 'Replaced';
    replacementUid?: string;
    notes?: string;
    actorEmail: string;
    actorRole: UserRole;
  }) => Promise<RfidCard | null>;
  processRfidScan: (params: {
    deviceCode: string;
    cardUid: string;
    direction?: 'Entry' | 'Exit';
    eventTimestamp?: string;
    isSimulated: boolean;
    offlineQueued?: boolean;
  }) => Promise<{ accepted: boolean; reason: string; event: RfidAttendanceEvent }>;
  syncOfflineRfidBatch: (params: {
    deviceId: string;
    records: Array<{ cardUid: string; direction: 'Entry' | 'Exit'; eventTimestamp: string }>;
    isSimulated: boolean;
    actorEmail: string;
    actorRole: UserRole;
  }) => Promise<{ synced: number; blocked: number }>;
  // Automated Timetable Constraints & Publishing
  saveTimetableConstraints: (
    config: TimetableConstraintConfig,
    actorEmail: string,
    actorRole: UserRole
  ) => Promise<void>;
  publishGeneratedTimetable: (
    slots: TimetableSlot[],
    actorEmail: string,
    actorRole: UserRole
  ) => Promise<void>;
  // Transport Management
  upsertTransportVehicle: (v: TransportVehicle) => Promise<void>;
  upsertTransportDriver: (d: TransportDriver) => Promise<void>;
  upsertTransportRoute: (r: TransportRoute) => Promise<void>;
  upsertTransportStop: (s: TransportStop) => Promise<void>;
  assignStudentTransport: (a: StudentTransportAssignment) => Promise<void>;
  // Certificates & Official Documents
  upsertCertificateTemplate: (t: CertificateTemplate) => Promise<void>;
  issueOrRequestCertificate: (params: {
    certificateType: CertificateTemplate['certificate_type'];
    targetKind: 'student' | 'employee';
    targetId: string;
    purpose: string;
    issueDate: string;
    actorName: string;
    actorEmail: string;
    actorRole: UserRole;
    initialStatus?: IssuedCertificate['status'];
  }) => Promise<IssuedCertificate>;
  updateCertificateStatus: (params: {
    certificateId: string;
    status: IssuedCertificate['status'];
    approvedBy: string;
    actorEmail: string;
    actorRole: UserRole;
  }) => Promise<void>;
  // School Calendar CRUD
  saveCalendarItem: (item: AcademicCalendarItem) => Promise<void>;
  removeCalendarItem: (id: string) => Promise<void>;
  // Enhanced Notification Dispatch & Delivery Logs
  dispatchNotificationBroadcast: (params: {
    targetRole: UserRole | 'all';
    targetClassId?: string | null;
    targetSectionId?: string | null;
    category: NotificationItem['category'];
    priority: 'Normal' | 'Important' | 'Urgent';
    channels: Array<'Portal' | 'Push' | 'Email' | 'WhatsApp'>;
    title: string;
    body: string;
    link?: string;
    senderName: string;
    actorEmail: string;
    actorRole: UserRole;
  }) => Promise<{ notification: NotificationItem; logs: NotificationDeliveryLog[] }>;
  // Examination Workflow Extensions
  publishExamination: (
    examId: string,
    actorEmail: string,
    actorRole: UserRole
  ) => Promise<void>;
  lockExamination: (
    examId: string,
    actorEmail: string,
    actorRole: UserRole
  ) => Promise<void>;
  updateMarkWorkflowBatch: (params: {
    examinationId: string;
    markIds: string[];
    workflowStatus: NonNullable<MarkRecord['workflow_status']>;
    actorEmail: string;
    actorRole: UserRole;
  }) => Promise<void>;
  upsertExamReportComment: (comment: ExamReportComment) => Promise<void>;
  // Library Management
  upsertLibraryBook: (book: LibraryBook, actorEmail: string, actorRole: UserRole) => Promise<void>;
  issueLibraryBook: (params: {
    bookId: string;
    memberType: LibraryIssueRecord['member_type'];
    memberId: string;
    memberName: string;
    memberCode: string;
    dueDate: string;
    finePerDay: number;
    issuedBy: string;
    notes?: string;
  }) => Promise<LibraryIssueRecord>;
  returnLibraryBook: (params: {
    issueId: string;
    returnDate: string;
    finePaid: boolean;
    notes?: string;
  }) => Promise<LibraryIssueRecord>;
  markLibraryFinePaid: (issueId: string) => Promise<void>;
  // Substitutions & Period Attendance
  assignSubstituteTeacher: (params: {
    date: string;
    slot: TimetableSlot;
    substituteTeacherId: string;
    reason: string;
    isManualOverride: boolean;
    assignedBy: string;
    actorEmail: string;
    actorRole: UserRole;
  }) => Promise<TeacherSubstituteAssignment>;
  updateSubstituteStatus: (
    id: string,
    status: TeacherSubstituteAssignment['status']
  ) => Promise<void>;
  savePeriodAttendance: (record: PeriodAttendanceRecord) => Promise<void>;
  // Inventory Management
  upsertInventoryAsset: (asset: InventoryAsset, actorEmail: string, actorRole: UserRole) => Promise<void>;
  recordInventoryTransaction: (
    tx: InventoryTransaction,
    actorEmail: string,
    actorRole: UserRole
  ) => Promise<void>;
  // Expense & Budget Management (Strictly Super Admin & Accountant)
  upsertExpense: (
    exp: ExpenseRecord,
    actorEmail: string,
    actorRole: UserRole
  ) => Promise<void>;
  reviewExpense: (params: {
    expenseId: string;
    status: ExpenseRecord['approval_status'];
    rejectionReason?: string;
    actorName: string;
    actorEmail: string;
    actorRole: UserRole;
  }) => Promise<void>;
  upsertDepartmentBudget: (
    budget: DepartmentBudget,
    actorEmail: string,
    actorRole: UserRole
  ) => Promise<void>;
  // Payroll Management (Strictly Super Admin & Accountant)
  upsertSalaryStructure: (
    struct: EmployeeSalaryStructure,
    actorEmail: string,
    actorRole: UserRole
  ) => Promise<void>;
  runMonthlyPayroll: (params: {
    monthKey: string;
    monthLabel: string;
    workingDays: number;
    overrides?: Record<string, { overtimeHours?: number; bonusAmount?: number }>;
    actorName: string;
    actorEmail: string;
    actorRole: UserRole;
  }) => Promise<PayrollRunRecord[]>;
  approvePayrollRun: (params: {
    runId: string;
    actorName: string;
    actorEmail: string;
    actorRole: UserRole;
  }) => Promise<void>;
  // Document Vault Management
  upsertManagedDocument: (
    doc: ManagedDocument,
    actorName: string,
    actorRole: UserRole
  ) => Promise<void>;
  verifyOrRejectDocument: (params: {
    documentId: string;
    status: ManagedDocument['verification_status'];
    notes?: string;
    actorName: string;
    actorRole: UserRole;
  }) => Promise<void>;
  logDocumentActivity: (
    documentId: string,
    action: DocumentActivityLog['action'],
    actorName: string,
    actorRole: UserRole,
    details: string
  ) => Promise<void>;
  // Super Admin Security & RBAC Governance
  logSecurityLoginAttempt: (attempt: SecurityLoginAttempt) => Promise<void>;
  updateRolePermissionRule: (
    rule: RolePermissionRule,
    actorEmail: string,
    actorRole: UserRole
  ) => Promise<void>;
}

const SchoolDataContext = createContext<SchoolDataContextValue | null>(null);

function upsertById<T extends { id: string }>(list: T[], item: T, prepend = false): T[] {
  const exists = list.some((x) => x.id === item.id);
  if (exists) return list.map((x) => (x.id === item.id ? item : x));
  return prepend ? [item, ...list] : [...list, item];
}

function makeReceiptNumber(): string {
  const yr = new Date().getFullYear();
  const seq = `${Date.now().toString().slice(-4)}${Math.floor(10 + Math.random() * 89)}`;
  return `RIS-RCP-${yr}-${seq}`;
}

export const SchoolDataProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [data, setData] = useState<SchoolDatabaseSnapshot>(INITIAL_SCHOOL_DATA);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [erpLoadErrors, setErpLoadErrors] = useState<
    Array<{ module: string; table: string; message: string }>
  >([]);
  const hasHydratedRef = useRef(false);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const snapshot = await schoolRepository.fetchPublicSnapshot();
      setData(snapshot);
      hasHydratedRef.current = true;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load school information.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useEffect(() => {
    if (!hasHydratedRef.current || isSupabaseConfigured) return;
    void schoolRepository.persistDemoFullSnapshot(data);
  }, [data]);

  const syncErpForRole = useCallback(
    async (role: UserRole, teacherCanAccessFinance = false) => {
      if (!isSupabaseConfigured) {
        setErpLoadErrors([]);
        return;
      }
      try {
        const { patch, errors } =
          await schoolRepository.fetchAuthenticatedErpSnapshotWithDiagnostics(
            role,
            teacherCanAccessFinance
          );
        if (Object.keys(patch).length > 0) {
          setData((prev) => ({ ...prev, ...patch }));
        }
        setErpLoadErrors(errors);
        if (errors.length > 0) {
          setError(
            `Unable to load ${errors.length} database table(s). Most recent: ${errors[0].table} (${errors[0].message})`
          );
        } else {
          setError(null);
        }
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'Production database synchronization failed.';
        setErpLoadErrors([{ module: 'erp', table: 'sync', message }]);
        setError(message);
      }
    },
    []
  );

  const updateAndPersistPublic = (
    updater: (prev: SchoolDatabaseSnapshot) => SchoolDatabaseSnapshot
  ) => {
    setData((prev) => {
      const next = updater(prev);
      schoolRepository.persistPublicCms(next);
      return next;
    });
  };

  const recordAudit = (
    actorEmail: string,
    actorRole: UserRole,
    action: string,
    entityType: string,
    details: string
  ) => {
    const entry: AuditLogItem = {
      id: crypto.randomUUID ? crypto.randomUUID() : `aud-${Date.now()}`,
      actor_email: actorEmail,
      actor_role: actorRole,
      action,
      entity_type: entityType,
      details,
      created_at: new Date().toISOString(),
    };
    setData((prev) => ({ ...prev, auditLogs: [entry, ...prev.auditLogs].slice(0, 100) }));
    void schoolRepository
      .syncTableUpsert('audit_logs', entry as unknown as Record<string, unknown>)
      .catch(() => {});
  };

  const appendAccountingAudit = (
    actorEmail: string,
    actorRole: UserRole,
    action: string,
    entityType: string,
    entityId: string,
    previousValue: string,
    updatedValue: string,
    details: string
  ) => {
    const log: AccountingAuditLog = {
      id: `aaud-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      actor_email: actorEmail,
      actor_role: actorRole,
      action,
      entity_type: entityType,
      entity_id: entityId,
      previous_value: previousValue,
      updated_value: updatedValue,
      details,
      created_at: new Date().toISOString(),
    };
    setData((prev) => ({
      ...prev,
      accountingAuditLogs: [log, ...prev.accountingAuditLogs].slice(0, 300),
    }));
    void schoolRepository
      .syncTableUpsert('accounting_audit_logs', log as unknown as Record<string, unknown>)
      .catch(() => {});
  };

  const pushNotification = async (note: NotificationItem) => {
    setData((prev) => ({ ...prev, notifications: [note, ...prev.notifications] }));
    await schoolRepository
      .syncTableUpsert('notifications', note as unknown as Record<string, unknown>)
      .catch(() => {});
  };

  // Website CMS actions
  const saveSettings = async (next: SchoolSettings) => {
    const saved = await schoolRepository.updateSettings(next);
    updateAndPersistPublic((prev) => ({ ...prev, settings: saved }));
  };

  const savePrincipal = async (next: PrincipalMessage) => {
    const saved = await schoolRepository.updatePrincipal(next);
    updateAndPersistPublic((prev) => ({ ...prev, principal: saved }));
  };

  const saveProgramme = async (prog: AcademicProgramme) => {
    const saved = await schoolRepository.upsertProgramme(prog);
    updateAndPersistPublic((prev) => ({
      ...prev,
      programmes: upsertById(prev.programmes, saved),
    }));
  };

  const saveFacility = async (fac: Facility) => {
    const saved = await schoolRepository.upsertFacility(fac);
    updateAndPersistPublic((prev) => ({
      ...prev,
      facilities: upsertById(prev.facilities, saved),
    }));
  };

  const saveAnnouncement = async (item: Announcement) => {
    const saved = await schoolRepository.upsertAnnouncement(item);
    updateAndPersistPublic((prev) => ({
      ...prev,
      announcements: upsertById(prev.announcements, saved, true),
    }));
    if (saved.status === 'published') {
      await pushNotification({
        id: `not-${Date.now()}`,
        target_role: saved.target_role || 'all',
        target_user_id: null,
        category: 'Notice',
        title: saved.is_emergency ? `URGENT: ${saved.title}` : saved.title,
        body: saved.summary,
        link: `/announcements/${saved.id}`,
        is_read: false,
        created_at: new Date().toISOString(),
      });
    }
  };

  const removeAnnouncement = async (id: string) => {
    await schoolRepository.deleteAnnouncement(id);
    updateAndPersistPublic((prev) => ({
      ...prev,
      announcements: prev.announcements.filter((a) => a.id !== id),
    }));
  };

  const saveEvent = async (item: SchoolEvent) => {
    const saved = await schoolRepository.upsertEvent(item);
    updateAndPersistPublic((prev) => ({
      ...prev,
      events: upsertById(prev.events, saved, true),
    }));
  };

  const removeEvent = async (id: string) => {
    await schoolRepository.deleteEvent(id);
    updateAndPersistPublic((prev) => ({
      ...prev,
      events: prev.events.filter((e) => e.id !== id),
    }));
  };

  const saveGalleryImage = async (item: GalleryImage) => {
    const saved = await schoolRepository.upsertGalleryImage(item);
    updateAndPersistPublic((prev) => ({
      ...prev,
      galleryImages: upsertById(prev.galleryImages, saved, true),
    }));
  };

  const removeGalleryImage = async (id: string) => {
    await schoolRepository.deleteGalleryImage(id);
    updateAndPersistPublic((prev) => ({
      ...prev,
      galleryImages: prev.galleryImages.filter((g) => g.id !== id),
    }));
  };

  const saveDisclosure = async (doc: DisclosureDocument) => {
    const saved = await schoolRepository.upsertDisclosure(doc);
    updateAndPersistPublic((prev) => ({
      ...prev,
      disclosures: upsertById(prev.disclosures, saved),
    }));
  };

  const saveFaculty = async (item: FacultyProfile) => {
    await schoolRepository.syncTableUpsert(
      'faculty_profiles',
      item as unknown as Record<string, unknown>
    );
    updateAndPersistPublic((prev) => ({
      ...prev,
      faculty: upsertById(prev.faculty, item),
    }));
  };

  const removeFaculty = async (id: string) => {
    await schoolRepository.syncTableDelete('faculty_profiles', id);
    updateAndPersistPublic((prev) => ({
      ...prev,
      faculty: prev.faculty.filter((f) => f.id !== id),
    }));
  };

  const saveTestimonial = async (item: TestimonialItem) => {
    await schoolRepository.syncTableUpsert('testimonials', item as unknown as Record<string, unknown>);
    updateAndPersistPublic((prev) => ({
      ...prev,
      testimonials: upsertById(prev.testimonials, item, true),
    }));
  };

  const saveAchievement = async (item: AchievementItem) => {
    await schoolRepository.syncTableUpsert('achievements', item as unknown as Record<string, unknown>);
    updateAndPersistPublic((prev) => ({
      ...prev,
      achievements: upsertById(prev.achievements, item, true),
    }));
  };

  // ERP Mutations
  const upsertStudent = async (student: StudentRecord) => {
    await schoolRepository.syncTableUpsert('students', student as unknown as Record<string, unknown>);
    setData((prev) => ({ ...prev, students: upsertById(prev.students, student, true) }));
  };

  const deleteStudent = async (id: string) => {
    await schoolRepository.syncTableDelete('students', id);
    setData((prev) => ({ ...prev, students: prev.students.filter((s) => s.id !== id) }));
  };

  const upsertTeacher = async (teacher: TeacherRecord) => {
    await schoolRepository.syncTableUpsert('teachers', teacher as unknown as Record<string, unknown>);
    setData((prev) => ({ ...prev, teachers: upsertById(prev.teachers, teacher, true) }));
  };

  const deleteTeacher = async (id: string) => {
    await schoolRepository.syncTableDelete('teachers', id);
    setData((prev) => ({ ...prev, teachers: prev.teachers.filter((t) => t.id !== id) }));
  };

  const upsertParent = async (parent: ParentRecord) => {
    await schoolRepository.syncTableUpsert('parents', parent as unknown as Record<string, unknown>);
    setData((prev) => ({ ...prev, parents: upsertById(prev.parents, parent, true) }));
  };

  const linkParentStudent = async (link: StudentParentLink) => {
    await schoolRepository.syncTableUpsert('student_parents', link as unknown as Record<string, unknown>);
    setData((prev) => ({
      ...prev,
      studentParents: prev.studentParents.some(
        (sp) => sp.student_id === link.student_id && sp.parent_id === link.parent_id
      )
        ? prev.studentParents
        : [...prev.studentParents, link],
    }));
  };

  const upsertClass = async (cls: SchoolClass) => {
    await schoolRepository.syncTableUpsert('classes', cls as unknown as Record<string, unknown>);
    setData((prev) => ({ ...prev, classes: upsertById(prev.classes, cls) }));
  };

  const upsertSection = async (sec: SchoolSection) => {
    await schoolRepository.syncTableUpsert('sections', sec as unknown as Record<string, unknown>);
    setData((prev) => ({ ...prev, sections: upsertById(prev.sections, sec) }));
  };

  const upsertSubject = async (sub: SubjectItem) => {
    await schoolRepository.syncTableUpsert('subjects', sub as unknown as Record<string, unknown>);
    setData((prev) => ({ ...prev, subjects: upsertById(prev.subjects, sub) }));
  };

  const upsertTeacherAssignment = async (ta: TeacherAssignment) => {
    await schoolRepository.syncTableUpsert('teacher_assignments', ta as unknown as Record<string, unknown>);
    setData((prev) => ({ ...prev, teacherAssignments: upsertById(prev.teacherAssignments, ta) }));
  };

  const upsertTimetableSlot = async (slot: TimetableSlot) => {
    await schoolRepository.syncTableUpsert('timetable', slot as unknown as Record<string, unknown>);
    setData((prev) => ({ ...prev, timetable: upsertById(prev.timetable, slot) }));
  };

  const saveAttendanceBatch = async (records: AttendanceRecord[]) => {
    for (const rec of records) {
      await schoolRepository.syncTableUpsert('attendance', rec as unknown as Record<string, unknown>);
    }
    setData((prev) => {
      const next = [...prev.attendance];
      for (const rec of records) {
        const idx = next.findIndex(
          (a) => a.student_id === rec.student_id && a.date === rec.date
        );
        if (idx >= 0) next[idx] = rec;
        else next.unshift(rec);
      }
      return { ...prev, attendance: next };
    });
    const absentees = records.filter((r) => r.status === 'Absent').length;
    await pushNotification({
      id: `not-att-${Date.now()}`,
      target_role: 'parent',
      target_user_id: null,
      category: 'Attendance',
      title: 'Daily Attendance Updated',
      body: `Attendance recorded for ${records[0]?.date ?? 'today'}${absentees > 0 ? ` (${absentees} absence marked)` : ''}.`,
      link: '/portal/parent',
      is_read: false,
      created_at: new Date().toISOString(),
    });
  };

  const upsertHomework = async (hw: HomeworkItem) => {
    await schoolRepository.syncTableUpsert('homework', hw as unknown as Record<string, unknown>);
    setData((prev) => ({ ...prev, homework: upsertById(prev.homework, hw, true) }));
    await pushNotification({
      id: `not-hw-${Date.now()}`,
      target_role: 'student',
      target_user_id: null,
      category: 'Homework',
      title: `New Homework: ${hw.title}`,
      body: `Due ${hw.due_date}. Check My Academics for instructions.`,
      link: '/portal/student',
      is_read: false,
      created_at: new Date().toISOString(),
    });
  };

  const submitHomework = async (sub: HomeworkSubmission) => {
    await schoolRepository.syncTableUpsert(
      'homework_submissions',
      sub as unknown as Record<string, unknown>
    );
    setData((prev) => ({
      ...prev,
      homeworkSubmissions: upsertById(prev.homeworkSubmissions, sub, true),
    }));
  };

  const gradeHomeworkSubmission = async (sub: HomeworkSubmission) => {
    await schoolRepository.syncTableUpsert(
      'homework_submissions',
      sub as unknown as Record<string, unknown>
    );
    setData((prev) => ({
      ...prev,
      homeworkSubmissions: upsertById(prev.homeworkSubmissions, sub),
    }));
  };

  const upsertStudyMaterial = async (mat: StudyMaterialItem) => {
    await schoolRepository.syncTableUpsert(
      'study_materials',
      mat as unknown as Record<string, unknown>
    );
    setData((prev) => ({
      ...prev,
      studyMaterials: upsertById(prev.studyMaterials, mat, true),
    }));
  };

  const upsertExamination = async (exam: ExaminationItem) => {
    await schoolRepository.syncTableUpsert('examinations', exam as unknown as Record<string, unknown>);
    setData((prev) => ({
      ...prev,
      examinations: upsertById(prev.examinations, exam, true),
    }));
    if (exam.is_published) {
      await pushNotification({
        id: `not-res-${Date.now()}`,
        target_role: 'parent',
        target_user_id: null,
        category: 'Results',
        title: `Results Published: ${exam.name}`,
        body: 'Subject-wise marks and report cards are now available in Parent & Student portals.',
        link: '/portal/parent',
        is_read: false,
        created_at: new Date().toISOString(),
      });
    }
  };

  const upsertExamSchedule = async (sched: ExamScheduleItem) => {
    await schoolRepository.syncTableUpsert(
      'exam_subjects',
      sched as unknown as Record<string, unknown>
    );
    setData((prev) => ({
      ...prev,
      examSchedules: upsertById(prev.examSchedules, sched),
    }));
  };

  const upsertMark = async (mark: MarkRecord) => {
    await schoolRepository.syncTableUpsert('marks', mark as unknown as Record<string, unknown>);
    setData((prev) => {
      const idx = prev.marks.findIndex(
        (m) =>
          m.examination_id === mark.examination_id &&
          m.student_id === mark.student_id &&
          m.subject_id === mark.subject_id
      );
      const next = [...prev.marks];
      if (idx >= 0) next[idx] = mark;
      else next.push(mark);
      return { ...prev, marks: next };
    });
  };

  const upsertFeeStructure = async (fs: FeeStructure) => {
    await schoolRepository.syncTableUpsert('fee_structures', fs as unknown as Record<string, unknown>);
    setData((prev) => ({
      ...prev,
      feeStructures: upsertById(prev.feeStructures, fs),
    }));
  };

  const upsertFeeRecord = async (fr: FeeRecord) => {
    await schoolRepository.syncTableUpsert('fee_records', fr as unknown as Record<string, unknown>);
    setData((prev) => ({
      ...prev,
      feeRecords: upsertById(prev.feeRecords, fr, true),
    }));
  };

  const recordFeePayment = async (payment: FeePayment) => {
    await schoolRepository.syncTableUpsert('fee_payments', payment as unknown as Record<string, unknown>);
    setData((prev) => {
      const nextRecords = prev.feeRecords.map((fr) => {
        if (fr.id !== payment.fee_record_id) return fr;
        const paid = fr.amount_paid + payment.amount;
        const netDue = Math.max(0, fr.amount_due - fr.discount_amount);
        return {
          ...fr,
          amount_paid: paid,
          status: (paid >= netDue ? 'Paid' : 'Partial') as FeeRecord['status'],
        };
      });
      return {
        ...prev,
        feeRecords: nextRecords,
        feePayments: [payment, ...prev.feePayments],
      };
    });
  };

  const sendMessage = async (msg: PortalMessage) => {
    await schoolRepository.syncTableUpsert('messages', msg as unknown as Record<string, unknown>);
    setData((prev) => ({ ...prev, messages: [msg, ...prev.messages] }));
  };

  const markNotificationRead = async (id: string) => {
    setData((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => (n.id === id ? { ...n, is_read: true } : n)),
    }));
    await schoolRepository.syncTableUpsert('notifications', { id, is_read: true });
  };

  const markAllNotificationsRead = async (role: UserRole) => {
    setData((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) =>
        n.target_role === 'all' || n.target_role === role ? { ...n, is_read: true } : n
      ),
    }));
  };

  // ============================================================================
  // ACCOUNTING & FEE MANAGEMENT SYSTEM MUTATIONS
  // ============================================================================

  const assertFinanceOperator = (role: UserRole) => {
    if (!canRoleMutateAccounting(role)) {
      throw new Error('Unauthorized: Only Admin or Accountant may perform accounting actions.');
    }
  };

  const upsertAcademicSession = async (
    session: AcademicSession,
    actorEmail: string,
    actorRole: UserRole
  ) => {
    assertFinanceOperator(actorRole);
    const existing = data.academicSessions.find((s) => s.id === session.id);
    let nextSessions = upsertById(data.academicSessions, session);
    if (session.is_current) {
      nextSessions = nextSessions.map((s) =>
        s.id === session.id ? s : { ...s, is_current: false }
      );
    }
    for (const s of nextSessions) {
      await schoolRepository.syncTableUpsert('academic_sessions', s as unknown as Record<string, unknown>);
    }
    setData((prev) => ({ ...prev, academicSessions: nextSessions }));
    appendAccountingAudit(
      actorEmail,
      actorRole,
      existing ? 'UPDATE_ACADEMIC_SESSION' : 'CREATE_ACADEMIC_SESSION',
      'academic_sessions',
      session.id,
      existing ? `${existing.name} (${existing.status})` : 'None',
      `${session.name} (${session.status}, current=${session.is_current})`,
      `Academic session ${session.name} updated.`
    );
  };

  const saveUpiConfig = async (
    config: UpiPaymentConfig,
    actorEmail: string,
    actorRole: UserRole
  ) => {
    assertFinanceOperator(actorRole);
    if (!config.label.trim() || !config.upi_id.trim()) {
      throw new Error('UPI label and UPI ID are required.');
    }
    const existing = data.upiConfigs.find((u) => u.id === config.id);
    const updated: UpiPaymentConfig = {
      ...config,
      updated_at: new Date().toISOString(),
    };
    await schoolRepository.syncTableUpsert('upi_payment_configs', updated as unknown as Record<string, unknown>);
    setData((prev) => ({
      ...prev,
      upiConfigs: upsertById(prev.upiConfigs, updated, true),
    }));
    appendAccountingAudit(
      actorEmail,
      actorRole,
      existing ? 'UPDATE_UPI_CONFIG' : 'CREATE_UPI_CONFIG',
      'upi_payment_configs',
      updated.id,
      existing ? `${existing.upi_id} (active=${existing.is_active})` : 'None',
      `${updated.upi_id} (active=${updated.is_active})`,
      `UPI config "${updated.label}" saved.`
    );
  };

  const upsertFeeCategory = async (
    category: FeeComponentCategory,
    actorEmail: string,
    actorRole: UserRole
  ) => {
    assertFinanceOperator(actorRole);
    if (!category.name.trim() || category.default_amount < 0) {
      throw new Error('Valid category name and non-negative default amount are required.');
    }
    const existing = data.feeCategories.find((c) => c.id === category.id);
    await schoolRepository.syncTableUpsert('fee_categories', category as unknown as Record<string, unknown>);
    setData((prev) => ({
      ...prev,
      feeCategories: upsertById(prev.feeCategories, category),
    }));
    appendAccountingAudit(
      actorEmail,
      actorRole,
      existing ? 'UPDATE_FEE_CATEGORY' : 'CREATE_FEE_CATEGORY',
      'fee_categories',
      category.id,
      existing ? `${existing.name} (₹${existing.default_amount})` : 'None',
      `${category.name} (₹${category.default_amount}, active=${category.is_active})`,
      `Fee component "${category.name}" saved.`
    );
  };

  const deleteFeeCategory = async (id: string, actorEmail: string, actorRole: UserRole) => {
    assertFinanceOperator(actorRole);
    const inUse = data.studentFeeAssignments.some((a) => a.fee_category_id === id);
    if (inUse) {
      throw new Error(
        'Cannot delete a fee category that has historical or active student fee assignments. Disable it instead.'
      );
    }
    const existing = data.feeCategories.find((c) => c.id === id);
    await schoolRepository.syncTableDelete('fee_categories', id);
    setData((prev) => ({
      ...prev,
      feeCategories: prev.feeCategories.filter((c) => c.id !== id),
    }));
    appendAccountingAudit(
      actorEmail,
      actorRole,
      'DELETE_FEE_CATEGORY',
      'fee_categories',
      id,
      existing?.name || id,
      'Deleted',
      `Deleted unused fee category "${existing?.name || id}".`
    );
  };

  const saveComponentFeeStructure = async (
    fs: FeeStructure,
    actorEmail: string,
    actorRole: UserRole
  ) => {
    assertFinanceOperator(actorRole);
    const existing = data.feeStructures.find((f) => f.id === fs.id);
    if (existing?.is_locked) {
      throw new Error(
        'This fee structure is locked to preserve historical student transactions. Create a new fee structure instead.'
      );
    }
    await schoolRepository.syncTableUpsert('fee_structures', fs as unknown as Record<string, unknown>);
    setData((prev) => ({
      ...prev,
      feeStructures: upsertById(prev.feeStructures, fs, true),
    }));
    appendAccountingAudit(
      actorEmail,
      actorRole,
      existing ? 'UPDATE_FEE_STRUCTURE' : 'CREATE_FEE_STRUCTURE',
      'fee_structures',
      fs.id,
      existing ? existing.title : 'None',
      `${fs.title} (${fs.items?.length ?? 0} components)`,
      `Saved class fee structure "${fs.title}".`
    );
  };

  const assignFeesToClassOrStudent = async (input: AssignFeesInput): Promise<number> => {
    assertFinanceOperator(input.actorRole);
    const structure = data.feeStructures.find((f) => f.id === input.feeStructureId);
    if (!structure) throw new Error('Selected fee structure not found.');

    const items = (structure.items || []).filter(
      (item) => !input.selectedItemIds || input.selectedItemIds.includes(item.id)
    );
    if (items.length === 0) {
      throw new Error('Select at least one fee component to assign.');
    }

    const targetStudents = input.studentIds?.length
      ? data.students.filter((s) => input.studentIds!.includes(s.id) && s.is_active)
      : data.students.filter((s) => s.class_id === input.targetClassId && s.is_active);

    if (targetStudents.length === 0) {
      throw new Error('No active students matched the selected class or student target.');
    }

    const created: StudentFeeAssignment[] = [];
    const now = new Date().toISOString();

    for (const stu of targetStudents) {
      for (const item of items) {
        const assignment: StudentFeeAssignment = {
          id: `sfa-${stu.id}-${item.fee_category_id}-${Date.now()}-${Math.random()
            .toString(36)
            .slice(2, 6)}`,
          student_id: stu.id,
          academic_session_id: input.academicSessionId,
          fee_structure_id: structure.id,
          fee_category_id: item.fee_category_id,
          component_name: item.component_name,
          installment_label: input.installmentLabel.trim() || 'Installment',
          base_amount: roundCurrency(item.amount),
          discount_amount: 0,
          late_fee_amount: 0,
          amount_paid: 0,
          due_date: input.dueDate,
          status: input.dueDate < now.slice(0, 10) ? 'Overdue' : 'Pending',
          is_carried_forward: false,
          carried_from_session_id: null,
          created_at: now,
        };
        created.push(assignment);
        await schoolRepository.syncTableUpsert(
          'student_fee_assignments',
          assignment as unknown as Record<string, unknown>
        );
      }
    }

    // Lock structure once assigned so historical transactions stay immutable
    const lockedStructure: FeeStructure = { ...structure, is_locked: true };
    await schoolRepository.syncTableUpsert(
      'fee_structures',
      lockedStructure as unknown as Record<string, unknown>
    );

    setData((prev) => ({
      ...prev,
      feeStructures: upsertById(prev.feeStructures, lockedStructure),
      studentFeeAssignments: [...created, ...prev.studentFeeAssignments],
    }));

    appendAccountingAudit(
      input.actorEmail,
      input.actorRole,
      'ASSIGN_FEE_COMPONENTS',
      'student_fee_assignments',
      structure.id,
      '0 assignments',
      `${created.length} assignments across ${targetStudents.length} student(s)`,
      `Assigned "${input.installmentLabel}" (${items.map((i) => i.component_name).join(', ')}) due ${input.dueDate}.`
    );

    return created.length;
  };

  const applyDiscountOrConcession = async (params: {
    studentId: string;
    assignmentId: string;
    discountType: DiscountConcession['discount_type'];
    amount: number;
    reason: string;
    actorName: string;
    actorEmail: string;
    actorRole: UserRole;
  }) => {
    assertFinanceOperator(params.actorRole);
    const assignment = data.studentFeeAssignments.find((a) => a.id === params.assignmentId);
    if (!assignment) throw new Error('Target fee component assignment not found.');
    if (params.amount <= 0) throw new Error('Discount amount must be greater than ₹0.');
    if (!params.reason.trim()) throw new Error('Authorised discount reason is required.');

    const maxAllowed = Math.max(
      0,
      assignment.base_amount + assignment.late_fee_amount - assignment.amount_paid
    );
    const nextDiscount = roundCurrency(Math.min(maxAllowed, assignment.discount_amount + params.amount));
    const appliedDelta = roundCurrency(nextDiscount - assignment.discount_amount);
    if (appliedDelta <= 0) {
      throw new Error('No remaining unpaid balance available on this component for a discount.');
    }

    const updatedAssignment: StudentFeeAssignment = {
      ...assignment,
      discount_amount: nextDiscount,
    };
    updatedAssignment.status = computeAssignmentStatus(updatedAssignment);

    const discountRow: DiscountConcession = {
      id: `disc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      student_id: params.studentId,
      academic_session_id: assignment.academic_session_id,
      assignment_id: assignment.id,
      discount_type: params.discountType,
      amount: appliedDelta,
      percentage:
        assignment.base_amount > 0
          ? roundCurrency((appliedDelta / assignment.base_amount) * 100)
          : 0,
      reason: params.reason.trim(),
      approved_by_name: params.actorName,
      approved_by_role: params.actorRole,
      is_active: true,
      created_at: new Date().toISOString(),
    };

    await schoolRepository.syncTableUpsert(
      'student_fee_assignments',
      updatedAssignment as unknown as Record<string, unknown>
    );
    await schoolRepository.syncTableUpsert(
      'discounts_concessions',
      discountRow as unknown as Record<string, unknown>
    );

    setData((prev) => ({
      ...prev,
      studentFeeAssignments: upsertById(prev.studentFeeAssignments, updatedAssignment),
      discounts: [discountRow, ...prev.discounts],
    }));

    appendAccountingAudit(
      params.actorEmail,
      params.actorRole,
      'APPLY_DISCOUNT',
      'discounts_concessions',
      discountRow.id,
      `Discount ₹${assignment.discount_amount}`,
      `Discount ₹${nextDiscount} (${params.discountType})`,
      `Applied ${params.discountType} concession of ₹${appliedDelta} on ${assignment.component_name}: ${params.reason}`
    );
  };

  const applyLateFeeToAssignment = async (
    assignmentId: string,
    lateFeeAmount: number,
    actorEmail: string,
    actorRole: UserRole
  ) => {
    assertFinanceOperator(actorRole);
    if (lateFeeAmount < 0) throw new Error('Late fee cannot be negative.');
    const assignment = data.studentFeeAssignments.find((a) => a.id === assignmentId);
    if (!assignment) throw new Error('Fee assignment not found.');

    const updated: StudentFeeAssignment = {
      ...assignment,
      late_fee_amount: roundCurrency(lateFeeAmount),
    };
    updated.status = computeAssignmentStatus(updated);

    await schoolRepository.syncTableUpsert(
      'student_fee_assignments',
      updated as unknown as Record<string, unknown>
    );
    setData((prev) => ({
      ...prev,
      studentFeeAssignments: upsertById(prev.studentFeeAssignments, updated),
    }));
    appendAccountingAudit(
      actorEmail,
      actorRole,
      'UPDATE_LATE_FEE',
      'student_fee_assignments',
      assignment.id,
      `Late Fee ₹${assignment.late_fee_amount}`,
      `Late Fee ₹${updated.late_fee_amount}`,
      `Updated late fee for ${assignment.component_name} (${assignment.installment_label}).`
    );
  };

  const submitParentUpiPayment = async (
    input: SubmitParentUpiInput
  ): Promise<PaymentSubmission> => {
    const cleanAmount = roundCurrency(input.amount);
    if (!Number.isFinite(cleanAmount) || cleanAmount <= 0) {
      throw new Error('Payment amount must be greater than ₹0.');
    }
    if (!input.transactionId.trim() && !input.upiRef.trim()) {
      throw new Error('Please enter the UPI Transaction ID or UTR/Reference number.');
    }
    if (!input.screenshotUrl) {
      throw new Error('Payment screenshot upload is mandatory before submission.');
    }

    const dup = isDuplicateTransactionReference(
      data.paymentSubmissions,
      data.offlinePayments,
      input.transactionId,
      input.upiRef
    );
    if (dup.isDuplicate) {
      throw new Error(dup.reason);
    }

    const studentAssignments = data.studentFeeAssignments.filter(
      (a) =>
        a.student_id === input.studentId &&
        a.academic_session_id === input.academicSessionId &&
        getAssignmentRemaining(a) > 0
    );
    const totalDue = roundCurrency(
      studentAssignments.reduce((sum, a) => sum + getAssignmentRemaining(a), 0)
    );
    if (totalDue > 0 && cleanAmount > totalDue) {
      throw new Error(
        `Entered amount (₹${cleanAmount.toLocaleString('en-IN')}) exceeds outstanding fee balance (₹${totalDue.toLocaleString('en-IN')}).`
      );
    }

    const { allocations } = allocatePaymentAcrossComponents(
      studentAssignments,
      cleanAmount,
      input.explicitAllocations
    );

    const submission: PaymentSubmission = {
      id: `psub-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      student_id: input.studentId,
      parent_id: input.parentId,
      academic_session_id: input.academicSessionId,
      upi_config_id: input.upiConfigId,
      amount: cleanAmount,
      payment_date: input.paymentDate,
      transaction_id: input.transactionId.trim(),
      upi_reference_number: input.upiRef.trim(),
      screenshot_path: input.screenshotPath,
      screenshot_url: input.screenshotUrl,
      component_allocations: allocations,
      notes: input.notes.trim(),
      status: 'Pending Verification',
      rejection_reason: '',
      verified_by: '',
      verified_by_role: '',
      verified_at: '',
      created_at: new Date().toISOString(),
    };

    await schoolRepository.syncTableUpsert(
      'payment_submissions',
      submission as unknown as Record<string, unknown>
    );

    setData((prev) => ({
      ...prev,
      paymentSubmissions: [submission, ...prev.paymentSubmissions],
    }));

    const studentName =
      data.students.find((s) => s.id === input.studentId)?.full_name || 'Student';

    appendAccountingAudit(
      input.actorEmail,
      'parent',
      'SUBMIT_UPI_PAYMENT',
      'payment_submissions',
      submission.id,
      'None',
      `Pending Verification · ₹${cleanAmount} · TXN ${submission.transaction_id}`,
      `Parent submitted UPI proof for ${studentName}; awaiting manual accountant verification.`
    );

    await pushNotification({
      id: `not-psub-${Date.now()}`,
      target_role: 'accountant',
      target_user_id: null,
      category: 'Fees',
      title: `UPI Payment Pending Verification (₹${cleanAmount.toLocaleString('en-IN')})`,
      body: `${studentName} · TXN ${submission.transaction_id || submission.upi_reference_number}`,
      link: '/portal/accountant',
      is_read: false,
      created_at: new Date().toISOString(),
    });
    await pushNotification({
      id: `not-psub-adm-${Date.now() + 1}`,
      target_role: 'admin',
      target_user_id: null,
      category: 'Fees',
      title: `UPI Payment Pending Verification (₹${cleanAmount.toLocaleString('en-IN')})`,
      body: `${studentName} · TXN ${submission.transaction_id || submission.upi_reference_number}`,
      link: '/portal/admin',
      is_read: false,
      created_at: new Date().toISOString(),
    });

    return submission;
  };

  const approveUpiPayment = async (
    submissionId: string,
    verifiedBy: string,
    verifiedByRole: UserRole,
    actorEmail: string
  ): Promise<FeeReceipt> => {
    assertFinanceOperator(verifiedByRole);
    const sub = data.paymentSubmissions.find((p) => p.id === submissionId);
    if (!sub) throw new Error('Payment submission not found.');
    if (sub.status !== 'Pending Verification') {
      throw new Error(`Submission is already marked "${sub.status}" and cannot be re-approved.`);
    }

    const dup = isDuplicateTransactionReference(
      data.paymentSubmissions,
      data.offlinePayments,
      sub.transaction_id,
      sub.upi_reference_number,
      sub.id
    );
    if (dup.isDuplicate) {
      throw new Error(dup.reason);
    }

    const sessionAssignments = data.studentFeeAssignments.filter(
      (a) => a.student_id === sub.student_id && a.academic_session_id === sub.academic_session_id
    );
    const previousBalance = roundCurrency(
      sessionAssignments.reduce((sum, a) => sum + getAssignmentRemaining(a), 0)
    );

    const { allocations } = allocatePaymentAcrossComponents(
      sessionAssignments,
      sub.amount,
      sub.component_allocations
    );
    const allocMap = new Map(allocations.map((a) => [a.assignment_id, a.allocated_amount]));

    const updatedAssignments = data.studentFeeAssignments.map((a) => {
      const add = allocMap.get(a.id);
      if (!add) return a;
      const nextPaid = roundCurrency(a.amount_paid + add);
      const next: StudentFeeAssignment = {
        ...a,
        amount_paid: nextPaid,
      };
      next.status = computeAssignmentStatus(next);
      return next;
    });

    const remainingBalance = roundCurrency(
      updatedAssignments
        .filter(
          (a) =>
            a.student_id === sub.student_id && a.academic_session_id === sub.academic_session_id
        )
        .reduce((sum, a) => sum + getAssignmentRemaining(a), 0)
    );

    const now = new Date().toISOString();
    const approvedSub: PaymentSubmission = {
      ...sub,
      component_allocations: allocations,
      status: 'Approved',
      verified_by: verifiedBy,
      verified_by_role: verifiedByRole,
      verified_at: now,
    };

    const receipt: FeeReceipt = {
      id: `rcp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      receipt_number: makeReceiptNumber(),
      student_id: sub.student_id,
      academic_session_id: sub.academic_session_id,
      payment_source: 'UPI Submission',
      source_id: sub.id,
      payment_method: 'UPI Transfer',
      transaction_ref: sub.transaction_id || sub.upi_reference_number,
      payment_date: sub.payment_date,
      component_breakdown: allocations,
      total_paid: sub.amount,
      previous_balance: previousBalance,
      remaining_balance: remainingBalance,
      verified_by: verifiedBy,
      status: 'Issued',
      cancellation_reason: '',
      cancelled_by: '',
      cancelled_at: '',
      created_at: now,
    };

    const reminder: FeeReminder = {
      id: `rem-${Date.now()}`,
      student_id: sub.student_id,
      assignment_id: allocations[0]?.assignment_id ?? null,
      reminder_type: 'Receipt',
      channel: 'Portal',
      delivery_status: 'Delivered',
      message: `UPI payment of ₹${sub.amount.toLocaleString('en-IN')} verified. Receipt ${receipt.receipt_number} is ready.`,
      created_at: now,
    };

    await schoolRepository.syncTableUpsert(
      'payment_submissions',
      approvedSub as unknown as Record<string, unknown>
    );
    for (const a of updatedAssignments.filter((x) => allocMap.has(x.id))) {
      await schoolRepository.syncTableUpsert(
        'student_fee_assignments',
        a as unknown as Record<string, unknown>
      );
    }
    await schoolRepository.syncTableUpsert('fee_receipts', receipt as unknown as Record<string, unknown>);
    await schoolRepository.syncTableUpsert('fee_reminders', reminder as unknown as Record<string, unknown>);

    setData((prev) => ({
      ...prev,
      paymentSubmissions: upsertById(prev.paymentSubmissions, approvedSub),
      studentFeeAssignments: updatedAssignments,
      feeReceipts: [receipt, ...prev.feeReceipts],
      feeReminders: [reminder, ...prev.feeReminders],
    }));

    const studentName = data.students.find((s) => s.id === sub.student_id)?.full_name || 'Student';
    appendAccountingAudit(
      actorEmail,
      verifiedByRole,
      'APPROVE_UPI_PAYMENT',
      'payment_submissions',
      sub.id,
      'Pending Verification',
      `Approved · Receipt ${receipt.receipt_number}`,
      `Verified ₹${sub.amount} for ${studentName} (TXN ${receipt.transaction_ref}).`
    );

    await pushNotification({
      id: `not-rcp-${Date.now()}`,
      target_role: 'parent',
      target_user_id: null,
      category: 'Fees',
      title: `Payment Verified · Receipt ${receipt.receipt_number}`,
      body: `₹${sub.amount.toLocaleString('en-IN')} verified for ${studentName}. Remaining balance: ₹${remainingBalance.toLocaleString('en-IN')}.`,
      link: '/portal/parent',
      is_read: false,
      created_at: now,
    });

    return receipt;
  };

  const rejectUpiPayment = async (
    submissionId: string,
    reason: string,
    verifiedBy: string,
    verifiedByRole: UserRole,
    actorEmail: string
  ) => {
    assertFinanceOperator(verifiedByRole);
    if (!reason.trim()) {
      throw new Error('A clear rejection reason is mandatory.');
    }
    const sub = data.paymentSubmissions.find((p) => p.id === submissionId);
    if (!sub) throw new Error('Payment submission not found.');
    if (sub.status !== 'Pending Verification') {
      throw new Error('Only pending submissions can be rejected.');
    }

    const now = new Date().toISOString();
    const rejected: PaymentSubmission = {
      ...sub,
      status: 'Rejected',
      rejection_reason: reason.trim(),
      verified_by: verifiedBy,
      verified_by_role: verifiedByRole,
      verified_at: now,
    };

    const reminder: FeeReminder = {
      id: `rem-rej-${Date.now()}`,
      student_id: sub.student_id,
      assignment_id: null,
      reminder_type: 'Rejection',
      channel: 'Portal',
      delivery_status: 'Delivered',
      message: `UPI submission of ₹${sub.amount.toLocaleString('en-IN')} (TXN ${sub.transaction_id}) was rejected: ${reason.trim()}`,
      created_at: now,
    };

    await schoolRepository.syncTableUpsert(
      'payment_submissions',
      rejected as unknown as Record<string, unknown>
    );
    await schoolRepository.syncTableUpsert('fee_reminders', reminder as unknown as Record<string, unknown>);

    setData((prev) => ({
      ...prev,
      paymentSubmissions: upsertById(prev.paymentSubmissions, rejected),
      feeReminders: [reminder, ...prev.feeReminders],
    }));

    const studentName = data.students.find((s) => s.id === sub.student_id)?.full_name || 'Student';
    appendAccountingAudit(
      actorEmail,
      verifiedByRole,
      'REJECT_UPI_PAYMENT',
      'payment_submissions',
      sub.id,
      'Pending Verification',
      `Rejected: ${reason.trim()}`,
      `Rejected ₹${sub.amount} for ${studentName}; zero ledger credit applied.`
    );

    await pushNotification({
      id: `not-rej-${Date.now()}`,
      target_role: 'parent',
      target_user_id: null,
      category: 'Fees',
      title: `Payment Submission Rejected (${studentName})`,
      body: `Reason: ${reason.trim()}. Please review and resubmit valid payment proof.`,
      link: '/portal/parent',
      is_read: false,
      created_at: now,
    });
  };

  const recordOfflinePayment = async (
    input: RecordOfflinePaymentInput
  ): Promise<{ offlinePayment: OfflinePayment; receipt: FeeReceipt | null }> => {
    assertFinanceOperator(input.recordedByRole);
    const cleanAmount = roundCurrency(input.amount);
    if (!Number.isFinite(cleanAmount) || cleanAmount <= 0) {
      throw new Error('Offline payment amount must be greater than ₹0.');
    }

    if (input.referenceNumber.trim()) {
      const dup = isDuplicateTransactionReference(
        data.paymentSubmissions,
        data.offlinePayments,
        input.referenceNumber,
        input.referenceNumber
      );
      if (dup.isDuplicate) throw new Error(dup.reason);
    }

    const isPendingCheque =
      input.paymentMethod === 'Cheque' &&
      (input.chequeStatus || 'Pending Clearance') === 'Pending Clearance';

    const sessionAssignments = data.studentFeeAssignments.filter(
      (a) => a.student_id === input.studentId && a.academic_session_id === input.academicSessionId
    );
    const { allocations } = allocatePaymentAcrossComponents(
      sessionAssignments,
      cleanAmount,
      input.explicitAllocations
    );

    const now = new Date().toISOString();
    const offlinePayment: OfflinePayment = {
      id: `off-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      student_id: input.studentId,
      academic_session_id: input.academicSessionId,
      payment_method: input.paymentMethod,
      method_label: input.methodLabel?.trim() || input.paymentMethod,
      amount: cleanAmount,
      payment_date: input.paymentDate,
      reference_number: input.referenceNumber.trim(),
      cheque_number: input.chequeNumber?.trim() || '',
      bank_name: input.bankName?.trim() || '',
      cheque_status:
        input.paymentMethod === 'Cheque' ? input.chequeStatus || 'Pending Clearance' : 'N/A',
      component_allocations: allocations,
      recorded_by: input.recordedBy,
      recorded_by_role: input.recordedByRole,
      recorded_at: now,
      notes: input.notes.trim(),
    };

    await schoolRepository.syncTableUpsert(
      'offline_payments',
      offlinePayment as unknown as Record<string, unknown>
    );

    const studentName = data.students.find((s) => s.id === input.studentId)?.full_name || 'Student';

    if (isPendingCheque) {
      setData((prev) => ({
        ...prev,
        offlinePayments: [offlinePayment, ...prev.offlinePayments],
      }));
      appendAccountingAudit(
        input.actorEmail,
        input.recordedByRole,
        'RECORD_PENDING_CHEQUE',
        'offline_payments',
        offlinePayment.id,
        'None',
        `Cheque #${offlinePayment.cheque_number} Pending Clearance · ₹${cleanAmount}`,
        `Cheque recorded for ${studentName}; fee balance & receipt held pending clearance.`
      );
      return { offlinePayment, receipt: null };
    }

    const previousBalance = roundCurrency(
      sessionAssignments.reduce((sum, a) => sum + getAssignmentRemaining(a), 0)
    );
    const allocMap = new Map(allocations.map((a) => [a.assignment_id, a.allocated_amount]));
    const updatedAssignments = data.studentFeeAssignments.map((a) => {
      const add = allocMap.get(a.id);
      if (!add) return a;
      const next: StudentFeeAssignment = {
        ...a,
        amount_paid: roundCurrency(a.amount_paid + add),
      };
      next.status = computeAssignmentStatus(next);
      return next;
    });
    const remainingBalance = roundCurrency(
      updatedAssignments
        .filter(
          (a) =>
            a.student_id === input.studentId && a.academic_session_id === input.academicSessionId
        )
        .reduce((sum, a) => sum + getAssignmentRemaining(a), 0)
    );

    const receipt: FeeReceipt = {
      id: `rcp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      receipt_number: makeReceiptNumber(),
      student_id: input.studentId,
      academic_session_id: input.academicSessionId,
      payment_source: 'Offline Payment',
      source_id: offlinePayment.id,
      payment_method: offlinePayment.method_label,
      transaction_ref:
        offlinePayment.reference_number ||
        (offlinePayment.cheque_number ? `CHQ-${offlinePayment.cheque_number}` : offlinePayment.id),
      payment_date: offlinePayment.payment_date,
      component_breakdown: allocations,
      total_paid: cleanAmount,
      previous_balance: previousBalance,
      remaining_balance: remainingBalance,
      verified_by: input.recordedBy,
      status: 'Issued',
      cancellation_reason: '',
      cancelled_by: '',
      cancelled_at: '',
      created_at: now,
    };

    for (const a of updatedAssignments.filter((x) => allocMap.has(x.id))) {
      await schoolRepository.syncTableUpsert(
        'student_fee_assignments',
        a as unknown as Record<string, unknown>
      );
    }
    await schoolRepository.syncTableUpsert('fee_receipts', receipt as unknown as Record<string, unknown>);

    setData((prev) => ({
      ...prev,
      offlinePayments: [offlinePayment, ...prev.offlinePayments],
      studentFeeAssignments: updatedAssignments,
      feeReceipts: [receipt, ...prev.feeReceipts],
    }));

    appendAccountingAudit(
      input.actorEmail,
      input.recordedByRole,
      'RECORD_OFFLINE_PAYMENT',
      'offline_payments',
      offlinePayment.id,
      'None',
      `${offlinePayment.method_label} · ₹${cleanAmount} · Receipt ${receipt.receipt_number}`,
      `Recorded offline payment for ${studentName}.`
    );

    await pushNotification({
      id: `not-off-${Date.now()}`,
      target_role: 'parent',
      target_user_id: null,
      category: 'Fees',
      title: `Fee Receipt Issued (${receipt.receipt_number})`,
      body: `${offlinePayment.method_label} payment of ₹${cleanAmount.toLocaleString('en-IN')} recorded for ${studentName}.`,
      link: '/portal/parent',
      is_read: false,
      created_at: now,
    });

    return { offlinePayment, receipt };
  };

  const updateChequeStatus = async (
    offlinePaymentId: string,
    nextStatus: 'Cleared' | 'Bounced',
    notes: string,
    actorName: string,
    actorEmail: string,
    actorRole: UserRole
  ): Promise<FeeReceipt | null> => {
    assertFinanceOperator(actorRole);
    const existing = data.offlinePayments.find((o) => o.id === offlinePaymentId);
    if (!existing) throw new Error('Cheque record not found.');
    if (existing.payment_method !== 'Cheque') throw new Error('Selected payment is not a cheque.');
    if (existing.cheque_status !== 'Pending Clearance') {
      throw new Error(`Cheque is already "${existing.cheque_status}".`);
    }

    const updatedCheque: OfflinePayment = {
      ...existing,
      cheque_status: nextStatus,
      notes: notes ? `${existing.notes ? existing.notes + ' · ' : ''}${notes}` : existing.notes,
    };

    const studentName = data.students.find((s) => s.id === existing.student_id)?.full_name || 'Student';
    const now = new Date().toISOString();

    if (nextStatus === 'Bounced') {
      await schoolRepository.syncTableUpsert(
        'offline_payments',
        updatedCheque as unknown as Record<string, unknown>
      );
      setData((prev) => ({
        ...prev,
        offlinePayments: upsertById(prev.offlinePayments, updatedCheque),
      }));
      appendAccountingAudit(
        actorEmail,
        actorRole,
        'CHEQUE_BOUNCED',
        'offline_payments',
        existing.id,
        'Pending Clearance',
        'Bounced (No Ledger Credit)',
        `Cheque #${existing.cheque_number} for ${studentName} bounced: ${notes || 'Returned unpaid'}.`
      );
      await pushNotification({
        id: `not-chq-bnc-${Date.now()}`,
        target_role: 'parent',
        target_user_id: null,
        category: 'Fees',
        title: `Cheque Returned / Bounced (${studentName})`,
        body: `Cheque #${existing.cheque_number} for ₹${existing.amount.toLocaleString('en-IN')} was returned unpaid. Please contact Accounts Office.`,
        link: '/portal/parent',
        is_read: false,
        created_at: now,
      });
      return null;
    }

    // Cleared -> allocate & settle balances + issue receipt
    const sessionAssignments = data.studentFeeAssignments.filter(
      (a) =>
        a.student_id === existing.student_id && a.academic_session_id === existing.academic_session_id
    );
    const previousBalance = roundCurrency(
      sessionAssignments.reduce((sum, a) => sum + getAssignmentRemaining(a), 0)
    );
    const { allocations } = allocatePaymentAcrossComponents(
      sessionAssignments,
      existing.amount,
      existing.component_allocations
    );
    const allocMap = new Map(allocations.map((a) => [a.assignment_id, a.allocated_amount]));

    const updatedAssignments = data.studentFeeAssignments.map((a) => {
      const add = allocMap.get(a.id);
      if (!add) return a;
      const next: StudentFeeAssignment = {
        ...a,
        amount_paid: roundCurrency(a.amount_paid + add),
      };
      next.status = computeAssignmentStatus(next);
      return next;
    });

    const remainingBalance = roundCurrency(
      updatedAssignments
        .filter(
          (a) =>
            a.student_id === existing.student_id &&
            a.academic_session_id === existing.academic_session_id
        )
        .reduce((sum, a) => sum + getAssignmentRemaining(a), 0)
    );

    const receipt: FeeReceipt = {
      id: `rcp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      receipt_number: makeReceiptNumber(),
      student_id: existing.student_id,
      academic_session_id: existing.academic_session_id,
      payment_source: 'Offline Payment',
      source_id: existing.id,
      payment_method: 'Cheque (Cleared)',
      transaction_ref: `CHQ-${existing.cheque_number || existing.reference_number}`,
      payment_date: now.slice(0, 10),
      component_breakdown: allocations,
      total_paid: existing.amount,
      previous_balance: previousBalance,
      remaining_balance: remainingBalance,
      verified_by: actorName,
      status: 'Issued',
      cancellation_reason: '',
      cancelled_by: '',
      cancelled_at: '',
      created_at: now,
    };

    updatedCheque.component_allocations = allocations;
    await schoolRepository.syncTableUpsert(
      'offline_payments',
      updatedCheque as unknown as Record<string, unknown>
    );
    for (const a of updatedAssignments.filter((x) => allocMap.has(x.id))) {
      await schoolRepository.syncTableUpsert(
        'student_fee_assignments',
        a as unknown as Record<string, unknown>
      );
    }
    await schoolRepository.syncTableUpsert('fee_receipts', receipt as unknown as Record<string, unknown>);

    setData((prev) => ({
      ...prev,
      offlinePayments: upsertById(prev.offlinePayments, updatedCheque),
      studentFeeAssignments: updatedAssignments,
      feeReceipts: [receipt, ...prev.feeReceipts],
    }));

    appendAccountingAudit(
      actorEmail,
      actorRole,
      'CHEQUE_CLEARED',
      'offline_payments',
      existing.id,
      'Pending Clearance',
      `Cleared · Receipt ${receipt.receipt_number}`,
      `Cheque #${existing.cheque_number} cleared for ${studentName} (₹${existing.amount}).`
    );

    await pushNotification({
      id: `not-chq-clr-${Date.now()}`,
      target_role: 'parent',
      target_user_id: null,
      category: 'Fees',
      title: `Cheque Cleared · Receipt ${receipt.receipt_number}`,
      body: `Cheque #${existing.cheque_number} (₹${existing.amount.toLocaleString('en-IN')}) cleared for ${studentName}.`,
      link: '/portal/parent',
      is_read: false,
      created_at: now,
    });

    return receipt;
  };

  const cancelFeeReceipt = async (
    receiptId: string,
    reason: string,
    actorName: string,
    actorEmail: string,
    actorRole: UserRole
  ) => {
    assertFinanceOperator(actorRole);
    if (!reason.trim()) throw new Error('Receipt cancellation requires a clear audit reason.');
    const receipt = data.feeReceipts.find((r) => r.id === receiptId);
    if (!receipt) throw new Error('Receipt not found.');
    if (receipt.status === 'Cancelled') throw new Error('Receipt is already cancelled.');

    const now = new Date().toISOString();
    const cancelled: FeeReceipt = {
      ...receipt,
      status: 'Cancelled',
      cancellation_reason: reason.trim(),
      cancelled_by: actorName,
      cancelled_at: now,
    };

    const reverseMap = new Map(
      receipt.component_breakdown.map((b) => [b.assignment_id, b.allocated_amount])
    );

    const updatedAssignments = data.studentFeeAssignments.map((a) => {
      const rev = reverseMap.get(a.id);
      if (!rev) return a;
      const nextPaid = roundCurrency(Math.max(0, a.amount_paid - rev));
      const next: StudentFeeAssignment = {
        ...a,
        amount_paid: nextPaid,
      };
      next.status = computeAssignmentStatus(next);
      return next;
    });

    await schoolRepository.syncTableUpsert('fee_receipts', cancelled as unknown as Record<string, unknown>);
    for (const a of updatedAssignments.filter((x) => reverseMap.has(x.id))) {
      await schoolRepository.syncTableUpsert(
        'student_fee_assignments',
        a as unknown as Record<string, unknown>
      );
    }

    setData((prev) => ({
      ...prev,
      feeReceipts: upsertById(prev.feeReceipts, cancelled),
      studentFeeAssignments: updatedAssignments,
    }));

    appendAccountingAudit(
      actorEmail,
      actorRole,
      'CANCEL_RECEIPT',
      'fee_receipts',
      receipt.id,
      `Issued (${receipt.receipt_number} · ₹${receipt.total_paid})`,
      `Cancelled (${reason.trim()})`,
      `Cancelled receipt ${receipt.receipt_number} and reversed ₹${receipt.total_paid} from student component balances.`
    );
  };

  const upsertReconciliationRecord = async (
    rec: ReconciliationRecord,
    actorEmail: string,
    actorRole: UserRole
  ) => {
    assertFinanceOperator(actorRole);
    await schoolRepository.syncTableUpsert(
      'reconciliation_records',
      rec as unknown as Record<string, unknown>
    );
    setData((prev) => ({
      ...prev,
      reconciliationRecords: upsertById(prev.reconciliationRecords, rec, true),
    }));
    appendAccountingAudit(
      actorEmail,
      actorRole,
      'RECONCILIATION_UPDATE',
      'reconciliation_records',
      rec.id,
      'Pending',
      `${rec.status} (${rec.transaction_ref})`,
      `Reconciliation marked ${rec.status} against bank ref "${rec.bank_statement_ref || 'N/A'}".`
    );
  };

  const importBankStatementReconciliation = async (
    rows: Array<{ bankRef: string; amount: number; date: string }>,
    actorName: string,
    actorEmail: string,
    actorRole: UserRole
  ): Promise<{ matched: number; unmatched: number; duplicates: number }> => {
    assertFinanceOperator(actorRole);
    const now = new Date().toISOString();
    let matched = 0;
    let unmatched = 0;
    let duplicates = 0;

    const seenBankRefs = new Set<string>();
    const newRecords: ReconciliationRecord[] = [];

    for (const row of rows) {
      const cleanRef = row.bankRef.trim();
      const lowerRef = cleanRef.toLowerCase();
      if (!cleanRef) continue;

      const isDup = seenBankRefs.has(lowerRef);
      seenBankRefs.add(lowerRef);

      const matchedReceipt = data.feeReceipts.find(
        (r) =>
          r.status === 'Issued' &&
          r.transaction_ref.trim().toLowerCase() === lowerRef &&
          Math.abs(r.total_paid - row.amount) < 0.01
      );

      let status: ReconciliationRecord['status'] = 'Unmatched';
      if (isDup) {
        status = 'Duplicate Flagged';
        duplicates += 1;
      } else if (matchedReceipt) {
        status = 'Matched';
        matched += 1;
      } else {
        const refMatchDiffAmount = data.feeReceipts.find(
          (r) => r.status === 'Issued' && r.transaction_ref.trim().toLowerCase() === lowerRef
        );
        status = refMatchDiffAmount ? 'Needs Investigation' : 'Unmatched';
        unmatched += 1;
      }

      const rec: ReconciliationRecord = {
        id: `rec-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        payment_source:
          matchedReceipt?.payment_source || 'UPI Submission',
        source_id: matchedReceipt?.source_id || '',
        transaction_ref: matchedReceipt?.transaction_ref || cleanRef,
        bank_statement_ref: cleanRef,
        amount: roundCurrency(row.amount),
        transaction_date: row.date || now.slice(0, 10),
        status,
        reconciled_by: actorName,
        reconciled_at: now,
        notes: matchedReceipt
          ? `Matched to Receipt ${matchedReceipt.receipt_number}`
          : isDup
          ? 'Duplicate reference detected in uploaded statement.'
          : 'No matching issued receipt found for reference & amount.',
      };
      newRecords.push(rec);
      await schoolRepository.syncTableUpsert(
        'reconciliation_records',
        rec as unknown as Record<string, unknown>
      );
    }

    setData((prev) => ({
      ...prev,
      reconciliationRecords: [...newRecords, ...prev.reconciliationRecords],
    }));

    appendAccountingAudit(
      actorEmail,
      actorRole,
      'IMPORT_STATEMENT_RECONCILIATION',
      'reconciliation_records',
      'batch',
      'None',
      `Matched: ${matched}, Unmatched: ${unmatched}, Duplicates: ${duplicates}`,
      `Processed ${newRecords.length} bank/UPI statement rows.`
    );

    return { matched, unmatched, duplicates };
  };

  const createRefundRequest = async (
    req: Omit<RefundRequest, 'id' | 'created_at' | 'status' | 'approved_by'>,
    actorEmail: string,
    actorRole: UserRole
  ): Promise<RefundRequest> => {
    assertFinanceOperator(actorRole);
    const cleanAmount = roundCurrency(req.amount);
    if (cleanAmount <= 0) throw new Error('Refund amount must be greater than ₹0.');
    if (!req.reason.trim()) throw new Error('Refund reason is required.');

    const studentPaid = roundCurrency(
      data.studentFeeAssignments
        .filter(
          (a) =>
            a.student_id === req.student_id && a.academic_session_id === req.academic_session_id
        )
        .reduce((sum, a) => sum + a.amount_paid, 0)
    );
    if (cleanAmount > studentPaid) {
      throw new Error(
        `Refund amount (₹${cleanAmount.toLocaleString('en-IN')}) cannot exceed total fees paid by the student (₹${studentPaid.toLocaleString('en-IN')}).`
      );
    }

    const row: RefundRequest = {
      ...req,
      id: `ref-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      amount: cleanAmount,
      status: 'Requested',
      approved_by: '',
      created_at: new Date().toISOString(),
    };

    await schoolRepository.syncTableUpsert('refund_requests', row as unknown as Record<string, unknown>);
    setData((prev) => ({
      ...prev,
      refundRequests: [row, ...prev.refundRequests],
    }));

    appendAccountingAudit(
      actorEmail,
      actorRole,
      'CREATE_REFUND_REQUEST',
      'refund_requests',
      row.id,
      'None',
      `Requested ₹${cleanAmount} (${row.refund_method})`,
      `Created refund request: ${row.reason}`
    );

    return row;
  };

  const processRefundRequest = async (
    refundId: string,
    action: 'Approved' | 'Rejected' | 'Processed',
    referenceNumber: string,
    actorName: string,
    actorEmail: string,
    actorRole: UserRole
  ) => {
    assertFinanceOperator(actorRole);
    const existing = data.refundRequests.find((r) => r.id === refundId);
    if (!existing) throw new Error('Refund request not found.');
    if (existing.status === 'Processed' || existing.status === 'Rejected') {
      throw new Error(`Refund request is already "${existing.status}".`);
    }

    const updated: RefundRequest = {
      ...existing,
      status: action,
      approved_by: actorName,
      reference_number: referenceNumber.trim() || existing.reference_number,
    };

    let updatedAssignments = data.studentFeeAssignments;

    if (action === 'Processed') {
      let rem = roundCurrency(existing.amount);
      const studentAssignments = data.studentFeeAssignments
        .filter(
          (a) =>
            a.student_id === existing.student_id &&
            a.academic_session_id === existing.academic_session_id &&
            a.amount_paid > 0
        )
        .sort((a, b) => b.due_date.localeCompare(a.due_date));

      const deductMap = new Map<string, number>();
      for (const a of studentAssignments) {
        if (rem <= 0) break;
        const take = roundCurrency(Math.min(a.amount_paid, rem));
        if (take > 0) {
          deductMap.set(a.id, take);
          rem = roundCurrency(rem - take);
        }
      }

      updatedAssignments = data.studentFeeAssignments.map((a) => {
        const deduct = deductMap.get(a.id);
        if (!deduct) return a;
        const next: StudentFeeAssignment = {
          ...a,
          amount_paid: roundCurrency(Math.max(0, a.amount_paid - deduct)),
        };
        next.status = computeAssignmentStatus(next);
        return next;
      });

      for (const a of updatedAssignments.filter((x) => deductMap.has(x.id))) {
        await schoolRepository.syncTableUpsert(
          'student_fee_assignments',
          a as unknown as Record<string, unknown>
        );
      }
    }

    await schoolRepository.syncTableUpsert('refund_requests', updated as unknown as Record<string, unknown>);
    setData((prev) => ({
      ...prev,
      refundRequests: upsertById(prev.refundRequests, updated),
      studentFeeAssignments: updatedAssignments,
    }));

    appendAccountingAudit(
      actorEmail,
      actorRole,
      `REFUND_${action.toUpperCase()}`,
      'refund_requests',
      updated.id,
      existing.status,
      `${action} · ₹${updated.amount}`,
      `Refund ${action.toLowerCase()} by ${actorName}. Ref: ${updated.reference_number || 'N/A'}`
    );
  };

  const carryForwardAcademicSession = async (params: {
    fromSessionId: string;
    toSessionId: string;
    newDueDate: string;
    studentIds?: string[];
    actorEmail: string;
    actorRole: UserRole;
  }): Promise<number> => {
    assertFinanceOperator(params.actorRole);
    if (params.fromSessionId === params.toSessionId) {
      throw new Error('Source and target academic sessions must be different.');
    }

    const fromSession = data.academicSessions.find((s) => s.id === params.fromSessionId);
    const toSession = data.academicSessions.find((s) => s.id === params.toSessionId);
    if (!fromSession || !toSession) throw new Error('Invalid academic session selected.');

    // Group unpaid dues per student+component in fromSession without mutating fromSession rows
    const unpaid = data.studentFeeAssignments.filter(
      (a) =>
        a.academic_session_id === params.fromSessionId &&
        getAssignmentRemaining(a) > 0 &&
        (!params.studentIds || params.studentIds.includes(a.student_id))
    );

    const carriedEntries: StudentFeeAssignment[] = [];
    const now = new Date().toISOString();

    for (const a of unpaid) {
      const remaining = getAssignmentRemaining(a);
      const alreadyCarried = data.studentFeeAssignments.some(
        (existing) =>
          existing.student_id === a.student_id &&
          existing.academic_session_id === params.toSessionId &&
          existing.carried_from_session_id === params.fromSessionId &&
          existing.fee_category_id === a.fee_category_id &&
          existing.installment_label.includes(a.installment_label)
      );
      if (alreadyCarried) continue;

      const carried: StudentFeeAssignment = {
        id: `sfa-cf-${a.student_id}-${a.fee_category_id}-${Date.now()}-${Math.random()
          .toString(36)
          .slice(2, 6)}`,
        student_id: a.student_id,
        academic_session_id: params.toSessionId,
        fee_structure_id: a.fee_structure_id,
        fee_category_id: a.fee_category_id,
        component_name: a.component_name,
        installment_label: `Arrears (${fromSession.name} · ${a.installment_label})`,
        base_amount: remaining,
        discount_amount: 0,
        late_fee_amount: 0,
        amount_paid: 0,
        due_date: params.newDueDate,
        status: 'Carried Forward',
        is_carried_forward: true,
        carried_from_session_id: params.fromSessionId,
        created_at: now,
      };
      carriedEntries.push(carried);
      await schoolRepository.syncTableUpsert(
        'student_fee_assignments',
        carried as unknown as Record<string, unknown>
      );
    }

    setData((prev) => ({
      ...prev,
      studentFeeAssignments: [...carriedEntries, ...prev.studentFeeAssignments],
    }));

    appendAccountingAudit(
      params.actorEmail,
      params.actorRole,
      'CARRY_FORWARD_DUES',
      'academic_sessions',
      params.toSessionId,
      `${fromSession.name} (${unpaid.length} unpaid entries)`,
      `${toSession.name} (${carriedEntries.length} carried forward)`,
      `Carried forward unpaid balances from ${fromSession.name} to ${toSession.name} while preserving closed session history.`
    );

    return carriedEntries.length;
  };

  const handleStudentWithdrawalOrTransfer = async (params: {
    studentId: string;
    settleOption: 'Keep Dues' | 'Waive Remaining';
    reason: string;
    actorName: string;
    actorEmail: string;
    actorRole: UserRole;
  }) => {
    assertFinanceOperator(params.actorRole);
    const student = data.students.find((s) => s.id === params.studentId);
    if (!student) throw new Error('Student not found.');

    const updatedStudent: StudentRecord = { ...student, is_active: false };
    let updatedAssignments = data.studentFeeAssignments;

    if (params.settleOption === 'Waive Remaining') {
      updatedAssignments = data.studentFeeAssignments.map((a) => {
        if (a.student_id !== params.studentId) return a;
        const rem = getAssignmentRemaining(a);
        if (rem <= 0) return a;
        const next: StudentFeeAssignment = {
          ...a,
          discount_amount: roundCurrency(a.discount_amount + rem),
        };
        next.status = computeAssignmentStatus(next);
        return next;
      });
      for (const a of updatedAssignments.filter((x) => x.student_id === params.studentId)) {
        await schoolRepository.syncTableUpsert(
          'student_fee_assignments',
          a as unknown as Record<string, unknown>
        );
      }
    }

    await schoolRepository.syncTableUpsert(
      'students',
      updatedStudent as unknown as Record<string, unknown>
    );

    setData((prev) => ({
      ...prev,
      students: upsertById(prev.students, updatedStudent),
      studentFeeAssignments: updatedAssignments,
    }));

    appendAccountingAudit(
      params.actorEmail,
      params.actorRole,
      'STUDENT_TRANSFER_WITHDRAWAL',
      'students',
      student.id,
      'Active',
      `Inactive (${params.settleOption})`,
      `${student.full_name} marked withdrawn/transferred by ${params.actorName}: ${params.reason}`
    );
  };

  const sendFeeReminder = async (params: {
    studentId: string;
    assignmentId?: string | null;
    reminderType: FeeReminder['reminder_type'];
    channel: FeeReminder['channel'];
    message: string;
    actorEmail: string;
    actorRole: UserRole;
  }): Promise<FeeReminder> => {
    assertFinanceOperator(params.actorRole);
    const now = new Date().toISOString();
    const isExternalUnconfigured =
      (params.channel === 'SMS' && !data.messagingGateway.smsProviderConfigured) ||
      (params.channel === 'WhatsApp' && !data.messagingGateway.whatsappProviderConfigured);

    const reminder: FeeReminder = {
      id: `rem-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      student_id: params.studentId,
      assignment_id: params.assignmentId ?? null,
      reminder_type: params.reminderType,
      channel: params.channel,
      delivery_status: isExternalUnconfigured ? 'Queued (No Provider Configured)' : 'Delivered',
      message: params.message.trim(),
      created_at: now,
    };

    await schoolRepository.syncTableUpsert('fee_reminders', reminder as unknown as Record<string, unknown>);
    setData((prev) => ({
      ...prev,
      feeReminders: [reminder, ...prev.feeReminders],
    }));

    const studentName = data.students.find((s) => s.id === params.studentId)?.full_name || 'Student';
    await pushNotification({
      id: `not-rem-${Date.now()}`,
      target_role: 'parent',
      target_user_id: null,
      category: 'Fees',
      title: `Fee Reminder (${params.reminderType}) — ${studentName}`,
      body: params.message.trim(),
      link: '/portal/parent',
      is_read: false,
      created_at: now,
    });

    appendAccountingAudit(
      params.actorEmail,
      params.actorRole,
      'SEND_FEE_REMINDER',
      'fee_reminders',
      reminder.id,
      'None',
      `${params.channel} (${reminder.delivery_status})`,
      `Sent ${params.reminderType} fee reminder for ${studentName}.`
    );

    return reminder;
  };

  // ==================== DEMO RESET & PRINCIPAL PERMISSIONS ====================

  const resetDemoWorkspace = async (actorEmail: string, actorRole: UserRole) => {
    if (isSupabaseConfigured) {
      throw new Error('Demo Reset is disabled in Production Mode.');
    }
    if (actorRole !== 'admin' && actorRole !== 'super_admin') {
      throw new Error('Only Admin or Super Admin can reset demo workspace data.');
    }
    const fresh = await schoolRepository.resetDemoWorkspace();
    setData(fresh);
    recordAudit(
      actorEmail,
      actorRole,
      'RESET_DEMO_DATA',
      'demo_workspace',
      'Restored clean verified synthetic demo dataset.'
    );
  };

  const applyMergedSnapshot = async (
    nextSnapshot: SchoolDatabaseSnapshot,
    actorEmail: string,
    actorRole: UserRole,
    auditAction: string,
    auditDetails: string
  ) => {
    if (actorRole !== 'admin' && actorRole !== 'super_admin') {
      throw new Error('Only Admin or Super Admin can run merge restore or post-import cleanup.');
    }
    if (isSupabaseConfigured) {
      throw new Error(
        'Production Merge Restore requires running the verified server-side import worker so PostgreSQL transactions remain atomic. Download the validated preview report and run via Supabase SQL/Edge import.'
      );
    }
    await schoolRepository.persistDemoFullSnapshot(nextSnapshot);
    setData(nextSnapshot);
    recordAudit(actorEmail, actorRole, auditAction, 'backup_restore', auditDetails);
  };

  const updatePrincipalPermissions = async (
    perms: PrincipalPermissions,
    actorEmail: string,
    actorRole: UserRole
  ) => {
    if (actorRole !== 'admin' && actorRole !== 'super_admin') {
      throw new Error('Only Admin or Super Admin can modify Principal permissions.');
    }
    setData((prev) => ({ ...prev, principalPermissions: perms }));
    await schoolRepository.syncTableUpsert('principal_permissions', {
      id: 'default',
      ...perms,
      updated_at: new Date().toISOString(),
    });
    recordAudit(
      actorEmail,
      actorRole,
      'UPDATE_PRINCIPAL_PERMISSIONS',
      'principal_permissions',
      'Updated Principal oversight & approval permissions.'
    );
  };

  // ==================== ADMISSIONS WORKFLOW ====================

  const upsertAdmissionApplication = async (
    app: AdmissionApplication,
    actorEmail = 'admissions@royalinternationalschooldelhi.in',
    actorRole: UserRole = 'admin'
  ) => {
    const nextApp = { ...app, updated_at: new Date().toISOString() };
    setData((prev) => ({
      ...prev,
      admissionApplications: upsertById(prev.admissionApplications, nextApp, true),
    }));
    await schoolRepository.syncTableUpsert(
      'admission_applications',
      nextApp as unknown as Record<string, unknown>
    );
    recordAudit(
      actorEmail,
      actorRole,
      'UPSERT_ADMISSION_APPLICATION',
      'admission_applications',
      `Updated ${nextApp.application_number} (${nextApp.student_name}) -> ${nextApp.status}.`
    );
  };

  const approveAdmissionAndRegisterStudent = async (params: {
    applicationId: string;
    classId: string;
    sectionId: string;
    rollNumber: string;
    actorEmail: string;
    actorRole: UserRole;
  }): Promise<{ student: StudentRecord; parent: ParentRecord }> => {
    const app = data.admissionApplications.find((a) => a.id === params.applicationId);
    if (!app) throw new Error('Admission application not found.');
    if (app.registered_student_id) {
      throw new Error('Student has already been registered from this application.');
    }

    const now = new Date().toISOString();
    const stuCount = data.students.length + 101;
    const admNumber = `RIS-2026-${String(stuCount).padStart(3, '0')}`;
    const studentId = `stu-${Date.now()}`;
    const parentId = `par-${Date.now()}`;

    const student: StudentRecord = {
      id: studentId,
      user_id: null,
      admission_number: admNumber,
      full_name: app.student_name,
      date_of_birth: app.date_of_birth,
      gender: app.gender || 'Not Specified',
      class_id: params.classId,
      section_id: params.sectionId,
      roll_number: params.rollNumber.trim() || String(stuCount).slice(-2),
      guardian_name: app.parent_name,
      phone: app.phone,
      email: app.email,
      address: app.address || 'New Delhi',
      blood_group: 'O+',
      photo_url: '',
      documents: [],
      is_active: true,
      is_sample: !isSupabaseConfigured,
      created_at: now.slice(0, 10),
    };

    const existingParent = data.parents.find(
      (p) =>
        p.email.toLowerCase() === app.email.trim().toLowerCase() || p.phone === app.phone.trim()
    );
    const parent: ParentRecord = existingParent || {
      id: parentId,
      user_id: null,
      full_name: app.parent_name,
      email: app.email,
      phone: app.phone,
      occupation: 'Parent / Guardian',
      address: app.address || 'New Delhi',
      can_message_teachers: true,
      is_active: true,
      is_sample: !isSupabaseConfigured,
    };

    const link: StudentParentLink = {
      id: `sp-${Date.now()}`,
      student_id: student.id,
      parent_id: parent.id,
      relationship: 'Guardian',
    };

    const approvedApp: AdmissionApplication = {
      ...app,
      status: 'Approved',
      target_class_id: params.classId,
      registered_student_id: student.id,
      updated_at: now,
    };

    await Promise.all([
      schoolRepository.syncTableUpsert('students', student as unknown as Record<string, unknown>),
      existingParent
        ? Promise.resolve()
        : schoolRepository.syncTableUpsert('parents', parent as unknown as Record<string, unknown>),
      schoolRepository.syncTableUpsert('student_parents', link as unknown as Record<string, unknown>),
      schoolRepository.syncTableUpsert(
        'admission_applications',
        approvedApp as unknown as Record<string, unknown>
      ),
    ]);

    setData((prev) => ({
      ...prev,
      students: [student, ...prev.students],
      parents: existingParent ? prev.parents : [parent, ...prev.parents],
      studentParents: [link, ...prev.studentParents],
      admissionApplications: upsertById(prev.admissionApplications, approvedApp),
    }));

    await pushNotification({
      id: `not-adm-${Date.now()}`,
      target_role: 'admin',
      target_user_id: null,
      category: 'Notice',
      title: `Admission Approved: ${student.full_name}`,
      body: `Application ${app.application_number} converted to Student ID ${admNumber}.`,
      link: '/portal/admin',
      is_read: false,
      created_at: now,
    });

    recordAudit(
      params.actorEmail,
      params.actorRole,
      'APPROVE_ADMISSION_AND_REGISTER',
      'admission_applications',
      `Approved ${app.application_number} and created student ${admNumber}.`
    );

    return { student, parent };
  };

  // ==================== HR & EMPLOYEE WORKFLOW ====================

  const upsertDepartment = async (dept: Department) => {
    setData((prev) => ({ ...prev, departments: upsertById(prev.departments, dept) }));
    await schoolRepository.syncTableUpsert('departments', dept as unknown as Record<string, unknown>);
  };

  const upsertEmployee = async (emp: EmployeeRecord) => {
    setData((prev) => ({ ...prev, employees: upsertById(prev.employees, emp, true) }));
    await schoolRepository.syncTableUpsert('employees', emp as unknown as Record<string, unknown>);
  };

  const saveEmployeeAttendanceBatch = async (records: EmployeeAttendanceRecord[]) => {
    setData((prev) => {
      let next = [...prev.employeeAttendance];
      for (const rec of records) {
        const idx = next.findIndex(
          (e) => e.employee_id === rec.employee_id && e.date === rec.date
        );
        if (idx >= 0) next[idx] = rec;
        else next = [rec, ...next];
      }
      return { ...prev, employeeAttendance: next };
    });
    for (const rec of records) {
      await schoolRepository.syncTableUpsert(
        'employee_attendance',
        rec as unknown as Record<string, unknown>
      );
    }
  };

  const submitLeaveApplication = async (
    input: Omit<LeaveApplication, 'id' | 'status' | 'reviewed_by' | 'reviewer_notes' | 'created_at'>
  ): Promise<LeaveApplication> => {
    const leave: LeaveApplication = {
      ...input,
      id: `leave-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      status: 'Pending',
      reviewed_by: '',
      reviewer_notes: '',
      created_at: new Date().toISOString(),
    };
    setData((prev) => ({ ...prev, leaveApplications: [leave, ...prev.leaveApplications] }));
    await schoolRepository.syncTableUpsert(
      'leave_applications',
      leave as unknown as Record<string, unknown>
    );
    await pushNotification({
      id: `not-lv-${Date.now()}`,
      target_role: 'principal',
      target_user_id: null,
      category: 'HR & Leave',
      title: `Leave Request: ${leave.applicant_name}`,
      body: `${leave.leave_type} leave (${leave.days_count} day(s)) from ${leave.start_date} to ${leave.end_date}.`,
      link: '/portal/principal',
      is_read: false,
      created_at: new Date().toISOString(),
    });
    return leave;
  };

  const reviewLeaveApplication = async (params: {
    leaveId: string;
    status: 'Approved' | 'Rejected';
    reviewerNotes: string;
    reviewerName: string;
    actorEmail: string;
    actorRole: UserRole;
  }) => {
    const target = data.leaveApplications.find((l) => l.id === params.leaveId);
    if (!target) throw new Error('Leave application not found.');
    if (target.status !== 'Pending') {
      throw new Error('This leave request has already been reviewed.');
    }

    const updatedLeave: LeaveApplication = {
      ...target,
      status: params.status,
      reviewed_by: params.reviewerName,
      reviewer_notes: params.reviewerNotes.trim(),
    };

    let updatedEmployees = data.employees;
    if (params.status === 'Approved' && target.leave_type !== 'Unpaid') {
      const matchedEmp = data.employees.find((e) => e.id === target.applicant_id);
      if (matchedEmp) {
        const nextEmp: EmployeeRecord = { ...matchedEmp };
        if (target.leave_type === 'Casual') {
          nextEmp.leave_balance_casual = Math.max(0, nextEmp.leave_balance_casual - target.days_count);
        } else if (target.leave_type === 'Sick') {
          nextEmp.leave_balance_sick = Math.max(0, nextEmp.leave_balance_sick - target.days_count);
        } else if (target.leave_type === 'Earned') {
          nextEmp.leave_balance_earned = Math.max(0, nextEmp.leave_balance_earned - target.days_count);
        }
        updatedEmployees = upsertById(data.employees, nextEmp);
        await schoolRepository.syncTableUpsert(
          'employees',
          nextEmp as unknown as Record<string, unknown>
        );
      }
    }

    await schoolRepository.syncTableUpsert(
      'leave_applications',
      updatedLeave as unknown as Record<string, unknown>
    );

    setData((prev) => ({
      ...prev,
      leaveApplications: upsertById(prev.leaveApplications, updatedLeave),
      employees: updatedEmployees,
    }));

    await pushNotification({
      id: `not-lv-res-${Date.now()}`,
      target_role: target.applicant_role,
      target_user_id: null,
      category: 'HR & Leave',
      title: `Leave ${params.status}: ${target.leave_type}`,
      body: `Reviewed by ${params.reviewerName}. ${params.reviewerNotes || ''}`.trim(),
      link: target.applicant_role === 'teacher' ? '/portal/teacher' : '/portal/employee',
      is_read: false,
      created_at: new Date().toISOString(),
    });

    recordAudit(
      params.actorEmail,
      params.actorRole,
      `LEAVE_${params.status.toUpperCase()}`,
      'leave_applications',
      `${target.applicant_name} (${target.days_count}d ${target.leave_type}) -> ${params.status}`
    );
  };

  const upsertEmployeeTask = async (task: EmployeeTask) => {
    setData((prev) => ({ ...prev, employeeTasks: upsertById(prev.employeeTasks, task, true) }));
    await schoolRepository.syncTableUpsert(
      'employee_tasks',
      task as unknown as Record<string, unknown>
    );
  };

  const updateEmployeeTaskStatus = async (
    taskId: string,
    status: EmployeeTask['status'],
    completionNotes: string,
    attachmentName?: string
  ) => {
    const existing = data.employeeTasks.find((t) => t.id === taskId);
    if (!existing) throw new Error('Task not found.');
    const nextTask: EmployeeTask = {
      ...existing,
      status,
      completion_notes: completionNotes.trim(),
      attachment_name: attachmentName ?? existing.attachment_name,
      completed_at: status === 'Completed' ? new Date().toISOString() : '',
    };
    setData((prev) => ({ ...prev, employeeTasks: upsertById(prev.employeeTasks, nextTask) }));
    await schoolRepository.syncTableUpsert(
      'employee_tasks',
      nextTask as unknown as Record<string, unknown>
    );
  };

  // ==================== RFID HARDWARE & ATTENDANCE WORKFLOW ====================

  const upsertRfidDevice = async (
    device: RfidDevice,
    actorEmail: string,
    actorRole: UserRole
  ) => {
    setData((prev) => ({ ...prev, rfidDevices: upsertById(prev.rfidDevices, device) }));
    await schoolRepository.syncTableUpsert(
      'rfid_devices',
      device as unknown as Record<string, unknown>
    );
    recordAudit(
      actorEmail,
      actorRole,
      'UPSERT_RFID_DEVICE',
      'rfid_devices',
      `Updated reader ${device.device_code} (${device.connection_status}).`
    );
  };

  const assignStudentRfidCard = async (params: {
    studentId: string;
    cardUid: string;
    notes?: string;
    actorEmail: string;
    actorRole: UserRole;
  }): Promise<RfidCard> => {
    const { nextCards, createdCard } = assignRfidCard({
      cards: data.rfidCards,
      studentId: params.studentId,
      cardUid: params.cardUid,
      notes: params.notes,
    });
    setData((prev) => ({ ...prev, rfidCards: nextCards }));
    await schoolRepository.syncTableUpsert(
      'rfid_cards',
      createdCard as unknown as Record<string, unknown>
    );
    recordAudit(
      params.actorEmail,
      params.actorRole,
      'ASSIGN_RFID_CARD',
      'rfid_cards',
      `Issued card ${createdCard.card_uid} to student ID ${params.studentId}.`
    );
    return createdCard;
  };

  const replaceOrDeactivateStudentRfidCard = async (params: {
    cardId: string;
    mode: 'Lost' | 'Deactivated' | 'Replaced';
    replacementUid?: string;
    notes?: string;
    actorEmail: string;
    actorRole: UserRole;
  }): Promise<RfidCard | null> => {
    const { nextCards, replacementCard } = replaceOrDeactivateRfidCard({
      cards: data.rfidCards,
      cardId: params.cardId,
      mode: params.mode,
      replacementUid: params.replacementUid,
      notes: params.notes,
    });
    setData((prev) => ({ ...prev, rfidCards: nextCards }));
    const oldCard = nextCards.find((c) => c.id === params.cardId);
    if (oldCard) {
      await schoolRepository.syncTableUpsert(
        'rfid_cards',
        oldCard as unknown as Record<string, unknown>
      );
    }
    if (replacementCard) {
      await schoolRepository.syncTableUpsert(
        'rfid_cards',
        replacementCard as unknown as Record<string, unknown>
      );
    }
    recordAudit(
      params.actorEmail,
      params.actorRole,
      `RFID_CARD_${params.mode.toUpperCase()}`,
      'rfid_cards',
      `Card ${params.cardId} marked ${params.mode}${
        replacementCard ? `, replaced by ${replacementCard.card_uid}` : ''
      }.`
    );
    return replacementCard;
  };

  const processRfidScan = async (params: {
    deviceCode: string;
    cardUid: string;
    direction?: 'Entry' | 'Exit';
    eventTimestamp?: string;
    isSimulated: boolean;
    offlineQueued?: boolean;
  }): Promise<{ accepted: boolean; reason: string; event: RfidAttendanceEvent }> => {
    const res = processRfidScanEvent({
      devices: data.rfidDevices,
      cards: data.rfidCards,
      events: data.rfidEvents,
      attendance: data.attendance,
      students: data.students,
      deviceCode: params.deviceCode,
      cardUid: params.cardUid,
      direction: params.direction,
      eventTimestamp: params.eventTimestamp,
      isSimulated: params.isSimulated,
      hardwareAuthenticated: !params.isSimulated,
      offlineQueued: params.offlineQueued,
    });

    setData((prev) => ({
      ...prev,
      rfidEvents: [res.eventRecord, ...prev.rfidEvents].slice(0, 600),
      rfidDeviceLogs: [res.deviceLog, ...prev.rfidDeviceLogs].slice(0, 300),
      attendance: res.updatedAttendance,
      rfidDevices: res.updatedDevice
        ? upsertById(prev.rfidDevices, res.updatedDevice)
        : prev.rfidDevices,
      notifications: res.notification
        ? [res.notification, ...prev.notifications]
        : prev.notifications,
    }));

    await Promise.all([
      schoolRepository.syncTableUpsert(
        'rfid_events',
        res.eventRecord as unknown as Record<string, unknown>
      ),
      schoolRepository.syncTableUpsert(
        'rfid_device_logs',
        res.deviceLog as unknown as Record<string, unknown>
      ),
      res.notification
        ? schoolRepository.syncTableUpsert(
            'notifications',
            res.notification as unknown as Record<string, unknown>
          )
        : Promise.resolve(),
    ]);

    return { accepted: res.accepted, reason: res.reason, event: res.eventRecord };
  };

  const syncOfflineRfidBatch = async (params: {
    deviceId: string;
    records: Array<{ cardUid: string; direction: 'Entry' | 'Exit'; eventTimestamp: string }>;
    isSimulated: boolean;
    actorEmail: string;
    actorRole: UserRole;
  }): Promise<{ synced: number; blocked: number }> => {
    const device = data.rfidDevices.find((d) => d.id === params.deviceId);
    if (!device) throw new Error('RFID reader device not found.');

    let eventsAcc = [...data.rfidEvents];
    let logsAcc = [...data.rfidDeviceLogs];
    let attAcc = [...data.attendance];
    let notifsAcc = [...data.notifications];
    let synced = 0;
    let blocked = 0;

    for (const item of params.records) {
      const res = processRfidScanEvent({
        devices: data.rfidDevices,
        cards: data.rfidCards,
        events: eventsAcc,
        attendance: attAcc,
        students: data.students,
        deviceCode: device.device_code,
        cardUid: item.cardUid,
        direction: item.direction,
        eventTimestamp: item.eventTimestamp,
        isSimulated: params.isSimulated,
        hardwareAuthenticated: !params.isSimulated,
        offlineQueued: true,
      });
      eventsAcc = [res.eventRecord, ...eventsAcc];
      logsAcc = [res.deviceLog, ...logsAcc];
      attAcc = res.updatedAttendance;
      if (res.notification) notifsAcc = [res.notification, ...notifsAcc];
      if (res.accepted) synced += 1;
      else blocked += 1;
    }

    const updatedDevice: RfidDevice = {
      ...device,
      last_sync_at: new Date().toISOString(),
      pending_offline_count: 0,
    };

    setData((prev) => ({
      ...prev,
      rfidEvents: eventsAcc.slice(0, 600),
      rfidDeviceLogs: logsAcc.slice(0, 300),
      attendance: attAcc,
      notifications: notifsAcc,
      rfidDevices: upsertById(prev.rfidDevices, updatedDevice),
    }));

    recordAudit(
      params.actorEmail,
      params.actorRole,
      'SYNC_OFFLINE_RFID_BATCH',
      'rfid_devices',
      `Device ${device.device_code}: synced ${synced}, blocked/deduped ${blocked}.`
    );

    return { synced, blocked };
  };

  // ==================== AUTOMATED TIMETABLE GENERATOR ====================

  const saveTimetableConstraints = async (
    config: TimetableConstraintConfig,
    actorEmail: string,
    actorRole: UserRole
  ) => {
    setData((prev) => ({ ...prev, timetableConstraints: config }));
    await schoolRepository.syncTableUpsert('timetable_constraints', {
      id: 'default',
      ...config,
      updated_at: new Date().toISOString(),
    });
    recordAudit(
      actorEmail,
      actorRole,
      'SAVE_TIMETABLE_CONSTRAINTS',
      'timetable_constraints',
      `Saved timetable generator rules (${config.working_days.length} days, ${config.periods_per_day} periods/day).`
    );
  };

  const publishGeneratedTimetable = async (
    slots: TimetableSlot[],
    actorEmail: string,
    actorRole: UserRole
  ) => {
    setData((prev) => ({ ...prev, timetable: slots }));
    for (const s of slots) {
      await schoolRepository.syncTableUpsert('timetable', s as unknown as Record<string, unknown>);
    }
    recordAudit(
      actorEmail,
      actorRole,
      'PUBLISH_TIMETABLE',
      'timetable',
      `Published generated timetable with ${slots.length} conflict-free period slots.`
    );
  };

  // ==================== TRANSPORT MANAGEMENT ====================

  const upsertTransportVehicle = async (v: TransportVehicle) => {
    setData((prev) => ({ ...prev, transportVehicles: upsertById(prev.transportVehicles, v) }));
    await schoolRepository.syncTableUpsert(
      'transport_vehicles',
      v as unknown as Record<string, unknown>
    );
  };

  const upsertTransportDriver = async (d: TransportDriver) => {
    setData((prev) => ({ ...prev, transportDrivers: upsertById(prev.transportDrivers, d) }));
    await schoolRepository.syncTableUpsert(
      'transport_drivers',
      d as unknown as Record<string, unknown>
    );
  };

  const upsertTransportRoute = async (r: TransportRoute) => {
    setData((prev) => ({ ...prev, transportRoutes: upsertById(prev.transportRoutes, r) }));
    await schoolRepository.syncTableUpsert(
      'transport_routes',
      r as unknown as Record<string, unknown>
    );
  };

  const upsertTransportStop = async (s: TransportStop) => {
    setData((prev) => ({ ...prev, transportStops: upsertById(prev.transportStops, s) }));
    await schoolRepository.syncTableUpsert(
      'transport_stops',
      s as unknown as Record<string, unknown>
    );
  };

  const assignStudentTransport = async (a: StudentTransportAssignment) => {
    setData((prev) => ({
      ...prev,
      studentTransport: upsertById(
        prev.studentTransport.map((item) =>
          item.student_id === a.student_id && item.id !== a.id
            ? { ...item, is_active: false }
            : item
        ),
        a,
        true
      ),
    }));
    await schoolRepository.syncTableUpsert(
      'student_transport_assignments',
      a as unknown as Record<string, unknown>
    );
  };

  // ==================== CERTIFICATES & DOCUMENTS ====================

  const upsertCertificateTemplate = async (t: CertificateTemplate) => {
    setData((prev) => ({
      ...prev,
      certificateTemplates: upsertById(prev.certificateTemplates, t),
    }));
    await schoolRepository.syncTableUpsert(
      'certificate_templates',
      t as unknown as Record<string, unknown>
    );
  };

  const issueOrRequestCertificate = async (params: {
    certificateType: CertificateTemplate['certificate_type'];
    targetKind: 'student' | 'employee';
    targetId: string;
    purpose: string;
    issueDate: string;
    actorName: string;
    actorEmail: string;
    actorRole: UserRole;
    initialStatus?: IssuedCertificate['status'];
  }): Promise<IssuedCertificate> => {
    const template = data.certificateTemplates.find(
      (t) => t.certificate_type === params.certificateType && t.is_active
    );
    if (!template) throw new Error(`No active template found for ${params.certificateType}.`);

    const student =
      params.targetKind === 'student'
        ? data.students.find((s) => s.id === params.targetId)
        : undefined;
    const employee =
      params.targetKind === 'employee'
        ? data.employees.find((e) => e.id === params.targetId)
        : undefined;
    const deptName = employee
      ? data.departments.find((d) => d.id === employee.department_id)?.name
      : undefined;

    const cert = buildIssuedCertificate({
      template,
      existingCertificates: data.issuedCertificates,
      targetKind: params.targetKind,
      student,
      employee,
      classes: data.classes,
      sections: data.sections,
      guardianName: student?.guardian_name,
      departmentName: deptName,
      purpose: params.purpose,
      issueDate: params.issueDate,
      approvedBy:
        params.initialStatus === 'Issued' || params.initialStatus === 'Approved'
          ? params.actorName
          : '',
      status: params.initialStatus || 'Issued',
    });

    setData((prev) => ({ ...prev, issuedCertificates: [cert, ...prev.issuedCertificates] }));
    await schoolRepository.syncTableUpsert(
      'issued_certificates',
      cert as unknown as Record<string, unknown>
    );
    recordAudit(
      params.actorEmail,
      params.actorRole,
      'GENERATE_CERTIFICATE',
      'issued_certificates',
      `Generated ${cert.certificate_type} (${cert.certificate_number}) for ${cert.target_name} [${cert.status}].`
    );
    return cert;
  };

  const updateCertificateStatus = async (params: {
    certificateId: string;
    status: IssuedCertificate['status'];
    approvedBy: string;
    actorEmail: string;
    actorRole: UserRole;
  }) => {
    const target = data.issuedCertificates.find((c) => c.id === params.certificateId);
    if (!target) throw new Error('Certificate record not found.');
    const updated: IssuedCertificate = {
      ...target,
      status: params.status,
      approved_by:
        params.status === 'Approved' || params.status === 'Issued'
          ? params.approvedBy
          : target.approved_by,
    };
    setData((prev) => ({
      ...prev,
      issuedCertificates: upsertById(prev.issuedCertificates, updated),
    }));
    await schoolRepository.syncTableUpsert(
      'issued_certificates',
      updated as unknown as Record<string, unknown>
    );
    recordAudit(
      params.actorEmail,
      params.actorRole,
      `CERTIFICATE_${params.status.toUpperCase()}`,
      'issued_certificates',
      `${updated.certificate_number} marked ${params.status} by ${params.approvedBy}.`
    );
  };

  // ==================== SCHOOL CALENDAR ====================

  const saveCalendarItem = async (item: AcademicCalendarItem) => {
    setData((prev) => ({
      ...prev,
      calendar: upsertById(prev.calendar, item, true),
    }));
    await schoolRepository.syncTableUpsert(
      'academic_calendar',
      item as unknown as Record<string, unknown>
    );
  };

  const removeCalendarItem = async (id: string) => {
    setData((prev) => ({
      ...prev,
      calendar: prev.calendar.filter((c) => c.id !== id),
    }));
    await schoolRepository.syncTableDelete('academic_calendar', id);
  };

  // ==================== ENHANCED NOTIFICATIONS & DELIVERY LOGS ====================

  const dispatchNotificationBroadcast = async (params: {
    targetRole: UserRole | 'all';
    targetClassId?: string | null;
    targetSectionId?: string | null;
    category: NotificationItem['category'];
    priority: 'Normal' | 'Important' | 'Urgent';
    channels: Array<'Portal' | 'Push' | 'Email' | 'WhatsApp'>;
    title: string;
    body: string;
    link?: string;
    senderName: string;
    actorEmail: string;
    actorRole: UserRole;
  }) => {
    if (!params.title.trim() || !params.body.trim()) {
      throw new Error('Notification title and message body are required.');
    }
    const now = new Date().toISOString();
    const notification: NotificationItem = {
      id: `not-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      target_role: params.targetRole,
      target_user_id: null,
      target_class_id: params.targetClassId || null,
      target_section_id: params.targetSectionId || null,
      category: params.category,
      priority: params.priority,
      channels: params.channels.length > 0 ? params.channels : ['Portal'],
      sender_name: params.senderName,
      title: params.title.trim(),
      body: params.body.trim(),
      link: params.link || '/',
      is_read: false,
      created_at: now,
    };

    const estimatedRecipients =
      params.targetRole === 'student' || params.targetRole === 'parent'
        ? data.students.filter(
            (s) =>
              s.is_active &&
              (!params.targetClassId || s.class_id === params.targetClassId) &&
              (!params.targetSectionId || s.section_id === params.targetSectionId)
          ).length
        : params.targetRole === 'teacher'
          ? data.teachers.length
          : params.targetRole === 'employee'
            ? data.employees.length
            : data.students.length + data.teachers.length + data.employees.length;

    const logs: NotificationDeliveryLog[] = notification.channels!.map((channel) => ({
      id: `ndel-${Date.now()}-${channel}-${Math.random().toString(36).slice(2, 5)}`,
      notification_id: notification.id,
      channel,
      recipient_count: Math.max(1, estimatedRecipients),
      delivery_status:
        channel === 'Portal'
          ? 'Delivered'
          : isSupabaseConfigured
            ? 'Queued (Server Webhook Required)'
            : 'Simulated (Demo Mode)',
      provider_note:
        channel === 'Portal'
          ? 'Delivered immediately inside active role notification tray.'
          : isSupabaseConfigured
            ? `Dispatched to server-side ${channel} webhook queue (provider keys remain on backend).`
            : `Demo Mode simulation logged for ${channel}; zero external SMS/Email/WhatsApp charges incurred.`,
      created_at: now,
    }));

    setData((prev) => ({
      ...prev,
      notifications: [notification, ...prev.notifications],
      notificationDeliveryLogs: [...logs, ...prev.notificationDeliveryLogs],
    }));

    await schoolRepository.syncTableUpsert(
      'notifications',
      notification as unknown as Record<string, unknown>
    );
    for (const log of logs) {
      await schoolRepository.syncTableUpsert(
        'notification_delivery_logs',
        log as unknown as Record<string, unknown>
      );
    }

    recordAudit(
      params.actorEmail,
      params.actorRole,
      'DISPATCH_NOTIFICATION',
      'notifications',
      `[${params.priority}] "${notification.title}" sent to ${params.targetRole} via ${notification.channels!.join(', ')}.`
    );

    return { notification, logs };
  };

  // ==================== EXAMINATIONS WORKFLOW ====================

  const publishExamination = async (
    examId: string,
    actorEmail: string,
    actorRole: UserRole
  ) => {
    if (!['super_admin', 'admin', 'principal'].includes(actorRole)) {
      throw new Error('Only Principal, Admin, or Super Admin may publish examination results.');
    }
    const target = data.examinations.find((e) => e.id === examId);
    if (!target) throw new Error('Examination record not found.');
    const now = new Date().toISOString();
    const updatedExam: ExaminationItem = {
      ...target,
      is_published: true,
      status: 'Published',
      published_at: now,
    };
    const updatedMarks = data.marks.map((m) =>
      m.examination_id === examId ? { ...m, workflow_status: 'Approved' as const } : m
    );
    setData((prev) => ({
      ...prev,
      examinations: upsertById(prev.examinations, updatedExam),
      marks: updatedMarks,
    }));
    await schoolRepository.syncTableUpsert(
      'examinations',
      updatedExam as unknown as Record<string, unknown>
    );
    await pushNotification({
      id: `not-exampub-${Date.now()}`,
      target_role: 'parent',
      target_user_id: null,
      category: 'Exam Results',
      priority: 'Important',
      channels: ['Portal', 'Push'],
      sender_name: 'Examination Controller',
      title: `Results Published: ${updatedExam.name}`,
      body: 'Published marks and printable report cards are now open in Parent & Student Portals.',
      link: '/portal/parent',
      is_read: false,
      created_at: now,
    });
    recordAudit(
      actorEmail,
      actorRole,
      'PUBLISH_EXAM_RESULTS',
      'examinations',
      `Published examination "${updatedExam.name}".`
    );
  };

  const lockExamination = async (
    examId: string,
    actorEmail: string,
    actorRole: UserRole
  ) => {
    if (!['super_admin', 'admin', 'principal'].includes(actorRole)) {
      throw new Error('Only Principal or Administration may permanently lock examination marks.');
    }
    const target = data.examinations.find((e) => e.id === examId);
    if (!target) throw new Error('Examination record not found.');
    const updatedExam: ExaminationItem = {
      ...target,
      is_published: true,
      status: 'Locked',
    };
    const lockedMarks = data.marks.map((m) =>
      m.examination_id === examId ? { ...m, workflow_status: 'Locked' as const } : m
    );
    setData((prev) => ({
      ...prev,
      examinations: upsertById(prev.examinations, updatedExam),
      marks: lockedMarks,
    }));
    await schoolRepository.syncTableUpsert(
      'examinations',
      updatedExam as unknown as Record<string, unknown>
    );
    recordAudit(
      actorEmail,
      actorRole,
      'LOCK_EXAM_MARKS',
      'examinations',
      `Locked marks for "${updatedExam.name}" after publication.`
    );
  };

  const updateMarkWorkflowBatch = async (params: {
    examinationId: string;
    markIds: string[];
    workflowStatus: NonNullable<MarkRecord['workflow_status']>;
    actorEmail: string;
    actorRole: UserRole;
  }) => {
    const idSet = new Set(params.markIds);
    const now = new Date().toISOString();
    const nextMarks = data.marks.map((m) =>
      m.examination_id === params.examinationId && idSet.has(m.id)
        ? { ...m, workflow_status: params.workflowStatus, updated_at: now }
        : m
    );
    setData((prev) => ({ ...prev, marks: nextMarks }));
    recordAudit(
      params.actorEmail,
      params.actorRole,
      'UPDATE_MARKS_WORKFLOW',
      'marks',
      `Updated ${params.markIds.length} mark entries to "${params.workflowStatus}".`
    );
  };

  const upsertExamReportComment = async (comment: ExamReportComment) => {
    setData((prev) => ({
      ...prev,
      examReportComments: upsertById(prev.examReportComments, comment),
    }));
    await schoolRepository.syncTableUpsert(
      'exam_report_comments',
      comment as unknown as Record<string, unknown>
    );
  };

  // ==================== LIBRARY MANAGEMENT ====================

  const upsertLibraryBook = async (
    book: LibraryBook,
    actorEmail: string,
    actorRole: UserRole
  ) => {
    if (!['super_admin', 'admin', 'librarian', 'principal'].includes(actorRole)) {
      throw new Error('Only Librarian or School Admin may modify the library catalog.');
    }
    if (book.available_copies > book.total_copies || book.total_copies < 0) {
      throw new Error('Available copies cannot exceed total copies.');
    }
    setData((prev) => ({
      ...prev,
      libraryBooks: upsertById(prev.libraryBooks, book, true),
    }));
    await schoolRepository.syncTableUpsert(
      'library_books',
      book as unknown as Record<string, unknown>
    );
    recordAudit(
      actorEmail,
      actorRole,
      'UPSERT_LIBRARY_BOOK',
      'library_books',
      `Saved "${book.title}" [${book.barcode}] (${book.available_copies}/${book.total_copies} available).`
    );
  };

  const issueLibraryBook = async (params: {
    bookId: string;
    memberType: LibraryIssueRecord['member_type'];
    memberId: string;
    memberName: string;
    memberCode: string;
    dueDate: string;
    finePerDay: number;
    issuedBy: string;
    notes?: string;
  }) => {
    const targetBook = data.libraryBooks.find((b) => b.id === params.bookId);
    validateLibraryIssue({
      book: targetBook,
      memberId: params.memberId,
      activeIssues: data.libraryIssues,
    });
    const book = targetBook!;
    const today = new Date().toISOString().slice(0, 10);
    const issue: LibraryIssueRecord = {
      id: `lib-iss-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      book_id: book.id,
      member_type: params.memberType,
      member_id: params.memberId,
      member_name: params.memberName,
      member_code: params.memberCode,
      issue_date: today,
      due_date: params.dueDate,
      return_date: null,
      status: params.dueDate < today ? 'Overdue' : 'Issued',
      fine_per_day: params.finePerDay,
      fine_amount: 0,
      fine_paid: false,
      issued_by: params.issuedBy,
      notes: params.notes || '',
    };
    const updatedBook: LibraryBook = {
      ...book,
      available_copies: Math.max(0, book.available_copies - 1),
    };
    setData((prev) => ({
      ...prev,
      libraryBooks: upsertById(prev.libraryBooks, updatedBook),
      libraryIssues: [issue, ...prev.libraryIssues],
    }));
    await schoolRepository.syncTableUpsert(
      'library_books',
      updatedBook as unknown as Record<string, unknown>
    );
    await schoolRepository.syncTableUpsert(
      'library_issues',
      issue as unknown as Record<string, unknown>
    );
    return issue;
  };

  const returnLibraryBook = async (params: {
    issueId: string;
    returnDate: string;
    finePaid: boolean;
    notes?: string;
  }) => {
    const existing = data.libraryIssues.find((i) => i.id === params.issueId);
    if (!existing) throw new Error('Circulation issue record not found.');
    if (existing.status === 'Returned') {
      throw new Error('Book has already been returned.');
    }
    const { fineAmount } = calculateIssueFine(
      { ...existing, status: 'Issued' },
      params.returnDate
    );
    const updatedIssue: LibraryIssueRecord = {
      ...existing,
      return_date: params.returnDate,
      status: 'Returned',
      fine_amount: fineAmount,
      fine_paid: fineAmount === 0 ? true : params.finePaid,
      notes: params.notes ? `${existing.notes} ${params.notes}`.trim() : existing.notes,
    };
    const book = data.libraryBooks.find((b) => b.id === existing.book_id);
    const updatedBook = book
      ? {
          ...book,
          available_copies: Math.min(book.total_copies, book.available_copies + 1),
        }
      : null;

    setData((prev) => ({
      ...prev,
      libraryIssues: upsertById(prev.libraryIssues, updatedIssue),
      libraryBooks: updatedBook ? upsertById(prev.libraryBooks, updatedBook) : prev.libraryBooks,
    }));
    await schoolRepository.syncTableUpsert(
      'library_issues',
      updatedIssue as unknown as Record<string, unknown>
    );
    if (updatedBook) {
      await schoolRepository.syncTableUpsert(
        'library_books',
        updatedBook as unknown as Record<string, unknown>
      );
    }
    return updatedIssue;
  };

  const markLibraryFinePaid = async (issueId: string) => {
    const existing = data.libraryIssues.find((i) => i.id === issueId);
    if (!existing) return;
    const { fineAmount } = calculateIssueFine(existing);
    const updated: LibraryIssueRecord = {
      ...existing,
      fine_amount: fineAmount,
      fine_paid: true,
    };
    setData((prev) => ({
      ...prev,
      libraryIssues: upsertById(prev.libraryIssues, updated),
    }));
    await schoolRepository.syncTableUpsert(
      'library_issues',
      updated as unknown as Record<string, unknown>
    );
  };

  // ==================== SUBSTITUTIONS & PERIOD ATTENDANCE ====================

  const assignSubstituteTeacher = async (params: {
    date: string;
    slot: TimetableSlot;
    substituteTeacherId: string;
    reason: string;
    isManualOverride: boolean;
    assignedBy: string;
    actorEmail: string;
    actorRole: UserRole;
  }) => {
    const warnings = checkSubstituteAssignmentConflict({
      dateStr: params.date,
      slot: params.slot,
      substituteTeacherId: params.substituteTeacherId,
      timetable: data.timetable,
      existingSubstitutes: data.substituteAssignments,
      leaveApplications: data.leaveApplications,
      teachers: data.teachers,
    });
    if (warnings.length > 0 && !params.isManualOverride) {
      throw new Error(warnings[0]);
    }
    const assignment: TeacherSubstituteAssignment = {
      id: `sub-asg-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      date: params.date,
      timetable_slot_id: params.slot.id,
      class_id: params.slot.class_id,
      section_id: params.slot.section_id,
      period_number: params.slot.period_number,
      subject_id: params.slot.subject_id,
      absent_teacher_id: params.slot.teacher_id,
      substitute_teacher_id: params.substituteTeacherId,
      room: params.slot.room,
      reason: params.reason.trim() || 'Teacher absence coverage',
      is_manual_override: params.isManualOverride,
      status: 'Assigned',
      assigned_by: params.assignedBy,
      created_at: new Date().toISOString(),
    };
    setData((prev) => ({
      ...prev,
      substituteAssignments: [assignment, ...prev.substituteAssignments],
    }));
    await schoolRepository.syncTableUpsert(
      'teacher_substitutions',
      assignment as unknown as Record<string, unknown>
    );
    const subTeacherName =
      data.teachers.find((t) => t.id === params.substituteTeacherId)?.full_name || 'Teacher';
    await pushNotification({
      id: `not-sub-${Date.now()}`,
      target_role: 'teacher',
      target_user_id: params.substituteTeacherId,
      category: 'Substitution',
      priority: 'Important',
      channels: ['Portal'],
      sender_name: params.assignedBy,
      title: `Substitute Duty: Period ${params.slot.period_number} (${params.date})`,
      body: `Assigned to cover ${params.slot.room} for ${subTeacherName}. Reason: ${assignment.reason}.`,
      link: '/portal/teacher',
      is_read: false,
      created_at: new Date().toISOString(),
    });
    recordAudit(
      params.actorEmail,
      params.actorRole,
      'ASSIGN_SUBSTITUTE',
      'teacher_substitutions',
      `Assigned ${subTeacherName} for Period ${params.slot.period_number} on ${params.date}${params.isManualOverride ? ' [Manual Override]' : ''}.`
    );
    return assignment;
  };

  const updateSubstituteStatus = async (
    id: string,
    status: TeacherSubstituteAssignment['status']
  ) => {
    const existing = data.substituteAssignments.find((s) => s.id === id);
    if (!existing) return;
    const updated = { ...existing, status };
    setData((prev) => ({
      ...prev,
      substituteAssignments: upsertById(prev.substituteAssignments, updated),
    }));
    await schoolRepository.syncTableUpsert(
      'teacher_substitutions',
      updated as unknown as Record<string, unknown>
    );
  };

  const savePeriodAttendance = async (record: PeriodAttendanceRecord) => {
    setData((prev) => ({
      ...prev,
      periodAttendance: upsertById(prev.periodAttendance, record, true),
    }));
    await schoolRepository.syncTableUpsert(
      'period_attendance',
      record as unknown as Record<string, unknown>
    );
  };

  // ==================== INVENTORY MANAGEMENT ====================

  const upsertInventoryAsset = async (
    asset: InventoryAsset,
    actorEmail: string,
    actorRole: UserRole
  ) => {
    const updated = { ...asset, updated_at: new Date().toISOString() };
    setData((prev) => ({
      ...prev,
      inventoryAssets: upsertById(prev.inventoryAssets, updated, true),
    }));
    await schoolRepository.syncTableUpsert(
      'inventory_assets',
      updated as unknown as Record<string, unknown>
    );
    if (updated.quantity <= updated.min_stock_threshold) {
      await pushNotification({
        id: `not-inv-${Date.now()}`,
        target_role: 'admin',
        target_user_id: null,
        category: 'Inventory',
        priority: 'Important',
        channels: ['Portal'],
        sender_name: 'Inventory Monitor',
        title: `Low Stock Alert: ${updated.name}`,
        body: `Remaining quantity (${updated.quantity}) is at or below threshold (${updated.min_stock_threshold}) at ${updated.assigned_location}.`,
        link: '/portal/admin',
        is_read: false,
        created_at: new Date().toISOString(),
      });
    }
    recordAudit(
      actorEmail,
      actorRole,
      'UPSERT_INVENTORY_ASSET',
      'inventory_assets',
      `Updated "${updated.name}" (${updated.asset_code}) qty=${updated.quantity}.`
    );
  };

  const recordInventoryTransaction = async (
    tx: InventoryTransaction,
    actorEmail: string,
    actorRole: UserRole
  ) => {
    const asset = data.inventoryAssets.find((a) => a.id === tx.asset_id);
    if (!asset) throw new Error('Target asset not found.');
    const nextQty = Math.max(0, asset.quantity + tx.quantity_delta);
    const updatedAsset: InventoryAsset = {
      ...asset,
      quantity: nextQty,
      assigned_location:
        tx.transaction_type === 'Transfer' && tx.to_location
          ? tx.to_location
          : asset.assigned_location,
      last_maintenance_date:
        tx.transaction_type === 'Maintenance'
          ? tx.transaction_date
          : asset.last_maintenance_date,
      condition: tx.transaction_type === 'Disposal' ? 'Condemned' : asset.condition,
      updated_at: new Date().toISOString(),
    };
    setData((prev) => ({
      ...prev,
      inventoryAssets: upsertById(prev.inventoryAssets, updatedAsset),
      inventoryTransactions: [tx, ...prev.inventoryTransactions],
    }));
    await schoolRepository.syncTableUpsert(
      'inventory_assets',
      updatedAsset as unknown as Record<string, unknown>
    );
    await schoolRepository.syncTableUpsert(
      'inventory_transactions',
      tx as unknown as Record<string, unknown>
    );
    recordAudit(
      actorEmail,
      actorRole,
      `INVENTORY_${tx.transaction_type.toUpperCase()}`,
      'inventory_transactions',
      `${asset.asset_code}: ${tx.transaction_type} (delta=${tx.quantity_delta}, cost=₹${tx.cost}).`
    );
  };

  // ==================== EXPENSE & BUDGET MANAGEMENT (STRICT SUPER_ADMIN / ACCOUNTANT) ====================

  const assertExecutiveFinance = (role: UserRole) => {
    if (role !== 'super_admin' && role !== 'accountant') {
      throw new Error(
        'Access Restricted: Owner-level expense, P&L, and payroll governance require Super Admin or Accountant authorization.'
      );
    }
  };

  const upsertExpense = async (
    exp: ExpenseRecord,
    actorEmail: string,
    actorRole: UserRole
  ) => {
    assertExecutiveFinance(actorRole);
    if (exp.amount <= 0) throw new Error('Expense amount must be greater than ₹0.');
    setData((prev) => ({
      ...prev,
      expenses: upsertById(prev.expenses, exp, true),
    }));
    await schoolRepository.syncTableUpsert('expenses', exp as unknown as Record<string, unknown>);
    appendAccountingAudit(
      actorEmail,
      actorRole,
      'RECORD_EXPENSE',
      'expenses',
      exp.id,
      'Pending',
      `₹${exp.amount} · ${exp.category}`,
      `Recorded expense "${exp.title}" (${exp.expense_number}) [${exp.approval_status}].`
    );
  };

  const reviewExpense = async (params: {
    expenseId: string;
    status: ExpenseRecord['approval_status'];
    rejectionReason?: string;
    actorName: string;
    actorEmail: string;
    actorRole: UserRole;
  }) => {
    assertExecutiveFinance(params.actorRole);
    const target = data.expenses.find((e) => e.id === params.expenseId);
    if (!target) throw new Error('Expense record not found.');
    if (params.status === 'Rejected' && !params.rejectionReason?.trim()) {
      throw new Error('Provide a rejection reason for rejected expenses.');
    }
    const updated: ExpenseRecord = {
      ...target,
      approval_status: params.status,
      approved_by: params.actorName,
      rejection_reason: params.rejectionReason?.trim() || '',
    };
    setData((prev) => ({
      ...prev,
      expenses: upsertById(prev.expenses, updated),
    }));
    await schoolRepository.syncTableUpsert(
      'expenses',
      updated as unknown as Record<string, unknown>
    );
    appendAccountingAudit(
      params.actorEmail,
      params.actorRole,
      `EXPENSE_${params.status.toUpperCase()}`,
      'expenses',
      updated.id,
      target.approval_status,
      params.status,
      `Expense ${updated.expense_number} marked ${params.status} by ${params.actorName}.`
    );
  };

  const upsertDepartmentBudget = async (
    budget: DepartmentBudget,
    actorEmail: string,
    actorRole: UserRole
  ) => {
    assertExecutiveFinance(actorRole);
    setData((prev) => ({
      ...prev,
      departmentBudgets: upsertById(prev.departmentBudgets, budget),
    }));
    await schoolRepository.syncTableUpsert(
      'department_budgets',
      budget as unknown as Record<string, unknown>
    );
    appendAccountingAudit(
      actorEmail,
      actorRole,
      'UPDATE_BUDGET',
      'department_budgets',
      budget.id,
      'Budget',
      `₹${budget.allocated_amount}`,
      `Updated budget for ${budget.category} to ₹${budget.allocated_amount}.`
    );
  };

  // ==================== PAYROLL MANAGEMENT ====================

  const upsertSalaryStructure = async (
    struct: EmployeeSalaryStructure,
    actorEmail: string,
    actorRole: UserRole
  ) => {
    assertExecutiveFinance(actorRole);
    const updated = { ...struct, updated_at: new Date().toISOString() };
    setData((prev) => ({
      ...prev,
      salaryStructures: upsertById(prev.salaryStructures, updated),
    }));
    await schoolRepository.syncTableUpsert(
      'employee_salary_structures',
      updated as unknown as Record<string, unknown>
    );
    appendAccountingAudit(
      actorEmail,
      actorRole,
      'UPDATE_SALARY_STRUCTURE',
      'employee_salary_structures',
      updated.id,
      updated.staff_name,
      `Basic ₹${updated.basic_salary}`,
      `Updated salary structure for ${updated.staff_name}.`
    );
  };

  const runMonthlyPayroll = async (params: {
    monthKey: string;
    monthLabel: string;
    workingDays: number;
    overrides?: Record<string, { overtimeHours?: number; bonusAmount?: number }>;
    actorName: string;
    actorEmail: string;
    actorRole: UserRole;
  }) => {
    assertExecutiveFinance(params.actorRole);
    const activeStructures = data.salaryStructures.filter((s) => s.is_active);
    const isDemoMode = !isSupabaseConfigured;
    const generated: PayrollRunRecord[] = activeStructures.map((st) => {
      const ov = params.overrides?.[st.staff_id] || {};
      return computeMonthlyPayrollRun({
        structure: st,
        monthKey: params.monthKey,
        monthLabel: params.monthLabel,
        workingDays: params.workingDays,
        attendanceRecords: data.employeeAttendance,
        leaveApplications: data.leaveApplications,
        overtimeHours: ov.overtimeHours || 0,
        bonusAmount: ov.bonusAmount || 0,
        isDemoMode,
        approvedBy: params.actorName,
      });
    });

    setData((prev) => {
      let nextRuns = [...prev.payrollRuns];
      for (const run of generated) {
        nextRuns = upsertById(nextRuns, run, true);
      }
      return { ...prev, payrollRuns: nextRuns };
    });

    for (const run of generated) {
      await schoolRepository.syncTableUpsert(
        'payroll_runs',
        run as unknown as Record<string, unknown>
      );
    }

    appendAccountingAudit(
      params.actorEmail,
      params.actorRole,
      'RUN_MONTHLY_PAYROLL',
      'payroll_runs',
      params.monthKey,
      '0 runs',
      `${generated.length} payslips (${isDemoMode ? 'Simulated Demo Run' : 'Draft'})`,
      `Processed ${params.monthLabel} payroll for ${generated.length} staff members.`
    );

    return generated;
  };

  const approvePayrollRun = async (params: {
    runId: string;
    actorName: string;
    actorEmail: string;
    actorRole: UserRole;
  }) => {
    assertExecutiveFinance(params.actorRole);
    const existing = data.payrollRuns.find((r) => r.id === params.runId);
    if (!existing) throw new Error('Payroll run record not found.');
    const isDemoMode = !isSupabaseConfigured;
    const updated: PayrollRunRecord = {
      ...existing,
      approval_status: isDemoMode ? 'Simulated Demo Run' : 'Approved',
      approved_by: isDemoMode ? `${params.actorName} (Demo Mode)` : params.actorName,
      paid_at: new Date().toISOString(),
    };
    setData((prev) => ({
      ...prev,
      payrollRuns: upsertById(prev.payrollRuns, updated),
    }));
    await schoolRepository.syncTableUpsert(
      'payroll_runs',
      updated as unknown as Record<string, unknown>
    );
    appendAccountingAudit(
      params.actorEmail,
      params.actorRole,
      'APPROVE_PAYROLL_RUN',
      'payroll_runs',
      updated.id,
      existing.approval_status,
      updated.approval_status,
      `Approved payslip ${updated.payslip_number} for ${updated.staff_name}.`
    );
  };

  // ==================== DOCUMENT MANAGEMENT VAULT ====================

  const logDocumentActivity = async (
    documentId: string,
    action: DocumentActivityLog['action'],
    actorName: string,
    actorRole: UserRole,
    details: string
  ) => {
    const entry: DocumentActivityLog = {
      id: `dact-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      document_id: documentId,
      actor_name: actorName,
      actor_role: actorRole,
      action,
      details,
      created_at: new Date().toISOString(),
    };
    setData((prev) => ({
      ...prev,
      documentActivityLogs: [entry, ...prev.documentActivityLogs],
    }));
    await schoolRepository.syncTableUpsert(
      'document_activity_logs',
      entry as unknown as Record<string, unknown>
    );
  };

  const upsertManagedDocument = async (
    doc: ManagedDocument,
    actorName: string,
    actorRole: UserRole
  ) => {
    const existing = data.managedDocuments.find((d) => d.id === doc.id);
    const updated: ManagedDocument = { ...doc, updated_at: new Date().toISOString() };
    setData((prev) => ({
      ...prev,
      managedDocuments: upsertById(prev.managedDocuments, updated, true),
    }));
    await schoolRepository.syncTableUpsert(
      'managed_documents',
      updated as unknown as Record<string, unknown>
    );
    await logDocumentActivity(
      updated.id,
      existing ? 'Updated' : 'Uploaded',
      actorName,
      actorRole,
      `${existing ? 'Updated' : 'Uploaded'} "${updated.title}" (${updated.category}).`
    );
  };

  const verifyOrRejectDocument = async (params: {
    documentId: string;
    status: ManagedDocument['verification_status'];
    notes?: string;
    actorName: string;
    actorRole: UserRole;
  }) => {
    const doc = data.managedDocuments.find((d) => d.id === params.documentId);
    if (!doc) throw new Error('Document not found.');
    const updated: ManagedDocument = {
      ...doc,
      verification_status: params.status,
      verified_by: params.actorName,
      notes: params.notes ? params.notes.trim() : doc.notes,
      updated_at: new Date().toISOString(),
    };
    setData((prev) => ({
      ...prev,
      managedDocuments: upsertById(prev.managedDocuments, updated),
    }));
    await schoolRepository.syncTableUpsert(
      'managed_documents',
      updated as unknown as Record<string, unknown>
    );
    await logDocumentActivity(
      updated.id,
      params.status === 'Verified' ? 'Verified' : 'Rejected',
      params.actorName,
      params.actorRole,
      `Marked "${updated.title}" as ${params.status}.`
    );
  };

  // ==================== SUPER ADMIN SECURITY & GOVERNANCE ====================

  const logSecurityLoginAttempt = async (attempt: SecurityLoginAttempt) => {
    setData((prev) => ({
      ...prev,
      securityLoginAttempts: [attempt, ...prev.securityLoginAttempts.slice(0, 149)],
    }));
    await schoolRepository.syncTableUpsert(
      'security_login_attempts',
      attempt as unknown as Record<string, unknown>
    );
  };

  const updateRolePermissionRule = async (
    rule: RolePermissionRule,
    actorEmail: string,
    actorRole: UserRole
  ) => {
    if (actorRole !== 'super_admin') {
      throw new Error('Only Super Admin may modify role permission governance.');
    }
    setData((prev) => ({
      ...prev,
      rolePermissionRules: prev.rolePermissionRules.map((r) =>
        r.role === rule.role ? rule : r
      ),
    }));
    await schoolRepository.syncTableUpsert(
      'role_permission_rules',
      rule as unknown as Record<string, unknown>
    );
    recordAudit(
      actorEmail,
      actorRole,
      'UPDATE_ROLE_PERMISSIONS',
      'role_permission_rules',
      `Updated permission matrix for role "${rule.role}".`
    );
  };

  return (
    <SchoolDataContext.Provider
      value={{
        data,
        loading,
        error,
        erpLoadErrors,
        dismissErpLoadErrors: () => {
          setErpLoadErrors([]);
          setError(null);
        },
        refresh,
        syncErpForRole,
        saveSettings,
        savePrincipal,
        saveProgramme,
        saveFacility,
        saveAnnouncement,
        removeAnnouncement,
        saveEvent,
        removeEvent,
        saveGalleryImage,
        removeGalleryImage,
        saveDisclosure,
        saveFaculty,
        removeFaculty,
        saveTestimonial,
        saveAchievement,
        upsertStudent,
        deleteStudent,
        upsertTeacher,
        deleteTeacher,
        upsertParent,
        linkParentStudent,
        upsertClass,
        upsertSection,
        upsertSubject,
        upsertTeacherAssignment,
        upsertTimetableSlot,
        saveAttendanceBatch,
        upsertHomework,
        submitHomework,
        gradeHomeworkSubmission,
        upsertStudyMaterial,
        upsertExamination,
        upsertExamSchedule,
        upsertMark,
        upsertFeeStructure,
        upsertFeeRecord,
        recordFeePayment,
        sendMessage,
        pushNotification,
        markNotificationRead,
        markAllNotificationsRead,
        recordAudit,
        upsertAcademicSession,
        saveUpiConfig,
        upsertFeeCategory,
        deleteFeeCategory,
        saveComponentFeeStructure,
        assignFeesToClassOrStudent,
        applyDiscountOrConcession,
        applyLateFeeToAssignment,
        submitParentUpiPayment,
        approveUpiPayment,
        rejectUpiPayment,
        recordOfflinePayment,
        updateChequeStatus,
        cancelFeeReceipt,
        upsertReconciliationRecord,
        importBankStatementReconciliation,
        createRefundRequest,
        processRefundRequest,
        carryForwardAcademicSession,
        handleStudentWithdrawalOrTransfer,
        sendFeeReminder,
        resetDemoWorkspace,
        applyMergedSnapshot,
        updatePrincipalPermissions,
        upsertAdmissionApplication,
        approveAdmissionAndRegisterStudent,
        upsertDepartment,
        upsertEmployee,
        saveEmployeeAttendanceBatch,
        submitLeaveApplication,
        reviewLeaveApplication,
        upsertEmployeeTask,
        updateEmployeeTaskStatus,
        upsertRfidDevice,
        assignStudentRfidCard,
        replaceOrDeactivateStudentRfidCard,
        processRfidScan,
        syncOfflineRfidBatch,
        saveTimetableConstraints,
        publishGeneratedTimetable,
        upsertTransportVehicle,
        upsertTransportDriver,
        upsertTransportRoute,
        upsertTransportStop,
        assignStudentTransport,
        upsertCertificateTemplate,
        issueOrRequestCertificate,
        updateCertificateStatus,
        saveCalendarItem,
        removeCalendarItem,
        dispatchNotificationBroadcast,
        publishExamination,
        lockExamination,
        updateMarkWorkflowBatch,
        upsertExamReportComment,
        upsertLibraryBook,
        issueLibraryBook,
        returnLibraryBook,
        markLibraryFinePaid,
        assignSubstituteTeacher,
        updateSubstituteStatus,
        savePeriodAttendance,
        upsertInventoryAsset,
        recordInventoryTransaction,
        upsertExpense,
        reviewExpense,
        upsertDepartmentBudget,
        upsertSalaryStructure,
        runMonthlyPayroll,
        approvePayrollRun,
        upsertManagedDocument,
        verifyOrRejectDocument,
        logDocumentActivity,
        logSecurityLoginAttempt,
        updateRolePermissionRule,
      }}
    >
      {children}
    </SchoolDataContext.Provider>
  );
};

export function useSchoolData(): SchoolDataContextValue {
  const ctx = useContext(SchoolDataContext);
  if (!ctx) throw new Error('useSchoolData must be used inside SchoolDataProvider');
  return ctx;
}
