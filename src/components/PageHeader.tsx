import React from 'react';
import { Link } from 'react-router-dom';

interface PageHeaderProps {
  kicker: string;
  title: string;
  subtitle?: string;
  breadcrumbs?: Array<{ label: string; to?: string }>;
}

export const PageHeader: React.FC<PageHeaderProps> = ({
  kicker,
  title,
  subtitle,
  breadcrumbs,
}) => {
  return (
    <section className="bg-[#183F35] text-[#F6F4EC] border-b border-[#D4AD60]/30">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-20">
        {breadcrumbs && breadcrumbs.length > 0 && (
          <nav aria-label="Breadcrumb" className="mb-5 text-xs text-[#F6F4EC]/70 flex items-center gap-2">
            <Link to="/" className="hover:text-white transition-colors">
              Home
            </Link>
            {breadcrumbs.map((crumb) => (
              <React.Fragment key={crumb.label}>
                <span aria-hidden="true">/</span>
                {crumb.to ? (
                  <Link to={crumb.to} className="hover:text-white transition-colors">
                    {crumb.label}
                  </Link>
                ) : (
                  <span className="text-[#D4AD60]">{crumb.label}</span>
                )}
              </React.Fragment>
            ))}
          </nav>
        )}

        <p className="text-xs font-sans font-semibold uppercase tracking-[0.18em] text-[#D4AD60] mb-3">
          {kicker}
        </p>
        <h1 className="font-serif text-3xl sm:text-4xl lg:text-5xl font-semibold tracking-tight text-white max-w-3xl">
          {title}
        </h1>
        {subtitle && (
          <p className="mt-4 text-base sm:text-lg text-[#F6F4EC]/85 max-w-2xl leading-relaxed">
            {subtitle}
          </p>
        )}
      </div>
    </section>
  );
};
