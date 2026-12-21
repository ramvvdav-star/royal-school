export type PublishStatus = 'published' | 'draft';
export type EnquiryStatus = 'New' | 'Contacted' | 'In progress' | 'Closed';
export type UserRole =
  | 'super_admin'
  | 'admin'
  | 'accountant'
  | 'principal'
  | 'teacher'
  | 'parent'
  | 'student'
  | 'librarian'
  | 'employee';
export type AttendanceStatus = 'Present' | 'Absent' | 'Late';
export type FeeStatus = 'Paid' | 'Pending' | 'Partial' | 'Overdue';

export interface SocialLinks {
  facebook: string;
  instagram: string;
  youtube: string;
  linkedin: string;
}

export interface HomeSectionContent {
  heroHeading: string;
  heroSubheading: string;
  introHeading: string;
  introParagraphs: string[];
  philosophyHeading: string;
  philosophyPillars: Array<{
    number: string;
    title: string;
    description: string;
  }>;
  whyChooseHeading: string;
  whyChoosePillars: Array<{
    title: string;
    description: string;
  }>;
  beyondAcademicsIntro: string;
  beyondAcademicsCategories: Array<{
    title: string;
    description: string;
    confirmed: boolean;
  }>;
  admissionsCtaHeading: string;
  admissionsCtaDescription: string;
  admissionsOpenBanner: string;
}

export interface VisionMissionContent {
  vision: string;
  mission: string;
  coreValues: Array<{
    title: string;
    description: string;
  }>;
  educationalPhilosophy: string;
  studentDevelopment: string;
  parentPartnership: string;
  communityResponsibility: string;
}

export interface AdmissionsConfig {
  welcomeText: string;
  eligibilityNote: string;
  availableClassesNote: string;
  availableClasses: string[];
  processSteps: Array<{
    step: string;
    title: string;
    description: string;
  }>;
  requiredDocuments: Array<{
    document: string;
    note: string;
    required: boolean;
  }>;
  faqs: Array<{
    question: string;
    answer: string;
  }>;
}

export interface SchoolSettings {
  id: string;
  school_name: string;
  short_name: string;
  tagline: string;
  alt_headline: string;
  supporting_message: string;
  established_year: number;
  opening_date: string;
  board: string;
  affiliation_number: string;
  school_code: string;
  doe_school_id: string;
  school_level: string;
  managing_society: string;
  address_line: string;
  city: string;
  state: string;
  postal_code: string;
  phone: string;
  whatsapp_number?: string;
  email: string;
  official_website: string;
  office_hours: string;
  logo_url: string;
  social_links: SocialLinks;
  home_content: HomeSectionContent;
  vision_mission: VisionMissionContent;
  admissions_config: AdmissionsConfig;
  seo_title: string;
  seo_description: string;
  updated_at: string;
}

export interface AcademicStream {
  name: string;
  subjects: string[];
  confirmed: boolean;
}

export interface AcademicProgramme {
  id: string;
  slug: 'pre-primary' | 'primary' | 'middle-school' | 'secondary' | 'senior-secondary' | string;
  stage_name: string;
  class_range: string;
  age_range: string;
  is_confirmed: boolean;
  summary: string;
  description: string;
  learning_objectives: string[];
  curriculum_focus: string[];
  streams: AcademicStream[];
  image_url: string;
  display_order: number;
  status: PublishStatus;
  updated_at: string;
}

export interface Facility {
  id: string;
  slug: string;
  name: string;
  category: string;
  is_confirmed: boolean;
  description: string;
  purpose: string;
  student_benefits: string[];
  image_url: string;
  display_order: number;
  status: PublishStatus;
  updated_at: string;
}

export interface SchoolEvent {
  id: string;
  title: string;
  category: string;
  event_date: string;
  summary: string;
  description: string;
  image_url: string;
  is_featured: boolean;
  status: PublishStatus;
  created_at: string;
  updated_at: string;
}

export type AnnouncementCategory =
  | 'School Notice'
  | 'Admission Update'
  | 'Examination Schedule'
  | 'Event Notice'
  | 'Holiday Notice'
  | 'Important Circular'
  | 'Competition Update';

export interface Announcement {
  id: string;
  title: string;
  category: AnnouncementCategory;
  published_at: string;
  expiry_date: string | null;
  summary: string;
  description: string;
  pdf_url: string;
  pdf_label: string;
  is_pinned: boolean;
  is_emergency?: boolean;
  target_role?: UserRole | 'all';
  target_class_id?: string | null;
  status: PublishStatus;
  created_at: string;
  updated_at: string;
}

export interface GalleryCategory {
  id: string;
  name: string;
  slug: string;
  description: string;
  display_order: number;
}

