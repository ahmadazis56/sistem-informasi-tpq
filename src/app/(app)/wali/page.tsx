import { getSession } from '@/lib/auth';
import { getWaliDashboard } from '@/lib/actions';
import { redirect } from 'next/navigation';
import Link from 'next/link';

function formatRupiah(amount: number) {
  return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(amount);
}

function formatDate(dateStr: string) {
  const date = new Date(dateStr);
  return new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }).format(date);
}

const indonesianMonths = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
];

export default async function WaliDashboard() {
  const session = await getSession();
  if (!session || session.role !== 'wali_santri') redirect('/login');

  const data = await getWaliDashboard(session.id);

  if (!data) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center">
        <div className="w-24 h-24 bg-[#D2E823] border-2 border-[#1E2330] shadow-[0_6px_0_#1E2330] rounded-full flex items-center justify-center text-[#1E2330] mb-4">
          <span className="material-symbols-outlined text-4xl">child_care</span>
        </div>
        <h2 className="text-xl font-extrabold text-[#1E2330] mb-2">Belum Ada Data Santri</h2>
        <p className="text-[#676B5F] font-semibold max-w-md text-sm">
          Akun Anda belum terhubung dengan data santri. Silakan hubungi admin/guru TPQ untuk menautkan data putra/putri Anda.
        </p>
      </div>
    );
  }

  const { student, students, parent, attendanceSummary, payments, iqroProgress, sholatProgress, recentAttendance, hafalanProgress } = data;

  const getAttendanceCount = (status: string) => {
    const record = attendanceSummary.find((r: any) => r.status === status);
    return record ? parseInt(record.count) : 0;
  };

  const hadirCount = getAttendanceCount('Hadir');
  const izinCount = getAttendanceCount('Izin');
  const sakitCount = getAttendanceCount('Sakit');
  const alpaCount = getAttendanceCount('Alpa');
  const totalDays = hadirCount + izinCount + sakitCount + alpaCount;
  const attendanceRate = totalDays > 0 ? Math.round((hadirCount / totalDays) * 100) : 0;

  const today = new Date();
  const currentMonth = indonesianMonths[today.getMonth()];
  const currentYear = today.getFullYear();
  const currentDay = today.getDate();

  const currentSppPayment = payments.find(
    (p: any) => p.month === currentMonth && p.year === currentYear && p.payment_type === 'SPP'
  );

  const isSppPaid = currentSppPayment?.status === 'Lunas';
  const showSppWarning = !isSppPaid && currentDay > 10;
  const showSppReminder = !isSppPaid && currentDay <= 10;

  const totalJuz30Surahs = 37;
  const memorizedSurahsCount = hafalanProgress.filter(
    (h: any) => h.status === 'SEMPURNA' || h.status === 'LANCAR'
  ).length;
  const hafalanPercentage = Math.round((memorizedSurahsCount / totalJuz30Surahs) * 100);

  const ustadzWa = '6287847423809';
  const parentName = parent?.name || session.name;
  const scheduleAlQuran = [
    { day: 'Senin', subject: 'Fikih', icon: 'menu_book' },
    { day: 'Selasa', subject: 'Al-Qur\'an', icon: 'auto_stories' },
    { day: 'Rabu', subject: 'Tajwid', icon: 'menu_book' },
    { day: 'Kamis', subject: 'Fikih', icon: 'menu_book' },
    { day: 'Jum\'at', subject: 'Hafalan Surah', icon: 'interpreter_mode' },
    { day: 'Sabtu', subject: 'Tajwid', icon: 'menu_book' },
    { day: 'Minggu', subject: 'Al-Qur\'an', icon: 'auto_stories' },
  ];

  const scheduleIqro = [
    { day: 'Senin', subject: 'Fikih', icon: 'menu_book' },
    { day: 'Selasa', subject: 'Iqro', icon: 'auto_stories' },
    { day: 'Rabu', subject: 'Iqro', icon: 'auto_stories' },
    { day: 'Kamis', subject: 'Fikih', icon: 'menu_book' },
    { day: 'Jum\'at', subject: 'Hafalan Surah', icon: 'interpreter_mode' },
    { day: 'Sabtu', subject: 'Iqro', icon: 'auto_stories' },
    { day: 'Minggu', subject: 'Iqro', icon: 'auto_stories' },
  ];

  const isAlQuran = student.class && /qur/i.test(student.class);
  const currentSchedule = isAlQuran ? scheduleAlQuran : scheduleIqro;

  const daysOfWeek = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  const todayDayName = daysOfWeek[new Date().getDay()];

  const normalizeDay = (day: string) => day.toLowerCase().replace(/[^a-z]/g, '');
  const todayNormalized = normalizeDay(todayDayName);

  const waMessage = `Assalamu'alaikum Ustaz, saya ${parentName} (orang tua dari ${student.name}) ingin mengonfirmasi terkait SPP / perkembangan belajar anak saya.`;
  const waLink = `https://wa.me/${ustadzWa}?text=${encodeURIComponent(waMessage)}`;

  return (
    <div className="space-y-6 pb-12">
      {/* Active Child Display / Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold text-[#1E2330] tracking-tight">Beranda Wali Santri</h2>
          <p className="text-[#676B5F] text-sm font-semibold">Informasi perkembangan belajar untuk putra-putri Anda.</p>
        </div>
        {students.length > 1 && (
          <div className="flex items-center gap-2 bg-[#D2E823] px-4 py-2 rounded-full border-[1.5px] border-[#1E2330] shadow-[0_2px_0_#1E2330]">
            <span className="material-symbols-outlined text-[#1E2330] text-[18px]">family_history</span>
            <span className="text-xs text-[#1E2330] font-semibold">
              Santri Aktif: <strong className="font-extrabold">{student.name}</strong>
            </span>
            <Link href="/wali/profil" className="text-xs font-extrabold text-[#254F1A] hover:underline ml-1">
              (Ganti)
            </Link>
          </div>
        )}
      </div>

      {/* SPP Payment Alert Banner */}
      {showSppWarning && (
        <div className="bg-[#FEE4E2] border-[1.5px] border-[#FECDCA] rounded-[24px] p-4 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 shadow-xs">
          <div className="flex gap-3">
            <span className="material-symbols-outlined text-[#D92D20] text-3xl">warning</span>
            <div>
              <h4 className="font-extrabold text-[#912018] text-sm">Tunggakan SPP - Jatuh Tempo Tanggal 10</h4>
              <p className="text-xs text-[#B42318] font-medium mt-0.5">
                SPP bulan <strong>{currentMonth} {currentYear}</strong> belum tercatat lunas. Silakan hubungi Ustaz atau lakukan pembayaran administrasi.
              </p>
            </div>
          </div>
          <a
            href={waLink}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-2 px-4 py-2.5 bg-[#D92D20] hover:bg-[#B42318] text-white rounded-full text-xs font-extrabold shadow-xs transition-all active:scale-95 shrink-0"
          >
            <span className="material-symbols-outlined text-sm">chat</span>
            Konfirmasi Via WA
          </a>
        </div>
      )}

      {showSppReminder && (
        <div className="bg-[#FEF3C7] border-[1.5px] border-[#FDE68A] rounded-[24px] p-4 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 shadow-xs">
          <div className="flex gap-3">
            <span className="material-symbols-outlined text-[#B45309] text-3xl">info</span>
            <div>
              <h4 className="font-extrabold text-[#78350F] text-sm">Pengingat Pembayaran SPP</h4>
              <p className="text-xs text-[#92400E] font-medium mt-0.5">
                SPP bulan <strong>{currentMonth} {currentYear}</strong> jatuh tempo tanggal 10. Silakan hubungi Ustaz untuk konfirmasi pembayaran.
              </p>
            </div>
          </div>
          <a
            href={waLink}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-2 px-4 py-2.5 bg-[#1E2330] hover:bg-[#2f3647] text-white rounded-full text-xs font-extrabold shadow-xs transition-all active:scale-95 shrink-0"
          >
            <span className="material-symbols-outlined text-sm">chat</span>
            Konfirmasi SPP
          </a>
        </div>
      )}

      {/* Main Stats Card - Linktree Forest Hero */}
      <div className="bg-[#254F1A] rounded-[32px] p-6 text-white shadow-[0_8px_0_#1E2330] border-2 border-[#1E2330] relative overflow-hidden">
        <div className="absolute right-3 -bottom-2 w-32 h-32 opacity-90 pointer-events-none">
          <img src="/assets/hero-tpq.png" alt="" className="w-full h-full object-contain" />
        </div>
        <div className="relative z-10 flex items-center gap-4">
          {parent?.avatar_url ? (
            <img
              src={parent.avatar_url}
              alt="Avatar"
              className="w-16 h-16 rounded-full border-2 border-[#D2E823] shadow-sm object-cover"
            />
          ) : (
            <div className="w-16 h-16 bg-[#D2E823] text-[#1E2330] rounded-full flex items-center justify-center text-2xl font-black border-2 border-[#1E2330] shadow-md">
              {student.name.substring(0, 2).toUpperCase()}
            </div>
          )}
          <div>
            <h2 className="text-2xl font-extrabold text-white tracking-tight">{student.name}</h2>
            <div className="flex flex-wrap gap-2 mt-1.5">
              <span className="flex items-center gap-1 text-xs bg-[#D2E823] text-[#1E2330] px-3 py-1 rounded-full font-extrabold">
                <span className="material-symbols-outlined text-sm">school</span>
                Kelas: {student.class}
              </span>
              <span className="flex items-center gap-1 text-xs bg-white/15 text-white border border-white/25 px-3 py-1 rounded-full font-bold">
                <span className="material-symbols-outlined text-sm">badge</span>
                NIS: {23000 + student.id}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Jadwal Pelajaran Card */}
      <div className="lt-card rounded-[28px] p-6">
        <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-2 mb-4">
          <h3 className="text-lg font-extrabold text-[#1E2330] flex items-center gap-2">
            <span className="material-symbols-outlined text-[#254F1A]">calendar_today</span>
            Jadwal Pelajaran Kelas {isAlQuran ? 'Al-Qur\'an' : 'Iqro'}
          </h3>
          <span className="text-xs text-[#1E2330] bg-[#D2E823] px-3.5 py-1.5 rounded-full font-extrabold border border-[#1E2330]/15 self-start sm:self-auto">
            Hari ini: {todayDayName}
          </span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
          {currentSchedule.map((item, idx) => {
            const isToday = todayNormalized === normalizeDay(item.day);
            return (
              <div
                key={idx}
                className={`p-3 rounded-2xl border-[1.5px] text-center transition-all duration-300 relative ${
                  isToday
                    ? 'bg-[#D2E823] text-[#1E2330] border-[#1E2330] shadow-[0_4px_0_#1E2330] scale-105 z-10'
                    : 'bg-[#F7F7F5] border-[#E0E2D9] text-[#676B5F] hover:bg-white hover:border-[#1E2330]'
                }`}
              >
                <p className={`text-[10px] font-extrabold uppercase tracking-wider ${isToday ? 'text-[#254F1A]' : 'text-[#676B5F]'}`}>
                  {item.day}
                </p>
                <span className={`material-symbols-outlined text-2xl my-2 block ${isToday ? 'text-[#1E2330]' : 'text-[#254F1A]'}`}>
                  {item.icon}
                </span>
                <p className="text-xs font-extrabold truncate text-[#1E2330]">
                  {item.subject}
                </p>
                {isToday && (
                  <span className="absolute -top-2 -right-2 bg-[#1E2330] text-[#D2E823] text-[8px] px-2 py-0.5 rounded-full font-black uppercase tracking-widest shadow-sm">
                    Hari Ini
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Grid Row 1: Hafalan Juz 30 & Progres Mengaji */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Hafalan Juz 30 Summary Card */}
        <div className="lt-card rounded-[28px] p-6 flex flex-col justify-between">
          <div>
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-extrabold text-[#1E2330] flex items-center gap-2">
                <img src="/assets/icon-hafalan.png" alt="" className="w-7 h-7 object-contain" />
                Hafalan Juz 30
              </h3>
              <span className="text-xs font-extrabold text-[#254F1A] bg-[#D1FADF] px-3 py-1 rounded-full">
                {hafalanPercentage}% Selesai
              </span>
            </div>

            <div className="space-y-4">
              <div>
                <div className="flex justify-between text-xs text-[#676B5F] mb-1.5 font-semibold">
                  <span>Progres Hafalan</span>
                  <span className="font-extrabold text-[#1E2330]">{memorizedSurahsCount} dari {totalJuz30Surahs} Surah</span>
                </div>
                <div className="w-full bg-[#EAECE6] rounded-full h-3 overflow-hidden">
                  <div
                    className="bg-[#254F1A] h-3 rounded-full transition-all duration-500"
                    style={{ width: `${hafalanPercentage}%` }}
                  ></div>
                </div>
              </div>

              <div>
                <h4 className="text-xs font-extrabold text-[#676B5F] uppercase tracking-wider mb-2">Riwayat Hafalan Terbaru</h4>
                {hafalanProgress.length > 0 ? (
                  <div className="space-y-2">
                    {hafalanProgress.slice(0, 3).map((item: any, idx: number) => (
                      <div key={idx} className="flex justify-between items-start text-sm p-3 rounded-2xl bg-[#F7F7F5] border border-[#E0E2D9]">
                        <div>
                          <p className="font-extrabold text-[#1E2330] text-xs">Q.S. {String(item.surah_name || '').replace(/asy-syarh/i, 'Al-Insyirah')}</p>
                          {item.notes && <p className="text-xs text-[#676B5F] italic mt-0.5">&ldquo;{item.notes}&rdquo;</p>}
                        </div>
                        <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold shrink-0 border ${
                          item.status === 'SEMPURNA' ? 'bg-[#D1FADF] text-[#254F1A] border-[#254F1A]/15' :
                          item.status === 'LANCAR' ? 'bg-[#D2E823]/40 text-[#1E2330] border-[#1E2330]/15' :
                          'bg-[#FEF3C7] text-[#92400E] border-[#F59E0B]/20'
                        }`}>
                          {item.status}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-[#676B5F] text-center py-4 bg-[#F7F7F5] rounded-2xl border border-[#E0E2D9] font-semibold">
                    Belum ada riwayat hafalan Juz 30.
                  </p>
                )}
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-[#EAECE6] mt-4">
            <Link
              href="/wali/laporan"
              className="flex items-center justify-center gap-1.5 w-full text-center py-3 lt-btn-lime font-extrabold rounded-full text-xs"
            >
              <span className="material-symbols-outlined text-[16px]">visibility</span>
              Lihat Detail Hafalan
            </Link>
          </div>
        </div>

        {/* Progress Iqro/Quran Card */}
        <div className="lt-card rounded-[28px] p-6 flex flex-col justify-between">
          <div>
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-extrabold text-[#1E2330] flex items-center gap-2">
                <span className="material-symbols-outlined text-[#254F1A]">auto_stories</span>
                Progres Mengaji (Iqro/Quran)
              </h3>
            </div>

            {iqroProgress ? (
              <div className="bg-[#F7F7F5] rounded-2xl p-4 border border-[#E0E2D9]">
                <div className="flex justify-between items-end mb-2">
                  <p className="text-xs text-[#676B5F] font-semibold">Terakhir diupdate: {formatDate(iqroProgress.created_at)}</p>
                </div>
                <div className="flex items-baseline gap-2 mb-3">
                  <span className="text-3xl font-extrabold text-[#254F1A]">{iqroProgress.level}</span>
                  <span className="text-lg font-extrabold text-[#1E2330]">{iqroProgress.page_surah}</span>
                </div>
                {iqroProgress.notes && (
                  <div className="bg-white rounded-xl p-3 text-xs text-[#676B5F] border border-[#E0E2D9] italic">
                    &ldquo;{iqroProgress.notes}&rdquo;
                  </div>
                )}
              </div>
            ) : (
              <p className="text-[#676B5F] text-center py-8 font-semibold text-sm">Belum ada catatan progres mengaji.</p>
            )}
          </div>

          <div className="pt-4 border-t border-[#EAECE6] mt-4">
            <Link
              href="/wali/laporan"
              className="flex items-center justify-center gap-1.5 w-full text-center py-3 lt-btn-outline font-extrabold rounded-full text-xs"
            >
              <span className="material-symbols-outlined text-[16px]">visibility</span>
              Lihat Riwayat Belajar
            </Link>
          </div>
        </div>
      </div>

      {/* Grid Row 2: Penilaian Sholat & Kehadiran */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Penilaian Sholat & Doa Card */}
        <div className="lt-card rounded-[28px] p-6 flex flex-col justify-between">
          <div>
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-extrabold text-[#1E2330] flex items-center gap-2">
                <img src="/assets/icon-sholat.png" alt="" className="w-7 h-7 object-contain" />
                Penilaian Sholat &amp; Doa
              </h3>
            </div>

            <div className="space-y-3">
              {sholatProgress.length > 0 ? (
                sholatProgress.slice(0, 3).map((item: any, idx: number) => (
                  <div key={idx} className="p-3 bg-[#F7F7F5] border border-[#E0E2D9] rounded-2xl space-y-1">
                    <div className="flex justify-between items-start">
                      <div>
                        <p className="text-[10px] text-[#676B5F] font-extrabold uppercase tracking-wider">{item.category}</p>
                        <p className="text-xs font-extrabold text-[#1E2330] mt-0.5">{item.item_name}</p>
                      </div>
                      <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold shrink-0 border ${
                        item.status === 'SEMPURNA' ? 'bg-[#D1FADF] text-[#254F1A] border-[#254F1A]/15' :
                        item.status === 'LANCAR' ? 'bg-[#D2E823]/40 text-[#1E2330] border-[#1E2330]/15' :
                        'bg-[#FEF3C7] text-[#92400E] border-[#F59E0B]/20'
                      }`}>
                        {item.status}
                      </span>
                    </div>
                    {item.notes && <p className="text-xs text-[#676B5F] italic mt-1">&ldquo;{item.notes}&rdquo;</p>}
                  </div>
                ))
              ) : (
                <p className="text-xs text-[#676B5F] text-center py-8 bg-[#F7F7F5] rounded-2xl border border-[#E0E2D9] font-semibold">
                  Belum ada catatan penilaian sholat &amp; doa.
                </p>
              )}
            </div>
          </div>

          <div className="pt-4 border-t border-[#EAECE6] mt-4">
            <Link
              href="/wali/laporan"
              className="flex items-center justify-center gap-1.5 w-full text-center py-3 lt-btn-outline font-extrabold rounded-full text-xs"
            >
              <span className="material-symbols-outlined text-[16px]">visibility</span>
              Lihat Detail Sholat &amp; Doa
            </Link>
          </div>
        </div>

        {/* Kehadiran (Absensi) Card */}
        <div className="lt-card rounded-[28px] p-6 flex flex-col justify-between">
          <div>
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-extrabold text-[#1E2330] flex items-center gap-2">
                <img src="/assets/icon-absensi.png" alt="" className="w-7 h-7 object-contain" />
                Kehadiran (30 Hari Terakhir)
              </h3>
              <span className="text-xs font-extrabold text-[#254F1A] bg-[#D1FADF] px-3 py-1 rounded-full">{attendanceRate}% Hadir</span>
            </div>

            <div className="grid grid-cols-4 gap-2 mb-6">
              <div className="bg-[#D1FADF] rounded-2xl p-3 text-center border border-[#254F1A]/15">
                <p className="text-2xl font-black text-[#254F1A]">{hadirCount}</p>
                <p className="text-[10px] uppercase font-extrabold text-[#254F1A] mt-1">Hadir</p>
              </div>
              <div className="bg-[#E0F2FE] rounded-2xl p-3 text-center border border-[#0369A1]/15">
                <p className="text-2xl font-black text-[#0369A1]">{izinCount}</p>
                <p className="text-[10px] uppercase font-extrabold text-[#0369A1] mt-1">Izin</p>
              </div>
              <div className="bg-[#FEF3C7] rounded-2xl p-3 text-center border border-[#92400E]/15">
                <p className="text-2xl font-black text-[#92400E]">{sakitCount}</p>
                <p className="text-[10px] uppercase font-extrabold text-[#92400E] mt-1">Sakit</p>
              </div>
              <div className="bg-[#FEE4E2] rounded-2xl p-3 text-center border border-[#B42318]/15">
                <p className="text-2xl font-black text-[#B42318]">{alpaCount}</p>
                <p className="text-[10px] uppercase font-extrabold text-[#B42318] mt-1">Alpa</p>
              </div>
            </div>

            <div>
              <h4 className="text-xs font-extrabold text-[#1E2330] mb-2">Riwayat Absensi Terbaru</h4>
              <div className="space-y-2">
                {recentAttendance.slice(0, 3).map((att: any) => (
                  <div key={att.id} className="flex justify-between items-center text-xs p-2.5 rounded-xl bg-[#F7F7F5] border border-[#E0E2D9]">
                    <span className="text-[#676B5F] font-semibold">{formatDate(att.date)}</span>
                    <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold ${
                      att.status === 'Hadir' ? 'bg-[#D1FADF] text-[#254F1A]' :
                      att.status === 'Izin' ? 'bg-[#E0F2FE] text-[#0369A1]' :
                      att.status === 'Sakit' ? 'bg-[#FEF3C7] text-[#92400E]' :
                      'bg-[#FEE4E2] text-[#B42318]'
                    }`}>
                      {att.status}
                    </span>
                  </div>
                ))}
                {recentAttendance.length === 0 && <p className="text-xs text-[#676B5F] text-center py-2 font-semibold">Belum ada riwayat.</p>}
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-[#EAECE6] mt-4">
            <Link
              href="/wali/presensi"
              className="flex items-center justify-center gap-1.5 w-full text-center py-3 lt-btn-outline font-extrabold rounded-full text-xs"
            >
              <span className="material-symbols-outlined text-[16px]">calendar_month</span>
              Detail Kalender Absensi
            </Link>
          </div>
        </div>
      </div>

      {/* Grid Row 3: SPP Payments Card */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="lt-card rounded-[28px] p-6 md:col-span-2">
          <h3 className="text-lg font-extrabold text-[#1E2330] flex items-center gap-2 mb-4">
            <img src="/assets/icon-bayar.png" alt="" className="w-7 h-7 object-contain" />
            Administrasi SPP (3 Bulan Terakhir)
          </h3>

          {payments.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {payments.map((payment: any) => (
                <div key={payment.id} className="flex justify-between items-center p-4 border border-[#E0E2D9] rounded-2xl bg-[#F7F7F5]">
                  <div className="flex items-center gap-3">
                    <div className={`w-10 h-10 rounded-full flex items-center justify-center ${
                      payment.status === 'Lunas' ? 'bg-[#D1FADF] text-[#254F1A]' : 'bg-[#FEE4E2] text-[#B42318]'
                    }`}>
                      <span className="material-symbols-outlined text-[20px]">
                        {payment.status === 'Lunas' ? 'check_circle' : 'pending'}
                      </span>
                    </div>
                    <div>
                      <p className="font-extrabold text-[#1E2330] text-xs">
                        {payment.month} {payment.year}
                      </p>
                      <p className="text-[10px] text-[#676B5F] font-semibold">
                        {payment.payment_type && payment.payment_type !== 'SPP' ? payment.payment_type : 'SPP Bulanan'}
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="font-extrabold text-[#1E2330] text-xs">{formatRupiah(payment.amount)}</p>
                    <p className={`text-[10px] font-extrabold mt-0.5 ${
                      payment.status === 'Lunas' ? 'text-[#254F1A]' : 'text-[#B42318]'
                    }`}>
                      {payment.status.toUpperCase()}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-[#676B5F] text-center py-8 font-semibold text-sm">Belum ada catatan SPP.</p>
          )}
        </div>
      </div>

      {/* Floating WhatsApp Action Button */}
      <a
        href={waLink}
        target="_blank"
        rel="noopener noreferrer"
        className="fixed bottom-24 right-6 flex items-center gap-2 bg-[#43E660] hover:bg-[#32d650] text-[#1E2330] border-2 border-[#1E2330] px-5 py-3 rounded-full shadow-[0_4px_0_#1E2330] transition-all hover:-translate-y-1 active:scale-95 z-40 text-xs font-extrabold"
      >
        <svg className="w-5 h-5 fill-current" viewBox="0 0 24 24">
          <path d="M.057 24l1.687-6.163c-1.041-1.804-1.588-3.849-1.587-5.946C.06 5.348 5.397.01 12.008.01c3.202.001 6.212 1.246 8.477 3.513 2.262 2.268 3.507 5.28 3.505 8.484-.004 6.657-5.34 11.997-11.953 11.997-2.005-.001-3.973-.502-5.724-1.455L0 24zm6.835-3c1.654.983 3.226 1.487 4.967 1.488 5.485 0 9.948-4.468 9.95-9.956.002-2.656-1.03-5.153-2.906-7.03C16.223 3.626 13.731 2.593 11.08 2.59c-5.484 0-9.946 4.467-9.948 9.953-.001 1.76.495 3.328 1.492 4.97L1.61 21.05l3.856-1.417c1.371.748 2.68 1.134 4.095 1.134H11.08zM17.47 14.39c-.3-.149-1.77-.874-2.03-.972-.27-.099-.46-.149-.66.149-.19.3-.76.972-.93 1.16-.18.199-.36.229-.66.079-1.2-.59-2.06-1.04-2.88-2.45-.22-.38.22-.35.63-1.16.07-.15.03-.28-.01-.38-.05-.1-.46-1.11-.63-1.53-.17-.41-.36-.35-.5-.35H9.42c-.17 0-.44.06-.67.3-.23.25-.89.87-.89 2.12 0 1.25.91 2.45 1.03 2.62.13.17 1.79 2.73 4.33 3.82.6.26 1.08.41 1.45.53.61.19 1.16.16 1.6.1.49-.07 1.77-.72 2.02-1.42.25-.7.25-1.3.17-1.42-.07-.13-.27-.2-.57-.35z"/>
        </svg>
        Hubungi Ustaz
      </a>
    </div>
  );
}
