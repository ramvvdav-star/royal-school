export type PublishStatus = 'published' | 'draft';
export type EnquiryStatus = 'New' | 'Contacted' | 'In progress' | 'Closed';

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

export interface SchoolDatabaseSnapshot {
  settings: SchoolSettings;
  principal: PrincipalMessage;
  programmes: AcademicProgramme[];
  facilities: Facility[];
  events: SchoolEvent[];
  announcements: Announcement[];
  galleryCategories: GalleryCategory[];
  galleryImages: GalleryImage[];
  disclosures: DisclosureDocument[];
  calendar: AcademicCalendarItem[];
  admissionEnquiries: AdmissionEnquiry[];
  contactEnquiries: ContactEnquiry[];
}