export interface GalleryImage {
  id: string;
  category_id: string | null;
  category_name: string;
  title: string;
  caption: string;
  alt_text: string;
  image_url: string;
  consent_verified: boolean;
  display_order: number;
  status: PublishStatus;
  created_at: string;
}

export interface FacultyProfile {
  id: string;
  name: string;
  designation: string;
  department: string;
  qualification: string;
  bio: string;
  photo_url: string;
  is_sample: boolean;
  display_order: number;
  status: PublishStatus;
}

export interface TestimonialItem {
  id: string;
  author_name: string;
  role_label: string;
  quote: string;
  is_sample: boolean;
  status: PublishStatus;
}

export interface AchievementItem {
  id: string;
  title: string;
  category: string;
  year: string;
  description: string;
  is_sample: boolean;
  status: PublishStatus;
}

export interface AdmissionEnquiry {
  id: string;
  student_name: string;
  date_of_birth: string;
  class_applying_for: string;
  parent_name: string;
  phone: string;
  email: string;
  previous_school: string;
  message: string;
  status: EnquiryStatus;
  internal_notes: string;
  created_at: string;
  updated_at: string;
}

export interface ContactEnquiry {
  id: string;
  full_name: string;
  phone: string;
  email: string;
  subject: string;
  message: string;
  status: EnquiryStatus;
  internal_notes: string;
  created_at: string;
  updated_at: string;
}

export interface DisclosureDocument {
  id: string;
  section: 'A' | 'B' | 'C' | 'D';
  title: string;
  document_code: string;
  summary_value: string;
  pdf_url: string;
  verification_status: 'Verified Record' | 'Pending Management Upload';
  display_order: number;
  status: PublishStatus;
  updated_at: string;
}

export interface PrincipalMessage {
  id: string;
  principal_name: string;
  record_note: string;
  designation: string;
  portrait_url: string;
  welcome_heading: string;
  message_body: string;
  educational_philosophy: string;
  expectations_from_students: string;
  parent_partnership: string;
  future_direction: string;
  status: PublishStatus;
  updated_at: string;
}

export interface AcademicCalendarItem {
  id: string;
  academic_year: string;
  title: string;
  category: string;
  event_date: string;
  end_date: string | null;
  description: string;
  location?: string;
  event_time?: string;
  visibility?: 'all' | 'staff' | 'parents_students' | 'management';
  allowed_roles?: UserRole[];
  status: PublishStatus;
  created_at: string;
}

// ============================================================================
// SCHOOL ERP ENTITIES (4 PORTALS + CENTRAL DATABASE)
// ============================================================================

export interface SchoolClass {
  id: string;
  name: string;
  academic_year: string;
  display_order: number;
}

export interface SchoolSection {
  id: string;
  class_id: string;
  name: string;
  class_teacher_id: string | null;
  room_number: string;
}

export interface SubjectItem {
  id: string;
  name: string;
  code: string;
  class_id: string;
}

export interface StudentRecord {
  id: string;
  user_id: string | null;
  admission_number: string;
  full_name: string;
  date_of_birth: string;
  gender: string;
  class_id: string;
  section_id: string;
  roll_number: string;
  guardian_name: string;
  phone: string;
  email: string;
  address: string;
  blood_group: string;
  photo_url: string;
  documents: Array<{ title: string; url: string }>;
  is_active: boolean;
  is_sample: boolean;
  created_at: string;
}

export interface TeacherRecord {
  id: string;
  user_id: string | null;
  employee_id: string;
  full_name: string;
  email: string;
  phone: string;
  designation: string;
  qualification: string;
  subjects: string[];
  can_edit_attendance: boolean;
  can_message_parents: boolean;
  can_access_finance?: boolean;
  attendance_status_today: AttendanceStatus;
  is_active: boolean;
  is_sample: boolean;
}

export interface ParentRecord {
  id: string;
  user_id: string | null;
  full_name: string;
  email: string;
  phone: string;
  occupation: string;
  address: string;
  can_message_teachers: boolean;
  is_active: boolean;
  is_sample: boolean;
}

export interface StudentParentLink {
  id: string;
  student_id: string;
  parent_id: string;
  relationship: string;
}

export interface TeacherAssignment {
  id: string;
  teacher_id: string;
  class_id: string;
  section_id: string;
  subject_id: string;
  is_class_teacher: boolean;
}

export interface TimetableSlot {
  id: string;
  class_id: string;
  section_id: string;
  day_of_week: 'Monday' | 'Tuesday' | 'Wednesday' | 'Thursday' | 'Friday' | 'Saturday';
  period_number: number;
  time_range: string;
  subject_id: string;
  teacher_id: string;
  room: string;
}

