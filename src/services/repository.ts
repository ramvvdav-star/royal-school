import { INITIAL_SCHOOL_DATA } from '../data/verifiedDefaults';
import { DbOperationError, isSupabaseConfigured, supabase } from '../lib/supabase';
import { canRoleAccessAccounting } from './accountingEngine';
import {
  loadDemoSnapshot,
  resetDemoSnapshot,
  saveDemoSnapshot,
} from './demoPersistence';
import type {
  AcademicCalendarItem,
  AcademicProgramme,
  AcademicSession,
  AccountingAuditLog,
  AchievementItem,
  AdmissionApplication,
  AdmissionEnquiry,
  Announcement,
  AttendanceRecord,
  AuditLogItem,
  CertificateTemplate,
  ContactEnquiry,
  Department,
  DepartmentBudget,
  DisclosureDocument,
  DiscountConcession,
  DocumentActivityLog,
  EmployeeAttendanceRecord,
  EmployeeRecord,
  EmployeeSalaryStructure,
  EmployeeTask,
  EnquiryStatus,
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
  RfidDeviceLog,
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

const PREVIEW_CONTENT_STORAGE_KEY = 'ris_cms_content_v2';

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function saveLocalPublicCms(snapshot: SchoolDatabaseSnapshot): void {
  if (typeof window === 'undefined') return;
  try {
    const safePublic: Partial<SchoolDatabaseSnapshot> = {
      settings: snapshot.settings,
      principal: snapshot.principal,
      programmes: snapshot.programmes,
      facilities: snapshot.facilities,
      events: snapshot.events,
      announcements: snapshot.announcements,
      galleryCategories: snapshot.galleryCategories,
      galleryImages: snapshot.galleryImages,
      faculty: snapshot.faculty,
      testimonials: snapshot.testimonials,
      achievements: snapshot.achievements,
      disclosures: snapshot.disclosures,
      calendar: snapshot.calendar,
    };
    window.localStorage.setItem(PREVIEW_CONTENT_STORAGE_KEY, JSON.stringify(safePublic));
  } catch {
    // Ignore storage quota errors
  }
}

let inMemoryAdmissionEnquiries: AdmissionEnquiry[] = clone(INITIAL_SCHOOL_DATA.admissionEnquiries);
let inMemoryContactEnquiries: ContactEnquiry[] = clone(INITIAL_SCHOOL_DATA.contactEnquiries);

export function sanitizeUrl(url: string): string {
  const trimmed = url.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('/')) return trimmed;
  if (trimmed.startsWith('data:image/')) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:' || parsed.protocol === 'upi:') {
      return parsed.toString();
    }
    return '';
  } catch {
    return '';
  }
}

