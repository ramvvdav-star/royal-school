import React from 'react';
import { Link } from 'react-router-dom';
import { useSchoolData } from '../context/SchoolDataContext';
import { SchoolCrest } from './SchoolCrest';
import { sanitizeUrl } from '../services/repository';

export const Footer: React.FC = () => {
  const { data } = useSchoolData();
  const { settings } = data;
  const currentYear = new Date().getFullYear();

  const socialEntries = [
    { label: 'Facebook', url: sanitizeUrl(settings.social_links.facebook) },
    { label: 'Instagram', url: sanitizeUrl(settings.social_links.instagram) },
    { label: 'YouTube', url: sanitizeUrl(settings.social_links.youtube) },
    { label: 'LinkedIn', url: sanitizeUrl(settings.social_links.linkedin) },
  ].filter((item) => Boolean(item.url));

  return (
    <footer className="bg-[#112D26] text-[#F6F4EC] border-t border-[#D4AD60]/25">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-10 lg:gap-8">
          {/* Institutional Identity Column */}
          <div className="lg:col-span-4 space-y-4">
            <div className="flex items-center gap-3.5">
              {settings.logo_url ? (
                <img
                  src={settings.logo_url}
                  alt={settings.school_name}
                  className="w-10 h-10 object-contain bg-white/10 p-1"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <SchoolCrest className="w-10 h-10 shrink-0" />
              )}
              <div>
                <p className="font-serif text-xl font-semibold text-white tracking-tight">
                  {settings.school_name}
                </p>
                <p className="text-xs text-[#D4AD60] tracking-wide">
                  Established {settings.opening_date}
                </p>
              </div>
            </div>

            <p className="text-sm text-[#F6F4EC]/80 leading-relaxed max-w-sm">
              {settings.address_line}, {settings.city}, {settings.state} – {settings.postal_code}, India.
            </p>

            <dl className="space-y-1.5 text-xs font-mono tabular-nums text-[#F6F4EC]/80 pt-2 border-t border-white/10">
              <div className="flex gap-2">
                <dt className="text-[#D4AD60]">CBSE Affiliation:</dt>
                <dd>{settings.affiliation_number}</dd>
              </div>
              <div className="flex gap-2">
                <dt className="text-[#D4AD60]">DOE School ID:</dt>
                <dd>{settings.doe_school_id}</dd>
              </div>
              <div className="flex gap-2">
                <dt className="text-[#D4AD60]">Managing Society:</dt>
                <dd className="font-sans">{settings.managing_society}</dd>
              </div>
            </dl>
          </div>

          {/* Quick Links */}
          <div className="lg:col-span-2">
            <h3 className="text-xs font-sans font-semibold uppercase tracking-widest text-[#D4AD60] mb-4">
              Institution
            </h3>
            <ul className="space-y-2.5 text-sm text-[#F6F4EC]/80">
              <li><Link to="/about" className="hover:text-white transition-colors">About Us</Link></li>
              <li><Link to="/vision-mission" className="hover:text-white transition-colors">Vision & Mission</Link></li>
              <li><Link to="/principal-message" className="hover:text-white transition-colors">Principal&apos;s Message</Link></li>
              <li><Link to="/facilities" className="hover:text-white transition-colors">Facilities</Link></li>
              <li><Link to="/beyond-academics" className="hover:text-white transition-colors">Beyond Academics</Link></li>
              <li><Link to="/activities" className="hover:text-white transition-colors">Activities & Events</Link></li>
              <li><Link to="/gallery" className="hover:text-white transition-colors">Gallery</Link></li>
            </ul>
          </div>

          {/* Academic Stages */}
          <div className="lg:col-span-3">
            <h3 className="text-xs font-sans font-semibold uppercase tracking-widest text-[#D4AD60] mb-4">
              Academics & Disclosures
            </h3>
            <ul className="space-y-2.5 text-sm text-[#F6F4EC]/80">
              <li><Link to="/academics" className="hover:text-white transition-colors">Academic Overview</Link></li>
              <li><Link to="/academics/pre-primary" className="hover:text-white transition-colors">Pre-Primary Education</Link></li>
              <li><Link to="/academics/primary" className="hover:text-white transition-colors">Primary Education</Link></li>
              <li><Link to="/academics/middle-school" className="hover:text-white transition-colors">Middle School</Link></li>
              <li><Link to="/academics/secondary" className="hover:text-white transition-colors">Secondary Education</Link></li>
              <li><Link to="/academics/senior-secondary" className="hover:text-white transition-colors">Senior Secondary Education</Link></li>
              <li><Link to="/mandatory-public-disclosures" className="hover:text-white transition-colors">Mandatory Public Disclosures</Link></li>
            </ul>
          </div>

          {/* Admissions & Contact */}
          <div className="lg:col-span-3 space-y-4">
            <h3 className="text-xs font-sans font-semibold uppercase tracking-widest text-[#D4AD60] mb-4">
              Admissions & Contact
            </h3>
            <ul className="space-y-2.5 text-sm text-[#F6F4EC]/80">
              <li><Link to="/admissions" className="hover:text-white transition-colors">Admissions Process & Enquiry</Link></li>
              <li><Link to="/announcements" className="hover:text-white transition-colors">News & Announcements</Link></li>
              <li><Link to="/contact" className="hover:text-white transition-colors">Contact & Directions</Link></li>
              <li>
                <a href={`tel:${settings.phone}`} className="hover:text-white transition-colors font-mono tabular-nums">
                  Tel: +91 {settings.phone}
                </a>
              </li>
              <li>
                <a href={`mailto:${settings.email}`} className="hover:text-white transition-colors">
                  {settings.email}
                </a>
              </li>
            </ul>

            {socialEntries.length > 0 && (
              <div className="pt-2">
                <p className="text-xs uppercase tracking-widest text-[#D4AD60] mb-2">Follow</p>
                <div className="flex flex-wrap gap-4 text-sm">
                  {socialEntries.map((item) => (
                    <a
                      key={item.label}
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[#F6F4EC]/80 hover:text-white underline underline-offset-4"
                    >
                      {item.label}
                    </a>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Bottom Legal Bar */}
        <div className="mt-14 pt-6 border-t border-white/15 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-[#F6F4EC]/70">
          <p>
            © {currentYear} {settings.school_name}. Managed by {settings.managing_society}.
          </p>
          <div className="flex flex-wrap items-center gap-6">
            <Link to="/privacy-policy" className="hover:text-white transition-colors">
              Privacy Policy
            </Link>
            <Link to="/terms-and-conditions" className="hover:text-white transition-colors">
              Terms & Conditions
            </Link>
            <Link to="/admin" className="hover:text-white transition-colors">
              Administration Portal
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
};