export interface AttendanceRecord {
  id: string;
  student_id: string;
  class_id: string;
  section_id: string;
  date: string;
  status: AttendanceStatus;
  remarks: string;
  marked_by_teacher_id: string | null;
}

export interface HomeworkItem {
  id: string;
  class_id: string;
  section_id: string;
  subject_id: string;
  teacher_id: string;
  title: string;
  instructions: string;
  due_date: string;
  attachment_url: string;
  attachment_name: string;
  created_at: string;
}

export interface HomeworkSubmission {
  id: string;
  homework_id: string;
  student_id: string;
  submission_text: string;
  attachment_url: string;
  submitted_at: string;
  marks_obtained: number | null;
  max_marks: number;
  teacher_feedback: string;
  status: 'Submitted' | 'Graded';
}

export interface StudyMaterialItem {
  id: string;
  class_id: string;
  section_id: string | null;
  subject_id: string;
  teacher_id: string;
  title: string;
  description: string;
  material_type: 'Notes' | 'PDF' | 'Worksheet' | 'Reference';
  file_url: string;
  file_name: string;
  created_at: string;
}

export interface ExaminationItem {
  id: string;
  name: string;
  academic_year: string;
  start_date: string;
  end_date: string;
  is_published: boolean;
  exam_type?: 'Unit Test' | 'Mid-Term' | 'Pre-Board' | 'Annual' | 'Practical';
  passing_percentage?: number;
  status?: 'Draft' | 'Scheduled' | 'Marks Entry Open' | 'Submitted for Approval' | 'Published' | 'Locked';
  published_at?: string;
}

export interface ExamScheduleItem {
  id: string;
  examination_id: string;
  class_id: string;
  section_id?: string | null;
  subject_id: string;
  exam_date: string;
  time_slot: string;
  max_marks: number;
  passing_marks?: number;
  room: string;
  invigilator_teacher_id: string | null;
}

export interface MarkRecord {
  id: string;
  examination_id: string;
  student_id: string;
  subject_id: string;
  marks_obtained: number;
  max_marks: number;
  remarks: string;
  workflow_status?: 'Draft' | 'Submitted' | 'Approved' | 'Locked';
  entered_by_teacher_id?: string | null;
  updated_at?: string;
}

export interface ExamReportComment {
  id: string;
  examination_id: string;
  student_id: string;
  class_teacher_remarks: string;
  principal_remarks: string;
  updated_at: string;
}

export type FeeFrequency = 'Monthly' | 'Quarterly' | 'Half-Yearly' | 'Annual' | 'One-Time';

export interface AcademicSession {
  id: string;
  name: string;
  start_date: string;
  end_date: string;
  is_current: boolean;
  status: 'Active' | 'Closed' | 'Upcoming';
}

export interface UpiPaymentConfig {
  id: string;
  label: string;
  upi_id: string;
  merchant_name: string;
  qr_image_url: string;
  payment_link: string;
  is_active: boolean;
  notes: string;
  updated_at: string;
}

export interface FeeComponentCategory {
  id: string;
  name: string;
  code: string;
  description: string;
  default_amount: number;
  is_active: boolean;
  display_order: number;
}

export interface FeeStructureItem {
  id: string;
  fee_structure_id: string;
  fee_category_id: string;
  component_name: string;
  amount: number;
  frequency: FeeFrequency;
  is_optional: boolean;
  late_fee_per_day: number;
  due_day_of_month: number;
}

export interface FeeStructure {
  id: string;
  class_id: string;
  academic_session_id?: string;
  title: string;
  tuition_fee: number;
  transport_fee: number;
  other_charges: number;
  frequency: 'Quarterly' | 'Monthly' | 'Half-Yearly' | 'Annual';
  due_day: string;
  is_active?: boolean;
  is_locked?: boolean;
  items?: FeeStructureItem[];
}

export interface FeeRecord {
  id: string;
  student_id: string;
  fee_structure_id: string;
  term_label: string;
  amount_due: number;
  discount_amount: number;
  amount_paid: number;
  due_date: string;
  status: FeeStatus;
}

export interface FeePayment {
  id: string;
  fee_record_id: string;
  student_id: string;
  receipt_number: string;
  amount: number;
  payment_method: 'Online' | 'Bank Transfer' | 'Cheque' | 'Cash Office';
  paid_at: string;
}

export type ComponentAssignmentStatus =
  | 'Paid'
  | 'Partial'
  | 'Pending'
  | 'Overdue'
  | 'Carried Forward';

export interface StudentFeeAssignment {
  id: string;
  student_id: string;
  academic_session_id: string;
  fee_structure_id: string;
  fee_category_id: string;
  component_name: string;
  installment_label: string;
  base_amount: number;
  discount_amount: number;
  late_fee_amount: number;
  amount_paid: number;
  due_date: string;
  status: ComponentAssignmentStatus;
  is_carried_forward: boolean;
  carried_from_session_id: string | null;
  created_at: string;
}

