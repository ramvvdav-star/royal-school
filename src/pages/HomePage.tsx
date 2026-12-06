import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Award,
  Calendar,
  FileText,
  GraduationCap,
  MapPin,
  Phone,
  Quote,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AnimatedCounter,
  ParallaxHeroMedia,
  ScrollReveal,
  StaggerGrid,
  StaggerItem,
} from '../components/MotionPrimitives';
import { SafeImage } from '../components/SafeImage';
import { SchoolCrest } from '../components/SchoolCrest';
import { SeoHead } from '../components/SeoHead';
import { CAMPUS_IMAGES } from '../data/verifiedDefaults';
import { useSchoolData } from '../context/SchoolDataContext';
import type { GalleryImage } from '../types/school';

export const HomePage: React.FC = () => {
  const { data } = useSchoolData();
  const {
    settings,
    principal,
    programmes,
    facilities,
    announcements,
    events,
    galleryImages,
    testimonials,
    achievements,
  } = data;

  const [galleryFilter, setGalleryFilter] = useState<string>('All');
  const [lightboxImage, setLightboxImage] = useState<GalleryImage | null>(null);

  const publishedAnnouncements = announcements
    .filter((a) => a.status === 'published')
    .slice(0, 4);

  const publishedEvents = events.filter((e) => e.status === 'published').slice(0, 3);
  const publishedAchievements = achievements.filter((a) => a.status === 'published').slice(0, 3);
  const publishedTestimonials = testimonials.filter((t) => t.status === 'published').slice(0, 3);

  const publishedGallery = galleryImages.filter(
    (g) => g.status === 'published' && g.consent_verified
  );
  const galleryCategories = [
    'All',
    ...Array.from(new Set(publishedGallery.map((g) => g.category_name))),
  ];
  const filteredGallery =
    galleryFilter === 'All'
      ? publishedGallery.slice(0, 6)
      : publishedGallery.filter((g) => g.category_name === galleryFilter).slice(0, 6);

  const displayedFacilities = facilities.filter((f) => f.status === 'published').slice(0, 4);
  const yearsServing = Math.max(1, new Date().getFullYear() - settings.established_year);

  return (
    <>
      <SeoHead title={settings.seo_title} description={settings.seo_description} />

      {/* Section 1: Animated Royal Blue Hero with Parallax Campus Visual */}
      <section className="relative bg-[#091B33] text-white overflow-hidden">
        <div className="relative h-[560px] sm:h-[630px] lg:h-[690px]">
          <ParallaxHeroMedia className="w-full h-full">
            <SafeImage
              src={CAMPUS_IMAGES.courtyard}
              alt="Royal International School campus courtyard and academic facade"
              priority
              className="w-full h-full object-cover object-center scale-105"
              fallbackTitle={settings.school_name}
              fallbackSubtitle="Kotla Vihar Phase II, New Delhi"
            />
          </ParallaxHeroMedia>

          <div
            className="absolute inset-0 bg-gradient-to-r from-[#091B33]/94 via-[#0F294A]/78 to-[#0F294A]/35"
            aria-hidden="true"
          />
          <div
            className="absolute inset-0 bg-gradient-to-t from-[#091B33]/85 via-transparent to-transparent"
            aria-hidden="true"
          />

          <div className="absolute inset-0 flex items-center">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full">
              <motion.div
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
                className="max-w-2xl space-y-6"
              >
                <p className="text-xs font-sans font-semibold uppercase tracking-[0.2em] text-[#D4AD60]">
                  Kotla Vihar Phase II, New Delhi · Est. {settings.established_year}
                </p>
                <h1 className="font-serif text-4xl sm:text-5xl lg:text-[3.5rem] font-semibold leading-[1.08] tracking-tight text-white">
                  {settings.home_content.heroHeading}
                </h1>
                <p className="text-base sm:text-lg text-[#F7F6F1]/90 leading-relaxed max-w-xl">
                  {settings.home_content.heroSubheading}
                </p>

                <div className="flex flex-wrap items-center gap-4 pt-2">
                  <Link
                    to="/admissions"
                    className="inline-flex items-center gap-2 px-6 py-3.5 rounded-lg text-xs font-semibold uppercase tracking-wider bg-[#D4AD60] text-[#091B33] hover:bg-[#e1bd74] transition-colors whitespace-nowrap shadow-md"
                  >
                    <span>Apply for Admission</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </Link>
                  <Link
                    to="/about"
                    className="inline-flex items-center gap-2 px-6 py-3.5 rounded-lg text-xs font-semibold uppercase tracking-wider border border-[#F7F6F1]/45 text-[#F7F6F1] hover:bg-white/10 transition-colors whitespace-nowrap"
                  >
                    <span>Explore Our School</span>
                  </Link>
                </div>
              </motion.div>
            </div>
          </div>
        </div>

        {/* Verified Institutional Trust & Animated Counter Strip */}
        <div className="bg-[#0F294A] border-t border-[#D4AD60]/25">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 grid grid-cols-2 lg:grid-cols-4 gap-6 text-xs">
            <div className="flex flex-col">
              <span className="text-[#D4AD60] uppercase tracking-widest">Established</span>
              <span className="mt-1 text-lg sm:text-xl font-semibold text-white">
                <AnimatedCounter value={settings.established_year} />{' '}
                <span className="text-xs font-sans font-normal text-[#F7F6F1]/75">
                  ({yearsServing}+ years)
                </span>
              </span>
            </div>
            <div className="flex flex-col">
              <span className="text-[#D4AD60] uppercase tracking-widest">CBSE Affiliation</span>
              <span className="mt-1 text-lg sm:text-xl font-mono tabular-nums font-semibold text-white">
                {settings.affiliation_number}
              </span>
            </div>
            <div className="flex flex-col">
              <span className="text-[#D4AD60] uppercase tracking-widest">Delhi DOE School ID</span>
              <span className="mt-1 text-lg sm:text-xl font-mono tabular-nums font-semibold text-white">
                {settings.doe_school_id}
              </span>
            </div>
            <div className="flex flex-col">
              <span className="text-[#D4AD60] uppercase tracking-widest">Academic Stages</span>
              <span className="mt-1 text-lg sm:text-xl font-semibold text-white">
                <AnimatedCounter value={programmes.length} />{' '}
                <span className="text-xs font-sans font-normal text-[#F7F6F1]/75">
                  CBSE Stages
                </span>
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Section 2: Introduction */}
      <section className="py-16 lg:py-24 bg-[#F7F6F1]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <ScrollReveal className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
            <div className="lg:col-span-5">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#B68F43] mb-3">
                Institutional Overview
              </p>
              <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-[#0F294A] leading-tight">
                {settings.home_content.introHeading}
              </h2>
              <p className="mt-4 font-serif italic text-lg text-[#1B4170]">
                &ldquo;{settings.alt_headline}&rdquo;
              </p>
              <div className="mt-8 pt-6 border-t border-[#0F294A]/15 space-y-2 text-sm text-[#525B66]">
                <p>
                  <strong className="font-semibold text-[#1E242B]">Managing Society:</strong>{' '}
                  {settings.managing_society}
                </p>
                <p>
                  <strong className="font-semibold text-[#1E242B]">Affiliated Board:</strong>{' '}
                  {settings.board}
                </p>
                <p>
                  <strong className="font-semibold text-[#1E242B]">First Opening Date:</strong>{' '}
                  {settings.opening_date}
                </p>
              </div>
            </div>

            <div className="lg:col-span-7 space-y-6">
              {settings.home_content.introParagraphs.map((para, idx) => (
                <p
                  key={idx}
                  className={`text-base sm:text-lg text-[#1E242B]/90 leading-relaxed max-w-prose ${
                    idx === 0
                      ? 'first-letter:text-5xl first-letter:font-serif first-letter:font-semibold first-letter:text-[#0F294A] first-letter:float-left first-letter:mr-3 first-letter:leading-none'
                      : ''
                  }`}
                >
                  {para}
                </p>
              ))}
              <p className="text-base text-[#525B66] leading-relaxed max-w-prose">
                {settings.supporting_message}
              </p>
              <div className="pt-2 flex flex-wrap gap-6 text-sm font-semibold">
                <Link
                  to="/about"
                  className="text-[#0F294A] hover:text-[#1B4170] underline underline-offset-4 inline-flex items-center gap-1.5"
                >
                  <span>Read Institutional Profile</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </Link>
                <Link
                  to="/vision-mission"
                  className="text-[#1B4170] hover:text-[#0F294A] underline underline-offset-4"
                >
                  Vision &amp; Mission
                </Link>
                <Link
                  to="/mandatory-public-disclosures"
                  className="text-[#1B4170] hover:text-[#0F294A] underline underline-offset-4"
                >
                  CBSE Public Disclosures
                </Link>
              </div>
            </div>
          </ScrollReveal>
        </div>
      </section>

      {/* Section 3: Academic Philosophy */}
      <section className="py-16 lg:py-24 bg-white border-y border-[#0F294A]/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <ScrollReveal className="max-w-2xl mb-12">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#B68F43] mb-3">
              Academic Philosophy
            </p>
            <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-[#0F294A]">
              {settings.home_content.philosophyHeading}
            </h2>
          </ScrollReveal>

          <StaggerGrid className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-10">
            {settings.home_content.philosophyPillars.map((pillar) => (
              <StaggerItem
                key={pillar.number}
                className="pt-5 border-t border-[#0F294A]/15"
              >
                <span className="font-mono text-xs text-[#B68F43] font-semibold">
                  {pillar.number}.
                </span>
                <h3 className="mt-2 font-serif text-xl font-semibold text-[#0F294A]">
                  {pillar.title}
                </h3>
                <p className="mt-2 text-sm text-[#525B66] leading-relaxed">
                  {pillar.description}
                </p>
              </StaggerItem>
            ))}
          </StaggerGrid>
        </div>
      </section>

      {/* Section 4: Academic Programmes */}
      <section className="py-16 lg:py-24 bg-[#F7F6F1]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <ScrollReveal className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#B68F43] mb-3">
                Curriculum &amp; Stages
              </p>
              <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-[#0F294A]">
                Academic Programmes
              </h2>
              <p className="mt-3 text-sm sm:text-base text-[#525B66]">
                Stages follow the CBSE curriculum framework and remain editable by school management.
              </p>
            </div>
            <Link
              to="/academics"
              className="text-sm font-semibold text-[#0F294A] hover:text-[#1B4170] underline underline-offset-4 whitespace-nowrap shrink-0"
            >
              View All Academic Stages
            </Link>
          </ScrollReveal>

          <StaggerGrid className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {programmes
              .filter((p) => p.status === 'published')
              .map((prog) => (
                <StaggerItem key={prog.id}>
                  <article className="bg-white border border-[#0F294A]/12 rounded-2xl h-full flex flex-col justify-between p-6 hover:border-[#D4AD60] hover:shadow-md transition-all">
                    <div>
                      <div className="text-xs text-[#525B66] flex flex-wrap items-center gap-2 mb-3">
                        <span>{prog.age_range}</span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {prog.is_confirmed ? 'Confirmed Offering' : 'Configurable Stage'}
                        </span>
                      </div>
                      <h3 className="font-serif text-2xl font-semibold text-[#0F294A]">
                        {prog.stage_name}
                      </h3>
                      <p className="mt-1 text-xs font-mono text-[#1B4170]">{prog.class_range}</p>
                      <p className="mt-4 text-sm text-[#525B66] leading-relaxed">{prog.summary}</p>
                      <ul className="mt-4 space-y-1.5 text-xs text-[#1E242B]/85 border-t border-[#0F294A]/10 pt-4">
                        {prog.learning_objectives.slice(0, 2).map((obj, idx) => (
                          <li key={idx}>• {obj}</li>
                        ))}
                      </ul>
                    </div>

                    <div className="mt-6 pt-4 border-t border-[#0F294A]/10">
                      <Link
                        to={`/academics/${prog.slug}`}
                        className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0F294A] hover:text-[#1B4170]"
                      >
                        <span>Read Stage Details</span>
                        <ArrowRight className="w-4 h-4" aria-hidden="true" />
                      </Link>
                    </div>
                  </article>
                </StaggerItem>
              ))}
          </StaggerGrid>
        </div>
      </section>

      {/* Section 5: Why Choose Royal International School */}
      <section className="py-16 lg:py-24 bg-[#0F294A] text-[#F7F6F1]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <ScrollReveal className="max-w-2xl mb-12">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#D4AD60] mb-3">
              Why Royal International School
            </p>
            <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-white">
              {settings.home_content.whyChooseHeading}
            </h2>
          </ScrollReveal>

          <StaggerGrid className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {settings.home_content.whyChoosePillars.map((pillar, idx) => (
              <StaggerItem
                key={pillar.title}
                className="rounded-2xl border border-white/15 bg-white/[0.04] p-6 hover:bg-white/[0.07] transition-colors"
              >
                <p className="font-mono text-xs text-[#D4AD60] mb-2">0{idx + 1}</p>
                <h3 className="font-serif text-xl font-semibold text-white">{pillar.title}</h3>
                <p className="mt-2.5 text-sm text-[#F7F6F1]/80 leading-relaxed">
                  {pillar.description}
                </p>
              </StaggerItem>
            ))}
          </StaggerGrid>
        </div>
      </section>

      {/* Section 6: Campus & Facilities */}
      <section className="py-16 lg:py-24 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <ScrollReveal className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#B68F43] mb-3">
                Campus Infrastructure
              </p>
              <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-[#0F294A]">
                Campus &amp; Facilities
              </h2>
              <p className="mt-3 text-sm sm:text-base text-[#525B66]">
                Dedicated learning environments managed by school leadership.
              </p>
            </div>
            <Link
              to="/facilities"
              className="text-sm font-semibold text-[#0F294A] hover:text-[#1B4170] underline underline-offset-4 whitespace-nowrap shrink-0"
            >
              Explore All Facilities
            </Link>
          </ScrollReveal>

          <StaggerGrid className="grid grid-cols-1 md:grid-cols-2 gap-8">
            {displayedFacilities.map((fac) => (
              <StaggerItem key={fac.id}>
                <article className="group rounded-2xl border border-[#0F294A]/12 bg-[#F7F6F1]/50 overflow-hidden flex flex-col h-full hover:shadow-md transition-shadow">
                  <div className="aspect-[16/10] w-full overflow-hidden">
                    <SafeImage
                      src={fac.image_url}
                      alt={fac.name}
                      className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                      fallbackTitle={fac.name}
                      fallbackSubtitle={fac.category}
                    />
                  </div>
                  <div className="p-6 flex-1 flex flex-col justify-between">
                    <div>
                      <div className="text-xs text-[#525B66] flex items-center gap-2 mb-2">
                        <span>{fac.category}</span>
                        <span aria-hidden="true">·</span>
                        <span>{fac.is_confirmed ? 'Confirmed Facility' : 'Configurable Template'}</span>
                      </div>
                      <h3 className="font-serif text-2xl font-semibold text-[#0F294A]">
                        {fac.name}
                      </h3>
                      <p className="mt-2 text-sm text-[#525B66] leading-relaxed">
                        {fac.description}
                      </p>
                    </div>
                  </div>
                </article>
              </StaggerItem>
            ))}
          </StaggerGrid>
        </div>
      </section>

      {/* Section 7: Principal's Welcome Message */}
      <section className="py-16 lg:py-24 bg-[#ECE9DF]/55 border-y border-[#0F294A]/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <ScrollReveal className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch rounded-2xl border border-[#0F294A]/12 bg-white p-6 sm:p-10 shadow-sm">
            <div className="lg:col-span-4 flex flex-col">
              <div className="aspect-[3/4] w-full overflow-hidden rounded-xl border border-[#0F294A]/15 bg-[#0F294A]">
                {principal.portrait_url ? (
                  <SafeImage
                    src={principal.portrait_url}
                    alt={`${principal.principal_name}, ${principal.designation}`}
                    fallbackTitle={principal.principal_name}
                    fallbackSubtitle={principal.designation}
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center text-[#F7F6F1] bg-gradient-to-b from-[#0F294A] to-[#091B33]">
                    <SchoolCrest className="w-16 h-16 mb-4" />
                    <p className="font-serif text-xl font-medium text-white">
                      {principal.principal_name}
                    </p>
                    <p className="mt-1 text-xs text-[#D4AD60] uppercase tracking-wider">
                      {principal.designation}
                    </p>
                    <p className="mt-4 text-xs text-[#F7F6F1]/75 max-w-[220px]">
                      Official portrait space — upload via Admin Portal once provided by school
                      management.
                    </p>
                  </div>
                )}
              </div>
            </div>

            <div className="lg:col-span-8 flex flex-col justify-between space-y-6">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#B68F43] mb-2">
                  Leadership Perspective
                </p>
                <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-[#0F294A]">
                  {principal.welcome_heading}
                </h2>
                <p className="mt-2 text-xs text-[#525B66]">{principal.record_note}</p>

                <div className="mt-6 pt-6 border-t border-[#0F294A]/12 space-y-4">
                  <p className="text-base sm:text-lg text-[#1E242B] leading-relaxed max-w-prose">
                    {principal.message_body}
                  </p>
                  <p className="text-sm text-[#525B66] leading-relaxed max-w-prose">
                    {principal.educational_philosophy}
                  </p>
                </div>
              </div>

              <div className="pt-4 border-t border-[#0F294A]/12 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <p className="font-serif text-lg font-semibold text-[#0F294A]">
                    {principal.principal_name}
                  </p>
                  <p className="text-xs text-[#525B66]">{principal.designation}</p>
                </div>
                <Link
                  to="/principal-message"
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0F294A] hover:text-[#1B4170] underline underline-offset-4"
                >
                  <span>Read Full Message</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </Link>
              </div>
            </div>
          </ScrollReveal>
        </div>
      </section>

      {/* Section 8: Achievements & Activities/Events Preview */}
      <section className="py-16 lg:py-24 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-12">
          {/* Achievements Column */}
          <ScrollReveal className="lg:col-span-6 space-y-6">
            <div className="flex items-end justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#B68F43] mb-2">
                  Milestones &amp; Recognition
                </p>
                <h2 className="font-serif text-3xl font-semibold text-[#0F294A]">
                  School Achievements
                </h2>
              </div>
              <Link
                to="/achievements"
                className="text-sm font-semibold text-[#0F294A] underline underline-offset-4 shrink-0"
              >
                View All
              </Link>
            </div>
            <div className="space-y-4">
              {publishedAchievements.map((ach) => (
                <div
                  key={ach.id}
                  className="rounded-xl border border-[#0F294A]/12 bg-[#F7F6F1]/55 p-5 flex items-start gap-4"
                >
                  <Award className="w-5 h-5 text-[#D4AD60] shrink-0 mt-0.5" aria-hidden="true" />
                  <div>
                    <p className="text-xs text-[#525B66]">
                      {ach.category} · <span className="font-mono">{ach.year}</span>
                      {ach.is_sample ? ' · Configurable Placeholder' : ''}
                    </p>
                    <h3 className="font-serif text-lg font-semibold text-[#0F294A] mt-0.5">
                      {ach.title}
                    </h3>
                    <p className="text-sm text-[#525B66] mt-1">{ach.description}</p>
                  </div>
                </div>
              ))}
            </div>
          </ScrollReveal>

          {/* Student Activities & Events Column */}
          <ScrollReveal delay={0.08} className="lg:col-span-6 space-y-6">
            <div className="flex items-end justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#B68F43] mb-2">
                  Campus Calendar
                </p>
                <h2 className="font-serif text-3xl font-semibold text-[#0F294A]">
                  Activities &amp; Events
                </h2>
              </div>
              <Link
                to="/activities"
                className="text-sm font-semibold text-[#0F294A] underline underline-offset-4 shrink-0"
              >
                Explore Events
              </Link>
            </div>
            <div className="space-y-4">
              {publishedEvents.length === 0 ? (
                <p className="text-sm text-[#525B66]">
                  Event listings will appear here once published by school administration.
                </p>
              ) : (
                publishedEvents.map((ev) => (
                  <div
                    key={ev.id}
                    className="rounded-xl border border-[#0F294A]/12 bg-white p-5 flex items-start justify-between gap-4"
                  >
                    <div>
                      <p className="text-xs text-[#525B66]">
                        {ev.category} · <span className="font-mono">{ev.event_date}</span>
                      </p>
                      <h3 className="font-serif text-lg font-semibold text-[#0F294A] mt-0.5">
                        {ev.title}
                      </h3>
                      <p className="text-sm text-[#525B66] mt-1">{ev.summary}</p>
                    </div>
                  </div>
                ))
              )}
            </div>
          </ScrollReveal>
        </div>
      </section>

      {/* Section 9: News & Announcements */}
      <section className="py-16 lg:py-24 bg-[#F7F6F1] border-t border-[#0F294A]/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6 mb-10">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#B68F43] mb-3">
                School Circulars
              </p>
              <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-[#0F294A]">
                News &amp; Announcements
              </h2>
            </div>
            <Link
              to="/announcements"
              className="text-sm font-semibold text-[#0F294A] hover:text-[#1B4170] underline underline-offset-4"
            >
              View All Announcements
            </Link>
          </div>

          <div className="divide-y divide-[#0F294A]/12 rounded-2xl border border-[#0F294A]/12 bg-white overflow-hidden">
            {publishedAnnouncements.length === 0 ? (
              <p className="p-8 text-sm text-[#525B66]">No announcements published at present.</p>
            ) : (
              publishedAnnouncements.map((item) => (
                <article
                  key={item.id}
                  className="p-6 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-[#F7F6F1]/60 transition-colors"
                >
                  <div className="space-y-1.5 max-w-3xl">
                    <div className="text-xs text-[#525B66] flex flex-wrap items-center gap-2 font-mono tabular-nums">
                      <span>{item.published_at}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-sans">{item.category}</span>
                      {item.is_pinned && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-sans font-semibold text-[#0F294A]">
                            Pinned Notice
                          </span>
                        </>
                      )}
                    </div>
                    <h3 className="font-serif text-xl font-semibold text-[#0F294A]">
                      <Link
                        to={`/announcements/${item.id}`}
                        className="hover:underline underline-offset-4"
                      >
                        {item.title}
                      </Link>
                    </h3>
                    <p className="text-sm text-[#525B66]">{item.summary}</p>
                  </div>

                  <div className="flex items-center gap-4 shrink-0">
                    {item.pdf_url && (
                      <a
                        href={item.pdf_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F294A] hover:text-[#1B4170]"
                      >
                        <FileText className="w-4 h-4" aria-hidden="true" />
                        <span>PDF</span>
                      </a>
                    )}
                    <Link
                      to={`/announcements/${item.id}`}
                      className="inline-flex items-center gap-1 text-sm font-semibold text-[#0F294A] hover:text-[#1B4170]"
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

      {/* Section 10: Gallery Preview */}
      <section className="py-16 lg:py-24 bg-white border-t border-[#0F294A]/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-8">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#B68F43] mb-3">
                Visual Archive
              </p>
              <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-[#0F294A]">
                Campus Gallery
              </h2>
            </div>
            <Link
              to="/gallery"
              className="text-sm font-semibold text-[#0F294A] hover:text-[#1B4170] underline underline-offset-4"
            >
              Open Full Gallery
            </Link>
          </div>

          <div
            className="flex flex-wrap items-center gap-2 mb-8"
            role="tablist"
            aria-label="Gallery category filter"
          >
            {galleryCategories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setGalleryFilter(cat)}
                className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  galleryFilter === cat
                    ? 'bg-[#0F294A] text-white'
                    : 'bg-[#F7F6F1] text-[#1E242B] hover:bg-[#ECE9DF]'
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
                className="group text-left rounded-2xl border border-[#0F294A]/12 bg-[#F7F6F1]/40 overflow-hidden cursor-pointer focus-visible:outline-2"
              >
                <div className="aspect-[4/3] overflow-hidden">
                  <SafeImage
                    src={item.image_url}
                    alt={item.alt_text}
                    className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                  />
                </div>
                <div className="p-4">
                  <p className="text-xs text-[#525B66]">{item.category_name}</p>
                  <p className="mt-1 font-serif text-base font-medium text-[#0F294A]">
                    {item.title}
                  </p>
                </div>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Section 11: Community Perspectives (Editable Testimonials) */}
      {publishedTestimonials.length > 0 && (
        <section className="py-16 lg:py-20 bg-[#ECE9DF]/50 border-t border-[#0F294A]/10">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl mb-10">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#B68F43] mb-2">
                Parent &amp; Community Voices
              </p>
              <h2 className="font-serif text-3xl font-semibold text-[#0F294A]">
                Community Perspectives
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {publishedTestimonials.map((t) => (
                <blockquote
                  key={t.id}
                  className="bg-white rounded-2xl border border-[#0F294A]/12 p-6 flex flex-col justify-between space-y-4"
                >
                  <div className="space-y-3">
                    <Quote className="w-5 h-5 text-[#D4AD60]" aria-hidden="true" />
                    <p className="text-sm text-[#1E242B] leading-relaxed">&ldquo;{t.quote}&rdquo;</p>
                  </div>
                  <footer className="pt-3 border-t border-[#0F294A]/10">
                    <p className="font-serif text-base font-semibold text-[#0F294A]">
                      {t.author_name}
                    </p>
                    <p className="text-xs text-[#525B66]">
                      {t.role_label}
                      {t.is_sample ? ' · Sample Placeholder' : ''}
                    </p>
                  </footer>
                </blockquote>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Section 12: Connected 4-Portal ERP Access + Admissions CTA */}
      <section className="py-16 lg:py-24 bg-[#091B33] text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-7">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#D4AD60] mb-3">
              Admissions &amp; Campus Visits
            </p>
            <h2 className="font-serif text-3xl sm:text-4xl lg:text-5xl font-semibold text-white leading-tight">
              {settings.home_content.admissionsCtaHeading}
            </h2>
            <p className="mt-4 text-base sm:text-lg text-[#F7F6F1]/85 leading-relaxed max-w-2xl">
              {settings.home_content.admissionsCtaDescription}
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-4">
              <Link
                to="/admissions"
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-lg text-xs font-semibold uppercase tracking-wider bg-[#D4AD60] text-[#091B33] hover:bg-[#e1bd74] transition-colors"
              >
                <span>Enquire for Admission</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
              <Link
                to="/contact"
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-lg text-xs font-semibold uppercase tracking-wider border border-white/40 text-white hover:bg-white/10 transition-colors"
              >
                <Phone className="w-4 h-4" aria-hidden="true" />
                <span>Contact School</span>
              </Link>
            </div>
            <div className="mt-8 pt-6 border-t border-white/15 flex flex-wrap gap-6 text-xs text-[#F7F6F1]/75">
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

          <div className="lg:col-span-5 bg-white/[0.05] border border-white/15 rounded-2xl p-6 sm:p-8 space-y-5">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#D4AD60]">
              Integrated School Platform
            </p>
            <h3 className="font-serif text-2xl font-semibold text-white">
              Role-Based School Portals
            </h3>
            <p className="text-sm text-[#F7F6F1]/80 leading-relaxed">
              Dedicated portals for Administrators, Teachers, Parents, and Students connected to one
              central school database.
            </p>
            <div className="grid grid-cols-2 gap-3 text-xs">
              {[
                { label: 'Admin Portal', icon: ShieldCheck, role: 'admin' },
                { label: 'Teacher Portal', icon: GraduationCap, role: 'teacher' },
                { label: 'Parent Portal', icon: Users, role: 'parent' },
                { label: 'Student Portal', icon: FileText, role: 'student' },
              ].map((item) => (
                <Link
                  key={item.role}
                  to={`/login?role=${item.role}`}
                  className="flex items-center gap-2.5 p-3 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 transition-colors"
                >
                  <item.icon className="w-4 h-4 text-[#D4AD60] shrink-0" aria-hidden="true" />
                  <span className="font-medium text-white">{item.label}</span>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Animated Gallery Lightbox Modal */}
      <AnimatePresence>
        {lightboxImage && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            role="dialog"
            aria-modal="true"
            aria-label={lightboxImage.title}
            className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4"
            onClick={() => setLightboxImage(null)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              className="bg-white rounded-2xl max-w-4xl w-full overflow-hidden shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#0F294A]/12">
                <div>
                  <p className="text-xs text-[#525B66]">{lightboxImage.category_name}</p>
                  <h3 className="font-serif text-lg font-semibold text-[#0F294A]">
                    {lightboxImage.title}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setLightboxImage(null)}
                  aria-label="Close lightbox"
                  className="w-10 h-10 rounded-lg inline-flex items-center justify-center text-[#1E242B] hover:bg-[#F7F6F1] cursor-pointer"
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
              <p className="px-5 py-3.5 text-sm text-[#525B66] bg-[#F7F6F1]">
                {lightboxImage.caption}
              </p>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};
