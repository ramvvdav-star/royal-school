import { INITIAL_SCHOOL_DATA } from '../data/verifiedDefaults';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import type {
  AcademicCalendarItem,
  AcademicProgramme,
  AdmissionEnquiry,
  Announcement,
  ContactEnquiry,
  DisclosureDocument,
  EnquiryStatus,
  Facility,
  GalleryImage,
  PrincipalMessage,
  SchoolDatabaseSnapshot,
  SchoolEvent,
  SchoolSettings,
} from '../types/school';

const PREVIEW_CONTENT_STORAGE_KEY = 'ris_cms_content_v1';

// Deep clone helper
function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

// Note: Public snapshot persistence in browser is strictly limited to non-PII published CMS content
// when running without Supabase credentials. Private enquiries are kept in memory / Supabase only.
function loadLocalContentSnapshot(): SchoolDatabaseSnapshot {
  const base = clone(INITIAL_SCHOOL_DATA);
  if (typeof window === 'undefined') return base;
  try {
    const raw = window.localStorage.getItem(PREVIEW_CONTENT_STORAGE_KEY);
    if (!raw) return base;
    const parsed = JSON.parse(raw) as Partial<SchoolDatabaseSnapshot>;
    return {
      ...base,
      settings: parsed.settings ? { ...base.settings, ...parsed.settings } : base.settings,
      principal: parsed.principal ? { ...base.principal, ...parsed.principal } : base.principal,
      programmes: Array.isArray(parsed.programmes) && parsed.programmes.length ? parsed.programmes : base.programmes,
      facilities: Array.isArray(parsed.facilities) && parsed.facilities.length ? parsed.facilities : base.facilities,
      events: Array.isArray(parsed.events) ? parsed.events : base.events,
      announcements: Array.isArray(parsed.announcements) ? parsed.announcements : base.announcements,
      galleryCategories:
        Array.isArray(parsed.galleryCategories) && parsed.galleryCategories.length
          ? parsed.galleryCategories
          : base.galleryCategories,
      galleryImages: Array.isArray(parsed.galleryImages) ? parsed.galleryImages : base.galleryImages,
      disclosures: Array.isArray(parsed.disclosures) && parsed.disclosures.length ? parsed.disclosures : base.disclosures,
      calendar: Array.isArray(parsed.calendar) ? parsed.calendar : base.calendar,
      // Enquiries never stored in unauthenticated localStorage
      admissionEnquiries: [],
      contactEnquiries: [],
    };
  } catch {
    return base;
  }
}

function saveLocalContentSnapshot(snapshot: SchoolDatabaseSnapshot): void {
  if (typeof window === 'undefined') return;
  try {
    const safeSnapshot: Partial<SchoolDatabaseSnapshot> = {
      settings: snapshot.settings,
      principal: snapshot.principal,
      programmes: snapshot.programmes,
      facilities: snapshot.facilities,
      events: snapshot.events,
      announcements: snapshot.announcements,
      galleryCategories: snapshot.galleryCategories,
      galleryImages: snapshot.galleryImages,
      disclosures: snapshot.disclosures,
      calendar: snapshot.calendar,
    };
    window.localStorage.setItem(PREVIEW_CONTENT_STORAGE_KEY, JSON.stringify(safeSnapshot));
  } catch {
    // Ignore storage quota errors
  }
}

// In-memory store for preview enquiries (never exposed publicly)
let inMemoryAdmissionEnquiries: AdmissionEnquiry[] = [];
let inMemoryContactEnquiries: ContactEnquiry[] = [];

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

