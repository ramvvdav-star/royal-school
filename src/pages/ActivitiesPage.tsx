import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { PageHeader } from '../components/PageHeader';
import { SafeImage } from '../components/SafeImage';
import { SeoHead } from '../components/SeoHead';
import { useSchoolData } from '../context/SchoolDataContext';

export const ActivitiesPage: React.FC = () => {
  const { data } = useSchoolData();
  const { events, announcements, settings } = data;
  const [selectedCategory, setSelectedCategory] = useState<string>('All');

  const publishedEvents = events.filter((e) => e.status === 'published');
  const categories = ['All', ...Array.from(new Set(publishedEvents.map((e) => e.category)))];
  const filtered =
    selectedCategory === 'All'
      ? publishedEvents
      : publishedEvents.filter((e) => e.category === selectedCategory);

  const eventAnnouncements = announcements
    .filter((a) => a.status === 'published' && (a.category === 'Event Notice' || a.category === 'Competition Update'))
    .slice(0, 3);

  return (
    <>
      <SeoHead
        title={`Activities & Events | ${settings.school_name}`}
        description={`School events, cultural programmes, sports meets, and student activities at ${settings.school_name}.`}
      />

      <PageHeader
        kicker="School Calendar & Programmes"
        title="Activities & Events"
        subtitle="Admin-managed school observances, competitions, sports events, and educational programmes."
        breadcrumbs={[{ label: 'Campus Life' }, { label: 'Activities & Events' }]}
      />

      <section className="py-16 lg:py-20 bg-[#F7F6F1]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
          <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Filter events by category">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`px-4 py-2 text-xs font-semibold cursor-pointer whitespace-nowrap ${
                  selectedCategory === cat
                    ? 'bg-[#0F294A] text-white'
                    : 'bg-white text-[#252A29] border border-[#252A29]/12'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {filtered.map((ev) => (
              <article
                key={ev.id}
                className="bg-white border border-[#252A29]/12 overflow-hidden flex flex-col"
              >
                <div className="aspect-[16/10]">
                  <SafeImage
                    src={ev.image_url}
                    alt={ev.title}
                    fallbackTitle={ev.title}
                    fallbackSubtitle={ev.category}
                  />
                </div>
                <div className="p-6 space-y-3 flex-1">
                  <div className="text-xs text-[#525957] font-mono tabular-nums flex items-center gap-2">
                    <span>{ev.event_date}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-sans">{ev.category}</span>
                  </div>
                  <h2 className="font-serif text-2xl font-semibold text-[#0F294A]">{ev.title}</h2>
                  <p className="text-sm text-[#525957] leading-relaxed">{ev.summary}</p>
                  <p className="text-xs text-[#252A29]/80 leading-relaxed pt-2 border-t border-[#252A29]/10">
                    {ev.description}
                  </p>
                </div>
              </article>
            ))}
          </div>

          {eventAnnouncements.length > 0 && (
            <div className="bg-white border border-[#252A29]/12 p-7">
              <h2 className="font-serif text-2xl font-semibold text-[#0F294A] mb-4">
                Related Event Circulars
              </h2>
              <ul className="divide-y divide-[#252A29]/10">
                {eventAnnouncements.map((item) => (
                  <li key={item.id} className="py-3 flex items-center justify-between gap-4">
                    <div>
                      <p className="text-xs font-mono text-[#525957]">{item.published_at}</p>
                      <Link
                        to={`/announcements/${item.id}`}
                        className="font-medium text-[#0F294A] hover:text-[#0F294A]"
                      >
                        {item.title}
                      </Link>
                    </div>
                    <Link
                      to={`/announcements/${item.id}`}
                      className="text-xs font-semibold text-[#0F294A] underline underline-offset-4 shrink-0"
                    >
                      View Notice
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </section>
    </>
  );
};
