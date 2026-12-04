import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, FileText, Search } from 'lucide-react';
import { PageHeader } from '../components/PageHeader';
import { SeoHead } from '../components/SeoHead';
import { useSchoolData } from '../context/SchoolDataContext';

const ANNOUNCEMENT_CATEGORIES = [
  'All',
  'School Notice',
  'Admission Update',
  'Examination Schedule',
  'Event Notice',
  'Holiday Notice',
  'Important Circular',
  'Competition Update',
];

export const AnnouncementsPage: React.FC = () => {
  const { data } = useSchoolData();
  const { announcements, settings } = data;
  const [category, setCategory] = useState<string>('All');
  const [search, setSearch] = useState<string>('');

  const today = new Date().toISOString().slice(0, 10);
  const activeNotices = announcements
    .filter((a) => a.status === 'published' && (!a.expiry_date || a.expiry_date >= today))
    .sort((a, b) => Number(b.is_pinned) - Number(a.is_pinned));

  const filtered = activeNotices.filter((item) => {
    const matchesCat = category === 'All' || item.category === category;
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q ||
      item.title.toLowerCase().includes(q) ||
      item.summary.toLowerCase().includes(q) ||
      item.category.toLowerCase().includes(q);
    return matchesCat && matchesSearch;
  });

  return (
    <>
      <SeoHead
        title={`News & Announcements | ${settings.school_name}`}
        description={`Official school notices, circulars, holiday schedules, and examination announcements from ${settings.school_name}.`}
      />

      <PageHeader
        kicker="Official Circulars"
        title="News & Announcements"
        subtitle="Pinned notices, admission updates, examination schedules, and school circulars managed by administration."
        breadcrumbs={[{ label: 'News & Announcements' }]}
      />

      <section className="py-16 lg:py-20 bg-[#F6F4EC]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="bg-white border border-[#252A29]/12 p-5 space-y-4">
            <div className="relative max-w-md">
              <Search className="w-4 h-4 text-[#525957] absolute left-3.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
              <input
                type="search"
                aria-label="Search announcements"
                placeholder="Search circulars and notices..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 text-sm border border-[#252A29]/20 focus:border-[#183F35] focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap gap-2">
              {ANNOUNCEMENT_CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                    category === cat
                      ? 'bg-[#183F35] text-white'
                      : 'bg-[#F6F4EC] text-[#252A29] hover:bg-[#ECE8DA]'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          <div className="bg-white border border-[#252A29]/12 divide-y divide-[#252A29]/10">
            {filtered.length === 0 ? (
              <p className="p-10 text-center text-sm text-[#525957]">
                No announcements match your filter.
              </p>
            ) : (
              filtered.map((item) => (
                <article key={item.id} className="p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="space-y-2 max-w-3xl">
                    <div className="text-xs text-[#525957] flex flex-wrap items-center gap-2 font-mono tabular-nums">
                      <span>{item.published_at}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-sans">{item.category}</span>
                      {item.is_pinned && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-sans font-semibold text-[#183F35]">
                            Pinned Notice
                          </span>
                        </>
                      )}
                    </div>
                    <h2 className="font-serif text-2xl font-semibold text-[#192B43]">
                      <Link to={`/announcements/${item.id}`} className="hover:underline underline-offset-4">
                        {item.title}
                      </Link>
                    </h2>
                    <p className="text-sm text-[#525957] leading-relaxed">{item.summary}</p>
                  </div>

                  <div className="flex items-center gap-4 shrink-0">
                    {item.pdf_url && (
                      <a
                        href={item.pdf_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-2 border border-[#252A29]/20 text-xs font-semibold text-[#192B43] hover:bg-[#F6F4EC]"
                      >
                        <FileText className="w-4 h-4" aria-hidden="true" />
                        <span>Download PDF</span>
                      </a>
                    )}
                    <Link
                      to={`/announcements/${item.id}`}
                      className="inline-flex items-center gap-1 text-sm font-semibold text-[#183F35] hover:text-[#192B43]"
                    >
                      <span>Read Notice</span>
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </Link>
                  </div>
                </article>
              ))
            )}
          </div>
        </div>
      </section>
    </>
  );
};