export interface DiscountConcession {
  id: string;
  student_id: string;
  academic_session_id: string;
  assignment_id: string;
  discount_type: 'Merit' | 'Sibling' | 'Staff' | 'Financial Aid' | 'Custom';
  amount: number;
  percentage: number;
  reason: string;
  approved_by_name: string;
  approved_by_role: UserRole;
  is_active: boolean;
  created_at: string;
}

export interface PaymentAllocation {
  assignment_id: string;
  component_name: string;
  allocated_amount: number;
}

export interface PaymentSubmission {
  id: string;
  student_id: string;
  parent_id: string;
  academic_session_id: string;
  upi_config_id: string;
  amount: number;
  payment_date: string;
  transaction_id: string;
  upi_reference_number: string;
  screenshot_path: string;
  screenshot_url: string;
  component_allocations: PaymentAllocation[];
  notes: string;
  status: 'Pending Verification' | 'Approved' | 'Rejected';
  rejection_reason: string;
  verified_by: string;
  verified_by_role: UserRole | '';
  verified_at: string;
  created_at: string;
}

export interface OfflinePayment {
  id: string;
  student_id: string;
  academic_session_id: string;
  payment_method: 'Cash' | 'UPI' | 'Cheque' | 'Other';
  method_label: string;
  amount: number;
  payment_date: string;
  reference_number: string;
  cheque_number: string;
  bank_name: string;
  cheque_status: 'N/A' | 'Pending Clearance' | 'Cleared' | 'Bounced';
  component_allocations: PaymentAllocation[];
  recorded_by: string;
  recorded_by_role: UserRole;
  recorded_at: string;
  notes: string;
}

export interface FeeReceipt {
  id: string;
  receipt_number: string;
  student_id: string;
  academic_session_id: string;
  payment_source: 'UPI Submission' | 'Offline Payment';
  source_id: string;
  payment_method: string;
  transaction_ref: string;
  payment_date: string;
  component_breakdown: PaymentAllocation[];
  total_paid: number;
  previous_balance: number;
  remaining_balance: number;
  verified_by: string;
  status: 'Issued' | 'Cancelled';
  cancellation_reason: string;
  cancelled_by: string;
  cancelled_at: string;
  created_at: string;
}

export interface ReconciliationRecord {
  id: string;
  payment_source: 'UPI Submission' | 'Offline Payment';
  source_id: string;
  transaction_ref: string;
  bank_statement_ref: string;
  amount: number;
  transaction_date: string;
  status: 'Matched' | 'Unmatched' | 'Needs Investigation' | 'Duplicate Flagged';
  reconciled_by: string;
  reconciled_at: string;
  notes: string;
}

export interface RefundRequest {
  id: string;
  student_id: string;
  academic_session_id: string;
  receipt_id: string;
  amount: number;
  reason: string;
  status: 'Requested' | 'Approved' | 'Rejected' | 'Processed';
  requested_by: string;
  approved_by: string;
  refund_date: string;
  refund_method: 'Bank Transfer' | 'UPI' | 'Cheque' | 'Cash Office';
  reference_number: string;
  created_at: string;
}

export interface FeeReminder {
  id: string;
  student_id: string;
  assignment_id: string | null;
  reminder_type: 'Upcoming' | 'Overdue' | 'Installment' | 'Approval' | 'Rejection' | 'Receipt';
  channel: 'Portal' | 'Email' | 'WhatsApp' | 'SMS';
  delivery_status: 'Delivered' | 'Queued (No Provider Configured)' | 'Failed';
  message: string;
  created_at: string;
}

export interface AccountingAuditLog {
  id: string;
  actor_email: string;
  actor_role: UserRole;
  action: string;
  entity_type: string;
  entity_id: string;
  previous_value: string;
  updated_value: string;
  details: string;
  created_at: string;
}

export interface MessagingGatewayConfig {
  smsProviderConfigured: boolean;
  whatsappProviderConfigured: boolean;
  providerNotes: string;
}

export interface PrincipalPermissions {
  canViewDetailedLedgers: boolean;
  canApproveFeeWaiversAndRefunds: boolean;
  canApproveLeaveRequests: boolean;
  canApproveCertificates: boolean;
  canPublishResults: boolean;
  canEditSettings: boolean;
}

