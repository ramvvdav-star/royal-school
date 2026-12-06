import React from 'react';
import { Link } from 'react-router-dom';
import { PageHeader } from '../components/PageHeader';
import { SafeImage } from '../components/SafeImage';
import { SeoHead } from '../components/SeoHead';
import { CAMPUS_IMAGES } from '../data/verifiedDefaults';
import { useSchoolData } from '../context/SchoolDataContext';

export const AboutPage: React.FC = () => {
  const { data } = useSchoolData();
  const { settings } = data;

  return (
    <>
      <SeoHead
        title={`About Us | ${settings.school_name}`}
        description={`Learn about ${settings.school_name}, established on ${settings.opening_date} in Kotla Vihar Phase II, Baprola, New Delhi, affiliated with CBSE (No. ${settings.affiliation_number}).`}
      />

      <PageHeader
        kicker="About Our Institution"
        title="An Institution Built Around Learning and Growth."
        subtitle={`${settings.school_name} is an independent CBSE-affiliated educational institution in Kotla Vihar Phase II, New Delhi, serving learners and families since ${settings.established_year}.`}
        breadcrumbs={[{ label: 'About Us' }]}
      />

      <section className="py-16 lg:py-20 bg-[#F7F6F1]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-12">
          <div className="lg:col-span-7 space-y-6">
            <h2 className="font-serif text-3xl font-semibold text-[#0F294A]">
              Institutional Background & Philosophy
            </h2>
            <p className="text-base text-[#252A29] leading-relaxed max-w-prose">
              Founded with its first opening on {settings.opening_date}, {settings.school_name} operates under the stewardship of the {settings.managing_society}. Located at {settings.address_line}, {settings.city}, the school provides structured education aligned with the {settings.board}.
            </p>
            <p className="text-base text-[#252A29] leading-relaxed max-w-prose">
              {settings.supporting_message}
            </p>
            <p className="text-base text-[#525957] leading-relaxed max-w-prose">
              Our institutional approach balances steady conceptual mastery with personal discipline, respectful dialogue, and inclusive participation—ensuring that students build habits of curiosity and accountability alongside academic readiness.
            </p>

            <div className="pt-6 border-t border-[#252A29]/15 grid grid-cols-1 sm:grid-cols-2 gap-6">
              <div>
                <h3 className="font-serif text-xl font-semibold text-[#0F294A]">
                  Learning Environment
                </h3>
                <p className="mt-2 text-sm text-[#525957] leading-relaxed">
                  Calm, structured classrooms and guided campus routines that prioritise focused study, respectful peer interaction, and consistent teacher mentorship.
                </p>
              </div>
              <div>
                <h3 className="font-serif text-xl font-semibold text-[#0F294A]">
                  Commitment to Student Development
                </h3>
                <p className="mt-2 text-sm text-[#525957] leading-relaxed">
                  Nurturing intellectual curiosity, ethical integrity, communication clarity, and civic responsibility across every stage of schooling.
                </p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 space-y-6">
            <div className="aspect-[4/3] border border-[#252A29]/15 overflow-hidden">
              <SafeImage
                src={CAMPUS_IMAGES.courtyard}
                alt="Royal International School courtyard visual"
              />
            </div>

            <div className="bg-white border border-[#252A29]/12 p-6">
              <h3 className="font-serif text-xl font-semibold text-[#0F294A] mb-4">
                Verified Institutional Records
              </h3>
              <dl className="divide-y divide-[#252A29]/10 text-sm">
                <div className="py-2.5 flex justify-between gap-4">
                  <dt className="text-[#525957]">Official Name</dt>
                  <dd className="font-medium text-right text-[#252A29]">{settings.school_name}</dd>
                </div>
                <div className="py-2.5 flex justify-between gap-4">
                  <dt className="text-[#525957]">First Opening Date</dt>
                  <dd className="font-mono tabular-nums text-right text-[#252A29]">
                    {settings.opening_date}
                  </dd>
                </div>
                <div className="py-2.5 flex justify-between gap-4">
                  <dt className="text-[#525957]">CBSE Affiliation No.</dt>
                  <dd className="font-mono tabular-nums text-right text-[#252A29]">
                    {settings.affiliation_number}
                  </dd>
                </div>
                <div className="py-2.5 flex justify-between gap-4">
                  <dt className="text-[#525957]">Delhi DOE School ID</dt>
                  <dd className="font-mono tabular-nums text-right text-[#252A29]">
                    {settings.doe_school_id}
                  </dd>
                </div>
                <div className="py-2.5 flex justify-between gap-4">
                  <dt className="text-[#525957]">Level (CBSE Record)</dt>
                  <dd className="text-right text-[#252A29]">{settings.school_level}</dd>
                </div>
                <div className="py-2.5 flex justify-between gap-4">
                  <dt className="text-[#525957]">Managing Society</dt>
                  <dd className="text-right text-[#252A29]">{settings.managing_society}</dd>
                </div>
              </dl>
              <div className="mt-5 pt-4 border-t border-[#252A29]/10 flex flex-wrap gap-4 text-xs font-semibold">
                <Link to="/mandatory-public-disclosures" className="text-[#0F294A] underline underline-offset-4">
                  Public Disclosures
                </Link>
                <Link to="/vision-mission" className="text-[#0F294A] underline underline-offset-4">
                  Vision & Mission
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  );
};
