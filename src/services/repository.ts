import { INITIAL_SCHOOL_DATA } from '../data/verifiedDefaults';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import type {
  AcademicCalendarItem,
  AcademicProgramme,
  AchievementItem,
  AdmissionEnquiry,
  Announcement,
  AttendanceRecord,
  AuditLogItem,
  ContactEnquiry,
  DisclosureDocument,
  EnquiryStatus,
  ExaminationItem,
  ExamScheduleItem,
  Facility,
  FacultyProfile,
  FeePayment,
  FeeRecord,
  FeeStructure,
  GalleryImage,
  HomeworkItem,
  HomeworkSubmission,
  MarkRecord,
  NotificationItem,
  ParentRecord,
  PortalMessage,
  PrincipalMessage,
  SchoolClass,
  SchoolDatabaseSnapshot,
  SchoolEvent,
  SchoolSection,
  SchoolSettings,
  StudentParentLink,
  StudentRecord,
  StudyMaterialItem,
  SubjectItem,
  TeacherAssignment,
  TeacherRecord,
  TestimonialItem,
  TimetableSlot,
  UserRole,
} from '../types/school';

const PREVIEW_CONTENT_STORAGE_KEY = 'ris_cms_content_v2';

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

// Non-PII public website CMS snapshot only (never stores private student/parent/enquiry PII in localStorage)
function loadLocalPublicCms(): Partial<SchoolDatabaseSnapshot> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(PREVIEW_CONTENT_STORAGE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Partial<SchoolDatabaseSnapshot>;
  } catch {
    return {};
  }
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
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return '';
  } catch {
    return '';
  }
}

