import React, { useState } from 'react';
import { PageHeader } from '../components/PageHeader';
import { SafeImage } from '../components/SafeImage';
import { SeoHead } from '../components/SeoHead';
import { useSchoolData } from '../context/SchoolDataContext';

export const FacilitiesPage: React.FC = () => {
  const { data } = useSchoolData();
  const { facilities, settings } = data;
  const [filter, setFilter] = useState<'all' | 'confirmed'>('all');

  const publishedFacilities = facilities.filter((f) => f.status === 'published');
  const shown =
    filter === 'confirmed'
      ? publishedFacilities.filter((f) => f.is_confirmed)
      : publishedFacilities;

  return (
    <>
      <SeoHead
        title={`Facilities | ${settings.school_name}`}
        description={`Campus infrastructure and configurable facility categories at ${settings.school_name}, Kotla Vihar, New Delhi.`}
      />

      <PageHeader
        kicker="Campus Infrastructure"
        title="Campus & Facilities"
        subtitle="Facility sections below are structured for school administration to confirm, upload authentic photographs, and activate as campus facilities are verified."
        breadcrumbs={[{ label: 'Campus Life' }, { label: 'Facilities' }]}
      />

      <section className="py-16 lg:py-20 bg-[#F6F4EC]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#252A29]/12 pb-6">
            <p className="text-sm text-[#525957] max-w-2xl">
              Categories marked &ldquo;Pending Confirmation&rdquo; remain editable templates in the Admin Dashboard until verified by school management.
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setFilter('all')}
                className={`px-4 py-2 text-xs font-semibold cursor-pointer ${
                  filter === 'all' ? 'bg-[#183F35] text-white' : 'bg-white text-[#252A29]'
                }`}
              >
                All Categories ({publishedFacilities.length})
              </button>
              <button
                type="button"
                onClick={() => setFilter('confirmed')}
                className={`px-4 py-2 text-xs font-semibold cursor-pointer ${
                  filter === 'confirmed' ? 'bg-[#183F35] text-white' : 'bg-white text-[#252A29]'
                }`}
              >
                Confirmed Only ({publishedFacilities.filter((f) => f.is_confirmed).length})
              </button>
            </div>
          </div>

          {shown.length === 0 ? (
            <div className="bg-white border border-[#252A29]/12 p-10 text-center space-y-2">
              <h2 className="font-serif text-2xl font-semibold text-[#192B43]">
                Confirmed Facilities Awaiting Management Activation
              </h2>
              <p className="text-sm text-[#525957] max-w-lg mx-auto">
                Administrators can toggle confirmation status and upload verified facility photos inside the Admin Dashboard.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              {shown.map((fac) => (
                <article
                  key={fac.id}
                  className="bg-white border border-[#252A29]/12 overflow-hidden flex flex-col"
                >
                  <div className="aspect-[16/10]">
                    <SafeImage
                      src={fac.image_url}
                      alt={fac.name}
                      fallbackTitle={fac.name}
                      fallbackSubtitle={fac.is_confirmed ? fac.category : 'Pending Confirmation'}
                    />
                  </div>
                  <div className="p-7 space-y-4 flex-1">
                    <div className="text-xs text-[#525957] flex items-center gap-2">
                      <span>{fac.category}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-semibold text-[#183F35]">
                        {fac.is_confirmed ? 'Confirmed Facility' : 'Pending Confirmation'}
                      </span>
                    </div>
                    <h2 className="font-serif text-2xl font-semibold text-[#192B43]">
                      {fac.name}
                    </h2>
                    <p className="text-sm text-[#252A29]/85 leading-relaxed">{fac.description}</p>
                    <div className="pt-3 border-t border-[#252A29]/10 space-y-2">
                      <p className="text-xs text-[#525957]">
                        <strong className="text-[#192B43]">Purpose:</strong> {fac.purpose}
                      </p>
                      <ul className="text-xs text-[#525957] space-y-1">
                        {fac.student_benefits.map((b, i) => (
                          <li key={i}>• {b}</li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>
    </>
  );
};
