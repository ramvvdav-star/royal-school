import React, { useState } from 'react';
import { CheckCircle2, Phone, Mail } from 'lucide-react';
import { PageHeader } from '../components/PageHeader';
import { SeoHead } from '../components/SeoHead';
import { useSchoolData } from '../context/SchoolDataContext';
import { schoolRepository } from '../services/repository';

export const AdmissionsPage: React.FC = () => {
  const { data } = useSchoolData();
  const { settings } = data;
  const cfg = settings.admissions_config;

  const [form, setForm] = useState({
    student_name: '',
    date_of_birth: '',
    class_applying_for: '',
    parent_name: '',
    phone: '',
    email: '',
    previous_school: '',
    message: '',
    honeypot: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmedRef, setConfirmedRef] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const result = await schoolRepository.submitAdmissionEnquiry(form);
      if (result.ok) {
        setConfirmedRef(result.referenceId);
        setForm({
          student_name: '',
          date_of_birth: '',
          class_applying_for: '',
          parent_name: '',
          phone: '',
          email: '',
          previous_school: '',
          message: '',
          honeypot: '',
        });
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to submit enquiry.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <SeoHead
        title={`Admissions | ${settings.school_name}`}
        description={`Admission process, eligibility, required documents, and online enquiry form for ${settings.school_name}, Kotla Vihar, New Delhi.`}
      />

      <PageHeader
        kicker="Admissions Office"
        title="Admissions & Enquiry"
        subtitle={cfg.welcomeText}
        breadcrumbs={[{ label: 'Admissions' }]}
      />

      <section className="py-16 lg:py-20 bg-[#F6F4EC]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-12">
          {/* Left Column: Process, Eligibility, Documents, FAQs */}
          <div className="lg:col-span-6 space-y-10">
            <div className="bg-white border border-[#252A29]/12 p-7 space-y-4">
              <h2 className="font-serif text-2xl font-semibold text-[#192B43]">
                Eligibility & Available Classes
              </h2>
              <p className="text-sm text-[#525957] leading-relaxed">{cfg.eligibilityNote}</p>
              <p className="text-sm text-[#525957] leading-relaxed">{cfg.availableClassesNote}</p>
              <ul className="pt-2 space-y-2 border-t border-[#252A29]/10 text-sm text-[#252A29]">
                {cfg.availableClasses.map((cls) => (
                  <li key={cls}>• {cls}</li>
                ))}
              </ul>
            </div>

            <div className="bg-white border border-[#252A29]/12 p-7">
              <h2 className="font-serif text-2xl font-semibold text-[#192B43] mb-6">
                Admission Process
              </h2>
              <div className="space-y-6">
                {cfg.processSteps.map((step) => (
                  <div key={step.step} className="flex gap-4">
                    <span className="font-mono text-sm font-semibold text-[#183F35] shrink-0">
                      {step.step}.
                    </span>
                    <div>
                      <h3 className="font-serif text-lg font-semibold text-[#192B43]">
                        {step.title}
                      </h3>
                      <p className="mt-1 text-sm text-[#525957] leading-relaxed">
                        {step.description}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white border border-[#252A29]/12 p-7">
              <h2 className="font-serif text-2xl font-semibold text-[#192B43] mb-4">
                Required Documents (Configurable Checklist)
              </h2>
              <ul className="divide-y divide-[#252A29]/10">
                {cfg.requiredDocuments.map((doc) => (
                  <li key={doc.document} className="py-3.5">
                    <p className="font-medium text-sm text-[#192B43]">{doc.document}</p>
                    <p className="text-xs text-[#525957] mt-0.5">{doc.note}</p>
                  </li>
                ))}
              </ul>
            </div>

            <div className="bg-white border border-[#252A29]/12 p-7 space-y-5">
              <h2 className="font-serif text-2xl font-semibold text-[#192B43]">
                Frequently Asked Questions
              </h2>
              <div className="divide-y divide-[#252A29]/10">
                {cfg.faqs.map((faq) => (
                  <div key={faq.question} className="py-4 first:pt-0 last:pb-0">
                    <h3 className="font-medium text-sm text-[#183F35]">{faq.question}</h3>
                    <p className="mt-1.5 text-sm text-[#525957] leading-relaxed">{faq.answer}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Right Column: Admission Enquiry Form + Direct Contact */}
          <div className="lg:col-span-6 space-y-8" id="enquiry-form">
            <div className="bg-white border border-[#252A29]/12 p-7 sm:p-8">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#183F35] mb-2">
                Online Application Enquiry
              </p>
              <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#192B43]">
                Submit Admission Enquiry
              </h2>
              <p className="mt-2 text-sm text-[#525957]">
                Enquiry details are stored privately for school admissions staff only and are never published publicly.
              </p>

              {confirmedRef ? (
                <div
                  role="status"
                  className="mt-6 p-6 bg-[#183F35] text-[#F6F4EC] space-y-3"
                >
                  <div className="flex items-center gap-2 text-[#D4AD60]">
                    <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
                    <span className="text-xs font-semibold uppercase tracking-wider">
                      Enquiry Recorded
                    </span>
                  </div>
                  <h3 className="font-serif text-xl font-semibold text-white">
                    Thank You for Your Admission Enquiry
                  </h3>
                  <p className="text-sm text-[#F6F4EC]/85 leading-relaxed">
                    Your enquiry has been received by our admissions office. Reference ID:{' '}
                    <span className="font-mono font-semibold text-[#D4AD60]">{confirmedRef}</span>.
                  </p>
                  <button
                    type="button"
                    onClick={() => setConfirmedRef(null)}
                    className="mt-2 px-4 py-2 text-xs font-semibold uppercase tracking-wider border border-white/40 text-white hover:bg-white/10 cursor-pointer"
                  >
                    Submit Another Enquiry
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
                  {/* Honeypot field for spam protection */}
                  <div className="sr-only" aria-hidden="true">
                    <label htmlFor="adm-website">Leave blank</label>
                    <input
                      id="adm-website"
                      type="text"
                      tabIndex={-1}
                      autoComplete="off"
                      value={form.honeypot}
                      onChange={(e) => setForm({ ...form, honeypot: e.target.value })}
                    />
                  </div>

                  {errorMsg && (
                    <div
                      role="alert"
                      className="p-3.5 bg-red-50 border border-red-200 text-sm text-red-900"
                    >
                      {errorMsg}
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="student_name" className="block text-xs font-semibold text-[#252A29] mb-1.5">
                        Student Full Name *
                      </label>
                      <input
                        id="student_name"
                        type="text"
                        required
                        value={form.student_name}
                        onChange={(e) => setForm({ ...form, student_name: e.target.value })}
                        className="w-full px-3.5 py-2.5 text-sm border border-[#252A29]/25 bg-white focus:border-[#183F35] focus:outline-none"
                      />
                    </div>

                    <div>
                      <label htmlFor="date_of_birth" className="block text-xs font-semibold text-[#252A29] mb-1.5">
                        Date of Birth *
                      </label>
                      <input
                        id="date_of_birth"
                        type="date"
                        required
                        value={form.date_of_birth}
                        onChange={(e) => setForm({ ...form, date_of_birth: e.target.value })}
                        className="w-full px-3.5 py-2.5 text-sm border border-[#252A29]/25 bg-white focus:border-[#183F35] focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="class_applying_for" className="block text-xs font-semibold text-[#252A29] mb-1.5">
                        Class Applying For *
                      </label>
                      <select
                        id="class_applying_for"
                        required
                        value={form.class_applying_for}
                        onChange={(e) => setForm({ ...form, class_applying_for: e.target.value })}
                        className="w-full px-3.5 py-2.5 text-sm border border-[#252A29]/25 bg-white focus:border-[#183F35] focus:outline-none"
                      >
                        <option value="">Select class / wing</option>
                        <option value="Pre-Primary (Nursery / KG)">Pre-Primary (Nursery / KG)</option>
                        <option value="Class I">Class I</option>
                        <option value="Class II">Class II</option>
                        <option value="Class III">Class III</option>
                        <option value="Class IV">Class IV</option>
                        <option value="Class V">Class V</option>
                        <option value="Class VI">Class VI</option>
                        <option value="Class VII">Class VII</option>
                        <option value="Class VIII">Class VIII</option>
                        <option value="Class IX">Class IX</option>
                        <option value="Class X">Class X</option>
                        <option value="Class XI">Class XI</option>
                        <option value="Class XII">Class XII</option>
                      </select>
                    </div>

                    <div>
                      <label htmlFor="parent_name" className="block text-xs font-semibold text-[#252A29] mb-1.5">
                        Parent / Guardian Name *
                      </label>
                      <input
                        id="parent_name"
                        type="text"
                        required
                        value={form.parent_name}
                        onChange={(e) => setForm({ ...form, parent_name: e.target.value })}
                        className="w-full px-3.5 py-2.5 text-sm border border-[#252A29]/25 bg-white focus:border-[#183F35] focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="adm_phone" className="block text-xs font-semibold text-[#252A29] mb-1.5">
                        Phone Number *
                      </label>
                      <input
                        id="adm_phone"
                        type="tel"
                        required
                        placeholder="10-digit mobile number"
                        value={form.phone}
                        onChange={(e) => setForm({ ...form, phone: e.target.value })}
                        className="w-full px-3.5 py-2.5 text-sm border border-[#252A29]/25 bg-white focus:border-[#183F35] focus:outline-none"
                      />
                    </div>

                    <div>
                      <label htmlFor="adm_email" className="block text-xs font-semibold text-[#252A29] mb-1.5">
                        Email Address *
                      </label>
                      <input
                        id="adm_email"
                        type="email"
                        required
                        value={form.email}
                        onChange={(e) => setForm({ ...form, email: e.target.value })}
                        className="w-full px-3.5 py-2.5 text-sm border border-[#252A29]/25 bg-white focus:border-[#183F35] focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="previous_school" className="block text-xs font-semibold text-[#252A29] mb-1.5">
                      Previous School (if applicable)
                    </label>
                    <input
                      id="previous_school"
                      type="text"
                      value={form.previous_school}
                      onChange={(e) => setForm({ ...form, previous_school: e.target.value })}
                      className="w-full px-3.5 py-2.5 text-sm border border-[#252A29]/25 bg-white focus:border-[#183F35] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label htmlFor="adm_message" className="block text-xs font-semibold text-[#252A29] mb-1.5">
                      Additional Message or Questions
                    </label>
                    <textarea
                      id="adm_message"
                      rows={4}
                      value={form.message}
                      onChange={(e) => setForm({ ...form, message: e.target.value })}
                      className="w-full px-3.5 py-2.5 text-sm border border-[#252A29]/25 bg-white focus:border-[#183F35] focus:outline-none"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full py-3.5 px-6 text-xs font-semibold uppercase tracking-wider bg-[#183F35] text-white hover:bg-[#112D26] disabled:opacity-60 transition-colors cursor-pointer"
                  >
                    {submitting ? 'Submitting Enquiry...' : 'Submit Admission Enquiry'}
                  </button>
                </form>
              )}
            </div>

            <div className="bg-[#192B43] text-white p-7 space-y-4">
              <h3 className="font-serif text-2xl font-semibold">Contact Admissions Office</h3>
              <p className="text-sm text-[#F6F4EC]/80">
                {settings.address_line}, {settings.city}, {settings.state} – {settings.postal_code}
              </p>
              <div className="flex flex-wrap gap-6 text-sm pt-2">
                <a
                  href={`tel:${settings.phone}`}
                  className="inline-flex items-center gap-2 text-[#D4AD60] hover:text-white font-mono tabular-nums"
                >
                  <Phone className="w-4 h-4" aria-hidden="true" />
                  <span>+91 {settings.phone}</span>
                </a>
                <a
                  href={`mailto:${settings.email}`}
                  className="inline-flex items-center gap-2 text-[#D4AD60] hover:text-white"
                >
                  <Mail className="w-4 h-4" aria-hidden="true" />
                  <span>{settings.email}</span>
                </a>
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  );
};
