import React from 'react';

interface SchoolCrestProps {
  className?: string;
}

export const SchoolCrest: React.FC<SchoolCrestProps> = ({ className = 'w-9 h-9' }) => (
  <svg
    viewBox="0 0 64 64"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <path
      d="M32 4L56 12V31C56 45.2 45.8 55.6 32 60C18.2 55.6 8 45.2 8 31V12L32 4Z"
      fill="#183F35"
      stroke="#D4AD60"
      strokeWidth="2"
    />
    <path
      d="M32 9L50 15.2V30.8C50 42 42 50.4 32 54.2C22 50.4 14 42 14 30.8V15.2L32 9Z"
      stroke="#D4AD60"
      strokeOpacity="0.45"
      strokeWidth="1"
    />
    <path
      d="M21 25C25 23.5 29 24.5 32 27C35 24.5 39 23.5 43 25V40C39 38.5 35 39.5 32 42C29 39.5 25 38.5 21 40V25Z"
      stroke="#F6F4EC"
      strokeWidth="1.75"
      strokeLinejoin="round"
    />
    <path d="M32 27V42" stroke="#D4AD60" strokeWidth="1.5" />
    <path
      d="M27 18L32 14L37 18"
      stroke="#D4AD60"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);
