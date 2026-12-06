export type PublishStatus = 'published' | 'draft';
export type EnquiryStatus = 'New' | 'Contacted' | 'In progress' | 'Closed';
export type UserRole = 'admin' | 'teacher' | 'parent' | 'student';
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
}

export interface ExamScheduleItem {
  id: string;
  examination_id: string;
  class_id: string;
  subject_id: string;
  exam_date: string;
  time_slot: string;
  max_marks: number;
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
}

export interface FeeStructure {
  id: string;
  class_id: string;
  title: string;
  tuition_fee: number;
  transport_fee: number;
  other_charges: number;
  frequency: 'Quarterly' | 'Monthly' | 'Annual';
  due_day: string;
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

export interface NotificationItem {
  id: string;
  target_role: UserRole | 'all';
  target_user_id: string | null;
  category:
    | 'Homework'
    | 'Attendance'
    | 'Examination'
    | 'Results'
    | 'Fees'
    | 'Notice'
    | 'Event'
    | 'Teacher';
  title: string;
  body: string;
  link: string;
  is_read: boolean;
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
  classes: SchoolClass[];
  sections: SchoolSection[];
  subjects: SubjectItem[];
  students: StudentRecord[];
  teachers: TeacherRecord[];
  parents: ParentRecord[];
  studentParents: StudentParentLink[];
  teacherAssignments: TeacherAssignment[];
  timetable: TimetableSlot[];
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
  messages: PortalMessage[];
  notifications: NotificationItem[];
  auditLogs: AuditLogItem[];
}
