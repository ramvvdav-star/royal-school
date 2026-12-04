import React from 'react';
import { PageHeader } from '../components/PageHeader';
import { SeoHead } from '../components/SeoHead';
import { useSchoolData } from '../context/SchoolDataContext';

export const PrivacyPolicyPage: React.FC = () => {
  const { data } = useSchoolData();
  const { settings } = data;

  return (
    <>
      <SeoHead
        title={`Privacy Policy | ${settings.school_name}`}
        description={`Privacy, student safeguarding, and enquiry data protection policy for ${settings.school_name}.`}
      />

      <PageHeader
        kicker="Institutional Governance"
        title="Privacy Policy"
        subtitle="Commitment to safeguarding student dignity, parental consent, and enquiry data confidentiality."
        breadcrumbs={[{ label: 'Privacy Policy' }]}
      />

      <section className="py-16 lg:py-20 bg-[#F6F4EC]">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 bg-white border border-[#252A29]/12 p-8 sm:p-10 space-y-6 text-sm sm:text-base text-[#252A29] leading-relaxed">
          <div>
            <h2 className="font-serif text-2xl font-semibold text-[#192B43] mb-2">
              1. Scope & Purpose
            </h2>
            <p className="text-[#525957]">
              This website is operated on behalf of {settings.school_name} ({settings.address_line}, {settings.city} – {settings.postal_code}). We collect only information voluntarily provided by parents, guardians, or visitors through our Admission Enquiry and Contact forms.
            </p>
          </div>
          <div>
            <h2 className="font-serif text-2xl font-semibold text-[#192B43] mb-2">
              2. Child Safety & Photography Consent
            </h2>
            <p className="text-[#525957]">
              We do not publish student phone numbers, personal academic records, or private identifying metadata. Photographs featuring students are published only upon school authorisation and parental consent, without personal student details in captions or file names.
            </p>
          </div>
          <div>
            <h2 className="font-serif text-2xl font-semibold text-[#192B43] mb-2">
              3. Enquiry Data Protection
            </h2>
            <p className="text-[#525957]">
              Admission and contact enquiry records are stored securely with Row Level Security access controls and are accessible strictly to authorised school administrators for responding to parent enquiries.
            </p>
          </div>
          <div>
            <h2 className="font-serif text-2xl font-semibold text-[#192B43] mb-2">
              4. Contact for Privacy Requests
            </h2>
            <p className="text-[#525957]">
              Parents or guardians may request correction or removal of submitted enquiry records by contacting the school office at {settings.email} or +91 {settings.phone}.
            </p>
          </div>
        </div>
      </section>
    </>
  );
};

export const TermsConditionsPage: React.FC = () => {
  const { data } = useSchoolData();
  const { settings } = data;

  return (
    <>
      <SeoHead
        title={`Terms & Conditions | ${settings.school_name}`}
        description={`Website terms of use and institutional notice for ${settings.school_name}.`}
      />

      <PageHeader
        kicker="Institutional Governance"
        title="Terms & Conditions"
        subtitle="General terms governing access to and use of the Royal International School website."
        breadcrumbs={[{ label: 'Terms & Conditions' }]}
      />

      <section className="py-16 lg:py-20 bg-[#F6F4EC]">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 bg-white border border-[#252A29]/12 p-8 sm:p-10 space-y-6 text-sm sm:text-base text-[#252A29] leading-relaxed">
          <div>
            <h2 className="font-serif text-2xl font-semibold text-[#192B43] mb-2">
              1. Informational Purpose
            </h2>
            <p className="text-[#525957]">
              Content on this website provides institutional information about {settings.school_name}. Submission of an online admission enquiry does not by itself constitute confirmation of admission, seat allotment, or fee commitment.
            </p>
          </div>
          <div>
            <h2 className="font-serif text-2xl font-semibold text-[#192B43] mb-2">
              2. Verification with School Management
            </h2>
            <p className="text-[#525957]">
              Academic class offerings, Senior Secondary streams, school timings, fee details, and transport availability are subject to formal confirmation by school management and the admissions office.
            </p>
          </div>
          <div>
            <h2 className="font-serif text-2xl font-semibold text-[#192B43] mb-2">
              3. Intellectual Property & Official Documents
            </h2>
            <p className="text-[#525957]">
              Official circulars and CBSE Mandatory Public Disclosure documents published on this portal are intended for parent and public verification and may not be altered or redistributed without authorisation.
            </p>
          </div>
        </div>
      </section>
    </>
  );
};
