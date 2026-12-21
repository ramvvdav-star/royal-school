import React, { useEffect, useState } from 'react';
import { Eye, Send, Trash2, Upload } from 'lucide-react';
import { ConfirmModal } from '../../../components/MotionPrimitives';
import { useAuth } from '../../../context/AuthContext';
import { useSchoolData } from '../../../context/SchoolDataContext';
import { schoolRepository } from '../../../services/repository';
import type {
  AdmissionEnquiry,
  Announcement,
  AnnouncementCategory,
  ContactEnquiry,
  EnquiryStatus,
  FacultyProfile,
  GalleryImage,
  PrincipalMessage,
  SchoolEvent,
  SchoolSettings,
  UserRole,
} from '../../../types/school';

export const AdminWebsiteCmsTab: React.FC<{
  sectionView: 'cms' | 'communication' | 'enquiries';
  admissionEnquiries: AdmissionEnquiry[];
  contactEnquiries: ContactEnquiry[];
  onReloadEnquiries: () => Promise<void>;
  notify: (msg: string) => void;
}> = ({ sectionView, admissionEnquiries, contactEnquiries, onReloadEnquiries, notify }) => {
  const { user } = useAuth();
  const {
    data,
    saveSettings,
    savePrincipal,
    saveAnnouncement,
    removeAnnouncement,
    saveEvent,
    removeEvent,
    saveGalleryImage,
    removeGalleryImage,
    saveFaculty,
    removeFaculty,
    sendMessage,
    pushNotification,
    recordAudit,
  } = useSchoolData();

  const [settingsDraft, setSettingsDraft] = useState<SchoolSettings>(data.settings);
  const [principalDraft, setPrincipalDraft] = useState<PrincipalMessage>(data.principal);
  const [showCmsPreview, setShowCmsPreview] = useState(false);
  const [cmsSubTab, setCmsSubTab] = useState<
    'identity' | 'notices' | 'events_gallery' | 'faculty'
  >('identity');
  const [pendingDelete, setPendingDelete] = useState<{
    kind: 'announcement' | 'event' | 'gallery' | 'faculty';
    id: string;
    label: string;
  } | null>(null);

  const [newNotice, setNewNotice] = useState({
    title: '',
    category: 'School Notice' as AnnouncementCategory,
    published_at: new Date().toISOString().slice(0, 10),
    summary: '',
    description: '',
    pdf_url: '',
    is_pinned: false,
    is_emergency: false,
    target_role: 'all' as UserRole | 'all',
  });

  const [newEvent, setNewEvent] = useState({
    title: '',
    category: 'Cultural Programmes',
    event_date: new Date().toISOString().slice(0, 10),
    summary: '',
  });

  const [newPhoto, setNewPhoto] = useState({
    title: '',
    category_name: 'Campus',
    caption: '',
    image_url: '',
  });

  const [newFaculty, setNewFaculty] = useState({
    name: '',
    designation: 'TGT Educator',
    department: 'Academics',
    qualification: 'M.A., B.Ed.',
    bio: '',
  });

  const [broadcast, setBroadcast] = useState({
    target_role: 'all' as UserRole | 'all',
    subject: '',
    body: '',
  });

  const [enquiryFilter, setEnquiryFilter] = useState<'All' | EnquiryStatus>('All');

  useEffect(() => {
    setSettingsDraft(data.settings);
    setPrincipalDraft(data.principal);
  }, [data.settings, data.principal]);

  if (sectionView === 'communication') {
    return (
      <div className="space-y-6">
        <div>
          <h2 className="font-serif text-2xl font-semibold text-[#0F294A]">
            Communication Centre
          </h2>
          <p className="text-xs text-[#525B66]">
            Send portal messages and instant notifications to All users, Parents, Teachers, or
            Students.
          </p>
        </div>

        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!broadcast.subject.trim() || !broadcast.body.trim()) return;
            await sendMessage({
              id: `msg-${Date.now()}`,
              sender_name: user?.fullName || 'School Administration',
              sender_role: 'admin',
              recipient_role: broadcast.target_role,
              recipient_id: null,
              student_id: null,
              subject: broadcast.subject.trim(),
              body: broadcast.body.trim(),
              is_read: false,
              created_at: new Date().toISOString(),
            });
            await pushNotification({
              id: `not-bc-${Date.now()}`,
              target_role: broadcast.target_role,
              target_user_id: null,
              category: 'Notice',
              title: broadcast.subject.trim(),
              body: broadcast.body.trim(),
              link: '/announcements',
              is_read: false,
              created_at: new Date().toISOString(),
            });
            recordAudit(
              user?.email || 'admin',
              'admin',
              'Broadcast Message',
              'messages',
              `Sent "${broadcast.subject}" to ${broadcast.target_role}`
            );
            setBroadcast({ target_role: 'all', subject: '', body: '' });
            notify('Communication broadcast dispatched to selected portals.');
          }}
          className="bg-white border border-[#0F294A]/12 rounded-2xl p-6 space-y-4 text-xs"
        >
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block font-semibold uppercase tracking-wider text-[#525B66] mb-1">
                Target Audience
              </label>
              <select
                value={broadcast.target_role}
                onChange={(e) =>
                  setBroadcast({ ...broadcast, target_role: e.target.value as UserRole | 'all' })
                }
                className="w-full px-3 py-2 rounded-lg border border-[#0F294A]/20 bg-white"
              >
                <option value="all">All Portals (Teachers, Parents &amp; Students)</option>
                <option value="parent">Parents Only</option>
                <option value="teacher">Teachers Only</option>
                <option value="student">Students Only</option>
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="block font-semibold uppercase tracking-wider text-[#525B66] mb-1">
                Subject
              </label>
              <input
                type="text"
                required
                value={broadcast.subject}
                onChange={(e) => setBroadcast({ ...broadcast, subject: e.target.value })}
                placeholder="e.g. Parent-Teacher Interaction Schedule"
                className="w-full px-3 py-2 rounded-lg border border-[#0F294A]/20"
              />
            </div>
          </div>

          <div>
            <label className="block font-semibold uppercase tracking-wider text-[#525B66] mb-1">
              Message Body
            </label>
            <textarea
              rows={4}
              required
              value={broadcast.body}
              onChange={(e) => setBroadcast({ ...broadcast, body: e.target.value })}
              placeholder="Write official school communication..."
              className="w-full px-3 py-2 rounded-lg border border-[#0F294A]/20"
            />
          </div>

          <button
            type="submit"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#0F294A] text-white font-semibold hover:bg-[#1B4170] cursor-pointer"
          >
            <Send className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Send Broadcast &amp; Notify Portals</span>
          </button>
        </form>

        <div className="bg-white border border-[#0F294A]/12 rounded-2xl p-5 space-y-3">
          <h3 className="font-serif text-lg font-semibold text-[#0F294A]">Recent Communications</h3>
          <div className="space-y-3 text-xs">
            {data.messages.map((m) => (
              <div key={m.id} className="p-4 rounded-xl bg-[#F7F6F1] space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-[#0F294A]">{m.subject}</span>
                  <span className="font-mono text-[#525B66]">
                    To: {m.recipient_role} · {m.created_at.slice(0, 10)}
                  </span>
                </div>
                <p className="text-[#525B66]">{m.body}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (sectionView === 'enquiries') {
    const filteredAdmissions = admissionEnquiries.filter(
      (e) => enquiryFilter === 'All' || e.status === enquiryFilter
    );
    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-serif text-2xl font-semibold text-[#0F294A]">
              Admission &amp; Contact Enquiries
            </h2>
            <p className="text-xs text-[#525B66]">
              Track enquiry statuses submitted through the public Admissions &amp; Contact forms.
            </p>
          </div>
          <select
            value={enquiryFilter}
            onChange={(e) => setEnquiryFilter(e.target.value as 'All' | EnquiryStatus)}
            className="px-3 py-2 rounded-lg border border-[#0F294A]/20 bg-white text-xs"
          >
            <option value="All">All Statuses</option>
            <option value="New">New</option>
            <option value="Contacted">Contacted</option>
            <option value="In progress">In progress</option>
            <option value="Closed">Closed</option>
          </select>
        </div>

        <div className="space-y-4">
          <h3 className="font-serif text-lg font-semibold text-[#0F294A]">
            Admission Enquiries ({filteredAdmissions.length})
          </h3>
          {filteredAdmissions.length === 0 ? (
            <p className="text-xs text-[#525B66] bg-white p-5 rounded-xl border border-[#0F294A]/12">
              No admission enquiries match this filter.
            </p>
          ) : (
            filteredAdmissions.map((enq) => (
              <div
                key={enq.id}
                className="bg-white border border-[#0F294A]/12 rounded-2xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 text-xs"
              >
                <div className="space-y-1">
                  <p className="font-serif text-base font-semibold text-[#0F294A]">
                    {enq.student_name} — Applying for {enq.class_applying_for}
                  </p>
                  <p className="text-[#525B66]">
                    Parent: {enq.parent_name} · {enq.phone} · {enq.email}
                  </p>
                  {enq.message && <p className="text-[#1E242B] italic">&ldquo;{enq.message}&rdquo;</p>}
                </div>
                <select
                  value={enq.status}
                  onChange={async (e) => {
                    await schoolRepository.updateAdmissionEnquiryStatus(
                      enq.id,
                      e.target.value as EnquiryStatus,
                      enq.internal_notes
                    );
                    await onReloadEnquiries();
                    notify('Enquiry status updated.');
                  }}
                  className="px-3 py-2 rounded-lg border border-[#0F294A]/20 bg-white font-semibold"
                >
                  <option value="New">New</option>
                  <option value="Contacted">Contacted</option>
                  <option value="In progress">In progress</option>
                  <option value="Closed">Closed</option>
                </select>
              </div>
            ))
          )}
        </div>

        <div className="space-y-4">
          <h3 className="font-serif text-lg font-semibold text-[#0F294A]">
            Contact Enquiries ({contactEnquiries.length})
          </h3>
          {contactEnquiries.map((con) => (
            <div
              key={con.id}
              className="bg-white border border-[#0F294A]/12 rounded-2xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 text-xs"
            >
              <div className="space-y-1">
                <p className="font-serif text-base font-semibold text-[#0F294A]">
                  {con.full_name} — {con.subject}
                </p>
                <p className="text-[#525B66]">
                  {con.phone} · {con.email}
                </p>
                <p className="text-[#1E242B]">{con.message}</p>
              </div>
              <select
                value={con.status}
                onChange={async (e) => {
                  await schoolRepository.updateContactEnquiryStatus(
                    con.id,
                    e.target.value as EnquiryStatus,
                    con.internal_notes
                  );
                  await onReloadEnquiries();
                  notify('Contact enquiry status updated.');
                }}
                className="px-3 py-2 rounded-lg border border-[#0F294A]/20 bg-white font-semibold"
              >
                <option value="New">New</option>
                <option value="Contacted">Contacted</option>
                <option value="In progress">In progress</option>
                <option value="Closed">Closed</option>
              </select>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // 'cms': Public Website CMS
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-serif text-2xl font-semibold text-[#0F294A]">
            Public Website CMS
          </h2>
          <p className="text-xs text-[#525B66]">
            Edit live website settings, admissions banner, principal message, notices, events,
            gallery, and faculty directory.
          </p>
        </div>
        <div className="flex flex-wrap gap-2 text-xs">
          {[
            { id: 'identity', label: 'Profile, Banner & Principal' },
            { id: 'notices', label: 'Notices & Circulars' },
            { id: 'events_gallery', label: 'Events & Gallery' },
            { id: 'faculty', label: 'Public Faculty' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setCmsSubTab(t.id as typeof cmsSubTab)}
              className={`px-3 py-1.5 rounded-lg font-semibold cursor-pointer ${
                cmsSubTab === t.id
                  ? 'bg-[#0F294A] text-white'
                  : 'bg-white border border-[#0F294A]/15 text-[#0F294A]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {cmsSubTab === 'identity' && (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await saveSettings(settingsDraft);
            await savePrincipal(principalDraft);
            notify('School settings, admissions banner & principal details published.');
          }}
          className="bg-white border border-[#0F294A]/12 rounded-2xl p-6 space-y-4 text-xs"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-semibold text-[#525B66] mb-1">School Name</label>
              <input
                type="text"
                value={settingsDraft.school_name}
                onChange={(e) =>
                  setSettingsDraft({ ...settingsDraft, school_name: e.target.value })
                }
                className="w-full px-3 py-2 rounded-lg border border-[#0F294A]/20"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#525B66] mb-1">
                Admissions Open Top Banner
              </label>
              <input
                type="text"
                value={settingsDraft.home_content.admissionsOpenBanner}
                onChange={(e) =>
                  setSettingsDraft({
                    ...settingsDraft,
                    home_content: {
                      ...settingsDraft.home_content,
                      admissionsOpenBanner: e.target.value,
                    },
                  })
                }
                className="w-full px-3 py-2 rounded-lg border border-[#0F294A]/20"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#525B66] mb-1">Contact Phone</label>
              <input
                type="text"
                value={settingsDraft.phone}
                onChange={(e) => setSettingsDraft({ ...settingsDraft, phone: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-[#0F294A]/20 font-mono"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#525B66] mb-1">
                WhatsApp Enquiry Number (with country code)
              </label>
              <input
                type="text"
                value={settingsDraft.whatsapp_number || ''}
                onChange={(e) =>
                  setSettingsDraft({ ...settingsDraft, whatsapp_number: e.target.value })
                }
                placeholder="e.g. 919899108506"
                className="w-full px-3 py-2 rounded-lg border border-[#0F294A]/20 font-mono"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#525B66] mb-1">Official Email</label>
              <input
                type="email"
                value={settingsDraft.email}
                onChange={(e) => setSettingsDraft({ ...settingsDraft, email: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-[#0F294A]/20"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#525B66] mb-1">
                Principal Name (Editable)
              </label>
              <input
                type="text"
                value={principalDraft.principal_name}
                onChange={(e) =>
                  setPrincipalDraft({ ...principalDraft, principal_name: e.target.value })
                }
                className="w-full px-3 py-2 rounded-lg border border-[#0F294A]/20"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#525B66] mb-1">Hero Heading</label>
              <input
                type="text"
                value={settingsDraft.home_content.heroHeading}
                onChange={(e) =>
                  setSettingsDraft({
                    ...settingsDraft,
                    home_content: { ...settingsDraft.home_content, heroHeading: e.target.value },
                  })
                }
                className="w-full px-3 py-2 rounded-lg border border-[#0F294A]/20"
              />
            </div>
          </div>

          <div>
            <label className="block font-semibold text-[#525B66] mb-1">
              Principal&apos;s Welcome Message
            </label>
            <textarea
              rows={3}
              value={principalDraft.message_body}
              onChange={(e) =>
                setPrincipalDraft({ ...principalDraft, message_body: e.target.value })
              }
              className="w-full px-3 py-2 rounded-lg border border-[#0F294A]/20"
            />
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => setShowCmsPreview((v) => !v)}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg border border-[#0F294A]/25 text-[#0F294A] font-semibold hover:bg-slate-50 cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5" />
              {showCmsPreview ? 'Hide Live Draft Preview' : 'Preview Before Publishing'}
            </button>
            <button
              type="submit"
              className="px-5 py-2.5 rounded-lg bg-[#0F294A] text-white font-semibold hover:bg-[#1B4170] cursor-pointer"
            >
              Publish Website Changes
            </button>
          </div>

          {showCmsPreview && (
            <div className="rounded-xl border border-[#D4AD60] bg-[#FBF9F4] p-5 space-y-3">
              <div className="bg-[#0F294A] text-white px-4 py-2 rounded-lg text-center font-semibold">
                {settingsDraft.home_content.admissionsOpenBanner}
              </div>
              <div>
                <p className="text-[11px] uppercase tracking-wider text-[#9E782F] font-semibold">
                  Hero Banner Preview — {settingsDraft.school_name}
                </p>
                <h4 className="font-serif text-xl font-bold text-[#0F294A] mt-1">
                  {settingsDraft.home_content.heroHeading}
                </h4>
                <p className="text-slate-600 mt-1">
                  Phone: <span className="font-mono">{settingsDraft.phone}</span> • WhatsApp:{' '}
                  <span className="font-mono">
                    {settingsDraft.whatsapp_number || settingsDraft.phone}
                  </span>{' '}
                  • Email: <span className="font-mono">{settingsDraft.email}</span>
                </p>
              </div>
              <div className="border-t border-slate-200 pt-3">
                <p className="font-semibold text-[#0F294A]">
                  Principal&apos;s Message ({principalDraft.principal_name}):
                </p>
                <p className="text-slate-700 mt-1">{principalDraft.message_body}</p>
              </div>
            </div>
          )}
        </form>
      )}

      {cmsSubTab === 'notices' && (
        <div className="space-y-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!newNotice.title.trim()) return;
              const item: Announcement = {
                id: `ann-${Date.now()}`,
                title: newNotice.title.trim(),
                category: newNotice.category,
                published_at: newNotice.published_at,
                expiry_date: null,
                summary: newNotice.summary.trim() || newNotice.title.trim(),
                description: newNotice.description.trim() || newNotice.summary.trim(),
                pdf_url: newNotice.pdf_url,
                pdf_label: 'Circular PDF',
                is_pinned: newNotice.is_pinned,
                is_emergency: newNotice.is_emergency,
                target_role: newNotice.target_role,
                status: 'published',
                created_at: new Date().toISOString(),
                updated_at: new Date().toISOString(),
              };
              await saveAnnouncement(item);
              setNewNotice({ ...newNotice, title: '', summary: '', description: '' });
              notify('Announcement published across website & portals.');
            }}
            className="bg-white border border-[#0F294A]/12 rounded-2xl p-5 space-y-3 text-xs"
          >
            <p className="font-semibold uppercase tracking-wider text-[#B68F43]">
              Publish Notice / Emergency Alert
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="text"
                required
                placeholder="Notice Title *"
                value={newNotice.title}
                onChange={(e) => setNewNotice({ ...newNotice, title: e.target.value })}
                className="px-3 py-2 rounded-lg border border-[#0F294A]/20 sm:col-span-2"
              />
              <select
                value={newNotice.target_role}
                onChange={(e) =>
                  setNewNotice({ ...newNotice, target_role: e.target.value as UserRole | 'all' })
                }
                className="px-3 py-2 rounded-lg border border-[#0F294A]/20 bg-white"
              >
                <option value="all">Public + All Portals</option>
                <option value="parent">Parents Notification</option>
                <option value="teacher">Teachers Notification</option>
                <option value="student">Students Notification</option>
              </select>
            </div>
            <input
              type="text"
              placeholder="Summary"
              value={newNotice.summary}
              onChange={(e) => setNewNotice({ ...newNotice, summary: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-[#0F294A]/20"
            />
            <div className="flex flex-wrap items-center gap-4">
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={newNotice.is_pinned}
                  onChange={(e) => setNewNotice({ ...newNotice, is_pinned: e.target.checked })}
                />
                <span>Pin Notice</span>
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer text-red-700 font-semibold">
                <input
                  type="checkbox"
                  checked={newNotice.is_emergency}
                  onChange={(e) => setNewNotice({ ...newNotice, is_emergency: e.target.checked })}
                />
                <span>Emergency Alert</span>
              </label>
              <button
                type="submit"
                className="ml-auto px-4 py-2 rounded-lg bg-[#0F294A] text-white font-semibold cursor-pointer"
              >
                Publish Notice
              </button>
            </div>
          </form>

          <div className="space-y-2 text-xs">
            {data.announcements.map((a) => (
              <div
                key={a.id}
                className="bg-white border border-[#0F294A]/12 rounded-xl p-4 flex items-center justify-between gap-4"
              >
                <div>
                  <p className="font-semibold text-[#0F294A]">{a.title}</p>
                  <p className="text-[#525B66]">
                    {a.published_at} · {a.category}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setPendingDelete({ kind: 'announcement', id: a.id, label: a.title })
                  }
                  className="p-1.5 text-red-700 hover:bg-red-50 rounded-md cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {cmsSubTab === 'events_gallery' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 text-xs">
          <div className="bg-white border border-[#0F294A]/12 rounded-2xl p-5 space-y-4">
            <p className="font-semibold uppercase tracking-wider text-[#B68F43]">Add Event</p>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!newEvent.title.trim()) return;
                const ev: SchoolEvent = {
                  id: `evt-${Date.now()}`,
                  title: newEvent.title.trim(),
                  category: newEvent.category,
                  event_date: newEvent.event_date,
                  summary: newEvent.summary.trim() || newEvent.title.trim(),
                  description: newEvent.summary.trim(),
                  image_url: '',
                  is_featured: true,
                  status: 'published',
                  created_at: new Date().toISOString(),
                  updated_at: new Date().toISOString(),
                };
                await saveEvent(ev);
                setNewEvent({ ...newEvent, title: '', summary: '' });
                notify('Event published.');
              }}
              className="space-y-2.5"
            >
              <input
                type="text"
                required
                placeholder="Event Title *"
                value={newEvent.title}
                onChange={(e) => setNewEvent({ ...newEvent, title: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-[#0F294A]/20"
              />
              <input
                type="date"
                value={newEvent.event_date}
                onChange={(e) => setNewEvent({ ...newEvent, event_date: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-[#0F294A]/20 font-mono"
              />
              <input
                type="text"
                placeholder="Summary"
                value={newEvent.summary}
                onChange={(e) => setNewEvent({ ...newEvent, summary: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-[#0F294A]/20"
              />
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-[#0F294A] text-white font-semibold cursor-pointer"
              >
                + Publish Event
              </button>
            </form>
            <div className="space-y-2 pt-2 border-t border-[#0F294A]/10">
              {data.events.map((ev) => (
                <div key={ev.id} className="flex items-center justify-between">
                  <span>
                    {ev.title} ({ev.event_date})
                  </span>
                  <button
                    type="button"
                    onClick={() => setPendingDelete({ kind: 'event', id: ev.id, label: ev.title })}
                    className="text-red-700 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white border border-[#0F294A]/12 rounded-2xl p-5 space-y-4">
            <p className="font-semibold uppercase tracking-wider text-[#B68F43]">
              Upload Gallery Photo
            </p>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!newPhoto.title.trim() || !newPhoto.image_url) return;
                const img: GalleryImage = {
                  id: `gal-${Date.now()}`,
                  category_id: null,
                  category_name: newPhoto.category_name,
                  title: newPhoto.title.trim(),
                  caption: newPhoto.caption.trim() || newPhoto.title.trim(),
                  alt_text: newPhoto.title.trim(),
                  image_url: newPhoto.image_url,
                  consent_verified: true,
                  display_order: data.galleryImages.length + 1,
                  status: 'published',
                  created_at: new Date().toISOString(),
                };
                await saveGalleryImage(img);
                setNewPhoto({ title: '', category_name: 'Campus', caption: '', image_url: '' });
                notify('Gallery photo added.');
              }}
              className="space-y-2.5"
            >
              <input
                type="text"
                required
                placeholder="Photo Title *"
                value={newPhoto.title}
                onChange={(e) => setNewPhoto({ ...newPhoto, title: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-[#0F294A]/20"
              />
              <label className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-[#0F294A]/20 cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                <span>{newPhoto.image_url ? 'Image Selected' : 'Upload Campus Image'}</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="sr-only"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    const url = await schoolRepository.uploadFile('school-media', file);
                    setNewPhoto({ ...newPhoto, image_url: url });
                  }}
                />
              </label>
              <button
                type="submit"
                className="block px-4 py-2 rounded-lg bg-[#0F294A] text-white font-semibold cursor-pointer"
              >
                Publish Photo
              </button>
            </form>
            <div className="space-y-2 pt-2 border-t border-[#0F294A]/10 max-h-40 overflow-y-auto">
              {data.galleryImages.map((g) => (
                <div key={g.id} className="flex items-center justify-between">
                  <span>{g.title}</span>
                  <button
                    type="button"
                    onClick={() => setPendingDelete({ kind: 'gallery', id: g.id, label: g.title })}
                    className="text-red-700 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {cmsSubTab === 'faculty' && (
        <div className="space-y-4 text-xs">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!newFaculty.name.trim()) return;
              const fac: FacultyProfile = {
                id: `fac-${Date.now()}`,
                ...newFaculty,
                photo_url: '',
                is_sample: false,
                display_order: data.faculty.length + 1,
                status: 'published',
              };
              await saveFaculty(fac);
              setNewFaculty({ ...newFaculty, name: '', bio: '' });
              notify('Faculty member added to public directory.');
            }}
            className="bg-white border border-[#0F294A]/12 rounded-2xl p-5 grid grid-cols-1 sm:grid-cols-4 gap-3"
          >
            <input
              type="text"
              required
              placeholder="Faculty Name *"
              value={newFaculty.name}
              onChange={(e) => setNewFaculty({ ...newFaculty, name: e.target.value })}
              className="px-3 py-2 rounded-lg border border-[#0F294A]/20"
            />
            <input
              type="text"
              placeholder="Designation"
              value={newFaculty.designation}
              onChange={(e) => setNewFaculty({ ...newFaculty, designation: e.target.value })}
              className="px-3 py-2 rounded-lg border border-[#0F294A]/20"
            />
            <input
              type="text"
              placeholder="Qualification"
              value={newFaculty.qualification}
              onChange={(e) => setNewFaculty({ ...newFaculty, qualification: e.target.value })}
              className="px-3 py-2 rounded-lg border border-[#0F294A]/20"
            />
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-[#0F294A] text-white font-semibold cursor-pointer"
            >
              + Add to Public Page
            </button>
          </form>

          {data.faculty.map((f) => (
            <div
              key={f.id}
              className="bg-white border border-[#0F294A]/12 rounded-xl p-4 flex items-center justify-between gap-4"
            >
              <div>
                <p className="font-semibold text-[#0F294A]">
                  {f.name} — {f.designation}
                </p>
                <p className="text-[#525B66]">
                  {f.department} · {f.qualification}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPendingDelete({ kind: 'faculty', id: f.id, label: f.name })}
                className="text-red-700 cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      )}

      <ConfirmModal
        open={Boolean(pendingDelete)}
        title="Confirm Removal"
        message={`Delete "${pendingDelete?.label}" from the public school website?`}
        confirmLabel="Delete"
        onCancel={() => setPendingDelete(null)}
        onConfirm={async () => {
          if (!pendingDelete) return;
          if (pendingDelete.kind === 'announcement') await removeAnnouncement(pendingDelete.id);
          if (pendingDelete.kind === 'event') await removeEvent(pendingDelete.id);
          if (pendingDelete.kind === 'gallery') await removeGalleryImage(pendingDelete.id);
          if (pendingDelete.kind === 'faculty') await removeFaculty(pendingDelete.id);
          notify('Item removed.');
          setPendingDelete(null);
        }}
      />
    </div>
  );
};