export function exportCsvReport(
  filename: string,
  headers: string[],
  rows: Array<Array<string | number>>
): void {
  const escapeCell = (val: string | number) => {
    const str = String(val ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  // Include UTF-8 BOM so Microsoft Excel preserves the Indian Rupee (₹) symbol cleanly
  const csv =
    '\uFEFF' +
    [headers.map(escapeCell).join(','), ...rows.map((r) => r.map(escapeCell).join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function escapeHtmlCell(val: string | number): string {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function buildExcelHtmlDocument(
  title: string,
  headers: string[],
  rows: Array<Array<string | number>>
): string {
  const safeTitle = escapeHtmlCell(title);
  const thead = `<tr>${headers
    .map(
      (h) =>
        `<th style="background:#0F294A;color:#FFFFFF;font-weight:bold;padding:8px 10px;border:1px solid #cbd5e1;text-align:left;">${escapeHtmlCell(h)}</th>`
    )
    .join('')}</tr>`;
  const tbody = rows
    .map(
      (row, rIdx) =>
        `<tr style="background:${rIdx % 2 === 0 ? '#FFFFFF' : '#F8FAFC'};">${row
          .map(
            (cell) =>
              `<td style="padding:6px 10px;border:1px solid #e2e8f0;font-family:Calibri,Arial,sans-serif;font-size:11pt;">${escapeHtmlCell(cell)}</td>`
          )
          .join('')}</tr>`
    )
    .join('');

  return `\uFEFF<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40"><head><meta charset="utf-8" /><title>${safeTitle}</title></head><body><h2 style="font-family:Georgia,serif;color:#0F294A;">${safeTitle}</h2><table style="border-collapse:collapse;width:100%;"><thead>${thead}</thead><tbody>${tbody}</tbody></table></body></html>`;
}

export function exportExcelHtmlReport(
  filename: string,
  title: string,
  headers: string[],
  rows: Array<Array<string | number>>
): void {
  const html = buildExcelHtmlDocument(title, headers, rows);
  const blob = new Blob([html], { type: 'application/vnd.ms-excel;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename.endsWith('.xls') ? filename : `${filename}.xls`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function normalizeWhatsAppDigits(rawNumber: string): string {
  const digits = String(rawNumber || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length === 10) return `91${digits}`;
  return digits;
}

export function buildWhatsAppUrl(rawNumber: string | undefined, message?: string): string {
  const normalized = normalizeWhatsAppDigits(rawNumber || '');
  const base = normalized ? `https://wa.me/${normalized}` : 'https://wa.me/';
  const trimmedMsg = (message || '').trim();
  return trimmedMsg ? `${base}?text=${encodeURIComponent(trimmedMsg)}` : base;
}

export type ErpModuleKey =
  | 'academic'
  | 'finance'
  | 'hr'
  | 'library'
  | 'inventory'
  | 'operations'
  | 'governance';

export interface ErpQueryFilters {
  academicYear?: string;
  classId?: string;
  sectionId?: string;
  dateFrom?: string;
  dateTo?: string;
  status?: string;
  search?: string;
  page?: number;
  pageSize?: number;
  orderBy?: string;
  ascending?: boolean;
}

export interface PaginatedResult<T> {
  rows: T[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface ModuleLoadResult {
  patch: Partial<SchoolDatabaseSnapshot>;
  errors: Array<{ module: ErpModuleKey; table: string; message: string }>;
}

const DEFAULT_HISTORY_LIMIT = 250;

function unwrapQuery<T>(
  module: ErpModuleKey,
  table: string,
  res: { data: T | null; error?: { message: string; code?: string } | null },
  errors: Array<{ module: ErpModuleKey; table: string; message: string }>
): T | undefined {
  if (res.error) {
    errors.push({
      module,
      table,
      message: res.error.message || `Query failed for ${table}`,
    });
    return undefined;
  }
  return res.data ?? undefined;
}

export function paginateLocalRows<T>(
  items: T[],
  page = 1,
  pageSize = 25
): PaginatedResult<T> {
  const safeSize = Math.max(1, Math.min(200, pageSize));
  const totalCount = items.length;
  const totalPages = Math.max(1, Math.ceil(totalCount / safeSize));
  const safePage = Math.max(1, Math.min(totalPages, page));
  const from = (safePage - 1) * safeSize;
  return {
    rows: items.slice(from, from + safeSize),
    totalCount,
    page: safePage,
    pageSize: safeSize,
    totalPages,
  };
}

export const schoolRepository = {
  async fetchPublicSnapshot(): Promise<SchoolDatabaseSnapshot> {
    const base = clone(INITIAL_SCHOOL_DATA);
    if (!isSupabaseConfigured || !supabase) {
      const demoSnapshot = await loadDemoSnapshot();
      inMemoryAdmissionEnquiries = clone(demoSnapshot.admissionEnquiries);
      inMemoryContactEnquiries = clone(demoSnapshot.contactEnquiries);
      return demoSnapshot;
    }

    const [
      settingsRes,
      principalRes,
      programmesRes,
      facilitiesRes,
      eventsRes,
      announcementsRes,
      galleryCatsRes,
      galleryImgsRes,
      facultyRes,
      testimonialsRes,
      achievementsRes,
      disclosuresRes,
      calendarRes,
    ] = await Promise.all([
      supabase.from('school_settings').select('*').limit(1).maybeSingle(),
      supabase.from('principal_messages').select('*').limit(1).maybeSingle(),
      supabase.from('academic_programmes').select('*').order('display_order', { ascending: true }),
      supabase.from('facilities').select('*').order('display_order', { ascending: true }),
      supabase.from('events').select('*').order('event_date', { ascending: false }),
      supabase
        .from('announcements')
        .select('*')
        .order('is_pinned', { ascending: false })
        .order('published_at', { ascending: false }),
      supabase.from('gallery_categories').select('*').order('display_order', { ascending: true }),
      supabase.from('gallery').select('*').order('display_order', { ascending: true }),
      supabase.from('faculty_profiles').select('*').order('display_order', { ascending: true }),
      supabase.from('testimonials').select('*'),
      supabase.from('achievements').select('*'),
      supabase.from('disclosure_documents').select('*').order('display_order', { ascending: true }),
      supabase.from('academic_calendar').select('*').order('event_date', { ascending: true }),
    ]);

    return {
      ...base,
      settings: (settingsRes.data as SchoolSettings | null) || base.settings,
      principal: (principalRes.data as PrincipalMessage | null) || base.principal,
      programmes:
        programmesRes.data && programmesRes.data.length > 0
          ? (programmesRes.data as AcademicProgramme[])
          : base.programmes,
      facilities:
        facilitiesRes.data && facilitiesRes.data.length > 0
          ? (facilitiesRes.data as Facility[])
          : base.facilities,
      events: (eventsRes.data as SchoolEvent[] | null) || base.events,
      announcements: (announcementsRes.data as Announcement[] | null) || base.announcements,
      galleryCategories:
        galleryCatsRes.data && galleryCatsRes.data.length > 0
          ? galleryCatsRes.data
          : base.galleryCategories,
      galleryImages:
        galleryImgsRes.data && galleryImgsRes.data.length > 0
          ? (galleryImgsRes.data as GalleryImage[])
          : base.galleryImages,
      faculty:
        facultyRes.data && facultyRes.data.length > 0
          ? (facultyRes.data as FacultyProfile[])
          : base.faculty,
      testimonials:
        testimonialsRes.data && testimonialsRes.data.length > 0
          ? (testimonialsRes.data as TestimonialItem[])
          : base.testimonials,
      achievements:
        achievementsRes.data && achievementsRes.data.length > 0
          ? (achievementsRes.data as AchievementItem[])
          : base.achievements,
      disclosures:
        disclosuresRes.data && disclosuresRes.data.length > 0
          ? (disclosuresRes.data as DisclosureDocument[])
          : base.disclosures,
      calendar:
        calendarRes.data && calendarRes.data.length > 0
          ? (calendarRes.data as AcademicCalendarItem[])
          : base.calendar,
    };
  },

  async fetchPaginatedRecords<T>(
    table: string,
    filters: ErpQueryFilters = {},
    searchColumns: string[] = []
  ): Promise<PaginatedResult<T>> {
    const page = Math.max(1, filters.page ?? 1);
    const pageSize = Math.max(1, Math.min(200, filters.pageSize ?? 25));
    const from = (page - 1) * pageSize;
    const to = from + pageSize - 1;

    if (!isSupabaseConfigured || !supabase) {
      throw new DbOperationError('Pagination RPC requires Supabase Production Mode.', {
        code: 'DEMO_MODE',
        table,
      });
    }

    let query = supabase.from(table).select('*', { count: 'exact' });
    if (filters.academicYear) query = query.eq('academic_year', filters.academicYear);
    if (filters.classId) query = query.eq('class_id', filters.classId);
    if (filters.sectionId) query = query.eq('section_id', filters.sectionId);
    if (filters.status) query = query.eq('status', filters.status);
    if (filters.dateFrom) query = query.gte('created_at', filters.dateFrom);
    if (filters.dateTo) query = query.lte('created_at', filters.dateTo);
    if (filters.search && filters.search.trim() && searchColumns.length > 0) {
      const safe = filters.search.trim().replace(/[,()%]/g, '');
      const expr = searchColumns.map((col) => `${col}.ilike.%${safe}%`).join(',');
      query = query.or(expr);
    }
    if (filters.orderBy) {
      query = query.order(filters.orderBy, { ascending: filters.ascending ?? false });
    }

    const { data, count, error } = await query.range(from, to);
    if (error) {
      throw new DbOperationError(`Failed to load ${table}: ${error.message}`, {
        code: error.code,
        table,
      });
    }

    const totalCount = count ?? (data?.length ?? 0);
    return {
      rows: (data as T[]) ?? [],
      totalCount,
      page,
      pageSize,
      totalPages: Math.max(1, Math.ceil(totalCount / pageSize)),
    };
  },

  async fetchErpModuleData(
    module: ErpModuleKey,
    role: UserRole,
    teacherCanAccessFinance = false,
    filters: ErpQueryFilters = {}
  ): Promise<ModuleLoadResult> {
    if (!isSupabaseConfigured || !supabase) {
      return { patch: {}, errors: [] };
    }

    const errors: Array<{ module: ErpModuleKey; table: string; message: string }> = [];
    const patch: Partial<SchoolDatabaseSnapshot> = {};
    const limit = Math.min(500, filters.pageSize ?? DEFAULT_HISTORY_LIMIT);

    if (module === 'academic') {
      const attendanceQuery = supabase
        .from('attendance')
        .select('*')
        .order('date', { ascending: false })
        .limit(limit);
      const boundedAttendance = filters.dateFrom
        ? attendanceQuery.gte('date', filters.dateFrom)
        : attendanceQuery;

      const [
        classesRes,
        sectionsRes,
        subjectsRes,
        studentsRes,
        teachersRes,
        parentsRes,
        studentParentsRes,
        teacherAssignmentsRes,
        timetableRes,
        timetableConstRes,
        attendanceRes,
        periodAttRes,
        subsRes,
        homeworkRes,
        submissionsRes,
        materialsRes,
        examsRes,
        examSchedulesRes,
        marksRes,
        examCommentsRes,
      ] = await Promise.all([
        supabase.from('classes').select('*').order('display_order', { ascending: true }),
        supabase.from('sections').select('*'),
        supabase.from('subjects').select('*'),
        filters.classId
          ? supabase.from('students').select('*').eq('class_id', filters.classId)
          : supabase.from('students').select('*'),
        supabase.from('teachers').select('*'),
        supabase.from('parents').select('*'),
        supabase.from('student_parents').select('*'),
        supabase.from('teacher_assignments').select('*'),
        supabase.from('timetable').select('*').order('period_number', { ascending: true }),
        supabase.from('timetable_constraints').select('*').limit(1).maybeSingle(),
        boundedAttendance,
        supabase.from('period_attendance').select('*').order('date', { ascending: false }).limit(limit),
        supabase.from('teacher_substitutions').select('*').order('date', { ascending: false }).limit(limit),
        supabase.from('homework').select('*').order('due_date', { ascending: true }).limit(limit),
        supabase.from('homework_submissions').select('*').limit(limit),
        supabase.from('study_materials').select('*').order('created_at', { ascending: false }).limit(limit),
        supabase.from('examinations').select('*').order('start_date', { ascending: false }),
        supabase.from('exam_subjects').select('*').order('exam_date', { ascending: true }),
        supabase.from('marks').select('*').limit(limit * 4),
        supabase.from('exam_report_comments').select('*').limit(limit),
      ]);

      const setIf = <K extends keyof SchoolDatabaseSnapshot>(
        key: K,
        value: SchoolDatabaseSnapshot[K] | undefined
      ) => {
        if (value !== undefined) patch[key] = value;
      };
      setIf('classes', unwrapQuery('academic', 'classes', classesRes, errors) as SchoolClass[] | undefined);
      setIf('sections', unwrapQuery('academic', 'sections', sectionsRes, errors) as SchoolSection[] | undefined);
      setIf('subjects', unwrapQuery('academic', 'subjects', subjectsRes, errors) as SubjectItem[] | undefined);
      setIf('students', unwrapQuery('academic', 'students', studentsRes, errors) as StudentRecord[] | undefined);
      setIf('teachers', unwrapQuery('academic', 'teachers', teachersRes, errors) as TeacherRecord[] | undefined);
      setIf('parents', unwrapQuery('academic', 'parents', parentsRes, errors) as ParentRecord[] | undefined);
      setIf('studentParents', unwrapQuery('academic', 'student_parents', studentParentsRes, errors) as StudentParentLink[] | undefined);
      setIf('teacherAssignments', unwrapQuery('academic', 'teacher_assignments', teacherAssignmentsRes, errors) as TeacherAssignment[] | undefined);
      setIf('timetable', unwrapQuery('academic', 'timetable', timetableRes, errors) as TimetableSlot[] | undefined);
      setIf('timetableConstraints', unwrapQuery('academic', 'timetable_constraints', timetableConstRes, errors) as TimetableConstraintConfig | undefined);
      setIf('attendance', unwrapQuery('academic', 'attendance', attendanceRes, errors) as AttendanceRecord[] | undefined);
      setIf('periodAttendance', unwrapQuery('academic', 'period_attendance', periodAttRes, errors) as PeriodAttendanceRecord[] | undefined);
      setIf('substituteAssignments', unwrapQuery('academic', 'teacher_substitutions', subsRes, errors) as TeacherSubstituteAssignment[] | undefined);
      setIf('homework', unwrapQuery('academic', 'homework', homeworkRes, errors) as HomeworkItem[] | undefined);
      setIf('homeworkSubmissions', unwrapQuery('academic', 'homework_submissions', submissionsRes, errors) as HomeworkSubmission[] | undefined);
      setIf('studyMaterials', unwrapQuery('academic', 'study_materials', materialsRes, errors) as StudyMaterialItem[] | undefined);
      setIf('examinations', unwrapQuery('academic', 'examinations', examsRes, errors) as ExaminationItem[] | undefined);
      setIf('examSchedules', unwrapQuery('academic', 'exam_subjects', examSchedulesRes, errors) as ExamScheduleItem[] | undefined);
      setIf('marks', unwrapQuery('academic', 'marks', marksRes, errors) as MarkRecord[] | undefined);
      setIf('examReportComments', unwrapQuery('academic', 'exam_report_comments', examCommentsRes, errors) as ExamReportComment[] | undefined);
    }

    if (module === 'finance') {
      const canFetchFinance = canRoleAccessAccounting(role, teacherCanAccessFinance) || role === 'parent';
      const canViewExecutiveFinance = role === 'super_admin' || role === 'accountant' || role === 'principal';
      if (!canFetchFinance) return { patch, errors };

      const [
        sessionsRes,
        upiRes,
        feeCatsRes,
        feeStructuresRes,
        feeRecordsRes,
        feePaymentsRes,
        sfaRes,
        discountsRes,
        submissionsPayRes,
        offlinePayRes,
        receiptsRes,
        refundsRes,
        remindersRes,
      ] = await Promise.all([
        supabase.from('academic_sessions').select('*').order('start_date', { ascending: true }),
        supabase.from('upi_payment_configs').select('*'),
        supabase.from('fee_categories').select('*').order('display_order', { ascending: true }),
        supabase.from('fee_structures').select('*'),
        supabase.from('fee_records').select('*').limit(limit * 2),
        supabase.from('fee_payments').select('*').order('paid_at', { ascending: false }).limit(limit),
        supabase.from('student_fee_assignments').select('*').order('due_date', { ascending: true }).limit(limit * 2),
        supabase.from('discounts_concessions').select('*').order('created_at', { ascending: false }).limit(limit),
        supabase.from('payment_submissions').select('*').order('created_at', { ascending: false }).limit(limit),
        supabase.from('offline_payments').select('*').order('recorded_at', { ascending: false }).limit(limit),
        supabase.from('fee_receipts').select('*').order('created_at', { ascending: false }).limit(limit),
        supabase.from('refund_requests').select('*').order('created_at', { ascending: false }).limit(limit),
        supabase.from('fee_reminders').select('*').order('created_at', { ascending: false }).limit(limit),
      ]);

      const setIf = <K extends keyof SchoolDatabaseSnapshot>(
        key: K,
        value: SchoolDatabaseSnapshot[K] | undefined
      ) => {
        if (value !== undefined) patch[key] = value;
      };
      setIf('academicSessions', unwrapQuery('finance', 'academic_sessions', sessionsRes, errors) as AcademicSession[] | undefined);
      setIf('upiConfigs', unwrapQuery('finance', 'upi_payment_configs', upiRes, errors) as UpiPaymentConfig[] | undefined);
      setIf('feeCategories', unwrapQuery('finance', 'fee_categories', feeCatsRes, errors) as FeeComponentCategory[] | undefined);
      setIf('feeStructures', unwrapQuery('finance', 'fee_structures', feeStructuresRes, errors) as FeeStructure[] | undefined);
      setIf('feeRecords', unwrapQuery('finance', 'fee_records', feeRecordsRes, errors) as FeeRecord[] | undefined);
      setIf('feePayments', unwrapQuery('finance', 'fee_payments', feePaymentsRes, errors) as FeePayment[] | undefined);
      setIf('studentFeeAssignments', unwrapQuery('finance', 'student_fee_assignments', sfaRes, errors) as StudentFeeAssignment[] | undefined);
      setIf('discounts', unwrapQuery('finance', 'discounts_concessions', discountsRes, errors) as DiscountConcession[] | undefined);
      setIf('paymentSubmissions', unwrapQuery('finance', 'payment_submissions', submissionsPayRes, errors) as PaymentSubmission[] | undefined);
      setIf('offlinePayments', unwrapQuery('finance', 'offline_payments', offlinePayRes, errors) as OfflinePayment[] | undefined);
      setIf('feeReceipts', unwrapQuery('finance', 'fee_receipts', receiptsRes, errors) as FeeReceipt[] | undefined);
      setIf('refundRequests', unwrapQuery('finance', 'refund_requests', refundsRes, errors) as RefundRequest[] | undefined);
      setIf('feeReminders', unwrapQuery('finance', 'fee_reminders', remindersRes, errors) as FeeReminder[] | undefined);

      if (canRoleAccessAccounting(role, teacherCanAccessFinance)) {
        const [reconRes, acctAuditRes] = await Promise.all([
          supabase.from('reconciliation_records').select('*').order('reconciled_at', { ascending: false }).limit(limit),
          supabase.from('accounting_audit_logs').select('*').order('created_at', { ascending: false }).limit(200),
        ]);
        setIf('reconciliationRecords', unwrapQuery('finance', 'reconciliation_records', reconRes, errors) as ReconciliationRecord[] | undefined);
        setIf('accountingAuditLogs', unwrapQuery('finance', 'accounting_audit_logs', acctAuditRes, errors) as AccountingAuditLog[] | undefined);
      }

      if (canViewExecutiveFinance) {
        const [expensesRes, budgetsRes, salStructRes, payrollRes] = await Promise.all([
          supabase.from('expenses').select('*').order('expense_date', { ascending: false }).limit(limit),
          supabase.from('department_budgets').select('*'),
          supabase.from('employee_salary_structures').select('*'),
          supabase.from('payroll_runs').select('*').order('created_at', { ascending: false }).limit(60),
        ]);
        setIf('expenses', unwrapQuery('finance', 'expenses', expensesRes, errors) as ExpenseRecord[] | undefined);
        setIf('departmentBudgets', unwrapQuery('finance', 'department_budgets', budgetsRes, errors) as DepartmentBudget[] | undefined);
        setIf('salaryStructures', unwrapQuery('finance', 'employee_salary_structures', salStructRes, errors) as EmployeeSalaryStructure[] | undefined);
        setIf('payrollRuns', unwrapQuery('finance', 'payroll_runs', payrollRes, errors) as PayrollRunRecord[] | undefined);
      }
    }

    if (module === 'hr') {
      const [deptsRes, employeesRes, empAttendanceRes, leaveAppsRes, empTasksRes] = await Promise.all([
        supabase.from('departments').select('*'),
        supabase.from('employees').select('*'),
        supabase.from('employee_attendance').select('*').order('date', { ascending: false }).limit(limit),
        supabase.from('leave_applications').select('*').order('created_at', { ascending: false }).limit(limit),
        supabase.from('employee_tasks').select('*').order('due_date', { ascending: true }).limit(limit),
      ]);
      const setIf = <K extends keyof SchoolDatabaseSnapshot>(
        key: K,
        value: SchoolDatabaseSnapshot[K] | undefined
      ) => {
        if (value !== undefined) patch[key] = value;
      };
      setIf('departments', unwrapQuery('hr', 'departments', deptsRes, errors) as Department[] | undefined);
      setIf('employees', unwrapQuery('hr', 'employees', employeesRes, errors) as EmployeeRecord[] | undefined);
      setIf('employeeAttendance', unwrapQuery('hr', 'employee_attendance', empAttendanceRes, errors) as EmployeeAttendanceRecord[] | undefined);
      setIf('leaveApplications', unwrapQuery('hr', 'leave_applications', leaveAppsRes, errors) as LeaveApplication[] | undefined);
      setIf('employeeTasks', unwrapQuery('hr', 'employee_tasks', empTasksRes, errors) as EmployeeTask[] | undefined);
    }

    if (module === 'library') {
      const [libBooksRes, libIssuesRes] = await Promise.all([
        supabase.from('library_books').select('*').order('title', { ascending: true }).limit(limit * 2),
        supabase.from('library_issues').select('*').order('issue_date', { ascending: false }).limit(limit),
      ]);
      const b = unwrapQuery('library', 'library_books', libBooksRes, errors);
      const i = unwrapQuery('library', 'library_issues', libIssuesRes, errors);
      if (b !== undefined) patch.libraryBooks = b as LibraryBook[];
      if (i !== undefined) patch.libraryIssues = i as LibraryIssueRecord[];
    }

    if (module === 'inventory') {
      const [invAssetsRes, invTxRes] = await Promise.all([
        supabase.from('inventory_assets').select('*').limit(limit),
        supabase.from('inventory_transactions').select('*').order('transaction_date', { ascending: false }).limit(limit),
      ]);
      const a = unwrapQuery('inventory', 'inventory_assets', invAssetsRes, errors);
      const t = unwrapQuery('inventory', 'inventory_transactions', invTxRes, errors);
      if (a !== undefined) patch.inventoryAssets = a as InventoryAsset[];
      if (t !== undefined) patch.inventoryTransactions = t as InventoryTransaction[];
    }

    if (module === 'operations') {
      const [
        messagesRes,
        notificationsRes,
        rfidDevicesRes,
        rfidCardsRes,
        rfidEventsRes,
        vehiclesRes,
        driversRes,
        routesRes,
        stopsRes,
        studentTransportRes,
        certTemplatesRes,
        issuedCertsRes,
        docsRes,
      ] = await Promise.all([
        supabase.from('messages').select('*').order('created_at', { ascending: false }).limit(limit),
        supabase.from('notifications').select('*').order('created_at', { ascending: false }).limit(limit),
        supabase.from('rfid_devices').select('*'),
        supabase.from('rfid_cards').select('*').order('issued_at', { ascending: false }).limit(limit),
        supabase.from('rfid_events').select('*').order('event_timestamp', { ascending: false }).limit(200),
        supabase.from('transport_vehicles').select('*'),
        supabase.from('transport_drivers').select('*'),
        supabase.from('transport_routes').select('*'),
        supabase.from('transport_stops').select('*').order('stop_order', { ascending: true }),
        supabase.from('student_transport_assignments').select('*'),
        supabase.from('certificate_templates').select('*'),
        supabase.from('issued_certificates').select('*').order('created_at', { ascending: false }).limit(limit),
        supabase.from('managed_documents').select('*').order('created_at', { ascending: false }).limit(limit),
      ]);

      const setIf = <K extends keyof SchoolDatabaseSnapshot>(
        key: K,
        value: SchoolDatabaseSnapshot[K] | undefined
      ) => {
        if (value !== undefined) patch[key] = value;
      };
      setIf('messages', unwrapQuery('operations', 'messages', messagesRes, errors) as PortalMessage[] | undefined);
      setIf('notifications', unwrapQuery('operations', 'notifications', notificationsRes, errors) as NotificationItem[] | undefined);
      setIf('rfidDevices', unwrapQuery('operations', 'rfid_devices', rfidDevicesRes, errors) as RfidDevice[] | undefined);
      setIf('rfidCards', unwrapQuery('operations', 'rfid_cards', rfidCardsRes, errors) as RfidCard[] | undefined);
      setIf('rfidEvents', unwrapQuery('operations', 'rfid_events', rfidEventsRes, errors) as RfidAttendanceEvent[] | undefined);
      setIf('transportVehicles', unwrapQuery('operations', 'transport_vehicles', vehiclesRes, errors) as TransportVehicle[] | undefined);
      setIf('transportDrivers', unwrapQuery('operations', 'transport_drivers', driversRes, errors) as TransportDriver[] | undefined);
      setIf('transportRoutes', unwrapQuery('operations', 'transport_routes', routesRes, errors) as TransportRoute[] | undefined);
      setIf('transportStops', unwrapQuery('operations', 'transport_stops', stopsRes, errors) as TransportStop[] | undefined);
      setIf('studentTransport', unwrapQuery('operations', 'student_transport_assignments', studentTransportRes, errors) as StudentTransportAssignment[] | undefined);
      setIf('certificateTemplates', unwrapQuery('operations', 'certificate_templates', certTemplatesRes, errors) as CertificateTemplate[] | undefined);
      setIf('issuedCertificates', unwrapQuery('operations', 'issued_certificates', issuedCertsRes, errors) as IssuedCertificate[] | undefined);
      setIf('managedDocuments', unwrapQuery('operations', 'managed_documents', docsRes, errors) as ManagedDocument[] | undefined);

      if (role === 'admin' || role === 'super_admin' || role === 'principal') {
        const [admAppsRes, rfidLogsRes, notifLogsRes, docLogsRes] = await Promise.all([
          supabase.from('admission_applications').select('*').order('created_at', { ascending: false }).limit(limit),
          supabase.from('rfid_device_logs').select('*').order('created_at', { ascending: false }).limit(150),
          supabase.from('notification_delivery_logs').select('*').order('created_at', { ascending: false }).limit(100),
          supabase.from('document_activity_logs').select('*').order('created_at', { ascending: false }).limit(100),
        ]);
        setIf('admissionApplications', unwrapQuery('operations', 'admission_applications', admAppsRes, errors) as AdmissionApplication[] | undefined);
        setIf('rfidDeviceLogs', unwrapQuery('operations', 'rfid_device_logs', rfidLogsRes, errors) as RfidDeviceLog[] | undefined);
        setIf('notificationDeliveryLogs', unwrapQuery('operations', 'notification_delivery_logs', notifLogsRes, errors) as NotificationDeliveryLog[] | undefined);
        setIf('documentActivityLogs', unwrapQuery('operations', 'document_activity_logs', docLogsRes, errors) as DocumentActivityLog[] | undefined);
      }
    }

    if (module === 'governance') {
      const principalPermRes = await supabase.from('principal_permissions').select('*').limit(1).maybeSingle();
      const pp = unwrapQuery('governance', 'principal_permissions', principalPermRes, errors);
      if (pp !== undefined) patch.principalPermissions = pp as PrincipalPermissions;

      if (role === 'admin' || role === 'super_admin') {
        const auditRes = await supabase.from('audit_logs').select('*').order('created_at', { ascending: false }).limit(100);
        const a = unwrapQuery('governance', 'audit_logs', auditRes, errors);
        if (a !== undefined) patch.auditLogs = a as AuditLogItem[];
      }
      if (role === 'super_admin') {
        const [secLogsRes, rolePermRes] = await Promise.all([
          supabase.from('security_login_attempts').select('*').order('created_at', { ascending: false }).limit(150),
          supabase.from('role_permission_rules').select('*'),
        ]);
        const s = unwrapQuery('governance', 'security_login_attempts', secLogsRes, errors);
        const r = unwrapQuery('governance', 'role_permission_rules', rolePermRes, errors);
        if (s !== undefined) patch.securityLoginAttempts = s as SecurityLoginAttempt[];
        if (r !== undefined) patch.rolePermissionRules = r as RolePermissionRule[];
      }
    }

    return { patch, errors };
  },

  async fetchAuthenticatedErpSnapshotWithDiagnostics(
    role: UserRole,
    teacherCanAccessFinance = false,
    modules?: ErpModuleKey[]
  ): Promise<ModuleLoadResult> {
    if (!isSupabaseConfigured || !supabase) {
      return { patch: {}, errors: [] };
    }

    const defaultModules: ErpModuleKey[] =
      role === 'accountant'
        ? ['academic', 'finance', 'hr', 'inventory', 'governance']
        : role === 'librarian'
        ? ['academic', 'library', 'operations']
        : role === 'parent' || role === 'student'
        ? ['academic', 'finance', 'library', 'operations']
        : role === 'employee'
        ? ['hr', 'library', 'operations']
        : ['academic', 'finance', 'hr', 'library', 'inventory', 'operations', 'governance'];

    const targetModules = modules ?? defaultModules;
    const results = await Promise.all(
      targetModules.map((mod) =>
        this.fetchErpModuleData(mod, role, teacherCanAccessFinance)
      )
    );

    const combinedPatch: Partial<SchoolDatabaseSnapshot> = {};
    const combinedErrors: Array<{ module: ErpModuleKey; table: string; message: string }> = [];
    for (const res of results) {
      Object.assign(combinedPatch, res.patch);
      combinedErrors.push(...res.errors);
    }

    return { patch: combinedPatch, errors: combinedErrors };
  },

  async fetchAuthenticatedErpSnapshot(
    role: UserRole,
    _currentSnapshot: SchoolDatabaseSnapshot,
    teacherCanAccessFinance = false
  ): Promise<Partial<SchoolDatabaseSnapshot>> {
    const { patch, errors } = await this.fetchAuthenticatedErpSnapshotWithDiagnostics(
      role,
      teacherCanAccessFinance
    );
    if (errors.length > 0 && isSupabaseConfigured) {
      throw new DbOperationError(
        `Database error in ${errors.map((e) => `${e.module}.${e.table}`).slice(0, 4).join(', ')}: ${errors[0].message}`,
        { code: 'PARTIAL_QUERY_FAILURE', module: errors[0].module, table: errors[0].table }
      );
    }
    return patch;
  },

  async fetchDashboardAttendanceSummaryRpc(dateFrom?: string, dateTo?: string, classId?: string) {
    if (!isSupabaseConfigured || !supabase) return null;
    const { data, error } = await supabase.rpc('get_dashboard_attendance_summary', {
      p_date_from: dateFrom ?? null,
      p_date_to: dateTo ?? null,
      p_class_id: classId ?? null,
    });
    if (error) throw new DbOperationError(error.message, { code: error.code, table: 'rpc:attendance_summary' });
    return data;
  },

  async fetchFinancePnlSummaryRpc(dateFrom: string, dateTo: string) {
    if (!isSupabaseConfigured || !supabase) return null;
    const { data, error } = await supabase.rpc('get_finance_pnl_summary', {
      p_date_from: dateFrom,
      p_date_to: dateTo,
    });
    if (error) throw new DbOperationError(error.message, { code: error.code, table: 'rpc:finance_pnl_summary' });
    return data;
  },

  async uploadPrivateDocument(ownerFolder: string, file: File): Promise<{ path: string; signedUrl: string }> {
    const allowed = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'];
    if (!allowed.includes(file.type)) {
      throw new Error('Only PDF, JPG, PNG, or WebP documents are permitted.');
    }
    if (file.size > 15 * 1024 * 1024) {
      throw new Error('Document must be 15 MB or smaller.');
    }
    if (!isSupabaseConfigured || !supabase) {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Unable to read document.'));
        reader.readAsDataURL(file);
      });
      return {
        path: `preview/${ownerFolder}/${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`,
        signedUrl: dataUrl,
      };
    }

    const safeExt = file.name.split('.').pop()?.replace(/[^a-zA-Z0-9]/g, '') || 'pdf';
    const safeFolder = ownerFolder.replace(/[^a-zA-Z0-9_-]/g, '');
    const filePath = `${safeFolder}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${safeExt}`;

    const { error } = await supabase.storage.from('student-documents').upload(filePath, file, {
      cacheControl: '300',
      upsert: false,
    });
    if (error) throw new DbOperationError(error.message, { code: 'STORAGE_UPLOAD', table: 'student-documents' });

    const { data, error: signErr } = await supabase.storage
      .from('student-documents')
      .createSignedUrl(filePath, 900); // 15-minute short-lived signed URL
    if (signErr) throw new DbOperationError(signErr.message, { code: 'STORAGE_SIGN', table: 'student-documents' });
    return { path: filePath, signedUrl: data.signedUrl };
  },

  async getSignedDocumentUrl(path: string, fallbackUrl = ''): Promise<string> {
    if (!path || path.startsWith('preview/') || !isSupabaseConfigured || !supabase) {
      return fallbackUrl;
    }
    const { data, error } = await supabase.storage
      .from('student-documents')
      .createSignedUrl(path, 900);
    if (error || !data?.signedUrl) {
      throw new DbOperationError(error?.message || 'Unable to generate signed document URL.', {
        code: 'STORAGE_SIGN',
        table: 'student-documents',
      });
    }
    return data.signedUrl;
  },

  async fetchAdminEnquiries(): Promise<{
    admissionEnquiries: AdmissionEnquiry[];
    contactEnquiries: ContactEnquiry[];
  }> {
    if (!isSupabaseConfigured || !supabase) {
      return {
        admissionEnquiries: clone(inMemoryAdmissionEnquiries),
        contactEnquiries: clone(inMemoryContactEnquiries),
      };
    }

    const [admRes, conRes] = await Promise.all([
      supabase.from('admission_enquiries').select('*').order('created_at', { ascending: false }),
      supabase.from('contact_enquiries').select('*').order('created_at', { ascending: false }),
    ]);

    if (admRes.error) throw new Error(admRes.error.message);
    if (conRes.error) throw new Error(conRes.error.message);

    return {
      admissionEnquiries: (admRes.data as AdmissionEnquiry[]) || [],
      contactEnquiries: (conRes.data as ContactEnquiry[]) || [],
    };
  },

  async submitAdmissionEnquiry(input: {
    student_name: string;
    date_of_birth: string;
    class_applying_for: string;
    parent_name: string;
    phone: string;
    email: string;
    previous_school: string;
    message: string;
    honeypot?: string;
  }): Promise<{ ok: boolean; referenceId: string }> {
    if (input.honeypot && input.honeypot.trim().length > 0) {
      throw new Error('Submission rejected by spam protection.');
    }

    const cleanPhone = input.phone.replace(/[^\d+\-\s()]/g, '').trim();
    if (input.student_name.trim().length < 2) throw new Error('Please enter the student name.');
    if (!input.date_of_birth) throw new Error('Please provide date of birth.');
    if (!input.class_applying_for.trim()) throw new Error('Please select the class applying for.');
    if (input.parent_name.trim().length < 2) throw new Error('Please enter parent/guardian name.');
    if (cleanPhone.length < 7) throw new Error('Please enter a valid contact phone number.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email.trim())) {
      throw new Error('Please enter a valid email address.');
    }

    const payload = {
      student_name: input.student_name.trim(),
      date_of_birth: input.date_of_birth,
      class_applying_for: input.class_applying_for.trim(),
      parent_name: input.parent_name.trim(),
      phone: cleanPhone,
      email: input.email.trim().toLowerCase(),
      previous_school: input.previous_school.trim(),
      message: input.message.trim(),
      status: 'New' as const,
    };

    if (!isSupabaseConfigured || !supabase) {
      const id = crypto.randomUUID ? crypto.randomUUID() : `adm-${Date.now()}`;
      const now = new Date().toISOString();
      const record: AdmissionEnquiry = { ...payload, id, internal_notes: '', created_at: now, updated_at: now };
      inMemoryAdmissionEnquiries = [record, ...inMemoryAdmissionEnquiries];
      const snapshot = await loadDemoSnapshot();
      await saveDemoSnapshot({
        ...snapshot,
        admissionEnquiries: [record, ...snapshot.admissionEnquiries],
      });
      return { ok: true, referenceId: id.slice(0, 8).toUpperCase() };
    }

    const { error } = await supabase.from('admission_enquiries').insert([payload]);
    if (error) throw new Error(error.message || 'Could not submit admission enquiry.');
    return { ok: true, referenceId: `ADM-${Date.now().toString().slice(-6)}` };
  },

  async submitContactEnquiry(input: {
    full_name: string;
    phone: string;
    email: string;
    subject: string;
    message: string;
    honeypot?: string;
  }): Promise<{ ok: boolean; referenceId: string }> {
    if (input.honeypot && input.honeypot.trim().length > 0) {
      throw new Error('Submission rejected by spam protection.');
    }

    const cleanPhone = input.phone.replace(/[^\d+\-\s()]/g, '').trim();
    if (input.full_name.trim().length < 2) throw new Error('Please enter your full name.');
    if (cleanPhone.length < 7) throw new Error('Please enter a valid phone number.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email.trim())) {
      throw new Error('Please enter a valid email address.');
    }
    if (input.message.trim().length < 5) throw new Error('Please enter a brief message.');

    const payload = {
      full_name: input.full_name.trim(),
      phone: cleanPhone,
      email: input.email.trim().toLowerCase(),
      subject: input.subject.trim() || 'General Enquiry',
      message: input.message.trim(),
      status: 'New' as const,
    };

    if (!isSupabaseConfigured || !supabase) {
      const id = crypto.randomUUID ? crypto.randomUUID() : `con-${Date.now()}`;
      const now = new Date().toISOString();
      const record: ContactEnquiry = { ...payload, id, internal_notes: '', created_at: now, updated_at: now };
      inMemoryContactEnquiries = [record, ...inMemoryContactEnquiries];
      const snapshot = await loadDemoSnapshot();
      await saveDemoSnapshot({
        ...snapshot,
        contactEnquiries: [record, ...snapshot.contactEnquiries],
      });
      return { ok: true, referenceId: id.slice(0, 8).toUpperCase() };
    }

    const { error } = await supabase.from('contact_enquiries').insert([payload]);
    if (error) throw new Error(error.message || 'Could not submit contact enquiry.');
    return { ok: true, referenceId: `CON-${Date.now().toString().slice(-6)}` };
  },

  persistPublicCms(snapshot: SchoolDatabaseSnapshot): void {
    if (!isSupabaseConfigured) {
      saveLocalPublicCms(snapshot);
      void saveDemoSnapshot(snapshot);
    }
  },

  async persistDemoFullSnapshot(snapshot: SchoolDatabaseSnapshot): Promise<void> {
    if (!isSupabaseConfigured) {
      await saveDemoSnapshot(snapshot);
    }
  },

  async resetDemoWorkspace(): Promise<SchoolDatabaseSnapshot> {
    if (isSupabaseConfigured) {
      throw new Error('Cannot reset demo data while Production Mode is active.');
    }
    const fresh = await resetDemoSnapshot();
    inMemoryAdmissionEnquiries = clone(fresh.admissionEnquiries);
    inMemoryContactEnquiries = clone(fresh.contactEnquiries);
    return fresh;
  },

  async updateSettings(next: SchoolSettings): Promise<SchoolSettings> {
    const updated = { ...next, updated_at: new Date().toISOString() };
    if (!isSupabaseConfigured || !supabase) return updated;
    const { data, error } = await supabase.from('school_settings').upsert(updated).select().single();
    if (error) throw new Error(error.message);
    return data as SchoolSettings;
  },

  async updatePrincipal(next: PrincipalMessage): Promise<PrincipalMessage> {
    const updated = { ...next, updated_at: new Date().toISOString() };
    if (!isSupabaseConfigured || !supabase) return updated;
    const { data, error } = await supabase.from('principal_messages').upsert(updated).select().single();
    if (error) throw new Error(error.message);
    return data as PrincipalMessage;
  },

  async upsertProgramme(prog: AcademicProgramme): Promise<AcademicProgramme> {
    const updated = { ...prog, updated_at: new Date().toISOString() };
    if (!isSupabaseConfigured || !supabase) return updated;
    const { data, error } = await supabase.from('academic_programmes').upsert(updated).select().single();
    if (error) throw new Error(error.message);
    return data as AcademicProgramme;
  },

  async upsertFacility(fac: Facility): Promise<Facility> {
    const updated = { ...fac, updated_at: new Date().toISOString() };
    if (!isSupabaseConfigured || !supabase) return updated;
    const { data, error } = await supabase.from('facilities').upsert(updated).select().single();
    if (error) throw new Error(error.message);
    return data as Facility;
  },

  async upsertAnnouncement(item: Announcement): Promise<Announcement> {
    const updated = { ...item, updated_at: new Date().toISOString() };
    if (!isSupabaseConfigured || !supabase) return updated;
    const { data, error } = await supabase.from('announcements').upsert(updated).select().single();
    if (error) throw new Error(error.message);
    return data as Announcement;
  },

  async deleteAnnouncement(id: string): Promise<void> {
    if (!isSupabaseConfigured || !supabase) return;
    const { error } = await supabase.from('announcements').delete().eq('id', id);
    if (error) throw new Error(error.message);
  },

  async upsertEvent(item: SchoolEvent): Promise<SchoolEvent> {
    const updated = { ...item, updated_at: new Date().toISOString() };
    if (!isSupabaseConfigured || !supabase) return updated;
    const { data, error } = await supabase.from('events').upsert(updated).select().single();
    if (error) throw new Error(error.message);
    return data as SchoolEvent;
  },

  async deleteEvent(id: string): Promise<void> {
    if (!isSupabaseConfigured || !supabase) return;
    const { error } = await supabase.from('events').delete().eq('id', id);
    if (error) throw new Error(error.message);
  },

  async upsertGalleryImage(item: GalleryImage): Promise<GalleryImage> {
    if (!isSupabaseConfigured || !supabase) return item;
    const { data, error } = await supabase.from('gallery').upsert(item).select().single();
    if (error) throw new Error(error.message);
    return data as GalleryImage;
  },

  async deleteGalleryImage(id: string): Promise<void> {
    if (!isSupabaseConfigured || !supabase) return;
    const { error } = await supabase.from('gallery').delete().eq('id', id);
    if (error) throw new Error(error.message);
  },

  async upsertDisclosure(doc: DisclosureDocument): Promise<DisclosureDocument> {
    const updated = { ...doc, updated_at: new Date().toISOString() };
    if (!isSupabaseConfigured || !supabase) return updated;
    const { data, error } = await supabase.from('disclosure_documents').upsert(updated).select().single();
    if (error) throw new Error(error.message);
    return data as DisclosureDocument;
  },

  async updateAdmissionEnquiryStatus(
    id: string,
    status: EnquiryStatus,
    internal_notes: string
  ): Promise<void> {
    if (!isSupabaseConfigured || !supabase) {
      inMemoryAdmissionEnquiries = inMemoryAdmissionEnquiries.map((row) =>
        row.id === id ? { ...row, status, internal_notes, updated_at: new Date().toISOString() } : row
      );
      return;
    }
    const { error } = await supabase
      .from('admission_enquiries')
      .update({ status, internal_notes })
      .eq('id', id);
    if (error) throw new Error(error.message);
  },

  async updateContactEnquiryStatus(
    id: string,
    status: EnquiryStatus,
    internal_notes: string
  ): Promise<void> {
    if (!isSupabaseConfigured || !supabase) {
      inMemoryContactEnquiries = inMemoryContactEnquiries.map((row) =>
        row.id === id ? { ...row, status, internal_notes, updated_at: new Date().toISOString() } : row
      );
      return;
    }
    const { error } = await supabase
      .from('contact_enquiries')
      .update({ status, internal_notes })
      .eq('id', id);
    if (error) throw new Error(error.message);
  },

  // Generic Supabase table upsert helper for ERP entities
  async syncTableUpsert<T extends Record<string, unknown>>(table: string, record: T): Promise<void> {
    if (!isSupabaseConfigured || !supabase) return;
    const { error } = await supabase.from(table).upsert(record);
    if (error) throw new Error(error.message);
  },

  async syncTableDelete(table: string, id: string): Promise<void> {
    if (!isSupabaseConfigured || !supabase) return;
    const { error } = await supabase.from(table).delete().eq('id', id);
    if (error) throw new Error(error.message);
  },

  async uploadFile(
    bucket: 'school-media' | 'disclosure-docs' | 'academic-materials',
    file: File
  ): Promise<string> {
    if (bucket === 'school-media') {
      if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
        throw new Error('Only JPG, PNG, or WebP images are permitted.');
      }
      if (file.size > 5 * 1024 * 1024) throw new Error('Image must be 5 MB or smaller.');
    } else if (bucket === 'disclosure-docs') {
      if (file.type !== 'application/pdf') {
        throw new Error('Only PDF documents are permitted for disclosures.');
      }
      if (file.size > 10 * 1024 * 1024) throw new Error('PDF document must be 10 MB or smaller.');
    } else {
      if (!['application/pdf', 'image/jpeg', 'image/png'].includes(file.type)) {
        throw new Error('Only PDF, JPG, or PNG files are permitted.');
      }
      if (file.size > 15 * 1024 * 1024) throw new Error('File must be 15 MB or smaller.');
    }

    if (!isSupabaseConfigured || !supabase) {
      return await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Unable to read file.'));
        reader.readAsDataURL(file);
      });
    }

    const safeExt = file.name.split('.').pop()?.replace(/[^a-zA-Z0-9]/g, '') || 'bin';
    const filePath = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${safeExt}`;

    const { error } = await supabase.storage.from(bucket).upload(filePath, file, {
      cacheControl: '3600',
      upsert: false,
    });
    if (error) throw new Error(error.message);

    const { data } = supabase.storage.from(bucket).getPublicUrl(filePath);
    return data.publicUrl;
  },

  async uploadPaymentScreenshot(file: File): Promise<{ path: string; signedUrl: string }> {
    const allowed = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
    if (!allowed.includes(file.type)) {
      throw new Error('Only JPG, PNG, WebP images or PDF screenshots are permitted.');
    }
    if (file.size > 5 * 1024 * 1024) {
      throw new Error('Payment screenshot must be 5 MB or smaller.');
    }

    if (!isSupabaseConfigured || !supabase) {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Unable to read payment screenshot.'));
        reader.readAsDataURL(file);
      });
      return {
        path: `preview/${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`,
        signedUrl: dataUrl,
      };
    }

    const safeExt = file.name.split('.').pop()?.replace(/[^a-zA-Z0-9]/g, '') || 'png';
    const filePath = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${safeExt}`;

    const { error } = await supabase.storage.from('payment-screenshots').upload(filePath, file, {
      cacheControl: '3600',
      upsert: false,
    });
    if (error) throw new Error(error.message);

    const { data, error: signErr } = await supabase.storage
      .from('payment-screenshots')
      .createSignedUrl(filePath, 3600);
    if (signErr) throw new Error(signErr.message);

    return { path: filePath, signedUrl: data.signedUrl };
  },

  async getSignedScreenshotUrl(path: string, fallbackUrl = ''): Promise<string> {
    if (!path || path.startsWith('preview/') || !isSupabaseConfigured || !supabase) {
      return fallbackUrl;
    }
    const { data, error } = await supabase.storage
      .from('payment-screenshots')
      .createSignedUrl(path, 3600);
    if (error || !data?.signedUrl) return fallbackUrl;
    return data.signedUrl;
  },
};
