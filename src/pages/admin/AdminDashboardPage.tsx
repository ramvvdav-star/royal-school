import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Building2,
  CalendarDays,
  Check,
  FileText,
  GraduationCap,
  Image as ImageIcon,
  Inbox,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react';
import { SeoHead } from '../../components/SeoHead';
import { useAuth } from '../../context/AuthContext';
import { useSchoolData } from '../../context/SchoolDataContext';
import { schoolRepository } from '../../services/repository';
import type {
  AcademicProgramme,
  AdmissionEnquiry,
  Announcement,
  AnnouncementCategory,
  ContactEnquiry,
  DisclosureDocument,
  EnquiryStatus,
  Facility,
  GalleryImage,
  PrincipalMessage,
  SchoolEvent,
  SchoolSettings,
} from '../../types/school';

type AdminTab =
  | 'overview'
  | 'profile'
  | 'vision_principal'
  | 'academics'
  | 'facilities'
  | 'announcements'
  | 'events'
  | 'gallery'
  | 'disclosures'
  | 'enquiries';

export const AdminDashboardPage: React.FC = () => {
  const { user, signOut, isSupabaseMode } = useAuth();
  const {
    data,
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
  } = useSchoolData();

  const [tab, setTab] = useState<AdminTab>('overview');
  const [toast, setToast] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Editable local drafts synced with context
  const [settingsDraft, setSettingsDraft] = useState<SchoolSettings>(data.settings);
  const [principalDraft, setPrincipalDraft] = useState<PrincipalMessage>(data.principal);

  // Enquiries state (loaded only for authenticated admin)
  const [admissionEnquiries, setAdmissionEnquiries] = useState<AdmissionEnquiry[]>([]);
  const [contactEnquiries, setContactEnquiries] = useState<ContactEnquiry[]>([]);
  const [enquiryTab, setEnquiryTab] = useState<'admissions' | 'contact'>('admissions');
  const [enquirySearch, setEnquirySearch] = useState('');
  const [enquiryStatusFilter, setEnquiryStatusFilter] = useState<'All' | EnquiryStatus>('All');

  // Delete confirmation modal
  const [pendingDelete, setPendingDelete] = useState<{
    kind: 'announcement' | 'event' | 'gallery';
    id: string;
    label: string;
  } | null>(null);

  // New Announcement form
  const [newNotice, setNewNotice] = useState({
    title: '',
    category: 'School Notice' as AnnouncementCategory,
    published_at: new Date().toISOString().slice(0, 10),
    expiry_date: '',
    summary: '',
    description: '',
    pdf_url: '',
    pdf_label: '',
    is_pinned: false,
    status: 'published' as 'published' | 'draft',
  });

  // New Event form
  const [newEvent, setNewEvent] = useState({
    title: '',
    category: 'Cultural Programmes',
    event_date: new Date().toISOString().slice(0, 10),
    summary: '',
    description: '',
    image_url: '',
    is_featured: false,
    status: 'published' as 'published' | 'draft',
  });

  // New Gallery form
  const [newPhoto, setNewPhoto] = useState({
    title: '',
    category_name: 'Campus',
    caption: '',
    alt_text: '',
    image_url: '',
    consent_verified: true,
    status: 'published' as 'published' | 'draft',
  });

  useEffect(() => {
    setSettingsDraft(data.settings);
    setPrincipalDraft(data.principal);
  }, [data.settings, data.principal]);

  const loadEnquiries = useCallback(async () => {
    try {
      const res = await schoolRepository.fetchAdminEnquiries();
      setAdmissionEnquiries(res.admissionEnquiries);
      setContactEnquiries(res.contactEnquiries);
    } catch {
      // Handled gracefully
    }
  }, []);

  useEffect(() => {
    void loadEnquiries();
  }, [loadEnquiries]);

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await saveSettings(settingsDraft);
      notify('School profile, homepage content, and SEO settings saved.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Save failed.');
    } finally {
      setSaving(false);
    }
  };

  const handleSavePrincipal = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await saveSettings(settingsDraft);
      await savePrincipal(principalDraft);
      notify('Vision, mission, and principal details saved.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Save failed.');
    } finally {
      setSaving(false);
    }
  };

  const handleUploadImage = async (
    file: File,
    onDone: (url: string) => void
  ) => {
    setSaving(true);
    try {
      const url = await schoolRepository.uploadFile('school-media', file);
      onDone(url);
      notify('Image uploaded successfully.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setSaving(false);
    }
  };

  const handleUploadPdf = async (file: File, onDone: (url: string) => void) => {
    setSaving(true);
    try {
      const url = await schoolRepository.uploadFile('disclosure-docs', file);
      onDone(url);
      notify('PDF uploaded successfully.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'PDF upload failed.');
    } finally {
      setSaving(false);
    }
  };

  const handleCreateAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newNotice.title.trim()) return;
    setSaving(true);
    try {
      const item: Announcement = {
        id: crypto.randomUUID ? crypto.randomUUID() : `ann-${Date.now()}`,
        title: newNotice.title.trim(),
        category: newNotice.category,
        published_at: newNotice.published_at,
        expiry_date: newNotice.expiry_date || null,
        summary: newNotice.summary.trim() || newNotice.title.trim(),
        description: newNotice.description.trim() || newNotice.summary.trim(),
        pdf_url: newNotice.pdf_url,
        pdf_label: newNotice.pdf_label || 'Official Circular PDF',
        is_pinned: newNotice.is_pinned,
        status: newNotice.status,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
      await saveAnnouncement(item);
      setNewNotice({
        title: '',
        category: 'School Notice',
        published_at: new Date().toISOString().slice(0, 10),
        expiry_date: '',
        summary: '',
        description: '',
        pdf_url: '',
        pdf_label: '',
        is_pinned: false,
        status: 'published',
      });
      notify('Announcement saved.');
    } finally {
      setSaving(false);
    }
  };

  const handleCreateEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newEvent.title.trim()) return;
    setSaving(true);
    try {
      const item: SchoolEvent = {
        id: crypto.randomUUID ? crypto.randomUUID() : `ev-${Date.now()}`,
        title: newEvent.title.trim(),
        category: newEvent.category,
        event_date: newEvent.event_date,
        summary: newEvent.summary.trim(),
        description: newEvent.description.trim() || newEvent.summary.trim(),
        image_url: newEvent.image_url,
        is_featured: newEvent.is_featured,
        status: newEvent.status,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
      await saveEvent(item);
      setNewEvent({
        title: '',
        category: 'Cultural Programmes',
        event_date: new Date().toISOString().slice(0, 10),
        summary: '',
        description: '',
        image_url: '',
        is_featured: false,
        status: 'published',
      });
      notify('Event published.');
    } finally {
      setSaving(false);
    }
  };

  const handleCreateGalleryItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPhoto.title.trim() || !newPhoto.image_url) return;
    setSaving(true);
    try {
      const cat = data.galleryCategories.find((c) => c.name === newPhoto.category_name);
      const item: GalleryImage = {
        id: crypto.randomUUID ? crypto.randomUUID() : `img-${Date.now()}`,
        category_id: cat?.id || null,
        category_name: newPhoto.category_name,
        title: newPhoto.title.trim(),
        caption: newPhoto.caption.trim(),
        alt_text: newPhoto.alt_text.trim() || newPhoto.title.trim(),
        image_url: newPhoto.image_url,
        consent_verified: newPhoto.consent_verified,
        display_order: 1,
        status: newPhoto.status,
        created_at: new Date().toISOString(),
      };
      await saveGalleryImage(item);
      setNewPhoto({
        title: '',
        category_name: 'Campus',
        caption: '',
        alt_text: '',
        image_url: '',
        consent_verified: true,
        status: 'published',
      });
      notify('Gallery photograph added.');
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    setSaving(true);
    try {
      if (pendingDelete.kind === 'announcement') await removeAnnouncement(pendingDelete.id);
      if (pendingDelete.kind === 'event') await removeEvent(pendingDelete.id);
      if (pendingDelete.kind === 'gallery') await removeGalleryImage(pendingDelete.id);
      notify('Record deleted.');
      setPendingDelete(null);
    } finally {
      setSaving(false);
    }
  };

  const handleEnquiryStatus = async (
    kind: 'admissions' | 'contact',
    id: string,
    status: EnquiryStatus,
    notes: string
  ) => {
    if (kind === 'admissions') {
      await schoolRepository.updateAdmissionEnquiryStatus(id, status, notes);
      setAdmissionEnquiries((prev) =>
        prev.map((row) => (row.id === id ? { ...row, status, internal_notes: notes } : row))
      );
    } else {
      await schoolRepository.updateContactEnquiryStatus(id, status, notes);
      setContactEnquiries((prev) =>
        prev.map((row) => (row.id === id ? { ...row, status, internal_notes: notes } : row))
      );
    }
    notify('Enquiry status updated.');
  };

  const navItems: Array<{ id: AdminTab; label: string; icon: React.ReactNode }> = [
    { id: 'overview', label: 'Overview', icon: <LayoutDashboard className="w-4 h-4" /> },
    { id: 'profile', label: 'Profile, Home & SEO', icon: <Building2 className="w-4 h-4" /> },
    { id: 'vision_principal', label: 'Vision & Principal', icon: <FileText className="w-4 h-4" /> },
    { id: 'academics', label: 'Academics & Admissions', icon: <GraduationCap className="w-4 h-4" /> },
    { id: 'facilities', label: 'Facilities', icon: <Building2 className="w-4 h-4" /> },
    { id: 'announcements', label: 'Announcements', icon: <Megaphone className="w-4 h-4" /> },
    { id: 'events', label: 'Events & Activities', icon: <CalendarDays className="w-4 h-4" /> },
    { id: 'gallery', label: 'Photo Gallery', icon: <ImageIcon className="w-4 h-4" /> },
    { id: 'disclosures', label: 'CBSE Disclosures', icon: <ShieldCheck className="w-4 h-4" /> },
    { id: 'enquiries', label: 'Enquiries', icon: <Inbox className="w-4 h-4" /> },
  ];

  const filteredAdmissions = admissionEnquiries.filter((e) => {
    const matchStatus = enquiryStatusFilter === 'All' || e.status === enquiryStatusFilter;
    const q = enquirySearch.trim().toLowerCase();
    const matchQ =
      !q ||
      e.student_name.toLowerCase().includes(q) ||
      e.parent_name.toLowerCase().includes(q) ||
      e.phone.includes(q) ||
      e.class_applying_for.toLowerCase().includes(q);
    return matchStatus && matchQ;
  });

  const filteredContacts = contactEnquiries.filter((e) => {
    const matchStatus = enquiryStatusFilter === 'All' || e.status === enquiryStatusFilter;
    const q = enquirySearch.trim().toLowerCase();
    const matchQ =
      !q ||
      e.full_name.toLowerCase().includes(q) ||
      e.subject.toLowerCase().includes(q) ||
      e.phone.includes(q);
    return matchStatus && matchQ;
  });

  return (
    <>
      <SeoHead
        title={`Admin Dashboard | ${data.settings.school_name}`}
        description="School management content and enquiry dashboard."
      />

      <div className="min-h-screen bg-[#F6F4EC] flex flex-col">
        {/* Admin Header */}
        <header className="bg-[#112D26] text-white px-4 sm:px-6 h-16 flex items-center justify-between gap-4 border-b border-white/10">
          <div className="flex items-center gap-4">
            <span className="font-serif text-lg font-semibold whitespace-nowrap">
              {data.settings.school_name} — Admin
            </span>
            <span className="hidden sm:inline text-xs text-[#D4AD60]">
              {isSupabaseMode ? 'Supabase Connected' : 'Preview Session Mode'}
            </span>
          </div>

          <div className="flex items-center gap-4 text-xs">
            <span className="hidden md:inline text-[#F6F4EC]/75">{user?.email}</span>
            <Link
              to="/"
              className="px-3 py-1.5 border border-white/25 hover:bg-white/10 whitespace-nowrap"
            >
              View Site
            </Link>
            <button
              type="button"
              onClick={() => void signOut()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white/10 hover:bg-white/20 cursor-pointer whitespace-nowrap"
            >
              <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Sign Out</span>
            </button>
          </div>
        </header>

        {toast && (
          <div
            role="status"
            className="fixed bottom-5 right-5 z-50 bg-[#183F35] text-white px-5 py-3 shadow-lg text-sm flex items-center gap-2 border border-[#D4AD60]/40"
          >
            <Check className="w-4 h-4 text-[#D4AD60]" aria-hidden="true" />
            <span>{toast}</span>
          </div>
        )}

        <div className="flex-1 flex flex-col lg:flex-row">
          {/* Sidebar */}
          <aside className="w-full lg:w-64 bg-white border-b lg:border-b-0 lg:border-r border-[#252A29]/12 p-3 lg:p-4">
            <nav aria-label="Admin modules" className="flex lg:flex-col gap-1 overflow-x-auto lg:overflow-visible">
              {navItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`flex items-center gap-2.5 px-3.5 py-2.5 text-xs font-semibold text-left whitespace-nowrap cursor-pointer transition-colors ${
                    tab === item.id
                      ? 'bg-[#183F35] text-white'
                      : 'text-[#252A29] hover:bg-[#F6F4EC]'
                  }`}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </button>
              ))}
            </nav>
          </aside>

          {/* Main Workspace */}
          <main className="flex-1 p-5 sm:p-8 max-w-6xl">
            {tab === 'overview' && (
              <div className="space-y-8">
                <div>
                  <h1 className="font-serif text-3xl font-semibold text-[#192B43]">
                    Administration Overview
                  </h1>
                  <p className="text-sm text-[#525957] mt-1">
                    Manage institutional records, verify academic stages & facilities, publish circulars, and review private parent enquiries.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div className="bg-white border border-[#252A29]/12 p-5">
                    <p className="text-xs text-[#525957]">Confirmed Facilities</p>
                    <p className="mt-1 font-mono tabular-nums text-2xl font-semibold text-[#183F35]">
                      {data.facilities.filter((f) => f.is_confirmed).length} / {data.facilities.length}
                    </p>
                  </div>
                  <div className="bg-white border border-[#252A29]/12 p-5">
                    <p className="text-xs text-[#525957]">Published Notices</p>
                    <p className="mt-1 font-mono tabular-nums text-2xl font-semibold text-[#183F35]">
                      {data.announcements.filter((a) => a.status === 'published').length}
                    </p>
                  </div>
                  <div className="bg-white border border-[#252A29]/12 p-5">
                    <p className="text-xs text-[#525957]">Verified Disclosure Docs</p>
                    <p className="mt-1 font-mono tabular-nums text-2xl font-semibold text-[#183F35]">
                      {
                        data.disclosures.filter((d) => d.verification_status === 'Verified Record')
                          .length
                      }{' '}
                      / {data.disclosures.length}
                    </p>
                  </div>
                  <div className="bg-white border border-[#252A29]/12 p-5">
                    <p className="text-xs text-[#525957]">Open Enquiries</p>
                    <p className="mt-1 font-mono tabular-nums text-2xl font-semibold text-[#192B43]">
                      {admissionEnquiries.length + contactEnquiries.length}
                    </p>
                  </div>
                </div>

                <div className="bg-white border border-[#252A29]/12 p-6 space-y-3">
                  <h2 className="font-serif text-xl font-semibold text-[#192B43]">
                    Pre-Publication Checklist for Management
                  </h2>
                  <ul className="space-y-2 text-sm text-[#525957]">
                    <li>• Verify phone number, email, and office hours under Profile, Home & SEO.</li>
                    <li>• Upload official Principal portrait and signed message under Vision & Principal.</li>
                    <li>• Confirm active classes and Senior Secondary streams under Academics & Admissions.</li>
                    <li>• Enable confirmed campus facilities and upload real campus photographs.</li>
                    <li>• Attach statutory CBSE PDFs under CBSE Disclosures.</li>
                  </ul>
                </div>
              </div>
            )}

            {tab === 'profile' && (
              <form onSubmit={handleSaveSettings} className="space-y-6 bg-white border border-[#252A29]/12 p-6 sm:p-8">
                <h1 className="font-serif text-2xl font-semibold text-[#192B43]">
                  School Profile, Homepage, Contact & SEO Settings
                </h1>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold mb-1">School Name</label>
                    <input
                      type="text"
                      value={settingsDraft.school_name}
                      onChange={(e) =>
                        setSettingsDraft({ ...settingsDraft, school_name: e.target.value })
                      }
                      className="w-full px-3 py-2 text-sm border border-[#252A29]/25"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Managing Society</label>
                    <input
                      type="text"
                      value={settingsDraft.managing_society}
                      onChange={(e) =>
                        setSettingsDraft({ ...settingsDraft, managing_society: e.target.value })
                      }
                      className="w-full px-3 py-2 text-sm border border-[#252A29]/25"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Phone Number</label>
                    <input
                      type="text"
                      value={settingsDraft.phone}
                      onChange={(e) => setSettingsDraft({ ...settingsDraft, phone: e.target.value })}
                      className="w-full px-3 py-2 text-sm border border-[#252A29]/25"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Official Email</label>
                    <input
                      type="email"
                      value={settingsDraft.email}
                      onChange={(e) => setSettingsDraft({ ...settingsDraft, email: e.target.value })}
                      className="w-full px-3 py-2 text-sm border border-[#252A29]/25"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Office Hours</label>
                    <input
                      type="text"
                      value={settingsDraft.office_hours}
                      onChange={(e) =>
                        setSettingsDraft({ ...settingsDraft, office_hours: e.target.value })
                      }
                      className="w-full px-3 py-2 text-sm border border-[#252A29]/25"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">School Code (CBSE)</label>
                    <input
                      type="text"
                      value={settingsDraft.school_code}
                      onChange={(e) =>
                        setSettingsDraft({ ...settingsDraft, school_code: e.target.value })
                      }
                      className="w-full px-3 py-2 text-sm border border-[#252A29]/25"
                    />
                  </div>
                </div>

                <div className="pt-4 border-t border-[#252A29]/10 space-y-4">
                  <h2 className="font-serif text-lg font-semibold text-[#192B43]">
                    Logo & Homepage Hero
                  </h2>
                  <div className="flex flex-wrap items-center gap-4">
                    <label className="inline-flex items-center gap-2 px-4 py-2 border border-[#183F35] text-xs font-semibold text-[#183F35] cursor-pointer">
                      <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Upload Official Logo</span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        className="sr-only"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) void handleUploadImage(f, (url) => setSettingsDraft({ ...settingsDraft, logo_url: url }));
                        }}
                      />
                    </label>
                    {settingsDraft.logo_url && (
                      <span className="text-xs text-[#525957]">Logo attached</span>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-semibold mb-1">Hero Headline</label>
                    <input
                      type="text"
                      value={settingsDraft.home_content.heroHeading}
                      onChange={(e) =>
                        setSettingsDraft({
                          ...settingsDraft,
                          home_content: {
                            ...settingsDraft.home_content,
                            heroHeading: e.target.value,
                          },
                        })
                      }
                      className="w-full px-3 py-2 text-sm border border-[#252A29]/25"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold mb-1">Hero Supporting Text</label>
                    <textarea
                      rows={2}
                      value={settingsDraft.home_content.heroSubheading}
                      onChange={(e) =>
                        setSettingsDraft({
                          ...settingsDraft,
                          home_content: {
                            ...settingsDraft.home_content,
                            heroSubheading: e.target.value,
                          },
                        })
                      }
                      className="w-full px-3 py-2 text-sm border border-[#252A29]/25"
                    />
                  </div>
                </div>

                <div className="pt-4 border-t border-[#252A29]/10 grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold mb-1">Facebook URL</label>
                    <input
                      type="url"
                      value={settingsDraft.social_links.facebook}
                      onChange={(e) =>
                        setSettingsDraft({
                          ...settingsDraft,
                          social_links: { ...settingsDraft.social_links, facebook: e.target.value },
                        })
                      }
                      className="w-full px-3 py-2 text-sm border border-[#252A29]/25"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Instagram URL</label>
                    <input
                      type="url"
                      value={settingsDraft.social_links.instagram}
                      onChange={(e) =>
                        setSettingsDraft({
                          ...settingsDraft,
                          social_links: { ...settingsDraft.social_links, instagram: e.target.value },
                        })
                      }
                      className="w-full px-3 py-2 text-sm border border-[#252A29]/25"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">SEO Page Title</label>
                    <input
                      type="text"
                      value={settingsDraft.seo_title}
                      onChange={(e) =>
                        setSettingsDraft({ ...settingsDraft, seo_title: e.target.value })
                      }
                      className="w-full px-3 py-2 text-sm border border-[#252A29]/25"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">SEO Meta Description</label>
                    <input
                      type="text"
                      value={settingsDraft.seo_description}
                      onChange={(e) =>
                        setSettingsDraft({ ...settingsDraft, seo_description: e.target.value })
                      }
                      className="w-full px-3 py-2 text-sm border border-[#252A29]/25"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={saving}
                  className="px-6 py-3 bg-[#183F35] text-white text-xs font-semibold uppercase tracking-wider cursor-pointer"
                >
                  Save Profile & SEO Settings
                </button>
              </form>
            )}

            {tab === 'vision_principal' && (
              <form onSubmit={handleSavePrincipal} className="space-y-6 bg-white border border-[#252A29]/12 p-6 sm:p-8">
                <h1 className="font-serif text-2xl font-semibold text-[#192B43]">
                  Vision, Mission & Principal&apos;s Message
                </h1>

                <div className="grid grid-cols-1 gap-4">
                  <div>
                    <label className="block text-xs font-semibold mb-1">Vision Statement</label>
                    <textarea
                      rows={2}
                      value={settingsDraft.vision_mission.vision}
                      onChange={(e) =>
                        setSettingsDraft({
                          ...settingsDraft,
                          vision_mission: { ...settingsDraft.vision_mission, vision: e.target.value },
                        })
                      }
                      className="w-full px-3 py-2 text-sm border border-[#252A29]/25"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Mission Statement</label>
                    <textarea
                      rows={2}
                      value={settingsDraft.vision_mission.mission}
                      onChange={(e) =>
                        setSettingsDraft({
                          ...settingsDraft,
                          vision_mission: { ...settingsDraft.vision_mission, mission: e.target.value },
                        })
                      }
                      className="w-full px-3 py-2 text-sm border border-[#252A29]/25"
                    />
                  </div>
                </div>

                <div className="pt-4 border-t border-[#252A29]/10 grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold mb-1">Principal Name</label>
                    <input
                      type="text"
                      value={principalDraft.principal_name}
                      onChange={(e) =>
                        setPrincipalDraft({ ...principalDraft, principal_name: e.target.value })
                      }
                      className="w-full px-3 py-2 text-sm border border-[#252A29]/25"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Designation</label>
                    <input
                      type="text"
                      value={principalDraft.designation}
                      onChange={(e) =>
                        setPrincipalDraft({ ...principalDraft, designation: e.target.value })
                      }
                      className="w-full px-3 py-2 text-sm border border-[#252A29]/25"
                    />
                  </div>
                </div>

                <div>
                  <label className="inline-flex items-center gap-2 px-4 py-2 border border-[#183F35] text-xs font-semibold text-[#183F35] cursor-pointer">
                    <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Upload Principal Portrait</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="sr-only"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f)
                          void handleUploadImage(f, (url) =>
                            setPrincipalDraft({ ...principalDraft, portrait_url: url })
                          );
                      }}
                    />
                  </label>
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1">Welcome Message</label>
                  <textarea
                    rows={4}
                    value={principalDraft.message_body}
                    onChange={(e) =>
                      setPrincipalDraft({ ...principalDraft, message_body: e.target.value })
                    }
                    className="w-full px-3 py-2 text-sm border border-[#252A29]/25"
                  />
                </div>

                <button
                  type="submit"
                  disabled={saving}
                  className="px-6 py-3 bg-[#183F35] text-white text-xs font-semibold uppercase tracking-wider cursor-pointer"
                >
                  Save Vision & Principal Message
                </button>
              </form>
            )}

            {tab === 'academics' && (
              <div className="space-y-6">
                <h1 className="font-serif text-2xl font-semibold text-[#192B43]">
                  Academic Programmes & Admissions Configuration
                </h1>

                <div className="space-y-4">
                  {data.programmes.map((prog) => (
                    <ProgrammeEditorCard
                      key={prog.id}
                      programme={prog}
                      onSave={async (next) => {
                        await saveProgramme(next);
                        notify(`${next.stage_name} updated.`);
                      }}
                    />
                  ))}
                </div>

                <div className="bg-white border border-[#252A29]/12 p-6 space-y-4">
                  <h2 className="font-serif text-xl font-semibold text-[#192B43]">
                    Admissions Content
                  </h2>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Welcome Note</label>
                    <textarea
                      rows={3}
                      value={settingsDraft.admissions_config.welcomeText}
                      onChange={(e) =>
                        setSettingsDraft({
                          ...settingsDraft,
                          admissions_config: {
                            ...settingsDraft.admissions_config,
                            welcomeText: e.target.value,
                          },
                        })
                      }
                      className="w-full px-3 py-2 text-sm border border-[#252A29]/25"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      await saveSettings(settingsDraft);
                      notify('Admissions guidance saved.');
                    }}
                    className="px-5 py-2.5 bg-[#183F35] text-white text-xs font-semibold uppercase tracking-wider cursor-pointer"
                  >
                    Save Admissions Content
                  </button>
                </div>
              </div>
            )}

            {tab === 'facilities' && (
              <div className="space-y-6">
                <h1 className="font-serif text-2xl font-semibold text-[#192B43]">
                  Campus Facilities Management
                </h1>
                <div className="space-y-4">
                  {data.facilities.map((fac) => (
                    <FacilityEditorCard
                      key={fac.id}
                      facility={fac}
                      onUpload={(file, cb) => void handleUploadImage(file, cb)}
                      onSave={async (next) => {
                        await saveFacility(next);
                        notify(`${next.name} updated.`);
                      }}
                    />
                  ))}
                </div>
              </div>
            )}

            {tab === 'announcements' && (
              <div className="space-y-8">
                <h1 className="font-serif text-2xl font-semibold text-[#192B43]">
                  News & Announcements Manager
                </h1>

                <form
                  onSubmit={handleCreateAnnouncement}
                  className="bg-white border border-[#252A29]/12 p-6 space-y-4"
                >
                  <h2 className="font-serif text-xl font-semibold text-[#192B43]">
                    Publish New Circular / Notice
                  </h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <input
                      type="text"
                      required
                      placeholder="Notice Title"
                      value={newNotice.title}
                      onChange={(e) => setNewNotice({ ...newNotice, title: e.target.value })}
                      className="px-3 py-2 text-sm border border-[#252A29]/25"
                    />
                    <select
                      value={newNotice.category}
                      onChange={(e) =>
                        setNewNotice({
                          ...newNotice,
                          category: e.target.value as AnnouncementCategory,
                        })
                      }
                      className="px-3 py-2 text-sm border border-[#252A29]/25"
                    >
                      <option value="School Notice">School Notice</option>
                      <option value="Admission Update">Admission Update</option>
                      <option value="Examination Schedule">Examination Schedule</option>
                      <option value="Event Notice">Event Notice</option>
                      <option value="Holiday Notice">Holiday Notice</option>
                      <option value="Important Circular">Important Circular</option>
                      <option value="Competition Update">Competition Update</option>
                    </select>
                    <input
                      type="date"
                      value={newNotice.published_at}
                      onChange={(e) =>
                        setNewNotice({ ...newNotice, published_at: e.target.value })
                      }
                      className="px-3 py-2 text-sm border border-[#252A29]/25"
                    />
                    <input
                      type="date"
                      aria-label="Optional Expiry Date"
                      value={newNotice.expiry_date}
                      onChange={(e) =>
                        setNewNotice({ ...newNotice, expiry_date: e.target.value })
                      }
                      className="px-3 py-2 text-sm border border-[#252A29]/25"
                    />
                  </div>
                  <input
                    type="text"
                    placeholder="Short Summary"
                    value={newNotice.summary}
                    onChange={(e) => setNewNotice({ ...newNotice, summary: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-[#252A29]/25"
                  />
                  <textarea
                    rows={3}
                    placeholder="Full Notice Description"
                    value={newNotice.description}
                    onChange={(e) => setNewNotice({ ...newNotice, description: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-[#252A29]/25"
                  />
                  <div className="flex flex-wrap items-center gap-4 text-xs">
                    <label className="inline-flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={newNotice.is_pinned}
                        onChange={(e) =>
                          setNewNotice({ ...newNotice, is_pinned: e.target.checked })
                        }
                      />
                      <span>Pin notice to top</span>
                    </label>
                    <select
                      value={newNotice.status}
                      onChange={(e) =>
                        setNewNotice({
                          ...newNotice,
                          status: e.target.value as 'published' | 'draft',
                        })
                      }
                      className="px-3 py-1.5 border border-[#252A29]/25"
                    >
                      <option value="published">Published</option>
                      <option value="draft">Draft</option>
                    </select>
                    <label className="inline-flex items-center gap-2 px-3 py-1.5 border border-[#183F35] text-[#183F35] font-semibold cursor-pointer">
                      <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Attach PDF</span>
                      <input
                        type="file"
                        accept="application/pdf"
                        className="sr-only"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f)
                            void handleUploadPdf(f, (url) =>
                              setNewNotice({ ...newNotice, pdf_url: url, pdf_label: f.name })
                            );
                        }}
                      />
                    </label>
                    {newNotice.pdf_label && <span>{newNotice.pdf_label}</span>}
                  </div>
                  <button
                    type="submit"
                    disabled={saving}
                    className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#183F35] text-white text-xs font-semibold uppercase tracking-wider cursor-pointer"
                  >
                    <Plus className="w-4 h-4" aria-hidden="true" />
                    <span>Publish Announcement</span>
                  </button>
                </form>

                <div className="bg-white border border-[#252A29]/12 divide-y divide-[#252A29]/10">
                  {data.announcements.map((item) => (
                    <div key={item.id} className="p-5 flex flex-wrap items-center justify-between gap-4">
                      <div>
                        <p className="text-xs font-mono text-[#525957]">
                          {item.published_at} · {item.category} · {item.status}
                          {item.is_pinned ? ' · PINNED' : ''}
                        </p>
                        <p className="font-serif text-lg font-semibold text-[#192B43]">
                          {item.title}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={async () => {
                            await saveAnnouncement({ ...item, is_pinned: !item.is_pinned });
                            notify('Pin status updated.');
                          }}
                          className="px-3 py-1.5 text-xs border border-[#252A29]/20 cursor-pointer"
                        >
                          {item.is_pinned ? 'Unpin' : 'Pin'}
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await saveAnnouncement({
                              ...item,
                              status: item.status === 'published' ? 'draft' : 'published',
                            });
                            notify('Publication status updated.');
                          }}
                          className="px-3 py-1.5 text-xs border border-[#252A29]/20 cursor-pointer"
                        >
                          {item.status === 'published' ? 'Move to Draft' : 'Publish'}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setPendingDelete({
                              kind: 'announcement',
                              id: item.id,
                              label: item.title,
                            })
                          }
                          aria-label={`Delete ${item.title}`}
                          className="p-2 text-red-700 hover:bg-red-50 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {tab === 'events' && (
              <div className="space-y-8">
                <h1 className="font-serif text-2xl font-semibold text-[#192B43]">
                  Activities & Events Manager
                </h1>

                <form
                  onSubmit={handleCreateEvent}
                  className="bg-white border border-[#252A29]/12 p-6 space-y-4"
                >
                  <h2 className="font-serif text-xl font-semibold text-[#192B43]">Add Event</h2>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <input
                      type="text"
                      required
                      placeholder="Event Title"
                      value={newEvent.title}
                      onChange={(e) => setNewEvent({ ...newEvent, title: e.target.value })}
                      className="px-3 py-2 text-sm border border-[#252A29]/25"
                    />
                    <input
                      type="text"
                      placeholder="Category"
                      value={newEvent.category}
                      onChange={(e) => setNewEvent({ ...newEvent, category: e.target.value })}
                      className="px-3 py-2 text-sm border border-[#252A29]/25"
                    />
                    <input
                      type="date"
                      value={newEvent.event_date}
                      onChange={(e) => setNewEvent({ ...newEvent, event_date: e.target.value })}
                      className="px-3 py-2 text-sm border border-[#252A29]/25"
                    />
                  </div>
                  <input
                    type="text"
                    placeholder="Summary"
                    value={newEvent.summary}
                    onChange={(e) => setNewEvent({ ...newEvent, summary: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-[#252A29]/25"
                  />
                  <div className="flex flex-wrap items-center gap-4 text-xs">
                    <label className="inline-flex items-center gap-2 px-3 py-1.5 border border-[#183F35] text-[#183F35] font-semibold cursor-pointer">
                      <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Upload Event Image</span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        className="sr-only"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f)
                            void handleUploadImage(f, (url) =>
                              setNewEvent({ ...newEvent, image_url: url })
                            );
                        }}
                      />
                    </label>
                    {newEvent.image_url && <span>Image attached</span>}
                  </div>
                  <button
                    type="submit"
                    className="px-5 py-2.5 bg-[#183F35] text-white text-xs font-semibold uppercase tracking-wider cursor-pointer"
                  >
                    Save Event
                  </button>
                </form>

                <div className="bg-white border border-[#252A29]/12 divide-y divide-[#252A29]/10">
                  {data.events.map((ev) => (
                    <div key={ev.id} className="p-5 flex items-center justify-between gap-4">
                      <div>
                        <p className="text-xs font-mono text-[#525957]">
                          {ev.event_date} · {ev.category} · {ev.status}
                        </p>
                        <p className="font-serif text-lg font-semibold text-[#192B43]">
                          {ev.title}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setPendingDelete({ kind: 'event', id: ev.id, label: ev.title })
                        }
                        aria-label={`Delete ${ev.title}`}
                        className="p-2 text-red-700 hover:bg-red-50 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {tab === 'gallery' && (
              <div className="space-y-8">
                <h1 className="font-serif text-2xl font-semibold text-[#192B43]">
                  Gallery Manager (Consent-Verified)
                </h1>

                <form
                  onSubmit={handleCreateGalleryItem}
                  className="bg-white border border-[#252A29]/12 p-6 space-y-4"
                >
                  <h2 className="font-serif text-xl font-semibold text-[#192B43]">
                    Upload Authorised Photograph
                  </h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <input
                      type="text"
                      required
                      placeholder="Photo Title (no private student names)"
                      value={newPhoto.title}
                      onChange={(e) => setNewPhoto({ ...newPhoto, title: e.target.value })}
                      className="px-3 py-2 text-sm border border-[#252A29]/25"
                    />
                    <select
                      value={newPhoto.category_name}
                      onChange={(e) =>
                        setNewPhoto({ ...newPhoto, category_name: e.target.value })
                      }
                      className="px-3 py-2 text-sm border border-[#252A29]/25"
                    >
                      {data.galleryCategories.map((c) => (
                        <option key={c.id} value={c.name}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <input
                    type="text"
                    placeholder="Caption"
                    value={newPhoto.caption}
                    onChange={(e) => setNewPhoto({ ...newPhoto, caption: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-[#252A29]/25"
                  />
                  <div className="flex flex-wrap items-center gap-4 text-xs">
                    <label className="inline-flex items-center gap-2 px-3 py-1.5 border border-[#183F35] text-[#183F35] font-semibold cursor-pointer">
                      <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Select Image File</span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        className="sr-only"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f)
                            void handleUploadImage(f, (url) =>
                              setNewPhoto({ ...newPhoto, image_url: url })
                            );
                        }}
                      />
                    </label>
                    <label className="inline-flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={newPhoto.consent_verified}
                        onChange={(e) =>
                          setNewPhoto({ ...newPhoto, consent_verified: e.target.checked })
                        }
                      />
                      <span>Parental consent & school authorisation verified</span>
                    </label>
                  </div>
                  <button
                    type="submit"
                    disabled={!newPhoto.image_url}
                    className="px-5 py-2.5 bg-[#183F35] text-white text-xs font-semibold uppercase tracking-wider disabled:opacity-50 cursor-pointer"
                  >
                    Add to Gallery
                  </button>
                </form>

                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                  {data.galleryImages.map((img) => (
                    <div
                      key={img.id}
                      className="bg-white border border-[#252A29]/12 p-4 flex flex-col justify-between gap-3"
                    >
                      <div>
                        <img
                          src={img.image_url}
                          alt={img.alt_text}
                          className="w-full aspect-[4/3] object-cover mb-2"
                        />
                        <p className="text-xs text-[#525957]">{img.category_name}</p>
                        <p className="font-medium text-sm text-[#192B43]">{img.title}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setPendingDelete({ kind: 'gallery', id: img.id, label: img.title })
                        }
                        className="text-xs text-red-700 hover:underline self-start cursor-pointer"
                      >
                        Remove Photo
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {tab === 'disclosures' && (
              <div className="space-y-6">
                <h1 className="font-serif text-2xl font-semibold text-[#192B43]">
                  CBSE Mandatory Public Disclosures Manager
                </h1>
                <div className="space-y-4">
                  {data.disclosures.map((doc) => (
                    <DisclosureEditorCard
                      key={doc.id}
                      doc={doc}
                      onUploadPdf={(file, cb) => void handleUploadPdf(file, cb)}
                      onSave={async (next) => {
                        await saveDisclosure(next);
                        notify(`${next.document_code} updated.`);
                      }}
                    />
                  ))}
                </div>
              </div>
            )}

            {tab === 'enquiries' && (
              <div className="space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <h1 className="font-serif text-2xl font-semibold text-[#192B43]">
                    Enquiry Management (Private Staff View)
                  </h1>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setEnquiryTab('admissions')}
                      className={`px-4 py-2 text-xs font-semibold cursor-pointer ${
                        enquiryTab === 'admissions'
                          ? 'bg-[#183F35] text-white'
                          : 'bg-white border border-[#252A29]/15'
                      }`}
                    >
                      Admission Enquiries ({admissionEnquiries.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setEnquiryTab('contact')}
                      className={`px-4 py-2 text-xs font-semibold cursor-pointer ${
                        enquiryTab === 'contact'
                          ? 'bg-[#183F35] text-white'
                          : 'bg-white border border-[#252A29]/15'
                      }`}
                    >
                      Contact Enquiries ({contactEnquiries.length})
                    </button>
                  </div>
                </div>

                <div className="bg-white border border-[#252A29]/12 p-4 flex flex-wrap items-center justify-between gap-4">
                  <div className="relative flex-1 min-w-[220px]">
                    <Search className="w-4 h-4 text-[#525957] absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
                    <input
                      type="search"
                      placeholder="Search by name, phone, or class..."
                      value={enquirySearch}
                      onChange={(e) => setEnquirySearch(e.target.value)}
                      className="w-full pl-9 pr-3 py-2 text-sm border border-[#252A29]/20"
                    />
                  </div>
                  <select
                    aria-label="Filter by enquiry status"
                    value={enquiryStatusFilter}
                    onChange={(e) =>
                      setEnquiryStatusFilter(e.target.value as 'All' | EnquiryStatus)
                    }
                    className="px-3 py-2 text-sm border border-[#252A29]/20"
                  >
                    <option value="All">All Statuses</option>
                    <option value="New">New</option>
                    <option value="Contacted">Contacted</option>
                    <option value="In progress">In progress</option>
                    <option value="Closed">Closed</option>
                  </select>
                </div>

                {enquiryTab === 'admissions' ? (
                  <div className="space-y-4">
                    {filteredAdmissions.length === 0 ? (
                      <div className="bg-white border border-[#252A29]/12 p-8 text-center text-sm text-[#525957]">
                        No admission enquiries found. Submit one on the Admissions page to test.
                      </div>
                    ) : (
                      filteredAdmissions.map((row) => (
                        <EnquiryCard
                          key={row.id}
                          title={`${row.student_name} — ${row.class_applying_for}`}
                          subtitle={`Parent: ${row.parent_name} · Tel: ${row.phone} · Email: ${row.email}`}
                          timestamp={row.created_at}
                          details={`DOB: ${row.date_of_birth}${row.previous_school ? ` · Previous: ${row.previous_school}` : ''}${row.message ? ` — "${row.message}"` : ''}`}
                          status={row.status}
                          notes={row.internal_notes}
                          onUpdate={(status, notes) =>
                            void handleEnquiryStatus('admissions', row.id, status, notes)
                          }
                        />
                      ))
                    )}
                  </div>
                ) : (
                  <div className="space-y-4">
                    {filteredContacts.length === 0 ? (
                      <div className="bg-white border border-[#252A29]/12 p-8 text-center text-sm text-[#525957]">
                        No contact enquiries found.
                      </div>
                    ) : (
                      filteredContacts.map((row) => (
                        <EnquiryCard
                          key={row.id}
                          title={`${row.full_name} — ${row.subject}`}
                          subtitle={`Tel: ${row.phone} · Email: ${row.email}`}
                          timestamp={row.created_at}
                          details={row.message}
                          status={row.status}
                          notes={row.internal_notes}
                          onUpdate={(status, notes) =>
                            void handleEnquiryStatus('contact', row.id, status, notes)
                          }
                        />
                      ))
                    )}
                  </div>
                )}
              </div>
            )}
          </main>
        </div>
      </div>

      {/* Delete Confirmation Modal */}
      {pendingDelete && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4"
        >
          <div className="bg-white max-w-md w-full p-6 space-y-4 border border-[#252A29]/20">
            <h2 className="font-serif text-xl font-semibold text-[#192B43]">
              Confirm Deletion
            </h2>
            <p className="text-sm text-[#525957]">
              Are you sure you want to permanently remove &ldquo;{pendingDelete.label}&rdquo;?
            </p>
            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setPendingDelete(null)}
                className="px-4 py-2 text-xs font-semibold border border-[#252A29]/20 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void confirmDelete()}
                className="px-4 py-2 text-xs font-semibold bg-red-700 text-white cursor-pointer"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

// Sub-components for modular editing
const ProgrammeEditorCard: React.FC<{
  programme: AcademicProgramme;
  onSave: (next: AcademicProgramme) => Promise<void>;
}> = ({ programme, onSave }) => {
  const [draft, setDraft] = useState(programme);

  return (
    <div className="bg-white border border-[#252A29]/12 p-5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-serif text-lg font-semibold text-[#192B43]">
          {draft.stage_name}
        </h2>
        <div className="flex items-center gap-4 text-xs">
          <label className="inline-flex items-center gap-1.5">
            <input
              type="checkbox"
              checked={draft.is_confirmed}
              onChange={(e) => setDraft({ ...draft, is_confirmed: e.target.checked })}
            />
            <span>Confirmed by Management</span>
          </label>
          <select
            value={draft.status}
            onChange={(e) =>
              setDraft({ ...draft, status: e.target.value as 'published' | 'draft' })
            }
            className="px-2 py-1 border border-[#252A29]/20"
          >
            <option value="published">Published</option>
            <option value="draft">Draft</option>
          </select>
        </div>
      </div>
      <input
        type="text"
        value={draft.class_range}
        onChange={(e) => setDraft({ ...draft, class_range: e.target.value })}
        className="w-full px-3 py-2 text-sm border border-[#252A29]/20"
      />
      <textarea
        rows={2}
        value={draft.description}
        onChange={(e) => setDraft({ ...draft, description: e.target.value })}
        className="w-full px-3 py-2 text-sm border border-[#252A29]/20"
      />
      <button
        type="button"
        onClick={() => void onSave(draft)}
        className="px-4 py-2 bg-[#183F35] text-white text-xs font-semibold uppercase tracking-wider cursor-pointer"
      >
        Save Stage
      </button>
    </div>
  );
};

const FacilityEditorCard: React.FC<{
  facility: Facility;
  onUpload: (file: File, cb: (url: string) => void) => void;
  onSave: (next: Facility) => Promise<void>;
}> = ({ facility, onUpload, onSave }) => {
  const [draft, setDraft] = useState(facility);

  return (
    <div className="bg-white border border-[#252A29]/12 p-5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-serif text-lg font-semibold text-[#192B43]">{draft.name}</h2>
        <div className="flex items-center gap-4 text-xs">
          <label className="inline-flex items-center gap-1.5">
            <input
              type="checkbox"
              checked={draft.is_confirmed}
              onChange={(e) => setDraft({ ...draft, is_confirmed: e.target.checked })}
            />
            <span>Facility Confirmed</span>
          </label>
          <select
            value={draft.status}
            onChange={(e) =>
              setDraft({ ...draft, status: e.target.value as 'published' | 'draft' })
            }
            className="px-2 py-1 border border-[#252A29]/20"
          >
            <option value="published">Published</option>
            <option value="draft">Draft</option>
          </select>
        </div>
      </div>
      <textarea
        rows={2}
        value={draft.description}
        onChange={(e) => setDraft({ ...draft, description: e.target.value })}
        className="w-full px-3 py-2 text-sm border border-[#252A29]/20"
      />
      <div className="flex flex-wrap items-center gap-3">
        <label className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-[#183F35] text-xs font-semibold text-[#183F35] cursor-pointer">
          <Upload className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Upload Photo</span>
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="sr-only"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) onUpload(f, (url) => setDraft({ ...draft, image_url: url }));
            }}
          />
        </label>
        <button
          type="button"
          onClick={() => void onSave(draft)}
          className="px-4 py-2 bg-[#183F35] text-white text-xs font-semibold uppercase tracking-wider cursor-pointer"
        >
          Save Facility
        </button>
      </div>
    </div>
  );
};

const DisclosureEditorCard: React.FC<{
  doc: DisclosureDocument;
  onUploadPdf: (file: File, cb: (url: string) => void) => void;
  onSave: (next: DisclosureDocument) => Promise<void>;
}> = ({ doc, onUploadPdf, onSave }) => {
  const [draft, setDraft] = useState(doc);

  return (
    <div className="bg-white border border-[#252A29]/12 p-5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-medium text-sm text-[#192B43]">
          <span className="font-mono text-xs text-[#525957] mr-2">
            Section {draft.section} · {draft.document_code}
          </span>
          {draft.title}
        </p>
        <select
          value={draft.verification_status}
          onChange={(e) =>
            setDraft({
              ...draft,
              verification_status: e.target.value as
                | 'Verified Record'
                | 'Pending Management Upload',
            })
          }
          className="px-2.5 py-1 text-xs border border-[#252A29]/20"
        >
          <option value="Verified Record">Verified Record</option>
          <option value="Pending Management Upload">Pending Management Upload</option>
        </select>
      </div>
      <input
        type="text"
        value={draft.summary_value}
        onChange={(e) => setDraft({ ...draft, summary_value: e.target.value })}
        className="w-full px-3 py-2 text-sm border border-[#252A29]/20"
      />
      <div className="flex flex-wrap items-center gap-3">
        <label className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-[#183F35] text-xs font-semibold text-[#183F35] cursor-pointer">
          <Upload className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Upload Official PDF</span>
          <input
            type="file"
            accept="application/pdf"
            className="sr-only"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f)
                onUploadPdf(f, (url) =>
                  setDraft({
                    ...draft,
                    pdf_url: url,
                    verification_status: 'Verified Record',
                  })
                );
            }}
          />
        </label>
        {draft.pdf_url && <span className="text-xs text-[#183F35]">PDF linked</span>}
        <button
          type="button"
          onClick={() => void onSave(draft)}
          className="px-4 py-2 bg-[#183F35] text-white text-xs font-semibold uppercase tracking-wider cursor-pointer"
        >
          Save Disclosure
        </button>
      </div>
    </div>
  );
};

const EnquiryCard: React.FC<{
  title: string;
  subtitle: string;
  timestamp: string;
  details: string;
  status: EnquiryStatus;
  notes: string;
  onUpdate: (status: EnquiryStatus, notes: string) => void;
}> = ({ title, subtitle, timestamp, details, status, notes, onUpdate }) => {
  const [nextStatus, setNextStatus] = useState<EnquiryStatus>(status);
  const [nextNotes, setNextNotes] = useState<string>(notes);

  return (
    <div className="bg-white border border-[#252A29]/12 p-5 space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="font-serif text-lg font-semibold text-[#192B43]">{title}</h2>
          <p className="text-xs text-[#525957]">{subtitle}</p>
        </div>
        <span className="font-mono text-xs text-[#525957]">
          {new Date(timestamp).toLocaleString()}
        </span>
      </div>
      <p className="text-sm text-[#252A29] bg-[#F6F4EC]/70 p-3">{details}</p>
      <div className="flex flex-wrap items-center gap-3 pt-1">
        <select
          value={nextStatus}
          onChange={(e) => setNextStatus(e.target.value as EnquiryStatus)}
          className="px-3 py-1.5 text-xs border border-[#252A29]/25"
        >
          <option value="New">New</option>
          <option value="Contacted">Contacted</option>
          <option value="In progress">In progress</option>
          <option value="Closed">Closed</option>
        </select>
        <input
          type="text"
          placeholder="Internal staff notes..."
          value={nextNotes}
          onChange={(e) => setNextNotes(e.target.value)}
          className="flex-1 min-w-[200px] px-3 py-1.5 text-xs border border-[#252A29]/25"
        />
        <button
          type="button"
          onClick={() => onUpdate(nextStatus, nextNotes)}
          className="px-4 py-1.5 bg-[#183F35] text-white text-xs font-semibold cursor-pointer"
        >
          Update
        </button>
      </div>
    </div>
  );
};
