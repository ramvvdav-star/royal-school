import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Calendar, FileText, MapPin, Phone, X } from 'lucide-react';
import { SafeImage } from '../components/SafeImage';
import { SchoolCrest } from '../components/SchoolCrest';
import { SeoHead } from '../components/SeoHead';
import { CAMPUS_IMAGES } from '../data/verifiedDefaults';
import { useSchoolData } from '../context/SchoolDataContext';
import type { GalleryImage } from '../types/school';

export const HomePage: React.FC = () => {
  const { data } = useSchoolData();
  const { settings, principal, programmes, facilities, announcements, galleryImages } = data;
  const [galleryFilter, setGalleryFilter] = useState<string>('All');
  const [lightboxImage, setLightboxImage] = useState<GalleryImage | null>(null);

  const publishedAnnouncements = announcements
    .filter((a) => a.status === 'published')
    .slice(0, 4);

  const publishedGallery = galleryImages.filter((g) => g.status === 'published' && g.consent_verified);
  const galleryCategories = ['All', ...Array.from(new Set(publishedGallery.map((g) => g.category_name)))];
  const filteredGallery =
    galleryFilter === 'All'
      ? publishedGallery.slice(0, 6)
      : publishedGallery.filter((g) => g.category_name === galleryFilter).slice(0, 6);

  const displayedFacilities = facilities.filter((f) => f.status === 'published').slice(0, 4);

  return (
    <>
      <SeoHead title={settings.seo_title} description={settings.seo_description} />

      {/* Section 2: Hero */}
      <section className="relative bg-[#112D26] text-white overflow-hidden">
        <div className="relative h-[560px] sm:h-[620px] lg:h-[680px]">
          <SafeImage
            src={CAMPUS_IMAGES.courtyard}
            alt="Royal International School campus courtyard and academic facade"
            priority
            className="w-full h-full object-cover object-center"
            fallbackTitle={settings.school_name}
            fallbackSubtitle="Kotla Vihar Phase II, New Delhi"
          />
          <div
            className="absolute inset-0 bg-gradient-to-r from-[#112D26]/92 via-[#112D26]/70 to-[#112D26]/25"
            aria-hidden="true"
          />
          <div
            className="absolute inset-0 bg-gradient-to-t from-[#112D26]/80 via-transparent to-transparent"
            aria-hidden="true"
          />

          <div className="absolute inset-0 flex items-center">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full">
              <div className="max-w-2xl space-y-6">
                <p className="text-xs font-sans font-semibold uppercase tracking-[0.2em] text-[#D4AD60]">
                  Kotla Vihar Phase II, New Delhi · Est. {settings.established_year}
                </p>
                <h1 className="font-serif text-4xl sm:text-5xl lg:text-[3.5rem] font-semibold leading-[1.1] tracking-tight text-white">
                  {settings.home_content.heroHeading}
                </h1>
                <p className="text-base sm:text-lg text-[#F6F4EC]/90 leading-relaxed max-w-xl">
                  {settings.home_content.heroSubheading}
                </p>

                <div className="flex flex-wrap items-center gap-4 pt-2">
                  <Link
                    to="/about"
                    className="inline-flex items-center gap-2 px-6 py-3.5 text-xs font-semibold uppercase tracking-wider bg-[#D4AD60] text-[#112D26] hover:bg-[#c59d4f] transition-colors whitespace-nowrap"
                  >
                    <span>Explore Our School</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </Link>
                  <Link
                    to="/admissions"
                    className="inline-flex items-center gap-2 px-6 py-3.5 text-xs font-semibold uppercase tracking-wider border border-[#F6F4EC]/50 text-[#F6F4EC] hover:bg-white/10 transition-colors whitespace-nowrap"
                  >
                    <span>Admissions Enquiry</span>
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Institutional Trust Ribbon */}
        <div className="bg-[#192B43] border-t border-white/10">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
            <div className="flex flex-col">
              <span className="text-[#D4AD60] uppercase tracking-widest">Established</span>
              <span className="mt-0.5 text-sm font-mono tabular-nums text-white">
                {settings.opening_date}
              </span>
            </div>
            <div className="flex flex-col">
              <span className="text-[#D4AD60] uppercase tracking-widest">CBSE Affiliation No.</span>
              <span className="mt-0.5 text-sm font-mono tabular-nums text-white">
                {settings.affiliation_number} · Senior Secondary
              </span>
            </div>
            <div className="flex flex-col">
              <span className="text-[#D4AD60] uppercase tracking-widest">Delhi DOE School ID</span>
              <span className="mt-0.5 text-sm font-mono tabular-nums text-white">
                {settings.doe_school_id}
              </span>
            </div>
            <div className="flex flex-col">
              <span className="text-[#D4AD60] uppercase tracking-widest">Campus Location</span>
              <span className="mt-0.5 text-sm text-white">
                Kotla Vihar Phase II, Baprola, Delhi – {settings.postal_code}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Section 3: Introduction */}
      <section className="py-16 lg:py-24 bg-[#F6F4EC]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
            <div className="lg:col-span-5">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#183F35] mb-3">
                Institutional Overview
              </p>
              <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-[#192B43] leading-tight">
                {settings.home_content.introHeading}
              </h2>
              <p className="mt-4 font-serif italic text-lg text-[#183F35]">
                &ldquo;{settings.alt_headline}&rdquo;
              </p>
              <div className="mt-8 pt-6 border-t border-[#252A29]/15 space-y-2 text-sm text-[#525957]">
                <p>
                  <strong className="font-semibold text-[#252A29]">Managing Society:</strong>{' '}
                  {settings.managing_society}
                </p>
                <p>
                  <strong className="font-semibold text-[#252A29]">Affiliated Board:</strong>{' '}
                  {settings.board}
                </p>
              </div>
            </div>

            <div className="lg:col-span-7 space-y-6">
              {settings.home_content.introParagraphs.map((para, idx) => (
                <p
                  key={idx}
                  className={`text-base sm:text-lg text-[#252A29]/90 leading-relaxed max-w-prose ${
                    idx === 0
                      ? 'first-letter:text-5xl first-letter:font-serif first-letter:font-semibold first-letter:text-[#183F35] first-letter:float-left first-letter:mr-3 first-letter:leading-none'
                      : ''
                  }`}
                >
                  {para}
                </p>
              ))}
              <p className="text-base text-[#525957] leading-relaxed max-w-prose">
                {settings.supporting_message}
              </p>
              <div className="pt-2 flex flex-wrap gap-6 text-sm font-semibold">
                <Link
                  to="/about"
                  className="text-[#183F35] hover:text-[#192B43] underline underline-offset-4 inline-flex items-center gap-1.5"
                >
                  <span>Read Institutional Profile</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </Link>
                <Link
                  to="/mandatory-public-disclosures"
                  className="text-[#192B43] hover:text-[#183F35] underline underline-offset-4"
                >
                  View CBSE Mandatory Public Disclosures
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Section 4: Academic Philosophy */}
      <section className="py-16 lg:py-24 bg-white border-y border-[#252A29]/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mb-12">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#183F35] mb-3">
              Academic Philosophy
            </p>
            <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-[#192B43]">
              {settings.home_content.philosophyHeading}
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-10">
            {settings.home_content.philosophyPillars.map((pillar) => (
              <div key={pillar.number} className="pt-5 border-t border-[#252A29]/15">
                <span className="font-mono text-xs text-[#B68F43] font-medium">
                  {pillar.number}.
                </span>
                <h3 className="mt-2 font-serif text-xl font-semibold text-[#192B43]">
                  {pillar.title}
                </h3>
                <p className="mt-2 text-sm text-[#525957] leading-relaxed">
                  {pillar.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Section 5: Academic Programmes */}
      <section className="py-16 lg:py-24 bg-[#F6F4EC]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#183F35] mb-3">
                Curriculum & Stages
              </p>
              <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-[#192B43]">
                Academic Programmes
              </h2>
              <p className="mt-3 text-sm sm:text-base text-[#525957]">
                Stages listed below follow the CBSE framework and are configurable by school management as classes and streams are confirmed.
              </p>
            </div>
            <Link
              to="/academics"
              className="text-sm font-semibold text-[#183F35] hover:text-[#192B43] underline underline-offset-4 whitespace-nowrap shrink-0"
            >
              View All Academic Stages
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {programmes
              .filter((p) => p.status === 'published')
              .map((prog) => (
                <article
                  key={prog.id}
                  className="bg-white border border-[#252A29]/12 flex flex-col justify-between p-6 hover:border-[#183F35]/40 transition-colors"
                >
                  <div>
                    <div className="text-xs text-[#525957] flex flex-wrap items-center gap-2 mb-3">
                      <span>{prog.age_range}</span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {prog.is_confirmed ? 'Confirmed Offering' : 'Configurable Stage'}
                      </span>
                    </div>
                    <h3 className="font-serif text-2xl font-semibold text-[#192B43]">
                      {prog.stage_name}
                    </h3>
                    <p className="mt-1 text-xs font-mono text-[#183F35]">{prog.class_range}</p>
                    <p className="mt-4 text-sm text-[#525957] leading-relaxed">{prog.summary}</p>
                    <ul className="mt-4 space-y-1.5 text-xs text-[#252A29]/85 border-t border-[#252A29]/10 pt-4">
                      {prog.learning_objectives.slice(0, 2).map((obj, idx) => (
                        <li key={idx}>• {obj}</li>
                      ))}
                    </ul>
                  </div>

                  <div className="mt-6 pt-4 border-t border-[#252A29]/10">
                    <Link
                      to={`/academics/${prog.slug}`}
                      className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#183F35] hover:text-[#192B43]"
                    >
                      <span>Read Stage Details</span>
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </Link>
                  </div>
                </article>
              ))}
          </div>
        </div>
      </section>

      {/* Section 6: Why Choose Royal International School */}
      <section className="py-16 lg:py-24 bg-[#183F35] text-[#F6F4EC]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mb-12">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#D4AD60] mb-3">
              Why Royal International School
            </p>
            <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-white">
              {settings.home_content.whyChooseHeading}
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {settings.home_content.whyChoosePillars.map((pillar, idx) => (
              <div
                key={pillar.title}
                className="border border-white/15 bg-white/[0.03] p-6"
              >
                <p className="font-mono text-xs text-[#D4AD60] mb-2">
                  0{idx + 1}
                </p>
                <h3 className="font-serif text-xl font-semibold text-white">{pillar.title}</h3>
                <p className="mt-2.5 text-sm text-[#F6F4EC]/80 leading-relaxed">
                  {pillar.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Section 7: Campus & Facilities */}
      <section className="py-16 lg:py-24 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#183F35] mb-3">
                Campus Environment
              </p>
              <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-[#192B43]">
                Campus & Facilities
              </h2>
              <p className="mt-3 text-sm sm:text-base text-[#525957]">
                Facility modules below are editable by school management and display illustrative campus visuals until official facility photos are confirmed.
              </p>
            </div>
            <Link
              to="/facilities"
              className="text-sm font-semibold text-[#183F35] hover:text-[#192B43] underline underline-offset-4 whitespace-nowrap shrink-0"
            >
              Explore All Facilities
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            {displayedFacilities.map((fac) => (
              <article
                key={fac.id}
                className="border border-[#252A29]/12 bg-[#F6F4EC]/45 overflow-hidden flex flex-col"
              >
                <div className="aspect-[16/10] w-full overflow-hidden">
                  <SafeImage
                    src={fac.image_url}
                    alt={fac.name}
                    fallbackTitle={fac.name}
                    fallbackSubtitle={fac.category}
                  />
                </div>
                <div className="p-6 flex-1 flex flex-col justify-between">
                  <div>
                    <div className="text-xs text-[#525957] flex items-center gap-2 mb-2">
                      <span>{fac.category}</span>
                      <span aria-hidden="true">·</span>
                      <span>{fac.is_confirmed ? 'Confirmed Facility' : 'Configurable Template'}</span>
                    </div>
                    <h3 className="font-serif text-2xl font-semibold text-[#192B43]">
                      {fac.name}
                    </h3>
                    <p className="mt-2 text-sm text-[#525957] leading-relaxed">
                      {fac.description}
                    </p>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Section 8: Beyond Academics */}
      <section className="py-16 lg:py-24 bg-[#ECE8DA]/60 border-y border-[#252A29]/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
            <div className="lg:col-span-4">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#183F35] mb-3">
                Co-Curricular Life
              </p>
              <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-[#192B43]">
                Beyond Academics
              </h2>
              <p className="mt-4 text-sm text-[#525957] leading-relaxed">
                {settings.home_content.beyondAcademicsIntro}
              </p>
              <Link
                to="/beyond-academics"
                className="mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-[#183F35] hover:text-[#192B43] underline underline-offset-4"
              >
                <span>View Activities & Programmes</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
            </div>

            <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-4">
              {settings.home_content.beyondAcademicsCategories.map((cat) => (
                <div
                  key={cat.title}
                  className="bg-white border border-[#252A29]/10 p-5"
                >
                  <h3 className="font-serif text-lg font-semibold text-[#192B43]">{cat.title}</h3>
                  <p className="mt-1.5 text-sm text-[#525957] leading-relaxed">{cat.description}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Section 9: Principal's Message */}
      <section className="py-16 lg:py-24 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch border border-[#252A29]/12 bg-[#F6F4EC]/50 p-6 sm:p-10">
            <div className="lg:col-span-4 flex flex-col">
              <div className="aspect-[3/4] w-full overflow-hidden border border-[#252A29]/15 bg-[#183F35]">
                {principal.portrait_url ? (
                  <SafeImage
                    src={principal.portrait_url}
                    alt={`${principal.principal_name}, ${principal.designation}`}
                    fallbackTitle={principal.principal_name}
                    fallbackSubtitle={principal.designation}
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center text-[#F6F4EC] bg-gradient-to-b from-[#183F35] to-[#112D26]">
                    <SchoolCrest className="w-14 h-14 mb-4" />
                    <p className="font-serif text-xl font-medium text-white">
                      {principal.principal_name}
                    </p>
                    <p className="mt-1 text-xs text-[#D4AD60] uppercase tracking-wider">
                      {principal.designation}
                    </p>
                    <p className="mt-4 text-xs text-[#F6F4EC]/70 max-w-[220px]">
                      Official portrait space — upload via Admin Dashboard once supplied by school management.
                    </p>
                  </div>
                )}
              </div>
            </div>

            <div className="lg:col-span-8 flex flex-col justify-between space-y-6">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#183F35] mb-2">
                  Leadership Perspective
                </p>
                <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-[#192B43]">
                  {principal.welcome_heading}
                </h2>
                <p className="mt-2 text-xs text-[#525957]">{principal.record_note}</p>

                <div className="mt-6 pt-6 border-t border-[#252A29]/12 space-y-4">
                  <p className="text-base sm:text-lg text-[#252A29] leading-relaxed max-w-prose">
                    {principal.message_body}
                  </p>
                  <p className="text-sm text-[#525957] leading-relaxed max-w-prose">
                    {principal.educational_philosophy}
                  </p>
                </div>
              </div>

              <div className="pt-4 border-t border-[#252A29]/12 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <p className="font-serif text-lg font-semibold text-[#192B43]">
                    {principal.principal_name}
                  </p>
                  <p className="text-xs text-[#525957]">{principal.designation}</p>
                </div>
                <Link
                  to="/principal-message"
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#183F35] hover:text-[#192B43] underline underline-offset-4"
                >
                  <span>Read Full Message</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Section 10: News & Announcements */}
      <section className="py-16 lg:py-24 bg-[#F6F4EC] border-t border-[#252A29]/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6 mb-10">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#183F35] mb-3">
                School Circulars
              </p>
              <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-[#192B43]">
                News & Announcements
              </h2>
            </div>
            <Link
              to="/announcements"
              className="text-sm font-semibold text-[#183F35] hover:text-[#192B43] underline underline-offset-4"
            >
              View All Announcements
            </Link>
          </div>

          <div className="divide-y divide-[#252A29]/12 border-y border-[#252A29]/12 bg-white">
            {publishedAnnouncements.length === 0 ? (
              <p className="p-8 text-sm text-[#525957]">No announcements published at present.</p>
            ) : (
              publishedAnnouncements.map((item) => (
                <article
                  key={item.id}
                  className="p-6 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-[#F6F4EC]/50 transition-colors"
                >
                  <div className="space-y-1.5 max-w-3xl">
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
                    <h3 className="font-serif text-xl font-semibold text-[#192B43]">
                      <Link to={`/announcements/${item.id}`} className="hover:underline underline-offset-4">
                        {item.title}
                      </Link>
                    </h3>
                    <p className="text-sm text-[#525957]">{item.summary}</p>
                  </div>

                  <div className="flex items-center gap-4 shrink-0">
                    {item.pdf_url && (
                      <a
                        href={item.pdf_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#192B43] hover:text-[#183F35]"
                      >
                        <FileText className="w-4 h-4" aria-hidden="true" />
                        <span>PDF</span>
                      </a>
                    )}
                    <Link
                      to={`/announcements/${item.id}`}
                      className="inline-flex items-center gap-1 text-sm font-semibold text-[#183F35] hover:text-[#192B43]"
                    >
                      <span>Details</span>
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </Link>
                  </div>
                </article>
              ))
            )}
          </div>
        </div>
      </section>

      {/* Section 11: Gallery Preview */}
      <section className="py-16 lg:py-24 bg-white border-t border-[#252A29]/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-8">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#183F35] mb-3">
                Visual Archive
              </p>
              <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-[#192B43]">
                Campus Gallery
              </h2>
            </div>
            <Link
              to="/gallery"
              className="text-sm font-semibold text-[#183F35] hover:text-[#192B43] underline underline-offset-4"
            >
              Open Full Gallery
            </Link>
          </div>

          <div className="flex flex-wrap items-center gap-2 mb-8" role="tablist" aria-label="Gallery category filter">
            {galleryCategories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setGalleryFilter(cat)}
                className={`px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  galleryFilter === cat
                    ? 'bg-[#183F35] text-white'
                    : 'bg-[#F6F4EC] text-[#252A29] hover:bg-[#ECE8DA]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredGallery.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setLightboxImage(item)}
                className="group text-left border border-[#252A29]/12 bg-[#F6F4EC]/40 overflow-hidden cursor-pointer focus-visible:outline-2"
              >
                <div className="aspect-[4/3] overflow-hidden">
                  <SafeImage
                    src={item.image_url}
                    alt={item.alt_text}
                    className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-200"
                  />
                </div>
                <div className="p-4">
                  <p className="text-xs text-[#525957]">{item.category_name}</p>
                  <p className="mt-1 font-serif text-base font-medium text-[#192B43]">
                    {item.title}
                  </p>
                </div>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Section 12: Admissions CTA */}
      <section className="py-16 lg:py-24 bg-[#192B43] text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-3xl">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#D4AD60] mb-3">
              Admissions
            </p>
            <h2 className="font-serif text-3xl sm:text-4xl lg:text-5xl font-semibold text-white leading-tight">
              {settings.home_content.admissionsCtaHeading}
            </h2>
            <p className="mt-4 text-base sm:text-lg text-[#F6F4EC]/85 leading-relaxed max-w-2xl">
              {settings.home_content.admissionsCtaDescription}
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-4">
              <Link
                to="/admissions"
                className="inline-flex items-center gap-2 px-6 py-3.5 text-xs font-semibold uppercase tracking-wider bg-[#D4AD60] text-[#112D26] hover:bg-[#c59d4f] transition-colors"
              >
                <span>Enquire Now</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
              <Link
                to="/contact"
                className="inline-flex items-center gap-2 px-6 py-3.5 text-xs font-semibold uppercase tracking-wider border border-white/40 text-white hover:bg-white/10 transition-colors"
              >
                <Phone className="w-4 h-4" aria-hidden="true" />
                <span>Contact School</span>
              </Link>
            </div>
            <div className="mt-8 pt-6 border-t border-white/15 flex flex-wrap gap-6 text-xs text-[#F6F4EC]/75">
              <span className="inline-flex items-center gap-2">
                <MapPin className="w-4 h-4 text-[#D4AD60]" aria-hidden="true" />
                {settings.address_line}, {settings.city} – {settings.postal_code}
              </span>
              <span className="inline-flex items-center gap-2 font-mono tabular-nums">
                <Calendar className="w-4 h-4 text-[#D4AD60]" aria-hidden="true" />
                Office Hours: {settings.office_hours}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Gallery Lightbox Modal */}
      {lightboxImage && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={lightboxImage.title}
          className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4"
          onClick={() => setLightboxImage(null)}
        >
          <div
            className="bg-white max-w-4xl w-full overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#252A29]/12">
              <div>
                <p className="text-xs text-[#525957]">{lightboxImage.category_name}</p>
                <h3 className="font-serif text-lg font-semibold text-[#192B43]">
                  {lightboxImage.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setLightboxImage(null)}
                aria-label="Close lightbox"
                className="w-10 h-10 inline-flex items-center justify-center text-[#252A29] hover:bg-[#F6F4EC] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="aspect-[16/10] bg-black">
              <SafeImage
                src={lightboxImage.image_url}
                alt={lightboxImage.alt_text}
                className="w-full h-full object-contain"
              />
            </div>
            <p className="px-5 py-3.5 text-sm text-[#525957] bg-[#F6F4EC]">
              {lightboxImage.caption}
            </p>
          </div>
        </div>
      )}
    </>
  );
};
