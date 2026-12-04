import React from 'react';
import { FileText, ExternalLink } from 'lucide-react';
import { PageHeader } from '../components/PageHeader';
import { SeoHead } from '../components/SeoHead';
import { useSchoolData } from '../context/SchoolDataContext';
import type { DisclosureDocument } from '../types/school';

const SECTION_TITLES: Record<'A' | 'B' | 'C' | 'D', { heading: string; description: string }> = {
  A: {
    heading: 'A. General Information',
    description:
      'Official institutional identification, affiliation records, and management details as recorded with CBSE and the Delhi Directorate of Education.',
  },
  B: {
    heading: 'B. Documents and Information',
    description:
      'Statutory registration, recognition, and campus safety certificates uploaded by school administration in PDF format.',
  },
  C: {
    heading: 'C. Results and Academics',
    description:
      'Official academic calendar, board examination summaries, staff qualifications, and student strength records supplied strictly from verified school data.',
  },
  D: {
    heading: 'D. School Infrastructure',
    description:
      'Verified campus area, classroom dimensions, laboratory counts, and library infrastructure records.',
  },
};

export const MandatoryDisclosuresPage: React.FC = () => {
  const { data } = useSchoolData();
  const { disclosures, settings } = data;

  const published = disclosures.filter((d) => d.status === 'published');
  const grouped: Record<'A' | 'B' | 'C' | 'D', DisclosureDocument[]> = {
    A: published.filter((d) => d.section === 'A'),
    B: published.filter((d) => d.section === 'B'),
    C: published.filter((d) => d.section === 'C'),
    D: published.filter((d) => d.section === 'D'),
  };

  return (
    <>
      <SeoHead
        title={`Mandatory Public Disclosure | ${settings.school_name}`}
        description={`CBSE Mandatory Public Disclosure Appendix IX portal for ${settings.school_name} (Affiliation No. ${settings.affiliation_number}, DOE ID ${settings.doe_school_id}).`}
      />

      <PageHeader
        kicker="CBSE Compliance Portal"
        title="Mandatory Public Disclosure"
        subtitle={`Central Board of Secondary Education (CBSE Affiliation No. ${settings.affiliation_number} · Delhi DOE School ID ${settings.doe_school_id}). Documents pending upload are clearly marked and editable via the Admin Dashboard.`}
        breadcrumbs={[{ label: 'Mandatory Public Disclosure' }]}
      />

      <section className="py-16 lg:py-20 bg-[#F6F4EC]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
          {(['A', 'B', 'C', 'D'] as const).map((sec) => {
            const meta = SECTION_TITLES[sec];
            const rows = grouped[sec];
            return (
              <div key={sec} className="bg-white border border-[#252A29]/12 overflow-hidden">
                <div className="p-6 sm:p-8 border-b border-[#252A29]/12 bg-[#F6F4EC]/50">
                  <h2 className="font-serif text-2xl font-semibold text-[#192B43]">
                    {meta.heading}
                  </h2>
                  <p className="mt-1.5 text-sm text-[#525957] max-w-3xl">{meta.description}</p>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-[#252A29]/12 text-xs uppercase tracking-wider text-[#525957] bg-[#F6F4EC]/30">
                        <th className="py-3.5 px-6 font-semibold w-28">Code</th>
                        <th className="py-3.5 px-6 font-semibold">Information / Document</th>
                        <th className="py-3.5 px-6 font-semibold">Details / Status</th>
                        <th className="py-3.5 px-6 font-semibold text-right w-44">Document</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#252A29]/10 text-sm">
                      {rows.map((row) => (
                        <tr key={row.id} className="hover:bg-[#F6F4EC]/40">
                          <td className="py-4 px-6 font-mono tabular-nums text-xs text-[#525957]">
                            {row.document_code}
                          </td>
                          <td className="py-4 px-6 font-medium text-[#192B43]">{row.title}</td>
                          <td className="py-4 px-6 text-[#525957]">
                            <p>{row.summary_value}</p>
                            <p className="text-xs mt-1 text-[#183F35]">
                              {row.verification_status}
                            </p>
                          </td>
                          <td className="py-4 px-6 text-right">
                            {row.pdf_url ? (
                              <a
                                href={row.pdf_url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#183F35] text-white text-xs font-semibold hover:bg-[#112D26]"
                              >
                                <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>View PDF</span>
                                <ExternalLink className="w-3 h-3" aria-hidden="true" />
                              </a>
                            ) : (
                              <span className="text-xs text-[#525957]">
                                {sec === 'A' ? 'Record Verified' : 'Awaiting Upload'}
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </>
  );
};
