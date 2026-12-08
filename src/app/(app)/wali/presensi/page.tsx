import { getSession } from '@/lib/auth';
import { getWaliDashboard } from '@/lib/actions';
import { redirect } from 'next/navigation';
import Link from 'next/link';

export const metadata = {
  title: 'Riwayat Presensi - Darul Ikhlas',
};

const indonesianDays = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

function getDayName(dateStr: string) {
  const date = new Date(dateStr);
  return indonesianDays[date.getDay()];
}

function formatDate(dateStr: string) {
  const date = new Date(dateStr);
  return new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }).format(date);
}

export default async function WaliPresensiPage() {
  const session = await getSession();
  if (!session || session.role !== 'wali_santri') redirect('/login');

  const data = await getWaliDashboard(session.id);
  if (!data) {
    return (
      <div className="text-center py-20">
        <p className="text-[#676B5F] font-semibold">Belum ada data untuk ditampilkan.</p>
      </div>
    );
  }

  const { student, attendanceSummary, recentAttendance } = data;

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

  return (
    <div className="max-w-md mx-auto space-y-6 pb-12">
      {/* Breadcrumbs */}
      <nav className="text-xs text-[#676B5F] flex gap-1 items-center px-1 font-semibold">
        <Link href="/wali" className="hover:text-[#254F1A] transition-colors">Dashboard</Link>
        <span className="material-symbols-outlined text-[12px] text-[#A9AFA0]">chevron_right</span>
        <span className="text-[#1E2330] font-extrabold">Riwayat Presensi</span>
      </nav>

      <div>
        <h2 className="text-2xl font-extrabold text-[#1E2330] tracking-tight">Kehadiran Santri</h2>
        <p className="text-[#676B5F] text-sm font-semibold">Riwayat kehadiran kelas untuk <strong className="text-[#254F1A]">{student.name}</strong>.</p>
      </div>

      {/* Summary Box */}
      <div className="lt-card rounded-[28px] p-6">
        <div className="flex justify-between items-center mb-4 pb-3 border-b border-[#EAECE6]">
          <h3 className="font-extrabold text-[#1E2330] text-sm flex items-center gap-1.5">
            <span className="material-symbols-outlined text-[#254F1A] text-[18px]">analytics</span>
            Persentase Kehadiran
          </h3>
          <span className="text-xs font-extrabold text-[#254F1A] bg-[#D1FADF] px-3 py-1 rounded-full">
            {attendanceRate}% Hadir
          </span>
        </div>

        <div className="grid grid-cols-4 gap-2 mb-2">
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
        <p className="text-[10px] text-[#676B5F] text-center mt-2 font-semibold">Data dihitung dari 30 hari terakhir pembelajaran aktif.</p>
      </div>

      {/* Attendance History List */}
      <div className="lt-card rounded-[28px] p-6">
        <h3 className="text-lg font-extrabold text-[#1E2330] flex items-center gap-2 mb-4">
          <span className="material-symbols-outlined text-[#254F1A] text-[22px]">format_list_bulleted</span>
          Jurnal Absensi Harian
        </h3>

        {recentAttendance.length === 0 ? (
          <p className="text-[#676B5F] text-sm text-center py-8 font-semibold">Belum ada data kehadiran santri.</p>
        ) : (
          <div className="divide-y divide-[#EAECE6]">
            {recentAttendance.map((att: any) => (
              <div key={att.id} className="flex justify-between items-center py-3.5">
                <div>
                  <h4 className="font-extrabold text-[#1E2330] text-xs">
                    {getDayName(att.date)}, {formatDate(att.date)}
                  </h4>
                  <span className="text-[10px] text-[#676B5F] font-semibold">Jam Pembelajaran TPQ</span>
                </div>
                <span className={`px-3 py-1 rounded-full text-xs font-extrabold uppercase ${
                  att.status === 'Hadir' ? 'bg-[#D1FADF] text-[#254F1A]' :
                  att.status === 'Izin' ? 'bg-[#E0F2FE] text-[#0369A1]' :
                  att.status === 'Sakit' ? 'bg-[#FEF3C7] text-[#92400E]' :
                  'bg-[#FEE4E2] text-[#B42318]'
                }`}>
                  {att.status}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
