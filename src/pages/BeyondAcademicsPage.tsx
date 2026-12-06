import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { PageHeader } from '../components/PageHeader';
import { SafeImage } from '../components/SafeImage';
import { SeoHead } from '../components/SeoHead';
import { CAMPUS_IMAGES } from '../data/verifiedDefaults';
import { useSchoolData } from '../context/SchoolDataContext';

export const BeyondAcademicsPage: React.FC = () => {
  const { data } = useSchoolData();
  const { settings } = data;

  return (
    <>
      <SeoHead
        title={`Beyond Academics | ${settings.school_name}`}
        description={`Co-curricular life, sports, arts, cultural programmes, and community participation at ${settings.school_name}.`}
      />

      <PageHeader
        kicker="Holistic Education"
        title="Beyond Academics"
        subtitle={settings.home_content.beyondAcademicsIntro}
        breadcrumbs={[{ label: 'Campus Life' }, { label: 'Beyond Academics' }]}
      />

      <section className="py-16 lg:py-20 bg-[#F7F6F1]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center bg-white border border-[#252A29]/12 p-6 sm:p-10">
            <div className="lg:col-span-6 aspect-[16/10] overflow-hidden">
              <SafeImage
                src={CAMPUS_IMAGES.sports}
                alt="Campus sports grounds and assembly area"
              />
            </div>
            <div className="lg:col-span-6 space-y-4">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#0F294A]">
                Character & Participation
              </p>
              <h2 className="font-serif text-3xl font-semibold text-[#0F294A]">
                Cultivating Confidence Through Shared Endeavour
              </h2>
              <p className="text-base text-[#525957] leading-relaxed">
                Alongside classroom instruction, participation in cultural assemblies, athletics, visual arts, and civic observances helps learners practise teamwork, composure, and leadership.
              </p>
              <div className="pt-2 flex flex-wrap gap-5 text-sm font-semibold">
                <Link to="/activities" className="text-[#0F294A] inline-flex items-center gap-1.5 underline underline-offset-4">
                  <span>View Activities & Events</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </Link>
                <Link to="/gallery" className="text-[#0F294A] underline underline-offset-4">
                  Browse Photo Gallery
                </Link>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {settings.home_content.beyondAcademicsCategories.map((cat, idx) => (
              <div key={cat.title} className="bg-white border border-[#252A29]/12 p-6">
                <p className="font-mono text-xs text-[#B68F43] mb-2">0{idx + 1}.</p>
                <h3 className="font-serif text-xl font-semibold text-[#0F294A]">{cat.title}</h3>
                <p className="mt-2 text-sm text-[#525957] leading-relaxed">{cat.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </>
  );
};
