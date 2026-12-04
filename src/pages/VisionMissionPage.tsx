import React from 'react';
import { PageHeader } from '../components/PageHeader';
import { SeoHead } from '../components/SeoHead';
import { useSchoolData } from '../context/SchoolDataContext';

export const VisionMissionPage: React.FC = () => {
  const { data } = useSchoolData();
  const { settings } = data;
  const vm = settings.vision_mission;

  return (
    <>
      <SeoHead
        title={`Vision & Mission | ${settings.school_name}`}
        description={`Educational vision, mission, core values, and parent-community partnership at ${settings.school_name}.`}
      />

      <PageHeader
        kicker="Guiding Purpose"
        title="Our Vision & Mission"
        subtitle="Provisional institutional statements editable by school management to reflect approved school charter."
        breadcrumbs={[{ label: 'About', to: '/about' }, { label: 'Vision & Mission' }]}
      />

      <section className="py-16 lg:py-20 bg-[#F6F4EC]">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 space-y-14">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <div className="bg-white border border-[#252A29]/12 p-8">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#183F35] mb-3">
                Our Vision
              </p>
              <blockquote className="font-serif italic text-2xl text-[#192B43] leading-relaxed">
                &ldquo;{vm.vision}&rdquo;
              </blockquote>
            </div>

            <div className="bg-white border border-[#252A29]/12 p-8">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#183F35] mb-3">
                Our Mission
              </p>
              <blockquote className="font-serif italic text-2xl text-[#192B43] leading-relaxed">
                &ldquo;{vm.mission}&rdquo;
              </blockquote>
            </div>
          </div>

          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#183F35] mb-3">
              Institutional Ethos
            </p>
            <h2 className="font-serif text-3xl font-semibold text-[#192B43] mb-8">
              Core Values
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              {vm.coreValues.map((val, idx) => (
                <div key={val.title} className="bg-white border border-[#252A29]/10 p-6">
                  <span className="font-mono text-xs text-[#B68F43]">0{idx + 1}.</span>
                  <h3 className="mt-2 font-serif text-xl font-semibold text-[#192B43]">
                    {val.title}
                  </h3>
                  <p className="mt-2 text-sm text-[#525957] leading-relaxed">{val.description}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white border border-[#252A29]/12 divide-y divide-[#252A29]/10">
            <div className="p-8">
              <h3 className="font-serif text-2xl font-semibold text-[#192B43] mb-3">
                Educational Philosophy
              </h3>
              <p className="text-base text-[#252A29]/90 leading-relaxed max-w-prose">
                {vm.educationalPhilosophy}
              </p>
            </div>
            <div className="p-8">
              <h3 className="font-serif text-2xl font-semibold text-[#192B43] mb-3">
                Student Development
              </h3>
              <p className="text-base text-[#252A29]/90 leading-relaxed max-w-prose">
                {vm.studentDevelopment}
              </p>
            </div>
            <div className="p-8">
              <h3 className="font-serif text-2xl font-semibold text-[#192B43] mb-3">
                Parent Partnership & Community Responsibility
              </h3>
              <p className="text-base text-[#252A29]/90 leading-relaxed max-w-prose mb-4">
                {vm.parentPartnership}
              </p>
              <p className="text-base text-[#525957] leading-relaxed max-w-prose">
                {vm.communityResponsibility}
              </p>
            </div>
          </div>
        </div>
      </section>
    </>
  );
};
