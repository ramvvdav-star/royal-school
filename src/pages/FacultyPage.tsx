import React from 'react';
import { Link } from 'react-router-dom';
import { GraduationCap } from 'lucide-react';
import { PageHeader } from '../components/PageHeader';
import { ScrollReveal, StaggerGrid, StaggerItem } from '../components/MotionPrimitives';
import { SafeImage } from '../components/SafeImage';
import { SeoHead } from '../components/SeoHead';
import { useSchoolData } from '../context/SchoolDataContext';

export const FacultyPage: React.FC = () => {
  const { data } = useSchoolData();
  const { settings, principal, faculty } = data;
  const publishedFaculty = faculty.filter((f) => f.status === 'published');

  return (
    <>
      <SeoHead
        title={`Our Faculty | ${settings.school_name}`}
        description={`Academic leadership and faculty profiles at ${settings.school_name}, Kotla Vihar Phase II, New Delhi.`}
      />

      <PageHeader
        kicker="Academic Leadership & Educators"
        title="Our Faculty"
        subtitle="Educators committed to disciplined scholarship, individual mentorship, and holistic student growth."
        breadcrumbs={[{ label: 'About', to: '/about' }, { label: 'Our Faculty' }]}
      />

      <section className="py-16 lg:py-20 bg-[#F7F6F1]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
          {/* Verified CBSE Principal Card */}
          <ScrollReveal>
            <div className="bg-white border border-[#0F294A]/12 rounded-2xl p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
              <div className="space-y-2 max-w-2xl">
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#B68F43]">
                  School Leadership · CBSE Record Reference
                </p>
                <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#0F294A]">
                  {principal.principal_name}
                </h2>
                <p className="text-sm font-medium text-[#525B66]">{principal.designation}</p>
                <p className="text-xs text-[#525B66] leading-relaxed">{principal.record_note}</p>
              </div>
              <Link
                to="/principal-message"
                className="inline-flex items-center justify-center px-5 py-3 rounded-lg text-xs font-semibold uppercase tracking-wider bg-[#0F294A] text-white hover:bg-[#1B4170] transition-colors whitespace-nowrap shrink-0"
              >
                Read Principal&apos;s Message
              </Link>
            </div>
          </ScrollReveal>

          {/* Faculty Directory */}
          <div>
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
              <div>
                <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#0F294A]">
                  Teaching Faculty Directory
                </h2>
                <p className="mt-1 text-sm text-[#525B66]">
                  Profiles below marked as sample placeholders can be updated or replaced by school
                  administration in the Admin Portal.
                </p>
              </div>
              <Link
                to="/login"
                className="text-xs font-semibold text-[#0F294A] underline underline-offset-4 whitespace-nowrap shrink-0"
              >
                Manage Faculty in Admin Portal
              </Link>
            </div>

            <StaggerGrid className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {publishedFaculty.map((member) => (
                <StaggerItem key={member.id}>
                  <article className="bg-white border border-[#0F294A]/12 rounded-2xl overflow-hidden h-full flex flex-col hover:shadow-md transition-shadow">
                    <div className="h-44 bg-gradient-to-br from-[#0F294A] to-[#1B4170] flex items-center justify-center relative">
                      {member.photo_url ? (
                        <SafeImage
                          src={member.photo_url}
                          alt={member.name}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="text-center text-white px-6">
                          <div className="w-14 h-14 mx-auto rounded-full bg-white/10 border border-[#D4AD60]/50 flex items-center justify-center mb-2">
                            <GraduationCap className="w-7 h-7 text-[#D4AD60]" aria-hidden="true" />
                          </div>
                          <p className="text-xs uppercase tracking-widest text-[#D4AD60]">
                            {member.department}
                          </p>
                        </div>
                      )}
                    </div>

                    <div className="p-6 flex-1 flex flex-col justify-between space-y-4">
                      <div>
                        <div className="text-xs text-[#525B66] flex items-center gap-2 mb-1.5">
                          <span>{member.department}</span>
                          {member.is_sample && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="text-[#B68F43] font-medium">Sample Profile</span>
                            </>
                          )}
                        </div>
                        <h3 className="font-serif text-xl font-semibold text-[#0F294A]">
                          {member.name}
                        </h3>
                        <p className="text-sm font-medium text-[#1B4170]">{member.designation}</p>
                        <p className="mt-1 text-xs font-mono text-[#525B66]">
                          {member.qualification}
                        </p>
                        <p className="mt-3 text-sm text-[#525B66] leading-relaxed">{member.bio}</p>
                      </div>
                    </div>
                  </article>
                </StaggerItem>
              ))}
            </StaggerGrid>
          </div>
        </div>
      </section>
    </>
  );
};