export interface AdmissionApplication {
  id: string;
  application_number: string;
  student_name: string;
  date_of_birth: string;
  gender: string;
  class_applying_for: string;
  target_class_id: string;
  parent_name: string;
  phone: string;
  email: string;
  previous_school: string;
  address: string;
  documents: Array<{ title: string; verified: boolean }>;
  status: 'Submitted' | 'Under Review' | 'Documents Verified' | 'Approved' | 'Rejected';
  reviewer_notes: string;
  registered_student_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface Department {
  id: string;
  name: string;
  head_name: string;
  description: string;
}

export interface EmployeeRecord {
  id: string;
  user_id: string | null;
  employee_code: string;
  full_name: string;
  email: string;
  phone: string;
  department_id: string;
  designation: string;
  employment_type: 'Full-Time' | 'Part-Time' | 'Contract';
  join_date: string;
  leave_balance_casual: number;
  leave_balance_earned: number;
  leave_balance_sick: number;
  documents: Array<{ title: string; verified: boolean }>;
  is_active: boolean;
  is_sample: boolean;
  created_at: string;
}

export interface EmployeeAttendanceRecord {
  id: string;
  employee_id: string;
  date: string;
  check_in_time: string;
  check_out_time: string;
  status: 'Present' | 'Late' | 'Half-Day' | 'Absent' | 'On Leave';
  remarks: string;
}

export interface LeaveApplication {
  id: string;
  applicant_id: string;
  applicant_name: string;
  applicant_role: 'teacher' | 'employee';
  leave_type: 'Casual' | 'Sick' | 'Earned' | 'Unpaid';
  start_date: string;
  end_date: string;
  days_count: number;
  reason: string;
  status: 'Pending' | 'Approved' | 'Rejected';
  reviewed_by: string;
  reviewer_notes: string;
  created_at: string;
}

export interface EmployeeTask {
  id: string;
  title: string;
  description: string;
  assigned_to_employee_id: string;
  department_id: string;
  assigned_by: string;
  due_date: string;
  priority: 'Low' | 'Medium' | 'High' | 'Urgent';
  status: 'Pending' | 'In Progress' | 'Completed' | 'Overdue';
  attachment_name: string;
  completion_notes: string;
  completed_at: string;
  created_at: string;
}

export interface RfidDevice {
  id: string;
  device_code: string;
  location: string;
  direction: 'Entry' | 'Exit' | 'Bidirectional';
  firmware_version: string;
  connection_status: 'Online' | 'Offline' | 'Revoked' | 'Pending Provisioning';
  auth_mode: 'HMAC-SHA256 Signed Webhook' | 'Demo Simulator';
  secret_fingerprint: string;
  last_heartbeat_at: string;
  last_sync_at: string;
  pending_offline_count: number;
  is_active: boolean;
}

export interface RfidCard {
  id: string;
  card_uid: string;
  student_id: string;
  status: 'Active' | 'Lost' | 'Replaced' | 'Deactivated';
  issued_at: string;
  deactivated_at: string;
  replaced_by_card_id: string | null;
  notes: string;
}

export interface RfidAttendanceEvent {
  id: string;
  device_id: string;
  card_id: string;
  card_uid: string;
  student_id: string;
  direction: 'Entry' | 'Exit';
  event_timestamp: string;
  synced_at: string;
  sync_status: 'Synced' | 'Offline Queued' | 'Duplicate Blocked' | 'Rejected';
  is_simulated: boolean;
  hardware_authenticated: boolean;
  verification_note: string;
}

export interface RfidDeviceLog {
  id: string;
  device_id: string;
  level: 'Info' | 'Warning' | 'Error' | 'Security';
  event_type: string;
  message: string;
  created_at: string;
}

export interface TimetableSubjectQuota {
  class_id: string;
  section_id: string;
  subject_id: string;
  teacher_id: string;
  periods_per_week: number;
}

export interface TimetableTeacherUnavailable {
  teacher_id: string;
  day: TimetableSlot['day_of_week'];
  period_number: number;
}

export interface TimetableConstraintConfig {
  working_days: TimetableSlot['day_of_week'][];
  periods_per_day: number;
  period_timings: string[];
  max_weekly_periods_per_teacher: number;
  rooms: string[];
  teacher_unavailable_slots: TimetableTeacherUnavailable[];
  class_subject_weekly_quotas: TimetableSubjectQuota[];
}

export interface TransportVehicle {
  id: string;
  vehicle_number: string;
  vehicle_type: 'School Bus' | 'Van' | 'Minibus';
  capacity: number;
  insurance_expiry: string;
  fitness_expiry: string;
  permit_expiry: string;
  gps_device_id: string | null;
  is_active: boolean;
}

export interface TransportDriver {
  id: string;
  full_name: string;
  phone: string;
  license_number: string;
  license_expiry: string;
  assigned_vehicle_id: string | null;
  is_active: boolean;
}

export interface TransportRoute {
  id: string;
  route_code: string;
  route_name: string;
  vehicle_id: string | null;
  driver_id: string | null;
  morning_start_time: string;
  afternoon_departure_time: string;
  is_active: boolean;
}

export interface TransportStop {
  id: string;
  route_id: string;
  stop_order: number;
  stop_name: string;
  pickup_time: string;
  drop_time: string;
  monthly_fee: number;
}

export interface StudentTransportAssignment {
  id: string;
  student_id: string;
  route_id: string;
  stop_id: string;
  active_from: string;
  is_active: boolean;
}

export type CertificateType =
  | 'Bonafide'
  | 'Transfer'
  | 'Character'
  | 'Identity'
  | 'Employee Service';

export interface CertificateTemplate {
  id: string;
  certificate_type: CertificateType;
  title: string;
  body_template: string;
  footer_note: string;
  is_active: boolean;
}

export interface IssuedCertificate {
  id: string;
  certificate_number: string;
  certificate_type: CertificateType;
  target_kind: 'student' | 'employee';
  target_id: string;
  target_name: string;
  class_or_dept: string;
  purpose: string;
  issue_date: string;
  status: 'Pending Approval' | 'Approved' | 'Issued' | 'Revoked';
  approved_by: string;
  rendered_body: string;
  created_at: string;
}

export interface PortalMessage {
  id: string;
  sender_name: string;
  sender_role: UserRole;
  recipient_role: UserRole | 'all';
  recipient_id: string | null;
  student_id: string | null;
  subject: string;
  body: string;
  is_read: boolean;
  created_at: string;
}

export type NotificationCategory =
  | 'Homework'
  | 'Attendance'
  | 'Attendance Alerts'
  | 'Late & Absence'
  | 'RFID'
  | 'Examination'
  | 'Exam Announcements'
  | 'Results'
  | 'Exam Results'
  | 'Fees'
  | 'Fee Approval/Rejection'
  | 'Payment Reminders'
  | 'HR & Leave'
  | 'Transport'
  | 'Certificate'
  | 'Notice'
  | 'Event'
  | 'Holidays'
  | 'Emergency'
  | 'General'
  | 'Teacher'
  | 'Library'
  | 'Substitution'
  | 'Inventory'
  | 'Payroll'
  | 'Document';

export interface NotificationItem {
  id: string;
  target_role: UserRole | 'all';
  target_user_id: string | null;
  target_class_id?: string | null;
  target_section_id?: string | null;
  category: NotificationCategory;
  priority?: 'Normal' | 'Important' | 'Urgent';
  channels?: Array<'Portal' | 'Push' | 'Email' | 'WhatsApp'>;
  sender_name?: string;
  title: string;
  body: string;
  link: string;
  is_read: boolean;
  created_at: string;
}

export interface NotificationDeliveryLog {
  id: string;
  notification_id: string;
  channel: 'Portal' | 'Push' | 'Email' | 'WhatsApp';
  recipient_count: number;
  delivery_status: 'Delivered' | 'Simulated (Demo Mode)' | 'Queued (Server Webhook Required)';
  provider_note: string;
  created_at: string;
}

export interface AuditLogItem {
  id: string;
  actor_email: string;
  actor_role: UserRole;
  action: string;
  entity_type: string;
  details: string;
  created_at: string;
}

// ============================================================================
// ADVANCED ERP MODULES: LIBRARY, SUBSTITUTIONS, INVENTORY, EXPENSES, PAYROLL, DOCS & SUPER ADMIN
// ============================================================================

export interface LibraryBook {
  id: string;
  isbn: string;
  barcode: string;
  title: string;
  author: string;
  publisher: string;
  category: string;
  shelf_location: string;
  total_copies: number;
  available_copies: number;
  publication_year: number;
  is_active: boolean;
  created_at: string;
}

export interface LibraryIssueRecord {
  id: string;
  book_id: string;
  member_type: 'student' | 'teacher' | 'employee';
  member_id: string;
  member_name: string;
  member_code: string;
  issue_date: string;
  due_date: string;
  return_date: string | null;
  status: 'Issued' | 'Returned' | 'Overdue' | 'Lost';
  fine_per_day: number;
  fine_amount: number;
  fine_paid: boolean;
  issued_by: string;
  notes: string;
}

export interface TeacherSubstituteAssignment {
  id: string;
  date: string;
  timetable_slot_id: string;
  class_id: string;
  section_id: string;
  period_number: number;
  subject_id: string;
  absent_teacher_id: string;
  substitute_teacher_id: string;
  room: string;
  reason: string;
  is_manual_override: boolean;
  status: 'Assigned' | 'Completed' | 'Cancelled';
  assigned_by: string;
  created_at: string;
}

export interface PeriodAttendanceRecord {
  id: string;
  date: string;
  timetable_slot_id: string;
  class_id: string;
  section_id: string;
  period_number: number;
  subject_id: string;
  teacher_id: string;
  present_student_ids: string[];
  absent_student_ids: string[];
  late_student_ids: string[];
  topic_covered: string;
  marked_at: string;
}

export type InventoryCategory =
  | 'Computers & Laptops'
  | 'Furniture'
  | 'Laboratory Equipment'
  | 'Sports Equipment'
  | 'Stationery'
  | 'Electrical Appliances'
  | 'Classroom Equipment'
  | 'Other';

export interface InventoryAsset {
  id: string;
  asset_code: string;
  barcode: string;
  name: string;
  category: InventoryCategory;
  quantity: number;
  min_stock_threshold: number;
  unit_price: number;
  purchase_date: string;
  supplier_name: string;
  assigned_location: string;
  assigned_department_id: string;
  condition: 'Excellent' | 'Good' | 'Fair' | 'Needs Repair' | 'Condemned';
  warranty_expiry: string;
  last_maintenance_date: string;
  notes: string;
  is_active: boolean;
  updated_at: string;
}

export interface InventoryTransaction {
  id: string;
  asset_id: string;
  transaction_type: 'Maintenance' | 'Transfer' | 'Disposal' | 'Stock Adjustment';
  quantity_delta: number;
  from_location: string;
  to_location: string;
  performed_by: string;
  cost: number;
  notes: string;
  transaction_date: string;
}

export type ExpenseCategory =
  | 'Electricity'
  | 'Water'
  | 'Internet'
  | 'Maintenance'
  | 'Transportation'
  | 'Stationery'
  | 'Salaries'
  | 'Equipment Purchase'
  | 'Building Maintenance'
  | 'Other';

export interface ExpenseRecord {
  id: string;
  expense_number: string;
  category: ExpenseCategory;
  department_id: string;
  title: string;
  vendor_name: string;
  amount: number;
  expense_date: string;
  payment_method: 'Bank Transfer' | 'UPI' | 'Cheque' | 'Cash Office';
  reference_number: string;
  bill_attachment_name: string;
  bill_attachment_url: string;
  approval_status: 'Pending Approval' | 'Approved' | 'Rejected' | 'Paid';
  recorded_by: string;
  approved_by: string;
  rejection_reason: string;
  notes: string;
  created_at: string;
}

export interface DepartmentBudget {
  id: string;
  academic_session_id: string;
  category: ExpenseCategory;
  department_id: string;
  allocated_amount: number;
  notes: string;
}

export interface EmployeeSalaryStructure {
  id: string;
  staff_type: 'teacher' | 'employee';
  staff_id: string;
  staff_name: string;
  staff_code: string;
  department_id: string;
  designation: string;
  basic_salary: number;
  hra_allowance: number;
  transport_allowance: number;
  special_allowance: number;
  pf_deduction: number;
  tax_deduction: number;
  hourly_overtime_rate: number;
  per_day_leave_deduction: number;
  bank_account_masked: string;
  is_active: boolean;
  updated_at: string;
}

export interface PayrollRunRecord {
  id: string;
  payslip_number: string;
  month_key: string;
  month_label: string;
  staff_type: 'teacher' | 'employee';
  staff_id: string;
  staff_name: string;
  staff_code: string;
  department_id: string;
  designation: string;
  working_days: number;
  present_days: number;
  unpaid_leave_days: number;
  overtime_hours: number;
  basic_salary: number;
  allowances_total: number;
  bonus_amount: number;
  overtime_pay: number;
  gross_salary: number;
  standard_deductions: number;
  leave_deduction: number;
  net_salary: number;
  approval_status: 'Draft' | 'Approved' | 'Disbursed (Live)' | 'Simulated Demo Run';
  approved_by: string;
  paid_at: string;
  notes: string;
  created_at: string;
}

export interface ManagedDocument {
  id: string;
  owner_type: 'student' | 'employee' | 'teacher' | 'institution';
  owner_id: string;
  owner_name: string;
  category:
    | 'Admission Record'
    | 'Birth Certificate'
    | 'Previous School'
    | 'Transfer Certificate'
    | 'Identity Document'
    | 'Qualification'
    | 'Employment Agreement'
    | 'HR Record'
    | 'Compliance';
  title: string;
  file_name: string;
  file_url: string;
  file_size_label: string;
  verification_status: 'Pending Verification' | 'Verified' | 'Rejected' | 'Expired';
  expiry_date: string | null;
  allowed_roles: UserRole[];
  uploaded_by: string;
  verified_by: string;
  notes: string;
  created_at: string;
  updated_at: string;
}

export interface DocumentActivityLog {
  id: string;
  document_id: string;
  actor_name: string;
  actor_role: UserRole;
  action: 'Uploaded' | 'Verified' | 'Rejected' | 'Downloaded' | 'Viewed' | 'Updated';
  details: string;
  created_at: string;
}

export interface SecurityLoginAttempt {
  id: string;
  email: string;
  attempted_role: string;
  status: 'Success' | 'Failed' | 'Rate Limited';
  ip_hint: string;
  user_agent_hint: string;
  reason: string;
  created_at: string;
}

export interface RolePermissionRule {
  role: UserRole;
  label: string;
  can_view_analytics: boolean;
  can_view_financial_pnl: boolean;
  can_manage_expenses: boolean;
  can_manage_payroll: boolean;
  can_manage_library: boolean;
  can_manage_inventory: boolean;
  can_manage_exams: boolean;
  can_manage_documents: boolean;
  can_manage_security: boolean;
}

export interface SchoolDatabaseSnapshot {
  settings: SchoolSettings;
  principal: PrincipalMessage;
  programmes: AcademicProgramme[];
  facilities: Facility[];
  events: SchoolEvent[];
  announcements: Announcement[];
  galleryCategories: GalleryCategory[];
  galleryImages: GalleryImage[];
  faculty: FacultyProfile[];
  testimonials: TestimonialItem[];
  achievements: AchievementItem[];
  disclosures: DisclosureDocument[];
  calendar: AcademicCalendarItem[];
  admissionEnquiries: AdmissionEnquiry[];
  contactEnquiries: ContactEnquiry[];
  // ERP Central Data
  principalPermissions: PrincipalPermissions;
  admissionApplications: AdmissionApplication[];
  classes: SchoolClass[];
  sections: SchoolSection[];
  subjects: SubjectItem[];
  students: StudentRecord[];
  teachers: TeacherRecord[];
  parents: ParentRecord[];
  studentParents: StudentParentLink[];
  teacherAssignments: TeacherAssignment[];
  timetable: TimetableSlot[];
  timetableConstraints: TimetableConstraintConfig;
  attendance: AttendanceRecord[];
  homework: HomeworkItem[];
  homeworkSubmissions: HomeworkSubmission[];
  studyMaterials: StudyMaterialItem[];
  examinations: ExaminationItem[];
  examSchedules: ExamScheduleItem[];
  marks: MarkRecord[];
  feeStructures: FeeStructure[];
  feeRecords: FeeRecord[];
  feePayments: FeePayment[];
  // Accounting & Fee Management System
  academicSessions: AcademicSession[];
  upiConfigs: UpiPaymentConfig[];
  feeCategories: FeeComponentCategory[];
  studentFeeAssignments: StudentFeeAssignment[];
  discounts: DiscountConcession[];
  paymentSubmissions: PaymentSubmission[];
  offlinePayments: OfflinePayment[];
  feeReceipts: FeeReceipt[];
  reconciliationRecords: ReconciliationRecord[];
  refundRequests: RefundRequest[];
  feeReminders: FeeReminder[];
  accountingAuditLogs: AccountingAuditLog[];
  messagingGateway: MessagingGatewayConfig;
  // HR, RFID, Transport & Certificates
  departments: Department[];
  employees: EmployeeRecord[];
  employeeAttendance: EmployeeAttendanceRecord[];
  leaveApplications: LeaveApplication[];
  employeeTasks: EmployeeTask[];
  rfidDevices: RfidDevice[];
  rfidCards: RfidCard[];
  rfidEvents: RfidAttendanceEvent[];
  rfidDeviceLogs: RfidDeviceLog[];
  transportVehicles: TransportVehicle[];
  transportDrivers: TransportDriver[];
  transportRoutes: TransportRoute[];
  transportStops: TransportStop[];
  studentTransport: StudentTransportAssignment[];
  certificateTemplates: CertificateTemplate[];
  issuedCertificates: IssuedCertificate[];
  messages: PortalMessage[];
  notifications: NotificationItem[];
  notificationDeliveryLogs: NotificationDeliveryLog[];
  auditLogs: AuditLogItem[];
  examReportComments: ExamReportComment[];
  libraryBooks: LibraryBook[];
  libraryIssues: LibraryIssueRecord[];
  substituteAssignments: TeacherSubstituteAssignment[];
  periodAttendance: PeriodAttendanceRecord[];
  inventoryAssets: InventoryAsset[];
  inventoryTransactions: InventoryTransaction[];
  expenses: ExpenseRecord[];
  departmentBudgets: DepartmentBudget[];
  salaryStructures: EmployeeSalaryStructure[];
  payrollRuns: PayrollRunRecord[];
  managedDocuments: ManagedDocument[];
  documentActivityLogs: DocumentActivityLog[];
  securityLoginAttempts: SecurityLoginAttempt[];
  rolePermissionRules: RolePermissionRule[];
}
