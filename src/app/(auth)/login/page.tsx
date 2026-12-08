'use client';

import { useState } from 'react';
import { loginAction } from '@/lib/actions';

export default function LoginPage() {
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(formData: FormData) {
    setLoading(true);
    setError('');
    const result = await loginAction(formData);

    if (result.error) {
      setError(result.error);
      setLoading(false);
    } else {
      window.location.href = result.role === 'guru' ? '/' : '/wali';
    }
  }

  return (
    <div className="relative min-h-screen flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8 bg-[#F3F3F1] lt-bg overflow-hidden font-sans">
      {/* Playful Linktree Ambient Blobs */}
      <div className="absolute -top-20 -left-20 w-96 h-96 bg-[#D2E823]/45 rounded-full blur-[90px] pointer-events-none"></div>
      <div className="absolute -bottom-24 -right-16 w-96 h-96 bg-[#E9C0E9]/50 rounded-full blur-[100px] pointer-events-none"></div>
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[520px] h-[520px] bg-[#43E660]/15 rounded-full blur-[120px] pointer-events-none"></div>

      <div className="relative w-full max-w-md z-10 lt-enter">
        {/* Header Branding */}
        <div className="text-center mb-8">
          <div className="relative inline-block mb-4">
            <div className="relative w-24 h-24 rounded-full bg-white p-3 flex items-center justify-center border-2 border-[#1E2330] shadow-[0_6px_0_#1E2330] animate-float-slow">
              <img src="/logo.png" alt="Logo TPQ Darul Ikhlas" className="w-full h-full object-contain rounded-full" />
            </div>
          </div>

          <h2 className="text-3xl font-extrabold tracking-tight text-[#1E2330]">
            TPQ Darul Ikhlas
          </h2>
          <p className="mt-2 text-sm font-semibold text-[#676B5F]">
            Sistem Manajemen Akademik &amp; Pembayaran Digital
          </p>

          {/* Feature Pills */}
          <div className="flex flex-wrap justify-center gap-2 mt-4">
            <span className="px-3.5 py-1.5 rounded-full text-xs font-extrabold bg-[#D2E823] text-[#1E2330] border border-[#1E2330]/15 flex items-center gap-1.5 shadow-xs">
              <img src="/assets/icon-absensi.png" alt="" className="w-4 h-4 object-contain" />
              Absensi Digital
            </span>
            <span className="px-3.5 py-1.5 rounded-full text-xs font-extrabold bg-[#E9C0E9] text-[#1E2330] border border-[#1E2330]/10 flex items-center gap-1.5 shadow-xs">
              <img src="/assets/icon-bayar.png" alt="" className="w-4 h-4 object-contain" />
              SPP Smart Tracking
            </span>
            <span className="px-3.5 py-1.5 rounded-full text-xs font-extrabold bg-[#D1FADF] text-[#254F1A] border border-[#254F1A]/15 flex items-center gap-1.5 shadow-xs">
              <img src="/assets/icon-progres.png" alt="" className="w-4 h-4 object-contain" />
              Progres Belajar
            </span>
          </div>
        </div>

        {/* Login Form Card */}
        <div className="bg-white rounded-[32px] p-8 border-[1.5px] border-[#1E2330] shadow-[0_8px_0_#1E2330] relative overflow-hidden">
          <form action={handleSubmit} className="space-y-5">
            {error && (
              <div className="bg-[#FEE4E2] border border-[#FECDCA] text-[#B42318] p-3.5 rounded-2xl text-sm font-semibold flex items-start gap-2.5 shadow-xs animate-shake">
                <span className="material-symbols-outlined text-[20px] shrink-0 text-[#D92D20]">error</span>
                <span>{error}</span>
              </div>
            )}

            <div>
              <label htmlFor="email" className="block text-xs font-extrabold uppercase tracking-wider text-[#676B5F] mb-2">
                Email / Username
              </label>
              <div className="relative">
                <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-4 text-[#676B5F]">
                  <span className="material-symbols-outlined text-[20px]">mail</span>
                </div>
                <input
                  id="email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                  className="w-full rounded-2xl bg-[#F3F3F1] border-[1.5px] border-[#D5D8CE] py-3.5 pl-11 pr-4 text-[#1E2330] placeholder-[#8E9285] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#D2E823] focus:border-[#1E2330] text-sm font-semibold transition-all duration-200"
                  placeholder="email@tpq.com"
                />
              </div>
            </div>

            <div>
              <label htmlFor="password" className="block text-xs font-extrabold uppercase tracking-wider text-[#676B5F] mb-2">
                Kata Sandi
              </label>
              <div className="relative">
                <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-4 text-[#676B5F]">
                  <span className="material-symbols-outlined text-[20px]">lock</span>
                </div>
                <input
                  id="password"
                  name="password"
                  type="password"
                  autoComplete="current-password"
                  required
                  className="w-full rounded-2xl bg-[#F3F3F1] border-[1.5px] border-[#D5D8CE] py-3.5 pl-11 pr-4 text-[#1E2330] placeholder-[#8E9285] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#D2E823] focus:border-[#1E2330] text-sm font-semibold transition-all duration-200"
                  placeholder="••••••••"
                />
              </div>
            </div>

            <div className="pt-1">
              <button
                type="submit"
                disabled={loading}
                className="group relative w-full flex justify-center py-3.5 px-6 rounded-full font-extrabold text-sm lt-btn-lime disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
              >
                <span className="relative flex items-center gap-2">
                  {loading ? (
                    <>
                      <span className="w-4 h-4 border-2 border-[#1E2330]/30 border-t-[#1E2330] rounded-full animate-spin"></span>
                      Memproses...
                    </>
                  ) : (
                    <>
                      Masuk Ke Portal
                      <span className="material-symbols-outlined text-[18px] group-hover:translate-x-1 transition-transform">
                        arrow_forward
                      </span>
                    </>
                  )}
                </span>
              </button>
            </div>
          </form>

          {/* Footer note inside card */}
          <div className="mt-6 text-center border-t border-[#EAECE6] pt-4">
            <p className="text-xs text-[#676B5F] font-semibold">
              Portal Resmi &bull; TPQ Darul Ikhlas Management
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
