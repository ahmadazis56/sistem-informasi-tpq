'use client';

import { useState, useMemo } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  getSiblingManagementData,
  linkStudentsAsSiblings,
  unlinkStudentFromFamily,
} from '@/lib/actions';
import { downloadStyledExcel } from '@/lib/excelExport';
import SearchableSelect from '@/components/SearchableSelect';

export default function BersaudaraClient({ initialStudents }: { initialStudents: any[] }) {
  const router = useRouter();
  const [students, setStudents] = useState<any[]>(initialStudents);
  const [searchQuery, setSearchQuery] = useState('');

  // Modal / Form states for linking siblings
  const [isLinkModalOpen, setIsLinkModalOpen] = useState(false);
  const [primaryStudentId, setPrimaryStudentId] = useState<string | number>('');
  const [selectedToLinkIds, setSelectedToLinkIds] = useState<number[]>([]);
  const [memberSearch, setMemberSearch] = useState('');

  const [saving, setSaving] = useState(false);
  const [unlinkingId, setUnlinkingId] = useState<number | null>(null);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Build families grouped by wali_santri_id
  const { siblingFamilies, singleStudents } = useMemo(() => {
    const groups: Record<string, any[]> = {};
    const orphans: any[] = [];

    for (const s of students) {
      if (!s.wali_santri_id) {
        orphans.push(s);
      } else {
        const key = String(s.wali_santri_id);
        if (!groups[key]) groups[key] = [];
        groups[key].push(s);
      }
    }

    const multiFamilies: {
      waliId: number;
      waliName: string;
      waliEmail: string;
      phone: string;
      address: string;
      requiredSpp: number;
      members: any[];
    }[] = [];

    const singles: any[] = [...orphans];

    Object.entries(groups).forEach(([waliId, members]) => {
      if (members.length > 1) {
        const sortedMembers = [...members].sort((a, b) => a.name.localeCompare(b.name));
        const first = sortedMembers[0];
        multiFamilies.push({
          waliId: Number(waliId),
          waliName:
            first.parent_name ||
            first.wali_account_name ||
            `Keluarga ${first.name}`,
          waliEmail: first.wali_email || '-',
          phone: sortedMembers.find((m) => m.phone)?.phone || '-',
          address: sortedMembers.find((m) => m.address)?.address || '-',
          requiredSpp: sortedMembers.length >= 3 ? 75000 : 50000,
          members: sortedMembers,
        });
      } else if (members.length === 1) {
        singles.push(members[0]);
      }
    });

    multiFamilies.sort((a, b) => a.waliName.localeCompare(b.waliName));
    singles.sort((a, b) => a.name.localeCompare(b.name));

    return { siblingFamilies: multiFamilies, singleStudents: singles };
  }, [students]);

  const totalSiblingStudents = useMemo(
    () => siblingFamilies.reduce((sum, f) => sum + f.members.length, 0),
    [siblingFamilies]
  );

  // Filtered families for display
  const filteredFamilies = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return siblingFamilies;
    return siblingFamilies.filter(
      (f) =>
        f.waliName.toLowerCase().includes(q) ||
        f.waliEmail.toLowerCase().includes(q) ||
        f.members.some(
          (m) =>
            m.name.toLowerCase().includes(q) ||
            (m.class && m.class.toLowerCase().includes(q))
        )
    );
  }, [siblingFamilies, searchQuery]);

  // Candidates to link inside modal (excluding the primary student and already-same-family members)
  const primaryStudent = useMemo(
    () => students.find((s) => String(s.id) === String(primaryStudentId)) || null,
    [students, primaryStudentId]
  );

  const linkCandidates = useMemo(() => {
    const q = memberSearch.trim().toLowerCase();
    return students.filter((s) => {
      if (primaryStudent && String(s.id) === String(primaryStudent.id)) return false;
      if (
        primaryStudent?.wali_santri_id &&
        s.wali_santri_id &&
        Number(s.wali_santri_id) === Number(primaryStudent.wali_santri_id)
      ) {
        return false;
      }
      if (!q) return true;
      const handleExportExcel = async () => {
    const familyRows = filteredFamilies.map((family, idx) => ({
      no: idx + 1,
      waliName: family.waliName,
      waliEmail: family.waliEmail,
      phone: family.phone,
      memberCount: `${family.members.length} Anak`,
      requiredSpp: family.requiredSpp,
      membersList: family.members
        .map((m) => `${m.name} (${m.class || '-'})`)
        .join(', '),
    }));

    const familyMap = new Map<number, number>();
    siblingFamilies.forEach((f) => {
      familyMap.set(f.waliId, f.members.length);
    });

    const studentRows = students.map((s, idx) => {
      const count = s.wali_santri_id ? familyMap.get(Number(s.wali_santri_id)) || 1 : 1;
      return {
        no: idx + 1,
        name: s.name,
        studentClass: s.class || '-',
        familyStatus: count > 1 ? 'Bersaudara' : 'Mandiri',
        waliName: s.parent_name || s.wali_account_name || '-',
        address: s.address || '-',
      };
    });

    await downloadStyledExcel(
      `Data_Santri_Bersaudara_${new Date().toISOString().split('T')[0]}.xlsx`,
      [
        {
          sheetName: 'Keluarga Bersaudara',
          title: 'DAFTAR KELUARGA SANTRI BERSAUDARA - TPQ DARUL IKHLAS',
          subtitle: `Total: ${filteredFamilies.length} Keluarga (${totalSiblingStudents} Santri Bersaudara)`,
          columns: [
            { header: 'No', key: 'no', minWidth: 6, maxWidth: 8, align: 'center' },
            { header: 'Nama Wali', key: 'waliName', minWidth: 20, maxWidth: 28, align: 'left' },
            { header: 'Email Akun', key: 'waliEmail', minWidth: 22, maxWidth: 28, align: 'left' },
            { header: 'No. WA', key: 'phone', minWidth: 14, maxWidth: 18, align: 'center' },
            { header: 'Jumlah', key: 'memberCount', minWidth: 11, maxWidth: 14, align: 'center' },
            { header: 'Tarif SPP', key: 'requiredSpp', minWidth: 14, maxWidth: 18, align: 'right', numFmt: '"Rp "#,##0' },
            { header: 'Daftar Santri Bersaudara', key: 'membersList', minWidth: 32, maxWidth: 50, align: 'left', wrapText: true },
          ],
          rows: familyRows,
        },
        {
          sheetName: 'Rincian Per Santri',
          title: 'STATUS BERSAUDARA PER SANTRI - TPQ DARUL IKHLAS',
          subtitle: `Total: ${students.length} Santri`,
          columns: [
            { header: 'No', key: 'no', minWidth: 6, maxWidth: 8, align: 'center' },
            { header: 'Nama Santri', key: 'name', minWidth: 24, maxWidth: 32, align: 'left' },
            { header: 'Kelas', key: 'studentClass', minWidth: 12, maxWidth: 16, align: 'center' },
            { header: 'Status', key: 'familyStatus', minWidth: 15, maxWidth: 18, align: 'center', isStatusBadge: true },
            { header: 'Nama Wali', key: 'waliName', minWidth: 20, maxWidth: 28, align: 'left' },
            { header: 'Alamat', key: 'address', minWidth: 22, maxWidth: 36, align: 'left', wrapText: true },
          ],
          rows: studentRows,
        },
      ]
    );
  };

  return (
        s.name.toLowerCase().includes(q) ||
        (s.class && s.class.toLowerCase().includes(q)) ||
        (s.parent_name && s.parent_name.toLowerCase().includes(q))
      );
    });
  }, [students, primaryStudent, memberSearch]);

  const refreshData = async () => {
    const updated = await getSiblingManagementData();
    setStudents(updated);
    router.refresh();
  };

  const openLinkModal = (presetPrimaryId?: number) => {
    setPrimaryStudentId(presetPrimaryId ?? '');
    setSelectedToLinkIds([]);
    setMemberSearch('');
    setMessage(null);
    setIsLinkModalOpen(true);
  };

  const toggleCandidate = (studentId: number) => {
    setSelectedToLinkIds((prev) =>
      prev.includes(studentId)
        ? prev.filter((id) => id !== studentId)
        : [...prev, studentId]
    );
  };

  const handleConfirmLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!primaryStudentId || selectedToLinkIds.length === 0) return;

    setSaving(true);
    setMessage(null);

    const res = await linkStudentsAsSiblings(Number(primaryStudentId), selectedToLinkIds);
    if (res?.error) {
      setMessage({ type: 'error', text: res.error });
    } else {
      await refreshData();
      setIsLinkModalOpen(false);
      setMessage({
        type: 'success',
        text: `Berhasil menggabungkan ${res.linkedCount} santri menjadi bersaudara. Tarif SPP & akses akun wali otomatis tersinkron.`,
      });
    }
    setSaving(false);
  };

  const handleUnlink = async (student: any) => {
    const confirmed = window.confirm(
      `Pisahkan "${student.name}" dari kelompok bersaudara ini? Data hafalan, absensi, dan pembayaran tetap aman.`
    );
    if (!confirmed) return;

    setUnlinkingId(student.id);
    setMessage(null);
    const res = await unlinkStudentFromFamily(student.id);
    if (res?.error) {
      setMessage({ type: 'error', text: res.error });
    } else {
      await refreshData();
      setMessage({
        type: 'success',
        text: `"${student.name}" berhasil dipisahkan menjadi santri mandiri.`,
      });
    }
    setUnlinkingId(null);
  };

  const handleExportExcel = async () => {
    const familyRows = filteredFamilies.map((family, idx) => ({
      no: idx + 1,
      waliName: family.waliName,
      waliEmail: family.waliEmail,
      phone: family.phone,
      memberCount: `${family.members.length} Anak`,
      requiredSpp: family.requiredSpp,
      membersList: family.members
        .map((m) => `${m.name} (${m.class || '-'})`)
        .join(', '),
    }));

    const familyMap = new Map<number, number>();
    siblingFamilies.forEach((f) => {
      familyMap.set(f.waliId, f.members.length);
    });

    const studentRows = students.map((s, idx) => {
      const count = s.wali_santri_id ? familyMap.get(Number(s.wali_santri_id)) || 1 : 1;
      return {
        no: idx + 1,
        name: s.name,
        studentClass: s.class || '-',
        familyStatus: count > 1 ? 'Bersaudara' : 'Mandiri',
        waliName: s.parent_name || s.wali_account_name || '-',
        address: s.address || '-',
      };
    });

    await downloadStyledExcel(
      `Data_Santri_Bersaudara_${new Date().toISOString().split('T')[0]}.xlsx`,
      [
        {
          sheetName: 'Keluarga Bersaudara',
          title: 'DAFTAR KELUARGA SANTRI BERSAUDARA - TPQ DARUL IKHLAS',
          subtitle: `Total: ${filteredFamilies.length} Keluarga (${totalSiblingStudents} Santri Bersaudara)`,
          columns: [
            { header: 'No', key: 'no', minWidth: 6, maxWidth: 8, align: 'center' },
            { header: 'Nama Wali', key: 'waliName', minWidth: 20, maxWidth: 28, align: 'left' },
            { header: 'Email Akun', key: 'waliEmail', minWidth: 22, maxWidth: 28, align: 'left' },
            { header: 'No. WA', key: 'phone', minWidth: 14, maxWidth: 18, align: 'center' },
            { header: 'Jumlah', key: 'memberCount', minWidth: 11, maxWidth: 14, align: 'center' },
            { header: 'Tarif SPP', key: 'requiredSpp', minWidth: 14, maxWidth: 18, align: 'right', numFmt: '"Rp "#,##0' },
            { header: 'Daftar Santri Bersaudara', key: 'membersList', minWidth: 32, maxWidth: 50, align: 'left', wrapText: true },
          ],
          rows: familyRows,
        },
        {
          sheetName: 'Rincian Per Santri',
          title: 'STATUS BERSAUDARA PER SANTRI - TPQ DARUL IKHLAS',
          subtitle: `Total: ${students.length} Santri`,
          columns: [
            { header: 'No', key: 'no', minWidth: 6, maxWidth: 8, align: 'center' },
            { header: 'Nama Santri', key: 'name', minWidth: 24, maxWidth: 32, align: 'left' },
            { header: 'Kelas', key: 'studentClass', minWidth: 12, maxWidth: 16, align: 'center' },
            { header: 'Status', key: 'familyStatus', minWidth: 15, maxWidth: 18, align: 'center', isStatusBadge: true },
            { header: 'Nama Wali', key: 'waliName', minWidth: 20, maxWidth: 28, align: 'left' },
            { header: 'Alamat', key: 'address', minWidth: 22, maxWidth: 36, align: 'left', wrapText: true },
          ],
          rows: studentRows,
        },
      ]
    );
  };

  return (
    <div className="space-y-6 pb-10">
      {/* Breadcrumb & Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div className="space-y-2">
          <Link
            href="/santri"
            className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#254F1A] bg-white hover:bg-[#D2E823] border border-[#E0E2D9] hover:border-[#1E2330] px-3.5 py-1.5 rounded-full transition-all"
          >
            <span className="material-symbols-outlined text-[16px]">arrow_back</span>
            Kembali ke Manajemen Santri
          </Link>
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-[#E9C0E9] border border-[#1E2330]/15 p-1.5 flex items-center justify-center shrink-0">
              <img src="/assets/icon-santri.png" alt="Bersaudara" className="w-full h-full object-contain" />
            </div>
            <div>
              <h2 className="text-2xl font-extrabold text-[#1E2330] tracking-tight">
                Santri Bersaudara
              </h2>
              <p className="text-[#676B5F] text-sm font-semibold">
                Lihat kelompok santri sekandung/sekeluarga dan hubungkan jika ada saudara baru masuk.
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-2.5 w-full md:w-auto shrink-0">
          <button
            type="button"
            onClick={handleExportExcel}
            className="lt-btn-outline px-4 py-3 rounded-full flex items-center gap-2 font-extrabold text-xs cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px] text-[#254F1A]">download</span>
            Export Excel
          </button>
          <button
            type="button"
            onClick={() => openLinkModal()}
            className="lt-btn-lime px-5 py-3 rounded-full flex items-center gap-2 font-extrabold text-xs cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]">group_add</span>
            Gabungkan / Tambah Saudara
          </button>
        </div>
      </div>

      {/* Summary Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="lt-card rounded-[24px] p-5 flex items-center justify-between">
          <div>
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#676B5F]">
              Keluarga Bersaudara
            </p>
            <p className="text-2xl font-extrabold text-[#1E2330] mt-1">
              {siblingFamilies.length} Keluarga
            </p>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-[#E9C0E9] p-2 flex items-center justify-center">
            <img src="/assets/icon-santri.png" alt="" className="w-full h-full object-contain" />
          </div>
        </div>

        <div className="lt-card rounded-[24px] p-5 flex items-center justify-between">
          <div>
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#676B5F]">
              Total Santri Bersaudara
            </p>
            <p className="text-2xl font-extrabold text-[#254F1A] mt-1">
              {totalSiblingStudents} Santri
            </p>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-[#D2E823] p-2 flex items-center justify-center">
            <img src="/assets/icon-bayar.png" alt="" className="w-full h-full object-contain" />
          </div>
        </div>

        <div className="lt-card rounded-[24px] p-5 flex items-center justify-between">
          <div>
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#676B5F]">
              Santri Belum Terhubung
            </p>
            <p className="text-2xl font-extrabold text-[#1E2330] mt-1">
              {singleStudents.length} Santri
            </p>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-[#F3F3F1] border border-[#E0E2D9] p-2 flex items-center justify-center">
            <img src="/assets/icon-absensi.png" alt="" className="w-full h-full object-contain" />
          </div>
        </div>
      </div>

      {/* Feedback Banner */}
      {message && (
        <div
          className={`p-4 rounded-2xl flex items-center gap-2 text-xs font-bold border lt-enter ${
            message.type === 'success'
              ? 'bg-[#D1FADF] border-[#A6F4C5] text-[#254F1A]'
              : 'bg-[#FEE4E2] border-[#FECDCA] text-[#B42318]'
          }`}
        >
          <span className="material-symbols-outlined text-[20px]">
            {message.type === 'success' ? 'check_circle' : 'error'}
          </span>
          {message.text}
        </div>
      )}

      {/* Search Bar */}
      <div className="lt-card rounded-[28px] p-4 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="relative flex-grow">
          <span className="material-symbols-outlined absolute left-4 top-1/2 -translate-y-1/2 text-[#676B5F] text-[20px]">
            search
          </span>
          <input
            type="text"
            placeholder="Cari nama santri, nama wali, atau kelas..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-11 pr-4 py-3 rounded-full border-[1.5px] border-[#D5D8CE] bg-[#F3F3F1] focus:bg-white text-[#1E2330] placeholder-[#8E9285] text-sm font-semibold focus:border-[#1E2330] focus:ring-2 focus:ring-[#D2E823] outline-none transition-all"
          />
        </div>
        <div className="text-xs font-bold text-[#676B5F] bg-[#F7F7F5] border border-[#E0E2D9] px-4 py-2.5 rounded-full text-center">
          2 Saudara = <span className="text-[#254F1A] font-extrabold">Rp 50.000/keluarga</span> • 3+ Saudara ={' '}
          <span className="text-[#254F1A] font-extrabold">Rp 75.000/keluarga</span>
        </div>
      </div>

      {/* Sibling Families Grid */}
      {filteredFamilies.length === 0 ? (
        <div className="lt-card rounded-[28px] p-12 text-center space-y-3">
          <div className="w-16 h-16 mx-auto rounded-full bg-[#E9C0E9] border-2 border-[#1E2330] p-2.5 flex items-center justify-center">
            <img src="/assets/icon-santri.png" alt="" className="w-full h-full object-contain" />
          </div>
          <h3 className="text-base font-extrabold text-[#1E2330]">
            {searchQuery ? 'Keluarga Tidak Ditemukan' : 'Belum Ada Kelompok Santri Bersaudara'}
          </h3>
          <p className="text-xs text-[#676B5F] font-semibold max-w-md mx-auto">
            {searchQuery
              ? 'Coba kata kunci pencarian lain.'
              : 'Klik tombol "Gabungkan / Tambah Saudara" di atas untuk menghubungkan santri yang bersaudara.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {filteredFamilies.map((family) => (
            <div
              key={family.waliId}
              className="lt-card lt-card-hover rounded-[28px] p-5 sm:p-6 flex flex-col justify-between gap-4"
            >
              <div>
                {/* Family Header */}
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#EAECE6] pb-4 mb-4">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="bg-[#E9C0E9] text-[#1E2330] border border-[#1E2330]/15 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold">
                        {family.members.length} Bersaudara
                      </span>
                      <span className="bg-[#D1FADF] text-[#254F1A] px-2.5 py-0.5 rounded-full text-[10px] font-extrabold">
                        SPP Keluarga: Rp {family.requiredSpp.toLocaleString('id-ID')}
                      </span>
                    </div>
                    <h3 className="text-base font-extrabold text-[#1E2330] mt-2">
                      Wali: {family.waliName}
                    </h3>
                    <p className="text-[11px] text-[#676B5F] font-semibold mt-0.5">
                      Akun: {family.waliEmail} {family.phone !== '-' ? `• WA: ${family.phone}` : ''}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => openLinkModal(family.members[0].id)}
                    className="lt-btn-lime px-3.5 py-2 rounded-full text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    <span className="material-symbols-outlined text-[16px]">person_add</span>
                    + Saudara
                  </button>
                </div>

                {/* Members List */}
                <div className="space-y-2.5">
                  {family.members.map((member, index) => (
                    <div
                      key={member.id}
                      className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-[#F7F7F5] border border-[#E0E2D9]"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-8 h-8 rounded-full bg-[#254F1A] text-[#D2E823] font-extrabold text-xs flex items-center justify-center shrink-0">
                          {index + 1}
                        </div>
                        <div className="min-w-0">
                          <p className="font-extrabold text-sm text-[#1E2330] truncate">
                            {member.name}
                          </p>
                          <div className="flex items-center gap-2 mt-0.5">
                            <span className="text-[10px] font-extrabold bg-[#D1FADF] text-[#254F1A] px-2 py-0.5 rounded-full">
                              {member.class || '-'}
                            </span>
                            {member.address && (
                              <span className="text-[11px] text-[#676B5F] truncate">
                                {member.address}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleUnlink(member)}
                        disabled={unlinkingId === member.id}
                        className="bg-[#FEE4E2] hover:bg-[#D92D20] text-[#B42318] hover:text-white border border-[#FECDCA] px-3 py-1.5 rounded-full text-[11px] font-extrabold inline-flex items-center gap-1 transition-all active:scale-95 disabled:opacity-50 cursor-pointer shrink-0"
                        title="Pisahkan dari kelompok bersaudara"
                      >
                        <span
                          className={`material-symbols-outlined text-[14px] ${
                            unlinkingId === member.id ? 'animate-spin' : ''
                          }`}
                        >
                          {unlinkingId === member.id ? 'sync' : 'link_off'}
                        </span>
                        Pisahkan
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal: Gabungkan / Tambah Saudara */}
      {isLinkModalOpen && (
        <div className="fixed inset-0 bg-[#1E2330]/50 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
          <div className="bg-white rounded-[32px] shadow-[0_12px_0_#1E2330] border-2 border-[#1E2330] w-full max-w-lg max-h-[90vh] overflow-y-auto lt-enter">
            <div className="p-6 space-y-5">
              <div className="flex justify-between items-center border-b border-[#EAECE6] pb-4">
                <div>
                  <h3 className="text-lg font-extrabold text-[#1E2330]">
                    Gabungkan Santri Bersaudara
                  </h3>
                  <p className="text-xs text-[#676B5F] font-semibold mt-0.5">
                    Pilih santri/keluarga utama lalu centang saudara yang ingin dihubungkan.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsLinkModalOpen(false)}
                  className="text-[#676B5F] hover:text-[#1E2330] hover:bg-[#F3F3F1] p-1.5 rounded-full transition-colors cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[20px]">close</span>
                </button>
              </div>

              <form onSubmit={handleConfirmLink} className="space-y-5">
                <div>
                  <label className="block text-xs font-extrabold uppercase tracking-wider text-[#676B5F] mb-1.5">
                    1. Pilih Santri / Keluarga Utama
                  </label>
                  <SearchableSelect
                    options={students}
                    name="primary_student_id"
                    required
                    placeholder="-- Cari Nama Santri Utama --"
                    defaultValue={primaryStudentId}
                    onSelect={(val) => {
                      setPrimaryStudentId(val);
                      setSelectedToLinkIds([]);
                    }}
                  />
                  {primaryStudent && (
                    <p className="text-[11px] text-[#254F1A] font-bold mt-1.5">
                      Wali acuan: {primaryStudent.parent_name || primaryStudent.name} (
                      {primaryStudent.wali_email || 'akan dibuat otomatis'})
                    </p>
                  )}
                </div>

                <div>
                  <div className="flex justify-between items-center mb-1.5">
                    <label className="block text-xs font-extrabold uppercase tracking-wider text-[#676B5F]">
                      2. Centang Saudaranya ({selectedToLinkIds.length} terpilih)
                    </label>
                  </div>

                  <div className="relative mb-2.5">
                    <span className="material-symbols-outlined absolute left-3.5 top-1/2 -translate-y-1/2 text-[#676B5F] text-[18px]">
                      search
                    </span>
                    <input
                      type="text"
                      placeholder="Cari santri yang ingin digabungkan..."
                      value={memberSearch}
                      onChange={(e) => setMemberSearch(e.target.value)}
                      className="w-full pl-10 pr-4 py-2.5 rounded-full border-[1.5px] border-[#D5D8CE] bg-[#F3F3F1] focus:bg-white text-[#1E2330] text-xs font-semibold placeholder-[#8E9285] outline-none focus:border-[#1E2330] focus:ring-2 focus:ring-[#D2E823]"
                    />
                  </div>

                  <div className="max-h-60 overflow-y-auto border-[1.5px] border-[#E0E2D9] rounded-2xl divide-y divide-[#EAECE6] bg-[#F7F7F5]">
                    {!primaryStudent ? (
                      <p className="p-6 text-center text-xs text-[#676B5F] font-semibold">
                        Pilih santri utama terlebih dahulu di atas.
                      </p>
                    ) : linkCandidates.length === 0 ? (
                      <p className="p-6 text-center text-xs text-[#676B5F] font-semibold">
                        Tidak ada santri lain yang cocok.
                      </p>
                    ) : (
                      linkCandidates.map((cand) => {
                        const checked = selectedToLinkIds.includes(cand.id);
                        const handleExportExcel = async () => {
    const familyRows = filteredFamilies.map((family, idx) => ({
      no: idx + 1,
      waliName: family.waliName,
      waliEmail: family.waliEmail,
      phone: family.phone,
      memberCount: `${family.members.length} Anak`,
      requiredSpp: family.requiredSpp,
      membersList: family.members
        .map((m) => `${m.name} (${m.class || '-'})`)
        .join(', '),
    }));

    const familyMap = new Map<number, number>();
    siblingFamilies.forEach((f) => {
      familyMap.set(f.waliId, f.members.length);
    });

    const studentRows = students.map((s, idx) => {
      const count = s.wali_santri_id ? familyMap.get(Number(s.wali_santri_id)) || 1 : 1;
      return {
        no: idx + 1,
        name: s.name,
        studentClass: s.class || '-',
        familyStatus: count > 1 ? 'Bersaudara' : 'Mandiri',
        waliName: s.parent_name || s.wali_account_name || '-',
        address: s.address || '-',
      };
    });

    await downloadStyledExcel(
      `Data_Santri_Bersaudara_${new Date().toISOString().split('T')[0]}.xlsx`,
      [
        {
          sheetName: 'Keluarga Bersaudara',
          title: 'DAFTAR KELUARGA SANTRI BERSAUDARA - TPQ DARUL IKHLAS',
          subtitle: `Total: ${filteredFamilies.length} Keluarga (${totalSiblingStudents} Santri Bersaudara)`,
          columns: [
            { header: 'No', key: 'no', minWidth: 6, maxWidth: 8, align: 'center' },
            { header: 'Nama Wali', key: 'waliName', minWidth: 20, maxWidth: 28, align: 'left' },
            { header: 'Email Akun', key: 'waliEmail', minWidth: 22, maxWidth: 28, align: 'left' },
            { header: 'No. WA', key: 'phone', minWidth: 14, maxWidth: 18, align: 'center' },
            { header: 'Jumlah', key: 'memberCount', minWidth: 11, maxWidth: 14, align: 'center' },
            { header: 'Tarif SPP', key: 'requiredSpp', minWidth: 14, maxWidth: 18, align: 'right', numFmt: '"Rp "#,##0' },
            { header: 'Daftar Santri Bersaudara', key: 'membersList', minWidth: 32, maxWidth: 50, align: 'left', wrapText: true },
          ],
          rows: familyRows,
        },
        {
          sheetName: 'Rincian Per Santri',
          title: 'STATUS BERSAUDARA PER SANTRI - TPQ DARUL IKHLAS',
          subtitle: `Total: ${students.length} Santri`,
          columns: [
            { header: 'No', key: 'no', minWidth: 6, maxWidth: 8, align: 'center' },
            { header: 'Nama Santri', key: 'name', minWidth: 24, maxWidth: 32, align: 'left' },
            { header: 'Kelas', key: 'studentClass', minWidth: 12, maxWidth: 16, align: 'center' },
            { header: 'Status', key: 'familyStatus', minWidth: 15, maxWidth: 18, align: 'center', isStatusBadge: true },
            { header: 'Nama Wali', key: 'waliName', minWidth: 20, maxWidth: 28, align: 'left' },
            { header: 'Alamat', key: 'address', minWidth: 22, maxWidth: 36, align: 'left', wrapText: true },
          ],
          rows: studentRows,
        },
      ]
    );
  };

  return (
                          <button
                            key={cand.id}
                            type="button"
                            onClick={() => toggleCandidate(cand.id)}
                            className={`w-full text-left px-4 py-3 flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                              checked ? 'bg-[#D2E823]/35' : 'hover:bg-white'
                            }`}
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <span
                                className={`w-5 h-5 rounded-md border-[1.5px] flex items-center justify-center shrink-0 ${
                                  checked
                                    ? 'bg-[#D2E823] border-[#1E2330] text-[#1E2330]'
                                    : 'bg-white border-[#C4C8BA] text-transparent'
                                }`}
                              >
                                <span className="material-symbols-outlined text-[14px] font-bold">
                                  check
                                </span>
                              </span>
                              <div className="min-w-0">
                                <p className="font-extrabold text-xs text-[#1E2330] truncate">
                                  {cand.name}
                                </p>
                                <p className="text-[10px] text-[#676B5F] font-semibold truncate">
                                  Wali: {cand.parent_name || '-'}
                                </p>
                              </div>
                            </div>
                            <span className="bg-[#D1FADF] text-[#254F1A] px-2.5 py-0.5 rounded-full text-[10px] font-extrabold shrink-0">
                              {cand.class || '-'}
                            </span>
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>

                <div className="pt-2 flex gap-3">
                  <button
                    type="button"
                    onClick={() => setIsLinkModalOpen(false)}
                    className="flex-1 lt-btn-outline py-3 rounded-full font-extrabold text-xs cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={saving || !primaryStudentId || selectedToLinkIds.length === 0}
                    className="flex-1 lt-btn-lime py-3 rounded-full font-extrabold text-xs disabled:opacity-50 cursor-pointer"
                  >
                    {saving ? 'Menyimpan...' : `Jadikan Bersaudara (${selectedToLinkIds.length})`}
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
