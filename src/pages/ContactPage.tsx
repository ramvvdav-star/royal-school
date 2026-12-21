import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Clock, Mail, MapPin, MessageCircle, Phone, ExternalLink } from 'lucide-react';
import { PageHeader } from '../components/PageHeader';
import { SeoHead } from '../components/SeoHead';
import { useSchoolData } from '../context/SchoolDataContext';
import { buildWhatsAppUrl, schoolRepository } from '../services/repository';

export const ContactPage: React.FC = () => {
  const { data } = useSchoolData();
  const { settings } = data;

  const [form, setForm] = useState({
    full_name: '',
    phone: '',
    email: '',
    subject: '',
    message: '',
    honeypot: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmedRef, setConfirmedRef] = useState<string | null>(null);

  const mapsQuery = encodeURIComponent(
    `${settings.school_name}, ${settings.address_line}, ${settings.city}, ${settings.state} ${settings.postal_code}`
  );
  const directionsUrl = `https://www.google.com/maps/search/?api=1&query=${mapsQuery}`;
  const whatsappUrl = buildWhatsAppUrl(
    settings.whatsapp_number || settings.phone,
    `Hello ${settings.school_name}, I would like to enquire about admissions.`
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const result = await schoolRepository.submitContactEnquiry(form);
      if (result.ok) {
        setConfirmedRef(result.referenceId);
        setForm({
          full_name: '',
          phone: '',
          email: '',
          subject: '',
          message: '',
          honeypot: '',
        });
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to send message.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <SeoHead
        title={`Contact Us | ${settings.school_name}`}
        description={`Contact ${settings.school_name} at ${settings.address_line}, ${settings.city} – ${settings.postal_code}. Phone: ${settings.phone}.`}
      />

      <PageHeader
        kicker="Reach School Office"
        title="Contact Us"
        subtitle="Direct school office contact details, directions to our Kotla Vihar campus, and general enquiry desk."
        breadcrumbs={[{ label: 'Contact Us' }]}
      />

      <section className="py-16 lg:py-20 bg-[#F7F6F1]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-12">
          <div className="lg:col-span-5 space-y-6">
            <div className="bg-white border border-[#252A29]/12 p-7 space-y-6">
              <div>
                <h2 className="font-serif text-2xl font-semibold text-[#0F294A]">
                  {settings.school_name}
                </h2>
                <p className="text-xs text-[#525957] mt-1">
                  Contact information subject to periodic verification by school management.
                </p>
              </div>

              <div className="space-y-4 text-sm">
                <div className="flex items-start gap-3">
                  <MapPin className="w-4 h-4 text-[#0F294A] mt-1 shrink-0" aria-hidden="true" />
                  <div>
                    <p className="font-semibold text-[#0F294A]">Campus Address</p>
                    <p className="text-[#525957] leading-relaxed">
                      {settings.address_line},<br />
                      {settings.city}, {settings.state} – {settings.postal_code}, India.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <Phone className="w-4 h-4 text-[#0F294A] mt-1 shrink-0" aria-hidden="true" />
                  <div>
                    <p className="font-semibold text-[#0F294A]">Telephone</p>
                    <a
                      href={`tel:${settings.phone}`}
                      className="text-[#0F294A] font-mono tabular-nums hover:underline"
                    >
                      +91 {settings.phone}
                    </a>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <Mail className="w-4 h-4 text-[#0F294A] mt-1 shrink-0" aria-hidden="true" />
                  <div>
                    <p className="font-semibold text-[#0F294A]">Email</p>
                    <a
                      href={`mailto:${settings.email}`}
                      className="text-[#0F294A] hover:underline"
                    >
                      {settings.email}
                    </a>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <Clock className="w-4 h-4 text-[#0F294A] mt-1 shrink-0" aria-hidden="true" />
                  <div>
                    <p className="font-semibold text-[#0F294A]">Office Hours</p>
                    <p className="text-[#525957]">{settings.office_hours}</p>
                  </div>
                </div>
              </div>

              <div className="pt-4 border-t border-[#252A29]/10 flex flex-wrap gap-3">
                <a
                  href={directionsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#0F294A] text-white text-xs font-semibold uppercase tracking-wider hover:bg-[#091B33]"
                >
                  <span>Google Maps Directions</span>
                  <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                </a>
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-4 py-2.5 bg-emerald-700 text-white text-xs font-semibold uppercase tracking-wider hover:bg-emerald-800"
                >
                  <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>WhatsApp Enquiry</span>
                </a>
                <Link
                  to="/admissions"
                  className="inline-flex items-center px-4 py-2.5 border border-[#0F294A] text-[#0F294A] text-xs font-semibold uppercase tracking-wider hover:bg-[#F7F6F1]"
                >
                  Admissions Enquiry
                </Link>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7">
            <div className="bg-white border border-[#252A29]/12 p-7 sm:p-9">
              <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#0F294A]">
                Send a Message to the School Office
              </h2>
              <p className="mt-2 text-sm text-[#525957]">
                For admission-specific enquiries, please use the dedicated{' '}
                <Link to="/admissions" className="text-[#0F294A] underline">
                  Admissions Enquiry form
                </Link>
                .
              </p>

              {confirmedRef ? (
                <div role="status" className="mt-6 p-6 bg-[#0F294A] text-white space-y-3">
                  <div className="flex items-center gap-2 text-[#D4AD60]">
                    <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
                    <span className="text-xs font-semibold uppercase tracking-wider">
                      Message Received
                    </span>
                  </div>
                  <p className="text-sm text-[#F7F6F1]/90">
                    Thank you for contacting {settings.school_name}. Your message reference ID is{' '}
                    <span className="font-mono text-[#D4AD60]">{confirmedRef}</span>.
                  </p>
                  <button
                    type="button"
                    onClick={() => setConfirmedRef(null)}
                    className="px-4 py-2 text-xs font-semibold uppercase tracking-wider border border-white/40 hover:bg-white/10 cursor-pointer"
                  >
                    Send Another Message
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
                  <div className="sr-only" aria-hidden="true">
                    <label htmlFor="con-website">Leave blank</label>
                    <input
                      id="con-website"
                      type="text"
                      tabIndex={-1}
                      autoComplete="off"
                      value={form.honeypot}
                      onChange={(e) => setForm({ ...form, honeypot: e.target.value })}
                    />
                  </div>

                  {errorMsg && (
                    <div role="alert" className="p-3.5 bg-red-50 border border-red-200 text-sm text-red-900">
                      {errorMsg}
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="con_name" className="block text-xs font-semibold text-[#252A29] mb-1.5">
                        Full Name *
                      </label>
                      <input
                        id="con_name"
                        type="text"
                        required
                        value={form.full_name}
                        onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                        className="w-full px-3.5 py-2.5 text-sm border border-[#252A29]/25 focus:border-[#0F294A] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label htmlFor="con_phone" className="block text-xs font-semibold text-[#252A29] mb-1.5">
                        Phone Number *
                      </label>
                      <input
                        id="con_phone"
                        type="tel"
                        required
                        value={form.phone}
                        onChange={(e) => setForm({ ...form, phone: e.target.value })}
                        className="w-full px-3.5 py-2.5 text-sm border border-[#252A29]/25 focus:border-[#0F294A] focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="con_email" className="block text-xs font-semibold text-[#252A29] mb-1.5">
                        Email Address *
                      </label>
                      <input
                        id="con_email"
                        type="email"
                        required
                        value={form.email}
                        onChange={(e) => setForm({ ...form, email: e.target.value })}
                        className="w-full px-3.5 py-2.5 text-sm border border-[#252A29]/25 focus:border-[#0F294A] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label htmlFor="con_subject" className="block text-xs font-semibold text-[#252A29] mb-1.5">
                        Subject
                      </label>
                      <input
                        id="con_subject"
                        type="text"
                        value={form.subject}
                        onChange={(e) => setForm({ ...form, subject: e.target.value })}
                        placeholder="General Enquiry / Document Verification"
                        className="w-full px-3.5 py-2.5 text-sm border border-[#252A29]/25 focus:border-[#0F294A] focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="con_message" className="block text-xs font-semibold text-[#252A29] mb-1.5">
                      Message *
                    </label>
                    <textarea
                      id="con_message"
                      rows={5}
                      required
                      value={form.message}
                      onChange={(e) => setForm({ ...form, message: e.target.value })}
                      className="w-full px-3.5 py-2.5 text-sm border border-[#252A29]/25 focus:border-[#0F294A] focus:outline-none"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full py-3.5 px-6 text-xs font-semibold uppercase tracking-wider bg-[#0F294A] text-white hover:bg-[#091B33] disabled:opacity-60 cursor-pointer"
                  >
                    {submitting ? 'Sending Message...' : 'Send Message'}
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      </section>
    </>
  );
};
