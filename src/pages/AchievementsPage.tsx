import React from 'react';
import { Award } from 'lucide-react';
import { PageHeader } from '../components/PageHeader';
import { ScrollReveal, StaggerGrid, StaggerItem } from '../components/MotionPrimitives';
import { SeoHead } from '../components/SeoHead';
import { useSchoolData } from '../context/SchoolDataContext';

export const AchievementsPage: React.FC = () => {
  const { data } = useSchoolData();
  const { settings, achievements } = data;
  const published = achievements.filter((a) => a.status === 'published');

  return (
    <>
      <SeoHead
        title={`Achievements & Recognitions | ${settings.school_name}`}
        description={`Verified institutional milestones and school achievement showcase for ${settings.school_name}.`}
      />

      <PageHeader
        kicker="Institutional Record & Student Milestones"
        title="Achievements & Honours"
        subtitle="Documented institutional credentials alongside configurable spaces for confirmed academic, sports, and cultural recognitions."
        breadcrumbs={[{ label: 'Campus Life', to: '/activities' }, { label: 'Achievements' }]}
      />

      <section className="py-16 lg:py-20 bg-[#F7F6F1]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
          <ScrollReveal>
            <div className="bg-[#0F294A] text-white rounded-2xl p-6 sm:p-8 grid grid-cols-1 md:grid-cols-3 gap-6">
              <div>
                <p className="text-xs uppercase tracking-widest text-[#D4AD60]">
                  First Opening Date
                </p>
                <p className="mt-1 font-mono text-xl font-semibold">{settings.opening_date}</p>
              </div>
              <div>
                <p className="text-xs uppercase tracking-widest text-[#D4AD60]">
                  CBSE Affiliation No.
                </p>
                <p className="mt-1 font-mono text-xl font-semibold">
                  {settings.affiliation_number}
                </p>
              </div>
              <div>
                <p className="text-xs uppercase tracking-widest text-[#D4AD60]">
                  Delhi DOE School ID
                </p>
                <p className="mt-1 font-mono text-xl font-semibold">{settings.doe_school_id}</p>
              </div>
            </div>
          </ScrollReveal>

          <StaggerGrid className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {published.map((item) => (
              <StaggerItem key={item.id}>
                <article className="bg-white border border-[#0F294A]/12 rounded-2xl p-6 h-full flex flex-col justify-between space-y-4">
                  <div>
                    <div className="flex items-center justify-between gap-3 mb-3">
                      <span className="text-xs text-[#525B66]">
                        {item.category} · <span className="font-mono">{item.year}</span>
                      </span>
                      <Award className="w-5 h-5 text-[#D4AD60] shrink-0" aria-hidden="true" />
                    </div>
                    <h2 className="font-serif text-xl font-semibold text-[#0F294A]">
                      {item.title}
                    </h2>
                    <p className="mt-2 text-sm text-[#525B66] leading-relaxed">
                      {item.description}
                    </p>
                  </div>
                  <p className="text-xs font-medium text-[#B68F43] pt-3 border-t border-[#0F294A]/10">
                    {item.is_sample
                      ? 'Configurable Placeholder — Update with official records'
                      : 'Verified Institutional Record'}
                  </p>
                </article>
              </StaggerItem>
            ))}
          </StaggerGrid>
        </div>
      </section>
    </>
  );
};
