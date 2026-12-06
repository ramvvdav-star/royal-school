import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { INITIAL_SCHOOL_DATA } from '../data/verifiedDefaults';
import { schoolRepository } from '../services/repository';
import type {
  AcademicProgramme,
  AchievementItem,
  Announcement,
  AttendanceRecord,
  AuditLogItem,
  DisclosureDocument,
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

interface SchoolDataContextValue {
  data: SchoolDatabaseSnapshot;
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  syncErpForRole: (role: UserRole) => Promise<void>;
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
  recordAudit: (actorEmail: string, actorRole: UserRole, action: string, entityType: string, details: string) => void;
}

const SchoolDataContext = createContext<SchoolDataContextValue | null>(null);

function upsertById<T extends { id: string }>(list: T[], item: T, prepend = false): T[] {
  const exists = list.some((x) => x.id === item.id);
  if (exists) return list.map((x) => (x.id === item.id ? item : x));
  return prepend ? [item, ...list] : [...list, item];
}

export const SchoolDataProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [data, setData] = useState<SchoolDatabaseSnapshot>(INITIAL_SCHOOL_DATA);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const snapshot = await schoolRepository.fetchPublicSnapshot();
      setData(snapshot);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load school information.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const syncErpForRole = useCallback(async (role: UserRole) => {
    try {
      const partial = await schoolRepository.fetchAuthenticatedErpSnapshot(role, data);
      if (Object.keys(partial).length > 0) {
        setData((prev) => ({ ...prev, ...partial }));
      }
    } catch {
      // Fall back gracefully
    }
  }, [data]);

  const updateAndPersistPublic = (updater: (prev: SchoolDatabaseSnapshot) => SchoolDatabaseSnapshot) => {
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
    void schoolRepository.syncTableUpsert('audit_logs', entry as unknown as Record<string, unknown>).catch(() => {});
  };

  const pushNotification = async (note: NotificationItem) => {
    setData((prev) => ({ ...prev, notifications: [note, ...prev.notifications] }));
    await schoolRepository.syncTableUpsert('notifications', note as unknown as Record<string, unknown>);
  };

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
    await schoolRepository.syncTableUpsert('faculty_profiles', item as unknown as Record<string, unknown>);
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

  return (
    <SchoolDataContext.Provider
      value={{
        data,
        loading,
        error,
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
