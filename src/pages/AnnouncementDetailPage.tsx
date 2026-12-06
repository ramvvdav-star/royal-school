import React from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, FileText } from 'lucide-react';
import { PageHeader } from '../components/PageHeader';
import { SeoHead } from '../components/SeoHead';
import { useSchoolData } from '../context/SchoolDataContext';

export const AnnouncementDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { data } = useSchoolData();
  const { announcements, settings } = data;

  const item = announcements.find((a) => a.id === id && a.status === 'published');

  if (!item) {
    return (
      <section className="py-20 bg-[#F7F6F1]">
        <div className="max-w-3xl mx-auto px-4 text-center space-y-4">
          <h1 className="font-serif text-3xl font-semibold text-[#0F294A]">
            Announcement Not Found
          </h1>
          <Link
            to="/announcements"
            className="inline-block px-5 py-2.5 bg-[#0F294A] text-white text-xs font-semibold uppercase tracking-wider"
          >
            Back to Announcements
          </Link>
        </div>
      </section>
    );
  }

  return (
    <>
      <SeoHead title={`${item.title} | ${settings.school_name}`} description={item.summary} />

      <PageHeader
        kicker={`${item.category} · ${item.published_at}`}
        title={item.title}
        subtitle={item.summary}
        breadcrumbs={[
          { label: 'News & Announcements', to: '/announcements' },
          { label: 'Notice Detail' },
        ]}
      />

      <section className="py-16 lg:py-20 bg-[#F7F6F1]">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          <article className="bg-white border border-[#252A29]/12 p-8 sm:p-10 space-y-6">
            <div className="text-xs font-mono tabular-nums text-[#525957] flex flex-wrap gap-3 border-b border-[#252A29]/10 pb-4">
              <span>Published: {item.published_at}</span>
              {item.expiry_date && <span>· Valid Until: {item.expiry_date}</span>}
              {item.is_pinned && <span className="font-sans font-semibold text-[#0F294A]">· Pinned Notice</span>}
            </div>

            <div className="text-base text-[#252A29] leading-relaxed max-w-prose whitespace-pre-line">
              {item.description}
            </div>

            {item.pdf_url && (
              <div className="pt-6 border-t border-[#252A29]/10">
                <a
                  href={item.pdf_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-5 py-3 bg-[#0F294A] text-white text-xs font-semibold uppercase tracking-wider hover:bg-[#091B33]"
                >
                  <FileText className="w-4 h-4" aria-hidden="true" />
                  <span>{item.pdf_label || 'View / Download Official PDF'}</span>
                </a>
              </div>
            )}
          </article>

          <Link
            to="/announcements"
            className="inline-flex items-center gap-2 text-sm font-semibold text-[#0F294A] hover:text-[#0F294A]"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Back to All Announcements</span>
          </Link>
        </div>
      </section>
    </>
  );
};
