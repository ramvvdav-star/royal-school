import React from 'react';
import { PageHeader } from '../components/PageHeader';
import { SafeImage } from '../components/SafeImage';
import { SchoolCrest } from '../components/SchoolCrest';
import { SeoHead } from '../components/SeoHead';
import { useSchoolData } from '../context/SchoolDataContext';

export const PrincipalMessagePage: React.FC = () => {
  const { data } = useSchoolData();
  const { principal, settings } = data;

  return (
    <>
      <SeoHead
        title={`Principal's Message | ${settings.school_name}`}
        description={`Official leadership desk and educational perspective at ${settings.school_name}, New Delhi.`}
      />

      <PageHeader
        kicker="School Leadership"
        title={principal.welcome_heading}
        subtitle={principal.record_note}
        breadcrumbs={[{ label: 'About', to: '/about' }, { label: "Principal's Message" }]}
      />

      <section className="py-16 lg:py-20 bg-[#F7F6F1]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
          <aside className="lg:col-span-4 bg-white border border-[#252A29]/12 p-5">
            <div className="aspect-[3/4] overflow-hidden bg-[#0F294A]">
              {principal.portrait_url ? (
                <SafeImage
                  src={principal.portrait_url}
                  alt={`${principal.principal_name}, ${principal.designation}`}
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center text-[#F7F6F1] bg-gradient-to-b from-[#0F294A] to-[#091B33]">
                  <SchoolCrest className="w-16 h-16 mb-4" />
                  <p className="font-serif text-xl font-medium text-white">
                    {principal.principal_name}
                  </p>
                  <p className="mt-1 text-xs text-[#D4AD60] uppercase tracking-wider">
                    {principal.designation}
                  </p>
                  <p className="mt-5 text-xs text-[#F7F6F1]/75">
                    Official portrait placeholder — management may upload an authorised photograph in the Admin Dashboard.
                  </p>
                </div>
              )}
            </div>
            <div className="mt-4 pt-4 border-t border-[#252A29]/10">
              <p className="font-serif text-lg font-semibold text-[#0F294A]">
                {principal.principal_name}
              </p>
              <p className="text-xs text-[#525957] mt-0.5">{principal.designation}</p>
            </div>
          </aside>

          <div className="lg:col-span-8 bg-white border border-[#252A29]/12 p-8 sm:p-10 space-y-8">
            <div>
              <h2 className="font-serif text-2xl font-semibold text-[#0F294A] mb-3">
                Welcome Message
              </h2>
              <p className="text-base text-[#252A29] leading-relaxed max-w-prose">
                {principal.message_body}
              </p>
            </div>

            <div className="pt-6 border-t border-[#252A29]/10">
              <h3 className="font-serif text-xl font-semibold text-[#0F294A] mb-2">
                Educational Philosophy
              </h3>
              <p className="text-base text-[#525957] leading-relaxed max-w-prose">
                {principal.educational_philosophy}
              </p>
            </div>

            <div className="pt-6 border-t border-[#252A29]/10">
              <h3 className="font-serif text-xl font-semibold text-[#0F294A] mb-2">
                Expectations from Students
              </h3>
              <p className="text-base text-[#525957] leading-relaxed max-w-prose">
                {principal.expectations_from_students}
              </p>
            </div>

            <div className="pt-6 border-t border-[#252A29]/10">
              <h3 className="font-serif text-xl font-semibold text-[#0F294A] mb-2">
                Partnership with Parents
              </h3>
              <p className="text-base text-[#525957] leading-relaxed max-w-prose">
                {principal.parent_partnership}
              </p>
            </div>

            <div className="pt-6 border-t border-[#252A29]/10">
              <h3 className="font-serif text-xl font-semibold text-[#0F294A] mb-2">
                Future Direction
              </h3>
              <p className="text-base text-[#525957] leading-relaxed max-w-prose">
                {principal.future_direction}
              </p>
            </div>
          </div>
        </div>
      </section>
    </>
  );
};
