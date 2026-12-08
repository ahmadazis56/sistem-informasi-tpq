import React from 'react';
import { logoutAction } from '@/lib/actions';

const TopAppBar = ({ userName = 'Pengguna' }: { userName?: string }) => {
  const initials = userName
    .split(' ')
    .map((n) => n[0])
    .join('')
    .substring(0, 2)
    .toUpperCase();

  return (
    <header className="fixed top-0 left-0 w-full z-50 bg-white/90 backdrop-blur-xl border-b border-[#E0E2D9] shadow-[0_2px_12px_rgba(30,35,48,0.04)] transition-all duration-300">
      <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between">
        {/* Brand Logo & Title */}
        <div className="flex items-center gap-3">
          <div className="relative group">
            <div className="absolute -inset-0.5 bg-[#D2E823] rounded-full opacity-0 group-hover:opacity-100 transition duration-300 scale-95 group-hover:scale-105"></div>
            <div className="relative w-10 h-10 rounded-full bg-white p-1 flex items-center justify-center border-[1.5px] border-[#1E2330] shadow-sm transition-transform duration-200 group-hover:scale-105">
              <img src="/logo.png" alt="Logo TPQ" className="w-full h-full object-contain rounded-full" />
            </div>
          </div>

          <div className="flex flex-col">
            <div className="flex items-center gap-2">
              <h1 className="font-extrabold text-lg tracking-tight text-[#1E2330]">
                Darul Ikhlas
              </h1>
              <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-[#D2E823] text-[#1E2330] border border-[#1E2330]/15">
                <span className="w-1.5 h-1.5 rounded-full bg-[#254F1A] animate-pulse"></span>
                System Active
              </span>
            </div>
            <span className="text-[10px] text-[#676B5F] font-semibold tracking-wide">
              Management Portal
            </span>
          </div>
        </div>

        {/* User Profile & Logout */}
        <div className="flex items-center gap-2.5">
          <div className="hidden sm:flex items-center gap-2.5 px-3.5 py-1.5 rounded-full bg-[#F3F3F1] border border-[#E0E2D9] shadow-xs hover:border-[#1E2330]/40 transition-colors">
            <div className="w-7 h-7 rounded-full bg-[#254F1A] text-[#D2E823] font-extrabold text-xs flex items-center justify-center shadow-xs">
              {initials || 'U'}
            </div>
            <span className="text-xs font-bold text-[#1E2330]">
              {userName}
            </span>
          </div>

          <form action={logoutAction}>
            <button
              type="submit"
              className="group relative w-9 h-9 rounded-full bg-[#FEE4E2] text-[#D92D20] hover:bg-[#D92D20] hover:text-white transition-all duration-200 flex items-center justify-center active:scale-90 border border-[#FECDCA] hover:border-[#D92D20] cursor-pointer"
              title="Keluar"
            >
              <span className="material-symbols-outlined text-[20px] transition-transform group-hover:translate-x-0.5">
                logout
              </span>
            </button>
          </form>
        </div>
      </div>
    </header>
  );
};

export default TopAppBar;
