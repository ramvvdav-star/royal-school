import React from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { PageHeader } from '../components/PageHeader';
import { SafeImage } from '../components/SafeImage';
import { SeoHead } from '../components/SeoHead';
import { useSchoolData } from '../context/SchoolDataContext';

export const AcademicStagePage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const { data } = useSchoolData();
  const { programmes, settings } = data;

  const programme = programmes.find((p) => p.slug === slug && p.status === 'published');
  const otherStages = programmes.filter((p) => p.slug !== slug && p.status === 'published');

  if (!programme) {
    return (
      <section className="py-20 bg-[#F7F6F1]">
        <div className="max-w-3xl mx-auto px-4 text-center space-y-4">
          <h1 className="font-serif text-3xl font-semibold text-[#0F294A]">
            Academic Stage Not Found
          </h1>
          <p className="text-sm text-[#525957]">
            The requested academic programme is currently unpublished or unavailable.
          </p>
          <Link
            to="/academics"
            className="inline-block px-5 py-2.5 bg-[#0F294A] text-white text-xs font-semibold uppercase tracking-wider"
          >
            Return to Academics
          </Link>
        </div>
      </section>
    );
  }

  return (
    <>
      <SeoHead
        title={`${programme.stage_name} | ${settings.school_name}`}
        description={programme.summary}
      />

      <PageHeader
        kicker={programme.age_range || 'Academic Stage'}
        title={programme.stage_name}
        subtitle={programme.summary}
        breadcrumbs={[{ label: 'Academics', to: '/academics' }, { label: programme.stage_name }]}
      />

      <section className="py-16 lg:py-20 bg-[#F7F6F1]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-12">
          <div className="lg:col-span-8 space-y-10">
            <div className="aspect-[16/9] border border-[#252A29]/12 overflow-hidden bg-white">
              <SafeImage
                src={programme.image_url}
                alt={programme.stage_name}
                fallbackTitle={programme.stage_name}
                fallbackSubtitle={programme.class_range}
              />
            </div>

            <div className="bg-white border border-[#252A29]/12 p-8 space-y-6">
              <div className="text-xs text-[#525957] flex flex-wrap items-center gap-2 font-mono">
                <span>{programme.class_range}</span>
                <span aria-hidden="true">·</span>
                <span className="font-sans font-semibold text-[#0F294A]">
                  {programme.is_confirmed
                    ? 'Confirmed Curriculum Stage'
                    : 'Configurable Stage — Confirm Availability with Office'}
                </span>
              </div>

              <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#0F294A]">
                Stage Overview
              </h2>
              <p className="text-base text-[#252A29] leading-relaxed max-w-prose">
                {programme.description}
              </p>

              <div className="pt-6 border-t border-[#252A29]/10">
                <h3 className="font-serif text-xl font-semibold text-[#0F294A] mb-4">
                  Key Learning Objectives
                </h3>
                <ul className="space-y-3 text-sm sm:text-base text-[#252A29]">
                  {programme.learning_objectives.map((obj, idx) => (
                    <li key={idx} className="flex items-start gap-3">
                      <span className="font-mono text-xs text-[#B68F43] mt-1">0{idx + 1}.</span>
                      <span>{obj}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="pt-6 border-t border-[#252A29]/10">
                <h3 className="font-serif text-xl font-semibold text-[#0F294A] mb-4">
                  Curriculum Focus Areas
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {programme.curriculum_focus.map((area) => (
                    <div
                      key={area}
                      className="p-3.5 bg-[#F7F6F1] border border-[#252A29]/10 text-sm font-medium text-[#0F294A]"
                    >
                      {area}
                    </div>
                  ))}
                </div>
              </div>

              {programme.streams && programme.streams.length > 0 && (
                <div className="pt-6 border-t border-[#252A29]/10">
                  <h3 className="font-serif text-xl font-semibold text-[#0F294A] mb-2">
                    Stream Combinations (Configurable)
                  </h3>
                  <p className="text-xs text-[#525957] mb-4">
                    Active streams and elective subject combinations must be confirmed directly with school administration.
                  </p>
                  <div className="space-y-4">
                    {programme.streams.map((stream) => (
                      <div
                        key={stream.name}
                        className="p-5 border border-[#252A29]/12 bg-[#F7F6F1]/50"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                          <h4 className="font-serif text-lg font-semibold text-[#0F294A]">
                            {stream.name}
                          </h4>
                          <span className="text-xs text-[#525957]">
                            {stream.confirmed ? 'Confirmed Active' : 'Pending Confirmation'}
                          </span>
                        </div>
                        <p className="text-sm text-[#525957]">
                          Subjects: {stream.subjects.join(', ')}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          <aside className="lg:col-span-4 space-y-6">
            <div className="bg-[#0F294A] text-white p-6 space-y-4">
              <p className="text-xs uppercase tracking-widest text-[#D4AD60]">Admissions</p>
              <h3 className="font-serif text-2xl font-semibold">
                Enquire About {programme.stage_name}
              </h3>
              <p className="text-sm text-[#F7F6F1]/85 leading-relaxed">
                Confirm seat availability, age eligibility, and curriculum details directly with our admissions office.
              </p>
              <Link
                to="/admissions"
                className="inline-flex items-center gap-2 px-5 py-3 text-xs font-semibold uppercase tracking-wider bg-[#D4AD60] text-[#091B33] hover:bg-[#c59d4f] transition-colors"
              >
                <span>Submit Admission Enquiry</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
            </div>

            <div className="bg-white border border-[#252A29]/12 p-6">
              <h3 className="font-serif text-xl font-semibold text-[#0F294A] mb-4">
                Other Academic Stages
              </h3>
              <ul className="divide-y divide-[#252A29]/10">
                {otherStages.map((stage) => (
                  <li key={stage.id} className="py-3">
                    <Link
                      to={`/academics/${stage.slug}`}
                      className="block group"
                    >
                      <p className="font-medium text-[#0F294A] group-hover:text-[#0F294A]">
                        {stage.stage_name}
                      </p>
                      <p className="text-xs text-[#525957] mt-0.5">{stage.class_range}</p>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </aside>
        </div>
      </section>
    </>
  );
};