export function exportCsvReport(filename: string, headers: string[], rows: Array<Array<string | number>>): void {
  const escapeCell = (val: string | number) => {
    const str = String(val ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csv = [headers.map(escapeCell).join(','), ...rows.map((r) => r.map(escapeCell).join(','))].join('\n');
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

export const schoolRepository = {
  async fetchPublicSnapshot(): Promise<SchoolDatabaseSnapshot> {
    const base = clone(INITIAL_SCHOOL_DATA);
    if (!isSupabaseConfigured || !supabase) {
      const saved = loadLocalPublicCms();
      return {
        ...base,
        ...saved,
        settings: saved.settings ? { ...base.settings, ...saved.settings } : base.settings,
        principal: saved.principal ? { ...base.principal, ...saved.principal } : base.principal,
        admissionEnquiries: inMemoryAdmissionEnquiries,
        contactEnquiries: inMemoryContactEnquiries,
      };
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

  async fetchAuthenticatedErpSnapshot(
    role: UserRole,
    currentSnapshot: SchoolDatabaseSnapshot
  ): Promise<Partial<SchoolDatabaseSnapshot>> {
    if (!isSupabaseConfigured || !supabase) {
      return {};
    }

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
      attendanceRes,
      homeworkRes,
      submissionsRes,
      materialsRes,
      examsRes,
      examSchedulesRes,
      marksRes,
      feeStructuresRes,
      feeRecordsRes,
      feePaymentsRes,
      messagesRes,
      notificationsRes,
      auditRes,
    ] = await Promise.all([
      supabase.from('classes').select('*').order('display_order', { ascending: true }),
      supabase.from('sections').select('*'),
      supabase.from('subjects').select('*'),
      supabase.from('students').select('*'),
      supabase.from('teachers').select('*'),
      supabase.from('parents').select('*'),
      supabase.from('student_parents').select('*'),
      supabase.from('teacher_assignments').select('*'),
      supabase.from('timetable').select('*').order('period_number', { ascending: true }),
      supabase.from('attendance').select('*').order('date', { ascending: false }),
      supabase.from('homework').select('*').order('due_date', { ascending: true }),
      supabase.from('homework_submissions').select('*'),
      supabase.from('study_materials').select('*').order('created_at', { ascending: false }),
      supabase.from('examinations').select('*').order('start_date', { ascending: false }),
      supabase.from('exam_subjects').select('*').order('exam_date', { ascending: true }),
      supabase.from('marks').select('*'),
      supabase.from('fee_structures').select('*'),
      supabase.from('fee_records').select('*'),
      supabase.from('fee_payments').select('*').order('paid_at', { ascending: false }),
      supabase.from('messages').select('*').order('created_at', { ascending: false }),
      supabase.from('notifications').select('*').order('created_at', { ascending: false }),
      role === 'admin'
        ? supabase.from('audit_logs').select('*').order('created_at', { ascending: false }).limit(50)
        : Promise.resolve({ data: currentSnapshot.auditLogs }),
    ]);

    return {
      classes: (classesRes.data as SchoolClass[] | null) || currentSnapshot.classes,
      sections: (sectionsRes.data as SchoolSection[] | null) || currentSnapshot.sections,
      subjects: (subjectsRes.data as SubjectItem[] | null) || currentSnapshot.subjects,
      students: (studentsRes.data as StudentRecord[] | null) || currentSnapshot.students,
      teachers: (teachersRes.data as TeacherRecord[] | null) || currentSnapshot.teachers,
      parents: (parentsRes.data as ParentRecord[] | null) || currentSnapshot.parents,
      studentParents:
        (studentParentsRes.data as StudentParentLink[] | null) || currentSnapshot.studentParents,
      teacherAssignments:
        (teacherAssignmentsRes.data as TeacherAssignment[] | null) ||
        currentSnapshot.teacherAssignments,
      timetable: (timetableRes.data as TimetableSlot[] | null) || currentSnapshot.timetable,
      attendance: (attendanceRes.data as AttendanceRecord[] | null) || currentSnapshot.attendance,
      homework: (homeworkRes.data as HomeworkItem[] | null) || currentSnapshot.homework,
      homeworkSubmissions:
        (submissionsRes.data as HomeworkSubmission[] | null) ||
        currentSnapshot.homeworkSubmissions,
      studyMaterials:
        (materialsRes.data as StudyMaterialItem[] | null) || currentSnapshot.studyMaterials,
      examinations:
        (examsRes.data as ExaminationItem[] | null) || currentSnapshot.examinations,
      examSchedules:
        (examSchedulesRes.data as ExamScheduleItem[] | null) || currentSnapshot.examSchedules,
      marks: (marksRes.data as MarkRecord[] | null) || currentSnapshot.marks,
      feeStructures:
        (feeStructuresRes.data as FeeStructure[] | null) || currentSnapshot.feeStructures,
      feeRecords: (feeRecordsRes.data as FeeRecord[] | null) || currentSnapshot.feeRecords,
      feePayments: (feePaymentsRes.data as FeePayment[] | null) || currentSnapshot.feePayments,
      messages: (messagesRes.data as PortalMessage[] | null) || currentSnapshot.messages,
      notifications:
        (notificationsRes.data as NotificationItem[] | null) || currentSnapshot.notifications,
      auditLogs: (auditRes.data as AuditLogItem[] | null) || currentSnapshot.auditLogs,
    };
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
      inMemoryAdmissionEnquiries = [
        { ...payload, id, internal_notes: '', created_at: now, updated_at: now },
        ...inMemoryAdmissionEnquiries,
      ];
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
      inMemoryContactEnquiries = [
        { ...payload, id, internal_notes: '', created_at: now, updated_at: now },
        ...inMemoryContactEnquiries,
      ];
      return { ok: true, referenceId: id.slice(0, 8).toUpperCase() };
    }

    const { error } = await supabase.from('contact_enquiries').insert([payload]);
    if (error) throw new Error(error.message || 'Could not submit contact enquiry.');
    return { ok: true, referenceId: `CON-${Date.now().toString().slice(-6)}` };
  },

  persistPublicCms(snapshot: SchoolDatabaseSnapshot): void {
    if (!isSupabaseConfigured) {
      saveLocalPublicCms(snapshot);
    }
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
};
