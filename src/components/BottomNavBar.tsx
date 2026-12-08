'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

const BottomNavBar = ({ role = 'guru' }: { role?: string }) => {
  const pathname = usePathname();

  const guruNavItems = [
    { label: 'Dashboard', icon: 'dashboard', href: '/' },
    { label: 'Santri', icon: 'group', href: '/santri' },
    { label: 'Absensi', icon: 'fact_check', href: '/absensi' },
    { label: 'Progres', icon: 'trending_up', href: '/progres' },
    { label: 'Bayar', icon: 'payments', href: '/bayar' },
  ];

  const waliNavItems = [
    { label: 'Beranda', icon: 'home', href: '/wali' },
    { label: 'Laporan', icon: 'description', href: '/wali/laporan' },
    { label: 'Presensi', icon: 'calendar_month', href: '/wali/presensi' },
    { label: 'Profil', icon: 'person', href: '/wali/profil' },
  ];

  const navItems = role === 'guru' ? guruNavItems : waliNavItems;

  return (
    <nav className="fixed bottom-3 left-1/2 -translate-x-1/2 w-[calc(100%-1.5rem)] max-w-lg z-50 bg-white/95 backdrop-blur-xl rounded-full shadow-[0_12px_32px_-8px_rgba(30,35,48,0.18)] border-[1.5px] border-[#E0E2D9] px-2 py-1.5 transition-all duration-300">
      <div className="flex justify-around items-center h-14">
        {navItems.map((item) => {
          const isActive =
            pathname === item.href ||
            (item.href !== '/' &&
              pathname.startsWith(item.href) &&
              item.href !== '/wali');
          return (
            <Link
              key={item.label}
              href={item.href}
              className="relative flex flex-col items-center justify-center flex-1 h-full gap-0.5 active:scale-90 transition-all duration-200 group"
            >
              <div
                className={`relative flex items-center justify-center w-12 h-7 rounded-full transition-all duration-300 ${
                  isActive
                    ? 'bg-[#D2E823] text-[#1E2330] border-[1.5px] border-[#1E2330] shadow-[0_2px_0_#1E2330] scale-105 lt-pop'
                    : 'text-[#676B5F] group-hover:text-[#1E2330] group-hover:bg-[#F3F3F1]'
                }`}
              >
                <span
                  className={`material-symbols-outlined text-[20px] transition-transform duration-200 ${
                    isActive ? 'scale-105' : 'group-hover:scale-110'
                  }`}
                >
                  {item.icon}
                </span>
              </div>
              <span
                className={`text-[11px] tracking-tight transition-colors duration-200 ${
                  isActive
                    ? 'text-[#1E2330] font-extrabold'
                    : 'text-[#676B5F] font-semibold group-hover:text-[#1E2330]'
                }`}
              >
                {item.label}
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
};

export default BottomNavBar;
