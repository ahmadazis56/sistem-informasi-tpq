'use client';

import { useState } from 'react';
import { getAttendance, saveAttendance, getTeacherAttendance, saveTeacherAttendance } from '@/lib/actions';
import { downloadStyledExcel } from '@/lib/excelExport';

export default function AbsensiClient({
  initialAttendance,
  initialTeacherAttendance,
  classes,
  initialDate
}: {
  initialAttendance: any[];
  initialTeacherAttendance: any[];
  classes: string[];
  initialDate: string;
}) {
  const [attendance, setAttendance] = useState(initialAttendance);
  const [teacherAttendance, setTeacherAttendance] = useState(initialTeacherAttendance);
  const [activeTab, setActiveTab] = useState<'santri' | 'ustadz'>('santri');
  const [date, setDate] = useState(initialDate);
  const [classFilter, setClassFilter] = useState('Semua Kelas');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const handleExportExcel = async () => {
    if (activeTab === 'santri') {
      const rows = attendance.map((student, idx) => ({
        no: idx + 1,
        date,
        name: student.name,
        studentClass: student.class || '-',
        status: student.status || 'Belum Diisi',
      }));
      await downloadStyledExcel(
        `Absensi_Santri_${classFilter.replace(/[^a-zA-Z0-9]/g, '_')}_${date}.xlsx`,
        [
          {
            sheetName: 'Absensi Santri',
            title: 'LAPORAN KEHADIRAN SANTRI - TPQ DARUL IKHLAS',
            subtitle: `Tanggal: ${date} | Kelas: ${classFilter} | Total: ${attendance.length} Santri`,
            columns: [
              { header: 'No', key: 'no', minWidth: 6, maxWidth: 8, align: 'center' },
              { header: 'Tanggal', key: 'date', minWidth: 13, maxWidth: 16, align: 'center' },
              { header: 'Nama Santri', key: 'name', minWidth: 24, maxWidth: 34, align: 'left' },
              { header: 'Kelas', key: 'studentClass', minWidth: 12, maxWidth: 16, align: 'center' },
              { header: 'Status Kehadiran', key: 'status', minWidth: 18, maxWidth: 22, align: 'center', isStatusBadge: true },
            ],
            rows,
          },
        ]
      );
    } else {
      const rows = teacherAttendance.map((teacher, idx) => ({
        no: idx + 1,
        date,
        name: teacher.name,
        role: 'Ustaz/Guru',
        status: teacher.status || 'Belum Diisi',
      }));
      await downloadStyledExcel(`Absensi_Ustaz_${date}.xlsx`, [
        {
          sheetName: 'Absensi Ustaz',
          title: 'LAPORAN KEHADIRAN USTAZ - TPQ DARUL IKHLAS',
          subtitle: `Tanggal: ${date} | Total: ${teacherAttendance.length} Ustaz/Guru`,
          columns: [
            { header: 'No', key: 'no', minWidth: 6, maxWidth: 8, align: 'center' },
            { header: 'Tanggal', key: 'date', minWidth: 13, maxWidth: 16, align: 'center' },
            { header: 'Nama Ustaz/Guru', key: 'name', minWidth: 24, maxWidth: 34, align: 'left' },
            { header: 'Peran', key: 'role', minWidth: 14, maxWidth: 18, align: 'center' },
            { header: 'Status Kehadiran', key: 'status', minWidth: 18, maxWidth: 22, align: 'center', isStatusBadge: true },
          ],
          rows,
        },
      ]);
    }
  };

  // Linktree high-contrast pill status colors
  const statusColors: Record<string, string> = {
    'Hadir': 'bg-[#D2E823] text-[#1E2330] border-[#1E2330] shadow-[0_2px_0_#1E2330] lt-pop',
    'Izin': 'bg-[#E0F2FE] text-[#0369A1] border-[#0369A1] shadow-[0_2px_0_#0369A1] lt-pop',
    'Sakit': 'bg-[#FEF3C7] text-[#92400E] border-[#92400E] shadow-[0_2px_0_#92400E] lt-pop',
    'Alpa': 'bg-[#FEE4E2] text-[#B42318] border-[#B42318] shadow-[0_2px_0_#B42318] lt-pop',
  };

  const handleDateChange = async (newDate: string) => {
    setDate(newDate);
    setLoading(true);
    const studentResult = await getAttendance(newDate, classFilter);
    const teacherResult = await getTeacherAttendance(newDate);
    setAttendance(studentResult);
    setTeacherAttendance(teacherResult);
    setLoading(false);
    setMessage(null);
  };

  const handleClassFilterChange = async (newClass: string) => {
    setClassFilter(newClass);
    setLoading(true);
    const result = await getAttendance(date, newClass);
    setAttendance(result);
    setLoading(false);
    setMessage(null);
  };

  const handleStatusChange = (studentId: number, newStatus: string) => {
    setAttendance(prev => prev.map(student => {
      if (student.student_id === studentId) {
        return { ...student, status: newStatus };
      }
      return student;
    }));
  };

  const handleTeacherStatusChange = (teacherId: number, newStatus: string) => {
    setTeacherAttendance(prev => prev.map(teacher => {
      if (teacher.teacher_id === teacherId) {
        return { ...teacher, status: newStatus };
      }
      return teacher;
    }));
  };

  const handleSave = async () => {
    setLoading(true);
    setMessage(null);

    const records = attendance
      .filter(a => a.status)
      .map(a => ({
        studentId: a.student_id,
        date: date,
        status: a.status
      }));

    if (records.length === 0) {
      setMessage({ type: 'error', text: 'Tidak ada absensi yang diisi.' });
      setLoading(false);
      return;
    }

    const result = await saveAttendance(records);
    if (result.error) {
      setMessage({ type: 'error', text: result.error });
    } else {
      setMessage({ type: 'success', text: 'Absensi berhasil disimpan.' });
      setTimeout(() => setMessage(null), 3000);
    }
    setLoading(false);
  };

  const handleSaveTeacher = async () => {
    setLoading(true);
    setMessage(null);

    const records = teacherAttendance
      .filter(a => a.status)
      .map(a => ({
        teacherId: a.teacher_id,
        date: date,
        status: a.status
      }));

    if (records.length === 0) {
      setMessage({ type: 'error', text: 'Tidak ada absensi ustaz yang diisi.' });
      setLoading(false);
      return;
    }

    const result = await saveTeacherAttendance(records);
    if (result.error) {
      setMessage({ type: 'error', text: result.error });
    } else {
      setMessage({ type: 'success', text: 'Absensi ustaz berhasil disimpan.' });
      setTimeout(() => setMessage(null), 3000);
    }
    setLoading(false);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-[#D1FADF] border border-[#254F1A]/15 p-1.5 flex items-center justify-center shrink-0">
            <img
              src={activeTab === 'santri' ? '/assets/icon-absensi.png' : '/assets/icon-santri.png'}
              alt="Absensi"
              className="w-full h-full object-contain"
            />
          </div>
          <div>
            <h2 className="text-2xl font-extrabold text-[#1E2330] tracking-tight">
              {activeTab === 'santri' ? 'Kehadiran Santri' : 'Kehadiran Ustaz'}
            </h2>
            <p className="text-[#676B5F] text-sm font-semibold">
              {activeTab === 'santri'
                ? 'Catat absensi santri per kelas.'
                : 'Catat absensi ustaz dan ustadzah TPQ.'}
            </p>
          </div>
        </div>

        <div className="flex gap-3 w-full md:w-auto">
          <input
            type="date"
            value={date}
            onChange={(e) => handleDateChange(e.target.value)}
            className="px-4 py-2.5 bg-white border-[1.5px] border-[#D5D8CE] text-[#1E2330] font-bold rounded-full text-sm focus:ring-2 focus:ring-[#D2E823] focus:border-[#1E2330] outline-none"
          />
          {activeTab === 'santri' && (
            <select
              value={classFilter}
              onChange={(e) => handleClassFilterChange(e.target.value)}
              className="px-4 py-2.5 bg-white border-[1.5px] border-[#D5D8CE] text-[#1E2330] font-bold rounded-full text-sm focus:ring-2 focus:ring-[#D2E823] focus:border-[#1E2330] outline-none cursor-pointer"
            >
              <option value="Semua Kelas" className="bg-white text-[#1E2330]">Semua Kelas</option>
              {classes.map(c => <option key={c} value={c} className="bg-white text-[#1E2330]">{c}</option>)}
            </select>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="inline-flex p-1.5 bg-white rounded-full border-[1.5px] border-[#E0E2D9] shadow-xs">
        <button
          onClick={() => setActiveTab('santri')}
          className={`px-6 py-2.5 text-xs font-extrabold rounded-full flex items-center gap-2 transition-all cursor-pointer ${
            activeTab === 'santri'
              ? 'bg-[#D2E823] text-[#1E2330] border-[1.5px] border-[#1E2330] shadow-[0_2px_0_#1E2330]'
              : 'text-[#676B5F] hover:text-[#1E2330]'
          }`}
        >
          <img src="/assets/icon-absensi.png" alt="" className="w-5 h-5 object-contain" />
          Absensi Santri
        </button>
        <button
          onClick={() => setActiveTab('ustadz')}
          className={`px-6 py-2.5 text-xs font-extrabold rounded-full flex items-center gap-2 transition-all cursor-pointer ${
            activeTab === 'ustadz'
              ? 'bg-[#D2E823] text-[#1E2330] border-[1.5px] border-[#1E2330] shadow-[0_2px_0_#1E2330]'
              : 'text-[#676B5F] hover:text-[#1E2330]'
          }`}
        >
          <img src="/assets/icon-santri.png" alt="" className="w-5 h-5 object-contain" />
          Absensi Ustaz
        </button>
      </div>

      {/* Alert Message */}
      {message && (
        <div className={`p-4 rounded-2xl flex items-center gap-2 text-xs font-bold border lt-enter ${message.type === 'success' ? 'bg-[#D1FADF] border-[#A6F4C5] text-[#254F1A]' : 'bg-[#FEE4E2] border-[#FECDCA] text-[#B42318]'}`}>
          <span className="material-symbols-outlined text-[20px]">{message.type === 'success' ? 'check_circle' : 'error'}</span>
          {message.text}
        </div>
      )}

      {/* Attendance List Card */}
      <div className="lt-card rounded-[28px] overflow-hidden">
        <div className="p-4 bg-[#F7F7F5] border-b border-[#E0E2D9] flex flex-wrap justify-between items-center gap-3">
          <h3 className="font-extrabold text-[#1E2330] text-sm">
            {activeTab === 'santri'
              ? `Daftar Santri (${attendance.length})`
              : `Daftar Ustaz (${teacherAttendance.length})`}
          </h3>
          <div className="flex gap-2">
            <button
              onClick={handleExportExcel}
              className="lt-btn-outline px-4 py-2 rounded-full flex items-center gap-2 font-extrabold text-xs cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px] text-[#254F1A]">download</span>
              Export Excel
            </button>
            <button
              onClick={activeTab === 'santri' ? handleSave : handleSaveTeacher}
              disabled={loading}
              className="lt-btn-lime px-5 py-2 rounded-full flex items-center gap-2 font-extrabold text-xs disabled:opacity-50 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]">save</span>
              {loading ? 'Menyimpan...' : 'Simpan Absensi'}
            </button>
          </div>
        </div>

        <div className="divide-y divide-[#EAECE6]">
          {activeTab === 'santri' ? (
            attendance.length === 0 ? (
              <div className="p-8 text-center text-[#676B5F] text-sm font-semibold">
                Tidak ada santri di kelas ini.
              </div>
            ) : (
              attendance.map(student => (
                <div key={student.student_id} className="p-4 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 hover:bg-[#F7F7F5] transition-colors">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-[#254F1A] text-[#D2E823] font-extrabold text-xs flex items-center justify-center shadow-xs">
                      {student.name.substring(0, 2).toUpperCase()}
                    </div>
                    <div>
                      <p className="font-extrabold text-[#1E2330] text-sm">{student.name}</p>
                      <p className="text-xs text-[#254F1A] bg-[#D1FADF] border border-[#254F1A]/15 px-2.5 py-0.5 rounded-full inline-block mt-1 font-bold">{student.class}</p>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2 w-full md:w-auto">
                    {['Hadir', 'Izin', 'Sakit', 'Alpa'].map(status => {
                      const isActive = student.status === status;
                      return (
                        <button
                          key={status}
                          onClick={() => handleStatusChange(student.student_id, status)}
                          className={`flex-1 md:flex-none px-4 py-2 rounded-full border-[1.5px] text-xs font-extrabold transition-all active:scale-95 cursor-pointer ${
                            isActive
                              ? statusColors[status]
                              : 'bg-white border-[#D5D8CE] text-[#676B5F] hover:border-[#1E2330] hover:text-[#1E2330]'
                          }`}
                        >
                          {status}
                        </button>
                      )
                    })}
                  </div>
                </div>
              ))
            )
          ) : (
            teacherAttendance.length === 0 ? (
              <div className="p-8 text-center text-[#676B5F] text-sm font-semibold">
                Tidak ada ustaz terdaftar.
              </div>
            ) : (
              teacherAttendance.map(teacher => (
                <div key={teacher.teacher_id} className="p-4 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 hover:bg-[#F7F7F5] transition-colors">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-[#254F1A] text-[#D2E823] font-extrabold text-xs flex items-center justify-center shadow-xs">
                      {teacher.name.substring(0, 2).toUpperCase()}
                    </div>
                    <div>
                      <p className="font-extrabold text-[#1E2330] text-sm">{teacher.name}</p>
                      <p className="text-xs text-[#1E2330] bg-[#E9C0E9] px-2.5 py-0.5 rounded-full inline-block mt-1 font-bold">Ustaz/Guru</p>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2 w-full md:w-auto">
                    {['Hadir', 'Izin', 'Sakit', 'Alpa'].map(status => {
                      const isActive = teacher.status === status;
                      return (
                        <button
                          key={status}
                          onClick={() => handleTeacherStatusChange(teacher.teacher_id, status)}
                          className={`flex-1 md:flex-none px-4 py-2 rounded-full border-[1.5px] text-xs font-extrabold transition-all active:scale-95 cursor-pointer ${
                            isActive
                              ? statusColors[status]
                              : 'bg-white border-[#D5D8CE] text-[#676B5F] hover:border-[#1E2330] hover:text-[#1E2330]'
                          }`}
                        >
                          {status}
                        </button>
                      )
                    })}
                  </div>
                </div>
              ))
            )
          )}
        </div>
      </div>
    </div>
  );
}
