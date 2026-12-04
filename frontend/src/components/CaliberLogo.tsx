import React from "react";

export function CaliberLogo({ className = "h-7 w-7" }: { className?: string }) {
  return (
    <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
      <rect x="2" y="2" width="32" height="32" rx="9" fill="url(#caliberGrad)" />
      <circle cx="18" cy="18" r="8.5" stroke="white" strokeWidth="1.75" strokeDasharray="3 2" />
      <circle cx="18" cy="18" r="3" fill="white" />
      <path d="M18 5.5V10.5M18 25.5V30.5M5.5 18H10.5M25.5 18H30.5" stroke="white" strokeWidth="1.75" strokeLinecap="round" />
      <defs>
        <linearGradient id="caliberGrad" x1="2" y1="2" x2="34" y2="34" gradientUnits="userSpaceOnUse">
          <stop stopColor="#4F46E5" />
          <stop offset="1" stopColor="#06B6D4" />
        </linearGradient>
      </defs>
    </svg>
  );
}
