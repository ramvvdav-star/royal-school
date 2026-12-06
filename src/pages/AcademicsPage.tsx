import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { PageHeader } from '../components/PageHeader';
import { SafeImage } from '../components/SafeImage';
import { SeoHead } from '../components/SeoHead';
import { useSchoolData } from '../context/SchoolDataContext';

export const AcademicsPage: React.FC = () => {
  const { data } = useSchoolData();
  const { settings, programmes, calendar } = data;
  const publishedProgrammes = programmes.filter((p) => p.status === 'published');
  const publishedCalendar = calendar.filter((c) => c.status === 'published');

  return (
    <>
      <SeoHead
        title={`Academics | ${settings.school_name}`}
        description={`Explore CBSE-aligned academic stages at ${settings.school_name}, Kotla Vihar, New Delhi — from Pre-Primary through Senior Secondary.`}
      />

      <PageHeader
        kicker="Academic Framework"
        title="Academics & Curriculum"
        subtitle={`Aligned with the ${settings.board} (Affiliation No. ${settings.affiliation_number}). Stage availability and subject streams are managed directly by school administration.`}
        breadcrumbs={[{ label: 'Academics' }]}
      />

      <section className="py-16 lg:py-20 bg-[#F7F6F1]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-16">
          <div className="max-w-3xl">
            <h2 className="font-serif text-3xl font-semibold text-[#0F294A] mb-4">
              Academic Stages
            </h2>
            <p className="text-base text-[#525957] leading-relaxed">
              Each stage below outlines educational focus, core learning objectives, and current confirmation status. Prospective families are encouraged to verify open classes and subject streams with the school office during admission enquiry.
            </p>
          </div>

          <div className="space-y-8">
            {publishedProgrammes.map((prog, index) => (
              <article
                key={prog.id}
                className="bg-white border border-[#252A29]/12 grid grid-cols-1 lg:grid-cols-12 overflow-hidden"
              >
                <div className="lg:col-span-4 aspect-[4/3] lg:aspect-auto">
                  <SafeImage
                    src={prog.image_url}
                    alt={prog.stage_name}
                    fallbackTitle={prog.stage_name}
                    fallbackSubtitle={prog.class_range}
                  />
                </div>
                <div className="lg:col-span-8 p-6 sm:p-8 flex flex-col justify-between">
                  <div>
                    <div className="text-xs text-[#525957] flex flex-wrap items-center gap-2 mb-2">
                      <span className="font-mono">Stage 0{index + 1}</span>
                      <span aria-hidden="true">·</span>
                      <span>{prog.age_range}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-medium text-[#0F294A]">
                        {prog.is_confirmed ? 'Confirmed Offering' : 'Pending Class Confirmation'}
                      </span>
                    </div>
                    <h3 className="font-serif text-2xl sm:text-3xl font-semibold text-[#0F294A]">
                      {prog.stage_name}
                    </h3>
                    <p className="mt-1 text-xs font-mono text-[#0F294A]">{prog.class_range}</p>
                    <p className="mt-4 text-base text-[#252A29]/85 leading-relaxed max-w-prose">
                      {prog.description}
                    </p>
                  </div>

                  <div className="mt-6 pt-5 border-t border-[#252A29]/10 flex flex-wrap items-center justify-between gap-4">
                    <div className="text-xs text-[#525957]">
                      Focus: {prog.curriculum_focus.slice(0, 3).join(' · ')}
                    </div>
                    <Link
                      to={`/academics/${prog.slug}`}
                      className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0F294A] hover:text-[#0F294A]"
                    >
                      <span>Explore {prog.stage_name}</span>
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              </article>
            ))}
          </div>

          {/* Academic Calendar Section */}
          <div className="bg-white border border-[#252A29]/12 p-6 sm:p-8">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#0F294A]">
                  Session Schedule
                </p>
                <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#0F294A] mt-1">
                  Academic Calendar Highlights
                </h2>
              </div>
              <Link
                to="/announcements"
                className="text-sm font-semibold text-[#0F294A] underline underline-offset-4"
              >
                View Examination & Holiday Notices
              </Link>
            </div>

            <div className="divide-y divide-[#252A29]/10">
              {publishedCalendar.map((item) => (
                <div
                  key={item.id}
                  className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div>
                    <p className="font-medium text-[#0F294A]">{item.title}</p>
                    <p className="text-xs text-[#525957] mt-0.5">{item.description}</p>
                  </div>
                  <div className="text-xs font-mono tabular-nums text-[#0F294A] shrink-0">
                    {item.event_date} · {item.category}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
    </>
  );
};
