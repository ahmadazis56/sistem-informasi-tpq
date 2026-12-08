import { getDashboardStats, getRecentPayments } from '@/lib/actions';
import { getSession } from '@/lib/auth';
import Link from 'next/link';

function formatRupiah(amount: number) {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
  }).format(amount);
}

export default async function DashboardPage() {
  const session = await getSession();
  const stats = await getDashboardStats();
  const recentPayments = await getRecentPayments(5);

  const currentDate = new Date().toLocaleDateString('id-ID', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  return (
    <div className="space-y-8 pb-10">
      {/* Hero Welcome Banner - Signature Linktree Forest & Lime */}
      <div className="relative overflow-hidden rounded-[32px] bg-[#254F1A] p-6 sm:p-8 text-white shadow-[0_12px_32px_-12px_rgba(37,79,26,0.45)] border-2 border-[#1E2330]">
        <div className="absolute -top-12 -right-12 w-64 h-64 bg-[#D2E823]/25 rounded-full blur-3xl pointer-events-none"></div>
        <div className="absolute -bottom-16 left-1/3 w-56 h-56 bg-[#43E660]/20 rounded-full blur-2xl pointer-events-none"></div>

        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-center gap-4 sm:gap-5 max-w-xl">
            <div className="hidden sm:flex w-20 h-20 rounded-3xl bg-white/10 border border-white/20 p-1.5 shrink-0 items-center justify-center backdrop-blur-xs animate-float-slow">
              <img src="/assets/hero-tpq.png" alt="TPQ Darul Ikhlas" className="w-full h-full object-contain drop-shadow-md" />
            </div>
            <div className="space-y-2.5">
              <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-[#D2E823] text-[#1E2330] text-xs font-extrabold shadow-xs">
                <span className="w-2 h-2 rounded-full bg-[#254F1A] animate-ping"></span>
                {currentDate}
              </div>
              <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
                Selamat Datang, {session?.name}! 👋
              </h2>
              <p className="text-[#D8E8D2] text-sm leading-relaxed font-medium">
                Ringkasan aktivitas akademik, absensi santri, dan pengelolaan SPP TPQ Darul Ikhlas secara real-time.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <Link
              href="/bayar"
              className="px-5 py-3 rounded-full lt-btn-lime font-extrabold text-xs flex items-center gap-2"
            >
              <img src="/assets/icon-bayar.png" alt="" className="w-5 h-5 object-contain" />
              Catat SPP Baru
            </Link>
            <Link
              href="/absensi"
              className="px-5 py-3 rounded-full bg-white text-[#1E2330] hover:bg-[#F3F3F1] border-[1.5px] border-[#1E2330] font-extrabold text-xs shadow-sm transition-all duration-200 hover:-translate-y-0.5 active:scale-95 flex items-center gap-2"
            >
              <img src="/assets/icon-absensi.png" alt="" className="w-5 h-5 object-contain" />
              Presensi Santri
            </Link>
          </div>
        </div>
      </div>

      {/* Showcase Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {/* Total Lunas Card */}
        <div className="group relative rounded-[28px] lt-card lt-card-hover p-6 overflow-hidden">
          <div className="absolute top-0 left-0 w-full h-1.5 bg-[#D2E823]"></div>
          <div className="flex justify-between items-start mb-4">
            <div>
              <span className="text-xs font-extrabold uppercase tracking-wider text-[#676B5F]">
                Total Lunas SPP
              </span>
              <h3 className="text-2xl sm:text-3xl font-extrabold text-[#1E2330] mt-1 group-hover:scale-105 transition-transform origin-left">
                {formatRupiah(stats.paidTotal)}
              </h3>
            </div>
            <div className="w-14 h-14 rounded-2xl bg-[#D2E823]/40 p-1.5 flex items-center justify-center border border-[#1E2330]/15 group-hover:rotate-6 group-hover:scale-105 transition-transform">
              <img src="/assets/icon-bayar.png" alt="Total Lunas" className="w-full h-full object-contain" />
            </div>
          </div>
          <div className="flex items-center justify-between text-xs text-[#676B5F] font-semibold pt-3 border-t border-[#EAECE6]">
            <span>Tercatat bulan ini</span>
            <span className="font-extrabold text-[#254F1A] bg-[#D1FADF] px-3 py-0.5 rounded-full">
              {stats.paidCount} Santri
            </span>
          </div>
        </div>

        {/* Belum Bayar Card */}
        <div className="group relative rounded-[28px] lt-card lt-card-hover p-6 overflow-hidden">
          <div className="absolute top-0 left-0 w-full h-1.5 bg-[#F97066]"></div>
          <div className="flex justify-between items-start mb-4">
            <div>
              <span className="text-xs font-extrabold uppercase tracking-wider text-[#676B5F]">
                Belum Dibayar
              </span>
              <h3 className="text-2xl sm:text-3xl font-extrabold text-[#1E2330] mt-1 group-hover:scale-105 transition-transform origin-left">
                {formatRupiah(stats.unpaidTotal)}
              </h3>
            </div>
            <div className="w-14 h-14 rounded-2xl bg-[#FEE4E2] p-1.5 flex items-center justify-center border border-[#FECDCA] group-hover:rotate-6 group-hover:scale-105 transition-transform">
              <img src="/assets/icon-belum-bayar.png" alt="Belum Dibayar" className="w-full h-full object-contain" />
            </div>
          </div>
          <div className="flex items-center justify-between text-xs text-[#676B5F] font-semibold pt-3 border-t border-[#EAECE6]">
            <span>Menunggu pembayaran</span>
            <span className="font-extrabold text-[#B42318] bg-[#FEE4E2] px-3 py-0.5 rounded-full">
              {stats.unpaidCount} Santri
            </span>
          </div>
        </div>

        {/* Progres Card */}
        <div className="group relative rounded-[28px] lt-card lt-card-hover p-6 overflow-hidden">
          <div className="absolute top-0 left-0 w-full h-1.5 bg-[#8129D9]"></div>
          <div className="flex justify-between items-start mb-4">
            <div>
              <span className="text-xs font-extrabold uppercase tracking-wider text-[#676B5F]">
                Progres Ketercapaian
              </span>
              <h3 className="text-2xl sm:text-3xl font-extrabold text-[#1E2330] mt-1 group-hover:scale-105 transition-transform origin-left">
                {stats.percentage}%
              </h3>
            </div>
            <div className="w-14 h-14 rounded-2xl bg-[#E9C0E9]/60 p-1.5 flex items-center justify-center border border-[#8129D9]/20 group-hover:rotate-6 group-hover:scale-105 transition-transform">
              <img src="/assets/icon-progres.png" alt="Progres" className="w-full h-full object-contain" />
            </div>
          </div>
          <div className="space-y-1.5 pt-3 border-t border-[#EAECE6]">
            <div className="w-full bg-[#EAECE6] rounded-full h-2.5 p-0.5 overflow-hidden">
              <div
                className="bg-[#254F1A] h-full rounded-full transition-all duration-500"
                style={{ width: `${stats.percentage}%` }}
              ></div>
            </div>
            <div className="flex justify-between text-[11px] font-bold text-[#676B5F]">
              <span>Target Bulanan</span>
              <span className="text-[#254F1A]">{stats.percentage}% Selesai</span>
            </div>
          </div>
        </div>
      </div>

      {/* Main Grid: Quick Actions & Recent Transactions */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Quick Actions */}
        <div className="lt-card rounded-[32px] p-6">
          <div className="flex items-center justify-between mb-5">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-2xl bg-[#D2E823] p-1.5 flex items-center justify-center border border-[#1E2330]/15">
                <img src="/assets/hero-tpq.png" alt="" className="w-full h-full object-contain" />
              </div>
              <h3 className="text-base font-extrabold text-[#1E2330]">
                Aksi Cepat Manajemen
              </h3>
            </div>
            <span className="text-xs text-[#676B5F] font-bold bg-[#F3F3F1] px-3 py-1 rounded-full">
              Akses Langsung
            </span>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <Link
              href="/santri"
              className="group relative p-5 rounded-[24px] lt-link-tile flex flex-col items-center text-center"
            >
              <div className="w-16 h-16 rounded-2xl bg-[#D2E823]/35 p-2 flex items-center justify-center mb-3 group-hover:scale-110 group-hover:rotate-3 transition-all duration-200 border border-[#1E2330]/10">
                <img src="/assets/icon-santri.png" alt="Kelola Santri" className="w-full h-full object-contain" />
              </div>
              <span className="text-sm font-extrabold text-[#1E2330]">
                Kelola Santri
              </span>
              <span className="text-[11px] text-[#676B5F] font-medium mt-0.5">
                Data &amp; Wajah Santri
              </span>
            </Link>

            <Link
              href="/absensi"
              className="group relative p-5 rounded-[24px] lt-link-tile flex flex-col items-center text-center"
            >
              <div className="w-16 h-16 rounded-2xl bg-[#D1FADF] p-2 flex items-center justify-center mb-3 group-hover:scale-110 group-hover:rotate-3 transition-all duration-200 border border-[#254F1A]/10">
                <img src="/assets/icon-absensi.png" alt="Isi Presensi" className="w-full h-full object-contain" />
              </div>
              <span className="text-sm font-extrabold text-[#1E2330]">
                Isi Presensi
              </span>
              <span className="text-[11px] text-[#676B5F] font-medium mt-0.5">
                Kehadiran Harian
              </span>
            </Link>

            <Link
              href="/bayar"
              className="group relative p-5 rounded-[24px] lt-link-tile flex flex-col items-center text-center"
            >
              <div className="w-16 h-16 rounded-2xl bg-[#E9C0E9]/55 p-2 flex items-center justify-center mb-3 group-hover:scale-110 group-hover:rotate-3 transition-all duration-200 border border-[#8129D9]/15">
                <img src="/assets/icon-bayar.png" alt="Pembayaran SPP" className="w-full h-full object-contain" />
              </div>
              <span className="text-sm font-extrabold text-[#1E2330]">
                Pembayaran SPP
              </span>
              <span className="text-[11px] text-[#676B5F] font-medium mt-0.5">
                Pencatatan &amp; Kuitansi
              </span>
            </Link>

            <Link
              href="/progres"
              className="group relative p-5 rounded-[24px] lt-link-tile flex flex-col items-center text-center"
            >
              <div className="w-16 h-16 rounded-2xl bg-[#E0F2FE] p-2 flex items-center justify-center mb-3 group-hover:scale-110 group-hover:rotate-3 transition-all duration-200 border border-[#0369A1]/15">
                <img src="/assets/icon-hafalan.png" alt="Progres Belajar" className="w-full h-full object-contain" />
              </div>
              <span className="text-sm font-extrabold text-[#1E2330]">
                Progres Belajar
              </span>
              <span className="text-[11px] text-[#676B5F] font-medium mt-0.5">
                Hafalan Juz 30 &amp; Sholat
              </span>
            </Link>
          </div>
        </div>

        {/* Recent Payments */}
        <div className="lt-card rounded-[32px] p-6 flex flex-col justify-between">
          <div>
            <div className="flex justify-between items-center mb-5">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-[#E9C0E9]/60 p-1.5 flex items-center justify-center border border-[#8129D9]/15">
                  <img src="/assets/icon-bayar.png" alt="" className="w-full h-full object-contain" />
                </div>
                <h3 className="text-base font-extrabold text-[#1E2330]">
                  Transaksi SPP Terakhir
                </h3>
              </div>
              <Link
                href="/bayar"
                className="text-xs font-extrabold text-[#254F1A] hover:text-[#1E2330] bg-[#F3F3F1] hover:bg-[#D2E823] px-3 py-1.5 rounded-full flex items-center gap-1 group transition-colors"
              >
                Lihat Semua
                <span className="material-symbols-outlined text-[16px] group-hover:translate-x-0.5 transition-transform">
                  chevron_right
                </span>
              </Link>
            </div>

            {recentPayments.length === 0 ? (
              <div className="text-center py-10 text-[#676B5F]">
                <img src="/assets/icon-bayar.png" alt="" className="w-14 h-14 mx-auto mb-2 opacity-40 object-contain" />
                <p className="text-sm font-semibold">Belum ada riwayat transaksi</p>
              </div>
            ) : (
              <ul className="space-y-3">
                {recentPayments.map((payment: any) => {
                  const initials = payment.student_name
                    .split(' ')
                    .map((n: string) => n[0])
                    .join('')
                    .substring(0, 2)
                    .toUpperCase();

                  return (
                    <li
                      key={payment.id}
                      className="flex items-center justify-between p-3.5 rounded-2xl bg-[#F7F7F5] hover:bg-white border border-[#E0E2D9] hover:border-[#1E2330] hover:-translate-y-0.5 hover:shadow-sm transition-all duration-200"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full bg-[#254F1A] text-[#D2E823] font-extrabold text-xs flex items-center justify-center shadow-xs">
                          {initials}
                        </div>
                        <div>
                          <p className="font-extrabold text-xs sm:text-sm text-[#1E2330]">
                            {payment.student_name}
                          </p>
                          <p className="text-[11px] text-[#676B5F] font-semibold">
                            Periode: {payment.month} {payment.year}
                          </p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="font-extrabold text-xs sm:text-sm text-[#1E2330]">
                          {formatRupiah(payment.amount)}
                        </p>
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 bg-[#D1FADF] text-[#254F1A] text-[10px] font-extrabold rounded-full">
                          <span className="w-1.5 h-1.5 rounded-full bg-[#254F1A]"></span>
                          LUNAS
                        </span>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          <div className="mt-4 pt-3 border-t border-[#EAECE6] text-center">
            <span className="text-[11px] text-[#676B5F] font-semibold">
              Data terverifikasi &amp; tersinkronisasi aman dengan database
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
