import React from 'react';
import { Link } from 'react-router-dom';
import { motion, useReducedMotion } from 'motion/react';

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
  const prefersReduced = useReducedMotion();

  return (
    <section className="relative bg-gradient-to-br from-[#091B33] via-[#0F294A] to-[#1B4170] text-[#F7F6F1] border-b border-[#D4AD60]/30 overflow-hidden">
      <div
        className="absolute -right-24 -top-24 w-72 h-72 rounded-full bg-[#D4AD60]/10 blur-3xl pointer-events-none"
        aria-hidden="true"
      />
      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-20">
        {breadcrumbs && breadcrumbs.length > 0 && (
          <nav
            aria-label="Breadcrumb"
            className="mb-5 text-xs text-[#F7F6F1]/75 flex items-center gap-2 flex-wrap"
          >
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

        <motion.div
          initial={prefersReduced ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
        >
          <p className="text-xs font-sans font-semibold uppercase tracking-[0.18em] text-[#D4AD60] mb-3">
            {kicker}
          </p>
          <h1 className="font-serif text-3xl sm:text-4xl lg:text-5xl font-semibold tracking-tight text-white max-w-3xl">
            {title}
          </h1>
          {subtitle && (
            <p className="mt-4 text-base sm:text-lg text-[#F7F6F1]/85 max-w-2xl leading-relaxed">
              {subtitle}
            </p>
          )}
        </motion.div>
      </div>
    </section>
  );
};