export const schoolRepository = {
  async fetchPublicSnapshot(): Promise<SchoolDatabaseSnapshot> {
    if (!isSupabaseConfigured || !supabase) {
      return loadLocalContentSnapshot();
    }

    const fallback = clone(INITIAL_SCHOOL_DATA);

    const [
      settingsRes,
      principalRes,
      programmesRes,
      facilitiesRes,
      eventsRes,
      announcementsRes,
      galleryCatsRes,
      galleryImgsRes,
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
      supabase.from('gallery_images').select('*').order('display_order', { ascending: true }),
      supabase.from('disclosure_documents').select('*').order('display_order', { ascending: true }),
      supabase.from('academic_calendar').select('*').order('event_date', { ascending: true }),
    ]);

    return {
      settings: (settingsRes.data as SchoolSettings | null) || fallback.settings,
      principal: (principalRes.data as PrincipalMessage | null) || fallback.principal,
      programmes:
        programmesRes.data && programmesRes.data.length > 0
          ? (programmesRes.data as AcademicProgramme[])
          : fallback.programmes,
      facilities:
        facilitiesRes.data && facilitiesRes.data.length > 0
          ? (facilitiesRes.data as Facility[])
          : fallback.facilities,
      events: (eventsRes.data as SchoolEvent[] | null) || fallback.events,
      announcements: (announcementsRes.data as Announcement[] | null) || fallback.announcements,
      galleryCategories:
        galleryCatsRes.data && galleryCatsRes.data.length > 0
          ? galleryCatsRes.data
          : fallback.galleryCategories,
      galleryImages:
        galleryImgsRes.data && galleryImgsRes.data.length > 0
          ? (galleryImgsRes.data as GalleryImage[])
          : fallback.galleryImages,
      disclosures:
        disclosuresRes.data && disclosuresRes.data.length > 0
          ? (disclosuresRes.data as DisclosureDocument[])
          : fallback.disclosures,
      calendar:
        calendarRes.data && calendarRes.data.length > 0
          ? (calendarRes.data as AcademicCalendarItem[])
          : fallback.calendar,
      admissionEnquiries: [],
      contactEnquiries: [],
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
    if (error) {
      throw new Error(error.message || 'Could not submit admission enquiry.');
    }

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
    if (error) {
      throw new Error(error.message || 'Could not submit contact enquiry.');
    }

    return { ok: true, referenceId: `CON-${Date.now().toString().slice(-6)}` };
  },

  async updateSettings(next: SchoolSettings): Promise<SchoolSettings> {
    const updated = { ...next, updated_at: new Date().toISOString() };
    if (!isSupabaseConfigured || !supabase) {
      const snap = loadLocalContentSnapshot();
      snap.settings = updated;
      saveLocalContentSnapshot(snap);
      return updated;
    }
    const { data, error } = await supabase
      .from('school_settings')
      .upsert(updated)
      .select()
      .single();
    if (error) throw new Error(error.message);
    return data as SchoolSettings;
  },

  async updatePrincipal(next: PrincipalMessage): Promise<PrincipalMessage> {
    const updated = { ...next, updated_at: new Date().toISOString() };
    if (!isSupabaseConfigured || !supabase) {
      const snap = loadLocalContentSnapshot();
      snap.principal = updated;
      saveLocalContentSnapshot(snap);
      return updated;
    }
    const { data, error } = await supabase
      .from('principal_messages')
      .upsert(updated)
      .select()
      .single();
    if (error) throw new Error(error.message);
    return data as PrincipalMessage;
  },

  async upsertProgramme(prog: AcademicProgramme): Promise<AcademicProgramme> {
    const updated = { ...prog, updated_at: new Date().toISOString() };
    if (!isSupabaseConfigured || !supabase) {
      const snap = loadLocalContentSnapshot();
      const idx = snap.programmes.findIndex((p) => p.id === prog.id);
      if (idx >= 0) snap.programmes[idx] = updated;
      else snap.programmes.push(updated);
      saveLocalContentSnapshot(snap);
      return updated;
    }
    const { data, error } = await supabase
      .from('academic_programmes')
      .upsert(updated)
      .select()
      .single();
    if (error) throw new Error(error.message);
    return data as AcademicProgramme;
  },

  async upsertFacility(fac: Facility): Promise<Facility> {
    const updated = { ...fac, updated_at: new Date().toISOString() };
    if (!isSupabaseConfigured || !supabase) {
      const snap = loadLocalContentSnapshot();
      const idx = snap.facilities.findIndex((f) => f.id === fac.id);
      if (idx >= 0) snap.facilities[idx] = updated;
      else snap.facilities.push(updated);
      saveLocalContentSnapshot(snap);
      return updated;
    }
    const { data, error } = await supabase.from('facilities').upsert(updated).select().single();
    if (error) throw new Error(error.message);
    return data as Facility;
  },

  async upsertAnnouncement(item: Announcement): Promise<Announcement> {
    const updated = { ...item, updated_at: new Date().toISOString() };
    if (!isSupabaseConfigured || !supabase) {
      const snap = loadLocalContentSnapshot();
      const idx = snap.announcements.findIndex((a) => a.id === item.id);
      if (idx >= 0) snap.announcements[idx] = updated;
      else snap.announcements.unshift(updated);
      saveLocalContentSnapshot(snap);
      return updated;
    }
    const { data, error } = await supabase
      .from('announcements')
      .upsert(updated)
      .select()
      .single();
    if (error) throw new Error(error.message);
    return data as Announcement;
  },

  async deleteAnnouncement(id: string): Promise<void> {
    if (!isSupabaseConfigured || !supabase) {
      const snap = loadLocalContentSnapshot();
      snap.announcements = snap.announcements.filter((a) => a.id !== id);
      saveLocalContentSnapshot(snap);
      return;
    }
    const { error } = await supabase.from('announcements').delete().eq('id', id);
    if (error) throw new Error(error.message);
  },

  async upsertEvent(item: SchoolEvent): Promise<SchoolEvent> {
    const updated = { ...item, updated_at: new Date().toISOString() };
    if (!isSupabaseConfigured || !supabase) {
      const snap = loadLocalContentSnapshot();
      const idx = snap.events.findIndex((e) => e.id === item.id);
      if (idx >= 0) snap.events[idx] = updated;
      else snap.events.unshift(updated);
      saveLocalContentSnapshot(snap);
      return updated;
    }
    const { data, error } = await supabase.from('events').upsert(updated).select().single();
    if (error) throw new Error(error.message);
    return data as SchoolEvent;
  },

  async deleteEvent(id: string): Promise<void> {
    if (!isSupabaseConfigured || !supabase) {
      const snap = loadLocalContentSnapshot();
      snap.events = snap.events.filter((e) => e.id !== id);
      saveLocalContentSnapshot(snap);
      return;
    }
    const { error } = await supabase.from('events').delete().eq('id', id);
    if (error) throw new Error(error.message);
  },

  async upsertGalleryImage(item: GalleryImage): Promise<GalleryImage> {
    if (!isSupabaseConfigured || !supabase) {
      const snap = loadLocalContentSnapshot();
      const idx = snap.galleryImages.findIndex((g) => g.id === item.id);
      if (idx >= 0) snap.galleryImages[idx] = item;
      else snap.galleryImages.unshift(item);
      saveLocalContentSnapshot(snap);
      return item;
    }
    const { data, error } = await supabase
      .from('gallery_images')
      .upsert(item)
      .select()
      .single();
    if (error) throw new Error(error.message);
    return data as GalleryImage;
  },

  async deleteGalleryImage(id: string): Promise<void> {
    if (!isSupabaseConfigured || !supabase) {
      const snap = loadLocalContentSnapshot();
      snap.galleryImages = snap.galleryImages.filter((g) => g.id !== id);
      saveLocalContentSnapshot(snap);
      return;
    }
    const { error } = await supabase.from('gallery_images').delete().eq('id', id);
    if (error) throw new Error(error.message);
  },

  async upsertDisclosure(doc: DisclosureDocument): Promise<DisclosureDocument> {
    const updated = { ...doc, updated_at: new Date().toISOString() };
    if (!isSupabaseConfigured || !supabase) {
      const snap = loadLocalContentSnapshot();
      const idx = snap.disclosures.findIndex((d) => d.id === doc.id);
      if (idx >= 0) snap.disclosures[idx] = updated;
      else snap.disclosures.push(updated);
      saveLocalContentSnapshot(snap);
      return updated;
    }
    const { data, error } = await supabase
      .from('disclosure_documents')
      .upsert(updated)
      .select()
      .single();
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

  async uploadFile(
    bucket: 'school-media' | 'disclosure-docs',
    file: File
  ): Promise<string> {
    if (bucket === 'school-media') {
      if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
        throw new Error('Only JPG, PNG, or WebP images are permitted.');
      }
      if (file.size > 5 * 1024 * 1024) {
        throw new Error('Image must be 5 MB or smaller.');
      }
    } else {
      if (file.type !== 'application/pdf') {
        throw new Error('Only PDF documents are permitted for disclosures.');
      }
      if (file.size > 10 * 1024 * 1024) {
        throw new Error('PDF document must be 10 MB or smaller.');
      }
    }

    if (!isSupabaseConfigured || !supabase) {
      // Local preview fallback: convert to data URL for immediate session inspection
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
