'use client';

import { useState, useMemo } from 'react';
import Link from 'next/link';
import { addStudent, updateStudent, deleteStudent, getStudents } from '@/lib/actions';
import { downloadStyledExcel } from '@/lib/excelExport';

export default function SantriClient({ initialStudents, classes }: { initialStudents: any[], classes: string[] }) {
  const [students, setStudents] = useState(initialStudents);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<'add' | 'edit'>('add');
  const [selectedStudent, setSelectedStudent] = useState<any>(null);

  const [search, setSearch] = useState('');
  const [classFilter, setClassFilter] = useState('Semua');

  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error', text: string } | null>(null);

  // Count how many students share each wali_santri_id to highlight siblings
  const waliCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const s of students) {
      if (s.wali_santri_id) {
        const key = String(s.wali_santri_id);
        counts[key] = (counts[key] || 0) + 1;
      }
    }
    return counts;
  }, [students]);

  const handleExportExcel = async () => {
    const rows = students.map((student, idx) => ({
      no: idx + 1,
      name: student.name,
      studentClass: student.class || '-',
      siblingStatus:
        student.wali_santri_id && waliCounts[String(student.wali_santri_id)] > 1
          ? 'Bersaudara'
          : 'Mandiri',
      parentName: student.parent_name || '-',
      phone: student.phone || '-',
      address: student.address || '-',
      createdAt: student.created_at
        ? new Date(student.created_at).toLocaleDateString('id-ID')
        : '-',
    }));

    await downloadStyledExcel(
      `Data_Santri_${new Date().toISOString().split('T')[0]}.xlsx`,
      [
        {
          sheetName: 'Data Santri',
          title: 'DATA SANTRI - TPQ DARUL IKHLAS',
          subtitle: `Total ${students.length} Santri Terdaftar`,
          columns: [
            { header: 'No', key: 'no', minWidth: 6, maxWidth: 8, align: 'center' },
            { header: 'Nama Santri', key: 'name', minWidth: 22, maxWidth: 32, align: 'left' },
            { header: 'Kelas', key: 'studentClass', minWidth: 12, maxWidth: 16, align: 'center' },
            { header: 'Status', key: 'siblingStatus', minWidth: 14, maxWidth: 18, align: 'center', isStatusBadge: true },
            { header: 'Orang Tua / Wali', key: 'parentName', minWidth: 20, maxWidth: 28, align: 'left' },
            { header: 'No. Telepon', key: 'phone', minWidth: 14, maxWidth: 18, align: 'center' },
            { header: 'Alamat', key: 'address', minWidth: 22, maxWidth: 38, align: 'left', wrapText: true },
            { header: 'Terdaftar', key: 'createdAt', minWidth: 13, maxWidth: 16, align: 'center' },
          ],
          rows,
        },
      ]
    );
  };

  const handleSearch = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const result = await getStudents(search, classFilter);
    setStudents(result);
  };

  const openAddModal = () => {
    setModalMode('add');
    setSelectedStudent(null);
    setIsModalOpen(true);
    setMessage(null);
  };

  const openEditModal = (student: any) => {
    setModalMode('edit');
    setSelectedStudent(student);
    setIsModalOpen(true);
    setMessage(null);
  };

  const closeModal = () => {
    setIsModalOpen(false);
  };

  const handleSubmit = async (formData: FormData) => {
    setLoading(true);
    setMessage(null);
    let result: any;

    if (modalMode === 'add') {
      result = await addStudent(formData);
    } else {
      formData.append('id', selectedStudent.id);
      result = await updateStudent(formData);
    }

    if (result?.error) {
      setMessage({ type: 'error', text: result.error });
    } else {
      setMessage({
        type: 'success',
        text: modalMode === 'add'
          ? `Santri berhasil ditambahkan. Akun Wali: ${result?.email}`
          : 'Data santri berhasil diubah.'
      });
      setTimeout(() => {
        closeModal();
        handleSearch();
      }, 2000);
    }
    setLoading(false);
  };

  const handleDelete = async (id: number, name: string) => {
    if (confirm(`Apakah Anda yakin ingin menghapus santri ${name}? Data absen dan SPP juga akan terhapus.`)) {
      const result = await deleteStudent(id);
      if (result.error) {
        alert(result.error);
      } else {
        handleSearch();
      }
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-[#D2E823]/40 border border-[#1E2330]/15 p-1.5 flex items-center justify-center shrink-0">
            <img src="/assets/icon-santri.png" alt="Santri" className="w-full h-full object-contain" />
          </div>
          <div>
            <h2 className="text-2xl font-extrabold text-[#1E2330] tracking-tight">Manajemen Santri</h2>
            <p className="text-[#676B5F] text-sm font-semibold">Total {students.length} santri terdaftar</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2.5 w-full md:w-auto">
          <Link
            href="/santri/bersaudara"
            className="bg-[#E9C0E9] hover:bg-[#dfaee0] text-[#1E2330] border-[1.5px] border-[#1E2330] shadow-[0_3px_0_#1E2330] hover:-translate-y-0.5 active:translate-y-0.5 px-4 py-2.5 rounded-full flex items-center gap-2 font-extrabold text-xs transition-all cursor-pointer"
          >
            <img src="/assets/icon-santri.png" alt="" className="w-5 h-5 object-contain" />
            Bersaudara
          </Link>
          <button
            onClick={handleExportExcel}
            className="lt-btn-outline px-4 py-2.5 rounded-full flex items-center gap-2 font-extrabold text-xs cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px] text-[#254F1A]">download</span>
            Export Excel
          </button>
          <button
            onClick={openAddModal}
            className="lt-btn-lime px-5 py-2.5 rounded-full flex items-center gap-2 font-extrabold text-xs cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]">person_add</span>
            Tambah Santri
          </button>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="lt-card rounded-[28px] p-4">
        <form onSubmit={handleSearch} className="flex flex-col md:flex-row gap-3">
          <div className="flex-grow relative">
            <span className="material-symbols-outlined absolute left-3.5 top-1/2 -translate-y-1/2 text-[#676B5F] text-[20px]">search</span>
            <input
              type="text"
              placeholder="Cari nama santri..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-11 pr-4 py-3 rounded-full border-[1.5px] border-[#D5D8CE] bg-[#F3F3F1] focus:bg-white text-[#1E2330] placeholder-[#8E9285] text-sm font-semibold focus:border-[#1E2330] focus:ring-2 focus:ring-[#D2E823] outline-none transition-all"
            />
          </div>
          <select
            value={classFilter}
            onChange={(e) => {
              setClassFilter(e.target.value);
            }}
            className="px-5 py-3 rounded-full border-[1.5px] border-[#D5D8CE] bg-[#F3F3F1] focus:bg-white text-[#1E2330] text-sm font-bold focus:border-[#1E2330] focus:ring-2 focus:ring-[#D2E823] outline-none cursor-pointer"
          >
            <option value="Semua" className="bg-white text-[#1E2330]">Semua Kelas</option>
            {classes.map(c => (
              <option key={c} value={c} className="bg-white text-[#1E2330]">{c}</option>
            ))}
          </select>
          <button type="submit" className="lt-btn-dark px-6 py-3 rounded-full font-extrabold text-xs cursor-pointer">
            Filter
          </button>
        </form>
      </div>

      {/* Data Table */}
      <div className="lt-card rounded-[28px] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#F7F7F5] text-[#676B5F] text-xs uppercase tracking-wider border-b border-[#E0E2D9]">
                <th className="px-6 py-4 font-extrabold">Santri</th>
                <th className="px-6 py-4 font-extrabold">Kelas</th>
                <th className="px-6 py-4 font-extrabold">Kontak Wali</th>
                <th className="px-6 py-4 font-extrabold">Alamat</th>
                <th className="px-6 py-4 font-extrabold text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EAECE6]">
              {students.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-6 py-12 text-center text-[#676B5F] text-sm font-semibold">
                    Tidak ada data santri ditemukan.
                  </td>
                </tr>
              ) : (
                students.map((student) => (
                  <tr key={student.id} className="hover:bg-[#F7F7F5] transition-colors">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full bg-[#254F1A] text-[#D2E823] font-extrabold text-xs flex items-center justify-center shadow-xs">
                          {student.name.substring(0, 2).toUpperCase()}
                        </div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-extrabold text-[#1E2330] text-sm">{student.name}</span>
                          {student.wali_santri_id && waliCounts[String(student.wali_santri_id)] > 1 && (
                            <span className="bg-[#E9C0E9] text-[#1E2330] border border-[#1E2330]/15 px-2 py-0.5 rounded-full text-[10px] font-extrabold">
                              Bersaudara ({waliCounts[String(student.wali_santri_id)]})
                            </span>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-sm">
                      <span className="bg-[#D1FADF] text-[#254F1A] border border-[#254F1A]/15 px-3 py-1 rounded-full text-xs font-extrabold">
                        {student.class}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-sm">
                      <p className="font-bold text-[#1E2330]">{student.parent_name}</p>
                      <p className="text-[#676B5F] text-xs font-mono">{student.phone || '-'}</p>
                    </td>
                    <td className="px-6 py-4 text-sm text-[#676B5F] font-medium max-w-[200px] truncate" title={student.address}>
                      {student.address || '-'}
                    </td>
                    <td className="px-6 py-4 text-right">
                      <button onClick={() => openEditModal(student)} className="text-[#0369A1] hover:bg-[#E0F2FE] p-2 rounded-full transition-all active:scale-90 mr-1 cursor-pointer">
                        <span className="material-symbols-outlined text-[20px]">edit</span>
                      </button>
                      <button onClick={() => handleDelete(student.id, student.name)} className="text-[#D92D20] hover:bg-[#FEE4E2] p-2 rounded-full transition-all active:scale-90 cursor-pointer">
                        <span className="material-symbols-outlined text-[20px]">delete</span>
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-[#1E2330]/50 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
          <div className="bg-white rounded-[32px] shadow-[0_12px_0_#1E2330] border-2 border-[#1E2330] w-full max-w-md max-h-[90vh] overflow-y-auto lt-enter">
            <div className="p-6">
              <div className="flex justify-between items-center mb-6 border-b border-[#EAECE6] pb-4">
                <h3 className="text-lg font-extrabold text-[#1E2330]">
                  {modalMode === 'add' ? 'Tambah Santri' : 'Edit Santri'}
                </h3>
                <button onClick={closeModal} className="text-[#676B5F] hover:text-[#1E2330] hover:bg-[#F3F3F1] p-1.5 rounded-full transition-colors cursor-pointer">
                  <span className="material-symbols-outlined text-[20px]">close</span>
                </button>
              </div>

              {message && (
                <div className={`p-3.5 rounded-2xl text-xs font-bold mb-4 border ${message.type === 'error' ? 'bg-[#FEE4E2] border-[#FECDCA] text-[#B42318]' : 'bg-[#D1FADF] border-[#A6F4C5] text-[#254F1A]'}`}>
                  {message.text}
                </div>
              )}

              <form action={handleSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-extrabold uppercase tracking-wider text-[#676B5F] mb-1.5">Nama Lengkap</label>
                  <input type="text" name="name" defaultValue={selectedStudent?.name} required className="w-full px-4 py-3 bg-[#F3F3F1] focus:bg-white border-[1.5px] border-[#D5D8CE] text-[#1E2330] rounded-2xl focus:ring-2 focus:ring-[#D2E823] focus:border-[#1E2330] outline-none text-sm font-semibold" />
                </div>
                <div>
                  <label className="block text-xs font-extrabold uppercase tracking-wider text-[#676B5F] mb-1.5">Kelas</label>
                  <input type="text" name="class" defaultValue={selectedStudent?.class} required className="w-full px-4 py-3 bg-[#F3F3F1] focus:bg-white border-[1.5px] border-[#D5D8CE] text-[#1E2330] rounded-2xl focus:ring-2 focus:ring-[#D2E823] focus:border-[#1E2330] outline-none text-sm font-semibold" />
                </div>
                <div>
                  <label className="block text-xs font-extrabold uppercase tracking-wider text-[#676B5F] mb-1.5">Nama Wali Santri</label>
                  <input type="text" name="parent_name" defaultValue={selectedStudent?.parent_name} placeholder="Contoh: Bpk. Budi" className="w-full px-4 py-3 bg-[#F3F3F1] focus:bg-white border-[1.5px] border-[#D5D8CE] text-[#1E2330] rounded-2xl focus:ring-2 focus:ring-[#D2E823] focus:border-[#1E2330] outline-none text-sm font-semibold" />
                </div>
                <div>
                  <label className="block text-xs font-extrabold uppercase tracking-wider text-[#676B5F] mb-1.5">Nomor WA Wali</label>
                  <input type="text" name="phone" defaultValue={selectedStudent?.phone} className="w-full px-4 py-3 bg-[#F3F3F1] focus:bg-white border-[1.5px] border-[#D5D8CE] text-[#1E2330] rounded-2xl focus:ring-2 focus:ring-[#D2E823] focus:border-[#1E2330] outline-none text-sm font-semibold" />
                </div>
                <div>
                  <label className="block text-xs font-extrabold uppercase tracking-wider text-[#676B5F] mb-1.5">Alamat</label>
                  <textarea name="address" defaultValue={selectedStudent?.address} rows={2} className="w-full px-4 py-3 bg-[#F3F3F1] focus:bg-white border-[1.5px] border-[#D5D8CE] text-[#1E2330] rounded-2xl focus:ring-2 focus:ring-[#D2E823] focus:border-[#1E2330] outline-none text-sm font-semibold"></textarea>
                </div>

                <div className="pt-4 flex gap-3">
                  <button type="button" onClick={closeModal} className="flex-1 lt-btn-outline py-3 rounded-full font-extrabold text-xs cursor-pointer">
                    Batal
                  </button>
                  <button type="submit" disabled={loading} className="flex-1 lt-btn-lime py-3 rounded-full font-extrabold text-xs disabled:opacity-50 cursor-pointer">
                    {loading ? 'Menyimpan...' : 'Simpan'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
