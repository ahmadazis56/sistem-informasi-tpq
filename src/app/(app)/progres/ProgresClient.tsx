'use client';

import { useState, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { toggleProgressHafalan, toggleProgressSholat } from '@/lib/actions';
import { downloadStyledExcel } from '@/lib/excelExport';
import SearchableSelect from '@/components/SearchableSelect';

function formatDate(dateStr?: string | null) {
  if (!dateStr) return '-';
  const date = new Date(dateStr);
  if (Number.isNaN(date.getTime())) return '-';
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

function normalizeSurah(name: string) {
  return name
    .trim()
    .toLowerCase()
    .replace(/al-ghasyiyah/g, 'al-gasyiyah')
    .replace(/asy-syarh|al-insyiroh/g, 'al-insyirah');
}

function isPassedStatus(status?: string | null) {
  if (!status) return false;
  const upper = status.trim().toUpperCase();
  return upper === 'LANCAR' || upper === 'SEMPURNA' || upper === 'LULUS';
}

const surahsJuz30 = [
  { number: 78, name: "An-Naba'" },
  { number: 79, name: "An-Nazi'at" },
  { number: 80, name: "'Abasa" },
  { number: 81, name: "At-Takwir" },
  { number: 82, name: "Al-Infitar" },
  { number: 83, name: "Al-Mutaffifin" },
  { number: 84, name: "Al-Insyiqaq" },
  { number: 85, name: "Al-Buruj" },
  { number: 86, name: "At-Tariq" },
  { number: 87, name: "Al-A'la" },
  { number: 88, name: "Al-Ghasyiyah" },
  { number: 89, name: "Al-Fajr" },
  { number: 90, name: "Al-Balad" },
  { number: 91, name: "Asy-Syams" },
  { number: 92, name: "Al-Lail" },
  { number: 93, name: "Ad-Duha" },
  { number: 94, name: "Al-Insyirah" },
  { number: 95, name: "At-Tin" },
  { number: 96, name: "Al-'Alaq" },
  { number: 97, name: "Al-Qadr" },
  { number: 98, name: "Al-Bayyinah" },
  { number: 99, name: "Az-Zalzalah" },
  { number: 100, name: "Al-'Adiyat" },
  { number: 101, name: "Al-Qari'ah" },
  { number: 102, name: "At-Takasur" },
  { number: 103, name: "Al-'Asr" },
  { number: 104, name: "Al-Humazah" },
  { number: 105, name: "Al-Fil" },
  { number: 106, name: "Quraisy" },
  { number: 107, name: "Al-Ma'un" },
  { number: 108, name: "Al-Kausar" },
  { number: 109, name: "Al-Kafirun" },
  { number: 110, name: "An-Nasr" },
  { number: 111, name: "Al-Lahab" },
  { number: 112, name: "Al-Ikhlas" },
  { number: 113, name: "Al-Falaq" },
  { number: 114, name: "An-Nas" },
];

const sholatGroups = [
  {
    name: 'Azan & Persiapan',
    items: ['Wudhu', 'Lafaz Sebelum Azan', 'Azan', 'Doa Setelah Azan', 'Iqomah'],
  },
  {
    name: 'Gerakan & Bacaan',
    items: [
      'Niat',
      'Iftitah',
      'Fatihah',
      'Ayat',
      'Ruku',
      "I'tidal",
      'Sujud',
      'Duduk diantara dua sujud',
      'Tahiyat',
      'Salam',
    ],
  },
  {
    name: 'Zikir & Doa',
    items: ['Zikir', 'Doa'],
  },
];

const standardSholatItems = sholatGroups.flatMap((g) => g.items);

export default function ProgresClient({
  students,
  sholatProgress,
  hafalanProgress,
}: {
  students: any[];
  sholatProgress: any[];
  hafalanProgress: any[];
}) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<'hafalan' | 'sholat'>('hafalan');

  // Local state initialized from existing DB records (never mutates DB unless user clicks)
  const [hafalanList, setHafalanList] = useState<any[]>(hafalanProgress);
  const [sholatList, setSholatList] = useState<any[]>(sholatProgress);

  // Selected student state
  const [selectedStudentId, setSelectedStudentId] = useState<string | number>('');
  const [studentSearch, setStudentSearch] = useState('');
  const [classFilter, setClassFilter] = useState('Semua');

  // Checklist filters
  const [itemSearch, setItemSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'semua' | 'sudah' | 'belum'>('semua');
  const [surahOrder, setSurahOrder] = useState<'pendek' | 'mushaf'>('pendek');

  // Loading & toast feedback
  const [savingKeys, setSavingKeys] = useState<Record<string, boolean>>({});
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const classes = useMemo(() => {
    const unique = Array.from(new Set(students.map((s) => s.class).filter(Boolean)));
    return unique.sort();
  }, [students]);

  const selectedStudent = useMemo(
    () => students.find((s) => String(s.id) === String(selectedStudentId)) || null,
    [students, selectedStudentId]
  );

  // Count passed items per student for sidebar progress badges
  const studentCounts = useMemo(() => {
    const hafalanMap: Record<string, number> = {};
    const sholatMap: Record<string, number> = {};

    const hafalanSeen = new Set<string>();
    for (const h of hafalanList) {
      if (!isPassedStatus(h.status)) continue;
      const key = `${h.student_id}:${normalizeSurah(String(h.surah_name || ''))}`;
      if (hafalanSeen.has(key)) continue;
      hafalanSeen.add(key);
      const sid = String(h.student_id);
      hafalanMap[sid] = (hafalanMap[sid] || 0) + 1;
    }

    const sholatSeen = new Set<string>();
    for (const s of sholatList) {
      if (!isPassedStatus(s.status)) continue;
      const key = `${s.student_id}:${String(s.item_name || '').trim().toLowerCase()}`;
      if (sholatSeen.has(key)) continue;
      sholatSeen.add(key);
      const sid = String(s.student_id);
      sholatMap[sid] = (sholatMap[sid] || 0) + 1;
    }

    return { hafalanMap, sholatMap };
  }, [hafalanList, sholatList]);

  const filteredStudents = useMemo(() => {
    return students.filter((s) => {
      const matchName = s.name.toLowerCase().includes(studentSearch.toLowerCase());
      const matchClass = classFilter === 'Semua' || s.class === classFilter;
      return matchName && matchClass;
    });
  }, [students, studentSearch, classFilter]);

  // Selected student's existing records mapped for O(1) lookup
  const studentHafalanMap = useMemo(() => {
    const map = new Map<string, any>();
    if (!selectedStudent) return map;
    for (const h of hafalanList) {
      if (String(h.student_id) !== String(selectedStudent.id)) continue;
      const key = normalizeSurah(String(h.surah_name || ''));
      if (!map.has(key)) {
        map.set(key, h);
      }
    }
    return map;
  }, [hafalanList, selectedStudent]);

  const studentSholatMap = useMemo(() => {
    const map = new Map<string, any>();
    if (!selectedStudent) return map;
    for (const s of sholatList) {
      if (String(s.student_id) !== String(selectedStudent.id)) continue;
      const key = String(s.item_name || '').trim().toLowerCase();
      if (!map.has(key)) {
        map.set(key, s);
      }
    }
    return map;
  }, [sholatList, selectedStudent]);

  // Extra legacy sholat items (if any exist in DB outside the 17 standard items)
  const extraSholatItems = useMemo(() => {
    if (!selectedStudent) return [];
    const standardSet = new Set(standardSholatItems.map((i) => i.toLowerCase()));
    const extras: string[] = [];
    for (const s of sholatList) {
      if (String(s.student_id) !== String(selectedStudent.id)) continue;
      const name = String(s.item_name || '').trim();
      if (name && !standardSet.has(name.toLowerCase()) && !extras.some((e) => e.toLowerCase() === name.toLowerCase())) {
        extras.push(name);
      }
    }
    return extras;
  }, [sholatList, selectedStudent]);

  // Ordered & filtered surah list
  const displayedSurahs = useMemo(() => {
    const base = surahOrder === 'pendek' ? [...surahsJuz30].reverse() : surahsJuz30;
    return base.filter((surah) => {
      const matchSearch =
        surah.name.toLowerCase().includes(itemSearch.toLowerCase()) ||
        String(surah.number).includes(itemSearch.trim());
      if (!matchSearch) return false;

      const record = studentHafalanMap.get(normalizeSurah(surah.name));
      const passed = isPassedStatus(record?.status);
      if (statusFilter === 'sudah') return passed;
      if (statusFilter === 'belum') return !passed;
      return true;
    });
  }, [surahOrder, itemSearch, statusFilter, studentHafalanMap]);

  // Filtered sholat groups
  const displayedSholatGroups = useMemo(() => {
    const allGroups =
      extraSholatItems.length > 0
        ? [...sholatGroups, { name: 'Data Tersimpan Lainnya', items: extraSholatItems }]
        : sholatGroups;

    return allGroups
      .map((group) => ({
        ...group,
        items: group.items.filter((item) => {
          const matchSearch = item.toLowerCase().includes(itemSearch.toLowerCase());
          if (!matchSearch) return false;

          const record = studentSholatMap.get(item.toLowerCase());
          const passed = isPassedStatus(record?.status);
          if (statusFilter === 'sudah') return passed;
          if (statusFilter === 'belum') return !passed;
          return true;
        }),
      }))
      .filter((group) => group.items.length > 0);
  }, [extraSholatItems, itemSearch, statusFilter, studentSholatMap]);

  // Current student stats
  const hafalanPassedCount = useMemo(() => {
    if (!selectedStudent) return 0;
    return surahsJuz30.filter((s) => isPassedStatus(studentHafalanMap.get(normalizeSurah(s.name))?.status)).length;
  }, [selectedStudent, studentHafalanMap]);

  const totalSholatItems = standardSholatItems.length + extraSholatItems.length;
  const sholatPassedCount = useMemo(() => {
    if (!selectedStudent) return 0;
    const allItems = [...standardSholatItems, ...extraSholatItems];
    return allItems.filter((item) => isPassedStatus(studentSholatMap.get(item.toLowerCase())?.status)).length;
  }, [selectedStudent, studentSholatMap, extraSholatItems]);

  const showToast = (type: 'success' | 'error', text: string) => {
    setMessage({ type, text });
    setTimeout(() => {
      setMessage((prev) => (prev?.text === text ? null : prev));
    }, 2500);
  };

  // Toggle Hafalan (1-click check, confirmed uncheck to protect existing data)
  const handleToggleHafalan = async (surahName: string) => {
    if (!selectedStudent) return;
    const normKey = normalizeSurah(surahName);
    const loadingKey = `hafalan:${selectedStudent.id}:${normKey}`;
    if (savingKeys[loadingKey]) return;

    const existing = studentHafalanMap.get(normKey);
    const currentlyPassed = isPassedStatus(existing?.status);
    const nextMemorized = !currentlyPassed;

    if (!nextMemorized) {
      const confirmed = window.confirm(
        `Batalkan tanda hafal surah ${surahName} untuk ${selectedStudent.name}?`
      );
      if (!confirmed) return;
    }

    setSavingKeys((prev) => ({ ...prev, [loadingKey]: true }));

    const result = await toggleProgressHafalan(Number(selectedStudent.id), surahName, nextMemorized);

    if (result?.error) {
      showToast('error', result.error);
    } else {
      setHafalanList((prev) => {
        const filtered = prev.filter(
          (h) =>
            !(
              String(h.student_id) === String(selectedStudent.id) &&
              normalizeSurah(String(h.surah_name || '')) === normKey
            )
        );
        if (nextMemorized) {
          return [
            {
              student_id: Number(selectedStudent.id),
              student_name: selectedStudent.name,
              student_class: selectedStudent.class,
              surah_name: surahName,
              status: result.status || 'LANCAR',
              notes: result.notes ?? existing?.notes ?? '',
              created_at: result.created_at || new Date().toISOString(),
            },
            ...filtered,
          ];
        }
        return filtered;
      });
      showToast(
        'success',
        nextMemorized
          ? `${surahName} (${selectedStudent.name}) ditandai sudah hafal.`
          : `Tanda hafal ${surahName} (${selectedStudent.name}) dibatalkan.`
      );
      router.refresh();
    }

    setSavingKeys((prev) => ({ ...prev, [loadingKey]: false }));
  };

  // Toggle Sholat (1-click check, confirmed uncheck to protect existing data)
  const handleToggleSholat = async (itemName: string) => {
    if (!selectedStudent) return;
    const normKey = itemName.trim().toLowerCase();
    const loadingKey = `sholat:${selectedStudent.id}:${normKey}`;
    if (savingKeys[loadingKey]) return;

    const existing = studentSholatMap.get(normKey);
    const currentlyPassed = isPassedStatus(existing?.status);
    const nextCompleted = !currentlyPassed;

    if (!nextCompleted) {
      const confirmed = window.confirm(
        `Batalkan tanda lulus "${itemName}" untuk ${selectedStudent.name}?`
      );
      if (!confirmed) return;
    }

    setSavingKeys((prev) => ({ ...prev, [loadingKey]: true }));

    const result = await toggleProgressSholat(Number(selectedStudent.id), itemName, nextCompleted);

    if (result?.error) {
      showToast('error', result.error);
    } else {
      setSholatList((prev) => {
        const filtered = prev.filter(
          (s) =>
            !(
              String(s.student_id) === String(selectedStudent.id) &&
              String(s.item_name || '').trim().toLowerCase() === normKey
            )
        );
        if (nextCompleted) {
          return [
            {
              student_id: Number(selectedStudent.id),
              student_name: selectedStudent.name,
              student_class: selectedStudent.class,
              category: result.category || existing?.category || 'Lainnya',
              item_name: itemName,
              status: result.status || 'LANCAR',
              notes: result.notes ?? existing?.notes ?? '',
              created_at: result.created_at || new Date().toISOString(),
            },
            ...filtered,
          ];
        }
        return filtered;
      });
      showToast(
        'success',
        nextCompleted
          ? `${itemName} (${selectedStudent.name}) ditandai lulus.`
          : `Tanda lulus ${itemName} (${selectedStudent.name}) dibatalkan.`
      );
      router.refresh();
    }

    setSavingKeys((prev) => ({ ...prev, [loadingKey]: false }));
  };

  const activePassedCount = activeTab === 'hafalan' ? hafalanPassedCount : sholatPassedCount;
  const activeTotalCount = activeTab === 'hafalan' ? surahsJuz30.length : totalSholatItems;
  const activeRemainingCount = Math.max(0, activeTotalCount - activePassedCount);
  const activePercent =
    activeTotalCount > 0 ? Math.round((activePassedCount / activeTotalCount) * 100) : 0;

  const handleExportAllExcel = async () => {
    const recapRows = students.map((student, idx) => {
      const sHafalan = hafalanList.filter((h) => String(h.student_id) === String(student.id));
      const memorizedSurahs = surahsJuz30.filter((surah) => {
        const rec = sHafalan.find(
          (h) => normalizeSurah(String(h.surah_name || '')) === normalizeSurah(surah.name)
        );
        return isPassedStatus(rec?.status);
      });

      const sSholat = sholatList.filter((s) => String(s.student_id) === String(student.id));
      const passedSholat = standardSholatItems.filter((item) => {
        const rec = sSholat.find(
          (s) => String(s.item_name || '').trim().toLowerCase() === item.toLowerCase()
        );
        return isPassedStatus(rec?.status);
      });

      const hafalanPct = Math.round((memorizedSurahs.length / surahsJuz30.length) * 100);
      const sholatPct = Math.round((passedSholat.length / standardSholatItems.length) * 100);

      return {
        no: idx + 1,
        studentName: student.name,
        studentClass: student.class || '-',
        hafalanCount: `${memorizedSurahs.length}/${surahsJuz30.length}`,
        hafalanPct: `${hafalanPct}%`,
        hafalanList: memorizedSurahs.map((s) => s.name).join(', ') || '-',
        sholatCount: `${passedSholat.length}/${standardSholatItems.length}`,
        sholatPct: `${sholatPct}%`,
        sholatList: passedSholat.join(', ') || '-',
      };
    });

    const hafalanDetailRows = hafalanList
      .filter((h) => isPassedStatus(h.status) || h.status === 'BELUM LANCAR')
      .map((h, idx) => ({
        no: idx + 1,
        studentName: h.student_name || students.find((s) => String(s.id) === String(h.student_id))?.name || '-',
        studentClass: h.student_class || '-',
        surahName: String(h.surah_name || '').replace(/asy-syarh/i, 'Al-Insyirah'),
        status: isPassedStatus(h.status) ? (h.status === 'SEMPURNA' ? 'SEMPURNA' : 'HAFAL') : 'BELUM LANCAR',
        date: h.created_at ? formatDate(h.created_at) : '-',
        notes: h.notes || '-',
      }));

    const sholatDetailRows = sholatList
      .filter((s) => isPassedStatus(s.status) || s.status === 'BELUM LANCAR')
      .map((s, idx) => ({
        no: idx + 1,
        studentName: s.student_name || students.find((st) => String(st.id) === String(s.student_id))?.name || '-',
        studentClass: s.student_class || '-',
        category: s.category || '-',
        itemName: s.item_name || '-',
        status: isPassedStatus(s.status) ? (s.status === 'SEMPURNA' ? 'SEMPURNA' : 'LULUS') : 'BELUM LANCAR',
        date: s.created_at ? formatDate(s.created_at) : '-',
      }));

    await downloadStyledExcel(
      `Laporan_Progres_Belajar_${new Date().toISOString().split('T')[0]}.xlsx`,
      [
        {
          sheetName: 'Rekap Semua Santri',
          title: 'REKAP PROGRES BELAJAR SANTRI - TPQ DARUL IKHLAS',
          subtitle: `Hafalan Juz 30 (${surahsJuz30.length} Surah) & Penilaian Sholat (${standardSholatItems.length} Materi) | Total: ${students.length} Santri`,
          columns: [
            { header: 'No', key: 'no', minWidth: 6, maxWidth: 8, align: 'center' },
            { header: 'Nama Santri', key: 'studentName', minWidth: 22, maxWidth: 32, align: 'left' },
            { header: 'Kelas', key: 'studentClass', minWidth: 12, maxWidth: 16, align: 'center' },
            { header: 'Hafalan', key: 'hafalanCount', minWidth: 11, maxWidth: 14, align: 'center' },
            { header: '% Hafalan', key: 'hafalanPct', minWidth: 11, maxWidth: 13, align: 'center' },
            { header: 'Surah Sudah Hafal', key: 'hafalanList', minWidth: 28, maxWidth: 48, align: 'left', wrapText: true },
            { header: 'Sholat', key: 'sholatCount', minWidth: 11, maxWidth: 14, align: 'center' },
            { header: '% Sholat', key: 'sholatPct', minWidth: 11, maxWidth: 13, align: 'center' },
            { header: 'Materi Sholat Lulus', key: 'sholatList', minWidth: 28, maxWidth: 48, align: 'left', wrapText: true },
          ],
          rows: recapRows,
        },
        {
          sheetName: 'Detail Hafalan Juz 30',
          title: 'DETAIL HAFALAN JUZ 30 - TPQ DARUL IKHLAS',
          subtitle: `Catatan hafalan surah seluruh santri`,
          columns: [
            { header: 'No', key: 'no', minWidth: 6, maxWidth: 8, align: 'center' },
            { header: 'Nama Santri', key: 'studentName', minWidth: 22, maxWidth: 32, align: 'left' },
            { header: 'Kelas', key: 'studentClass', minWidth: 12, maxWidth: 16, align: 'center' },
            { header: 'Nama Surah', key: 'surahName', minWidth: 18, maxWidth: 24, align: 'left' },
            { header: 'Status', key: 'status', minWidth: 15, maxWidth: 18, align: 'center', isStatusBadge: true },
            { header: 'Tanggal', key: 'date', minWidth: 15, maxWidth: 18, align: 'center' },
            { header: 'Catatan', key: 'notes', minWidth: 20, maxWidth: 36, align: 'left', wrapText: true },
          ],
          rows: hafalanDetailRows,
        },
        {
          sheetName: 'Detail Penilaian Sholat',
          title: 'DETAIL PENILAIAN SHOLAT - TPQ DARUL IKHLAS',
          subtitle: `Catatan penilaian materi sholat & doa seluruh santri`,
          columns: [
            { header: 'No', key: 'no', minWidth: 6, maxWidth: 8, align: 'center' },
            { header: 'Nama Santri', key: 'studentName', minWidth: 22, maxWidth: 32, align: 'left' },
            { header: 'Kelas', key: 'studentClass', minWidth: 12, maxWidth: 16, align: 'center' },
            { header: 'Kategori', key: 'category', minWidth: 18, maxWidth: 24, align: 'left' },
            { header: 'Materi', key: 'itemName', minWidth: 22, maxWidth: 28, align: 'left' },
            { header: 'Status', key: 'status', minWidth: 15, maxWidth: 18, align: 'center', isStatusBadge: true },
            { header: 'Tanggal', key: 'date', minWidth: 15, maxWidth: 18, align: 'center' },
          ],
          rows: sholatDetailRows,
        },
      ]
    );
  };

  const handleExportStudentExcel = async () => {
    if (!selectedStudent) return;

    const hafalanRows = surahsJuz30.map((surah) => {
      const rec = studentHafalanMap.get(normalizeSurah(surah.name));
      const passed = isPassedStatus(rec?.status);
      const statusText = passed
        ? rec?.status === 'SEMPURNA'
          ? 'SEMPURNA'
          : 'HAFAL'
        : rec?.status === 'BELUM LANCAR'
        ? 'BELUM LANCAR'
        : 'BELUM';

      return {
        no: surah.number,
        surahName: surah.name,
        status: statusText,
        date: rec?.created_at ? formatDate(rec.created_at) : '-',
        notes: rec?.notes || '-',
      };
    });

    const sholatRows = sholatGroups.flatMap((group) =>
      group.items.map((item) => {
        const rec = studentSholatMap.get(item.toLowerCase());
        const passed = isPassedStatus(rec?.status);
        const statusText = passed
          ? rec?.status === 'SEMPURNA'
            ? 'SEMPURNA'
            : 'LULUS'
          : rec?.status === 'BELUM LANCAR'
          ? 'BELUM LANCAR'
          : 'BELUM';

        return {
          category: group.name,
          itemName: item,
          status: statusText,
          date: rec?.created_at ? formatDate(rec.created_at) : '-',
          notes: rec?.notes || '-',
        };
      })
    );

    await downloadStyledExcel(
      `Progres_${selectedStudent.name.replace(/[^a-zA-Z0-9]/g, '_')}.xlsx`,
      [
        {
          sheetName: 'Hafalan Juz 30',
          title: `RAPOR HAFALAN JUZ 30 - ${selectedStudent.name.toUpperCase()}`,
          subtitle: `Kelas: ${selectedStudent.class || '-'} | Pencapaian: ${hafalanPassedCount}/${surahsJuz30.length} Surah`,
          columns: [
            { header: 'No. Surah', key: 'no', minWidth: 10, maxWidth: 12, align: 'center' },
            { header: 'Nama Surah', key: 'surahName', minWidth: 20, maxWidth: 26, align: 'left' },
            { header: 'Status', key: 'status', minWidth: 16, maxWidth: 18, align: 'center', isStatusBadge: true },
            { header: 'Tanggal', key: 'date', minWidth: 16, maxWidth: 20, align: 'center' },
            { header: 'Catatan', key: 'notes', minWidth: 22, maxWidth: 38, align: 'left', wrapText: true },
          ],
          rows: hafalanRows,
        },
        {
          sheetName: 'Penilaian Sholat',
          title: `RAPOR PENILAIAN SHOLAT - ${selectedStudent.name.toUpperCase()}`,
          subtitle: `Kelas: ${selectedStudent.class || '-'} | Pencapaian: ${sholatPassedCount}/${totalSholatItems} Materi`,
          columns: [
            { header: 'Kategori', key: 'category', minWidth: 20, maxWidth: 24, align: 'left' },
            { header: 'Materi Uji', key: 'itemName', minWidth: 24, maxWidth: 30, align: 'left' },
            { header: 'Status', key: 'status', minWidth: 16, maxWidth: 18, align: 'center', isStatusBadge: true },
            { header: 'Tanggal', key: 'date', minWidth: 16, maxWidth: 20, align: 'center' },
            { header: 'Catatan', key: 'notes', minWidth: 22, maxWidth: 38, align: 'left', wrapText: true },
          ],
          rows: sholatRows,
        },
      ]
    );
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="text-2xl font-extrabold text-[#1E2330] tracking-tight">Progres Belajar</h2>
          <p className="text-[#676B5F] text-sm font-semibold">
            Pilih santri lalu tinggal centang surah Juz 30 atau materi sholat yang sudah dikuasai.
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5 w-full sm:w-auto">
          {selectedStudent && (
            <button
              type="button"
              onClick={handleExportStudentExcel}
              className="lt-btn-outline px-4 py-2.5 rounded-full flex items-center gap-2 font-extrabold text-xs cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px] text-[#254F1A]">download</span>
              Export Rapor ({selectedStudent.name.split(' ')[0]})
            </button>
          )}
          <button
            type="button"
            onClick={handleExportAllExcel}
            className="lt-btn-dark px-4 py-2.5 rounded-full flex items-center gap-2 font-extrabold text-xs cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px] text-[#D2E823]">description</span>
            Export Excel Semua
          </button>
        </div>
      </div>

      {/* 2 Tabs Only: Hafalan Juz 30 & Penilaian Sholat */}
      <div className="flex bg-white rounded-full shadow-xs p-1.5 border-[1.5px] border-[#E0E2D9] gap-1.5">
        <button
          onClick={() => {
            setActiveTab('hafalan');
            setItemSearch('');
            setStatusFilter('semua');
          }}
          className={`flex-1 py-2.5 text-xs font-extrabold rounded-full transition-all flex items-center justify-center gap-2 cursor-pointer ${
            activeTab === 'hafalan'
              ? 'bg-[#D2E823] text-[#1E2330] border-[1.5px] border-[#1E2330] shadow-[0_2px_0_#1E2330]'
              : 'text-[#676B5F] hover:text-[#1E2330] hover:bg-[#F3F3F1]'
          }`}
        >
          <img src="/assets/icon-hafalan.png" alt="" className="w-5 h-5 object-contain" />
          Hafalan Juz 30
        </button>
        <button
          onClick={() => {
            setActiveTab('sholat');
            setItemSearch('');
            setStatusFilter('semua');
          }}
          className={`flex-1 py-2.5 text-xs font-extrabold rounded-full transition-all flex items-center justify-center gap-2 cursor-pointer ${
            activeTab === 'sholat'
              ? 'bg-[#D2E823] text-[#1E2330] border-[1.5px] border-[#1E2330] shadow-[0_2px_0_#1E2330]'
              : 'text-[#676B5F] hover:text-[#1E2330] hover:bg-[#F3F3F1]'
          }`}
        >
          <img src="/assets/icon-sholat.png" alt="" className="w-5 h-5 object-contain" />
          Penilaian Sholat
        </button>
      </div>

      {/* Toast Feedback */}
      {message && (
        <div
          className={`p-3.5 rounded-2xl flex items-center gap-2 text-xs font-bold border lt-enter ${
            message.type === 'success'
              ? 'bg-[#D1FADF] border-[#A6F4C5] text-[#254F1A]'
              : 'bg-[#FEE4E2] border-[#FECDCA] text-[#B42318]'
          }`}
        >
          <span className="material-symbols-outlined text-[18px]">
            {message.type === 'success' ? 'check_circle' : 'error'}
          </span>
          {message.text}
        </div>
      )}

      {/* Mobile Quick Student Switcher */}
      <div className="lg:hidden lt-card rounded-[28px] p-4 space-y-2">
        <label className="block text-xs font-extrabold uppercase tracking-wider text-[#676B5F]">
          Pilih / Ganti Santri
        </label>
        <SearchableSelect
          options={students}
          name="mobile_student_id"
          placeholder="-- Pilih/Cari Nama Santri --"
          defaultValue={selectedStudentId}
          onSelect={(val) => setSelectedStudentId(val)}
        />
      </div>

      {/* Main Content: Left Santri List + Right Simple Checklist */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Sidebar: Daftar Santri */}
        <div
          className={`lg:col-span-4 lt-card rounded-[28px] p-5 space-y-4 ${
            selectedStudent ? 'hidden lg:block' : 'block'
          }`}
        >
          <div className="flex items-center justify-between">
            <h3 className="font-extrabold text-[#1E2330] flex items-center gap-2 text-sm">
              <img src="/assets/icon-santri.png" alt="" className="w-6 h-6 object-contain" />
              Pilih Santri
            </h3>
            <span className="text-[11px] font-extrabold text-[#676B5F] bg-[#F3F3F1] px-3 py-1 rounded-full border border-[#E0E2D9]">
              {filteredStudents.length} Santri
            </span>
          </div>

          <div className="space-y-2.5">
            <div className="relative">
              <span className="material-symbols-outlined absolute left-3.5 top-1/2 -translate-y-1/2 text-[#676B5F] text-[18px]">
                search
              </span>
              <input
                type="text"
                placeholder="Cari nama santri..."
                value={studentSearch}
                onChange={(e) => setStudentSearch(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 rounded-full border-[1.5px] border-[#D5D8CE] bg-[#F3F3F1] focus:bg-white text-[#1E2330] text-xs font-semibold placeholder-[#8E9285] outline-none focus:border-[#1E2330] focus:ring-2 focus:ring-[#D2E823]"
              />
            </div>

            {classes.length > 1 && (
              <select
                value={classFilter}
                onChange={(e) => setClassFilter(e.target.value)}
                className="w-full px-4 py-2 rounded-full border-[1.5px] border-[#D5D8CE] text-[#1E2330] bg-[#F3F3F1] focus:bg-white outline-none text-xs font-bold cursor-pointer"
              >
                <option value="Semua" className="bg-white text-[#1E2330]">
                  Semua Kelas
                </option>
                {classes.map((c) => (
                  <option key={c} value={c} className="bg-white text-[#1E2330]">
                    Kelas {c}
                  </option>
                ))}
              </select>
            )}
          </div>

          <div className="space-y-2 max-h-[560px] overflow-y-auto pr-1">
            {filteredStudents.length === 0 ? (
              <p className="text-[#676B5F] text-xs text-center py-8 font-semibold">Santri tidak ditemukan.</p>
            ) : (
              filteredStudents.map((student) => {
                const isSelected = String(student.id) === String(selectedStudentId);
                const count =
                  activeTab === 'hafalan'
                    ? studentCounts.hafalanMap[String(student.id)] || 0
                    : studentCounts.sholatMap[String(student.id)] || 0;
                const total = activeTab === 'hafalan' ? surahsJuz30.length : standardSholatItems.length;
                const pct = Math.min(100, Math.round((count / total) * 100));

                return (
                  <button
                    key={student.id}
                    type="button"
                    onClick={() => setSelectedStudentId(student.id)}
                    className={`w-full text-left p-3.5 rounded-2xl border-[1.5px] transition-all duration-200 cursor-pointer active:scale-[0.985] ${
                      isSelected
                        ? 'bg-[#D2E823]/35 border-[#1E2330] shadow-[0_3px_0_#1E2330]'
                        : 'bg-[#F7F7F5] border-[#E0E2D9] hover:bg-white hover:border-[#1E2330] hover:-translate-y-0.5'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <p className="font-extrabold text-sm text-[#1E2330] truncate">{student.name}</p>
                      <span
                        className={`text-[10px] font-extrabold px-2.5 py-0.5 rounded-full shrink-0 ${
                          count > 0
                            ? 'bg-[#254F1A] text-[#D2E823]'
                            : 'bg-[#EAECE6] text-[#676B5F]'
                        }`}
                      >
                        {count}/{total}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-[10px] font-bold text-[#676B5F] truncate">
                        {student.class || 'Tanpa Kelas'}
                      </span>
                      <div className="w-20 bg-[#E0E2D9] rounded-full h-1.5 overflow-hidden shrink-0">
                        <div
                          className="bg-[#254F1A] h-full rounded-full transition-all duration-300"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Right Panel: Checklist Table */}
        <div
          className={`lg:col-span-8 lt-card rounded-[28px] p-5 sm:p-6 space-y-5 ${
            !selectedStudent ? 'hidden lg:block' : 'block'
          }`}
        >
          {!selectedStudent ? (
            <div className="py-20 text-center space-y-3">
              <div className="w-20 h-20 mx-auto rounded-3xl bg-[#D2E823]/35 border-2 border-[#1E2330] shadow-[0_4px_0_#1E2330] p-2.5 flex items-center justify-center animate-float-slow">
                <img
                  src={activeTab === 'hafalan' ? '/assets/icon-hafalan.png' : '/assets/icon-sholat.png'}
                  alt=""
                  className="w-full h-full object-contain"
                />
              </div>
              <h3 className="text-base font-extrabold text-[#1E2330]">Pilih Santri Terlebih Dahulu</h3>
              <p className="text-xs text-[#676B5F] font-semibold max-w-sm mx-auto">
                Klik nama santri di daftar sebelah kiri untuk melihat dan mencentang{' '}
                {activeTab === 'hafalan' ? 'daftar 37 surah Juz 30' : 'daftar materi penilaian sholat'}.
              </p>
            </div>
          ) : (
            <>
              {/* Selected Student Header + Stats Summary */}
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-[#EAECE6] pb-4">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-lg font-extrabold text-[#1E2330] tracking-tight">
                      {selectedStudent.name}
                    </h3>
                    {selectedStudent.class && (
                      <span className="bg-[#D1FADF] text-[#254F1A] border border-[#254F1A]/15 px-3 py-0.5 rounded-full text-[10px] font-extrabold">
                        {selectedStudent.class}
                      </span>
                    )}
                  </div>
                  <p className="text-[#676B5F] text-xs font-semibold mt-0.5">
                    {activeTab === 'hafalan'
                      ? 'Tinggal centang surah Juz 30 yang sudah dihafal.'
                      : 'Tinggal centang materi sholat & doa yang sudah dikuasai.'}
                  </p>
                </div>

                {/* Stats Pills */}
                <div className="flex items-center gap-2 shrink-0">
                  <span className="bg-[#D1FADF] text-[#254F1A] border border-[#254F1A]/15 px-3.5 py-1.5 rounded-full text-xs font-extrabold flex items-center gap-1.5">
                    <span className="material-symbols-outlined text-[16px]">check_circle</span>
                    {activeTab === 'hafalan' ? 'Hafal' : 'Lulus'}: {activePassedCount}
                  </span>
                  <span className="bg-[#F3F3F1] text-[#676B5F] border border-[#E0E2D9] px-3.5 py-1.5 rounded-full text-xs font-extrabold flex items-center gap-1.5">
                    <span className="material-symbols-outlined text-[16px]">radio_button_unchecked</span>
                    Belum: {activeRemainingCount}
                  </span>
                </div>
              </div>

              {/* Compact Progress Bar */}
              <div className="bg-[#F7F7F5] border border-[#E0E2D9] rounded-2xl p-3.5 space-y-2">
                <div className="flex justify-between items-center text-xs">
                  <span className="font-bold text-[#1E2330]">
                    {activePassedCount} dari {activeTotalCount}{' '}
                    {activeTab === 'hafalan' ? 'surah' : 'materi'}
                  </span>
                  <span className="font-extrabold text-[#254F1A] bg-[#D2E823] px-2.5 py-0.5 rounded-full">
                    {activePercent}%
                  </span>
                </div>
                <div className="w-full bg-[#E0E2D9] rounded-full h-2.5 overflow-hidden">
                  <div
                    className="bg-[#254F1A] h-full rounded-full transition-all duration-300"
                    style={{ width: `${activePercent}%` }}
                  />
                </div>
              </div>

              {/* Filter & Search Bar */}
              <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value as any)}
                    className="px-4 py-2 rounded-full border-[1.5px] border-[#D5D8CE] text-[#1E2330] bg-[#F3F3F1] focus:bg-white outline-none text-xs font-bold cursor-pointer"
                  >
                    <option value="semua" className="bg-white text-[#1E2330]">
                      Semua Status
                    </option>
                    <option value="sudah" className="bg-white text-[#1E2330]">
                      {activeTab === 'hafalan' ? 'Sudah Hafal' : 'Sudah Lulus'}
                    </option>
                    <option value="belum" className="bg-white text-[#1E2330]">
                      {activeTab === 'hafalan' ? 'Belum Hafal' : 'Belum Lulus'}
                    </option>
                  </select>

                  {activeTab === 'hafalan' && (
                    <button
                      type="button"
                      onClick={() =>
                        setSurahOrder((prev) => (prev === 'pendek' ? 'mushaf' : 'pendek'))
                      }
                      className="lt-btn-outline px-3.5 py-2 rounded-full text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                      title="Ubah urutan surah"
                    >
                      <span className="material-symbols-outlined text-[15px] text-[#254F1A]">
                        swap_vert
                      </span>
                      {surahOrder === 'pendek' ? "An-Nas → An-Naba'" : "An-Naba' → An-Nas"}
                    </button>
                  )}
                </div>

                <div className="relative w-full sm:w-56">
                  <span className="material-symbols-outlined absolute left-3.5 top-1/2 -translate-y-1/2 text-[#676B5F] text-[18px]">
                    search
                  </span>
                  <input
                    type="text"
                    placeholder={activeTab === 'hafalan' ? 'Cari nama surah...' : 'Cari materi...'}
                    value={itemSearch}
                    onChange={(e) => setItemSearch(e.target.value)}
                    className="w-full pl-10 pr-4 py-2 rounded-full border-[1.5px] border-[#D5D8CE] bg-[#F3F3F1] focus:bg-white text-[#1E2330] text-xs font-semibold placeholder-[#8E9285] outline-none focus:border-[#1E2330] focus:ring-2 focus:ring-[#D2E823]"
                  />
                </div>
              </div>

              {/* TAB 1: HAFALAN JUZ 30 CHECKLIST */}
              {activeTab === 'hafalan' && (
                <div className="border-[1.5px] border-[#E0E2D9] rounded-[24px] overflow-hidden bg-white">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-[#F7F7F5] text-[#676B5F] text-[11px] uppercase tracking-wider border-b border-[#E0E2D9]">
                          <th className="px-4 py-3 w-12 text-center">✓</th>
                          <th className="px-3 py-3 w-12 font-extrabold">No</th>
                          <th className="px-4 py-3 font-extrabold">Nama Surah</th>
                          <th className="px-4 py-3 font-extrabold">Status</th>
                          <th className="px-4 py-3 font-extrabold hidden sm:table-cell">Tanggal</th>
                          <th className="px-4 py-3 font-extrabold text-right">Aksi</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EAECE6]">
                        {displayedSurahs.length === 0 ? (
                          <tr>
                            <td colSpan={6} className="px-6 py-8 text-center text-[#676B5F] text-xs font-semibold">
                              Tidak ada surah ditemukan.
                            </td>
                          </tr>
                        ) : (
                          displayedSurahs.map((surah) => {
                            const normKey = normalizeSurah(surah.name);
                            const record = studentHafalanMap.get(normKey);
                            const passed = isPassedStatus(record?.status);
                            const isBelumLancar =
                              record?.status && record.status.toUpperCase() === 'BELUM LANCAR';
                            const loadingKey = `hafalan:${selectedStudent.id}:${normKey}`;
                            const isSaving = !!savingKeys[loadingKey];

                            return (
                              <tr
                                key={surah.name}
                                className={`transition-colors ${
                                  passed
                                    ? 'bg-[#E8F8EC]/60 hover:bg-[#E8F8EC]'
                                    : 'hover:bg-[#F7F7F5]'
                                }`}
                              >
                                <td className="px-4 py-3 text-center">
                                  <button
                                    type="button"
                                    disabled={isSaving}
                                    onClick={() => handleToggleHafalan(surah.name)}
                                    aria-label={`Centang hafalan ${surah.name}`}
                                    className={`w-6 h-6 rounded-lg border-[1.5px] flex items-center justify-center mx-auto transition-all cursor-pointer active:scale-90 disabled:opacity-50 ${
                                      passed
                                        ? 'bg-[#D2E823] border-[#1E2330] text-[#1E2330] shadow-[0_2px_0_#1E2330] lt-pop'
                                        : 'bg-white border-[#C4C8BA] hover:border-[#1E2330] text-transparent'
                                    }`}
                                  >
                                    {isSaving ? (
                                      <span className="material-symbols-outlined text-[14px] text-[#1E2330] animate-spin">
                                        sync
                                      </span>
                                    ) : (
                                      <span className="material-symbols-outlined text-[16px] font-bold">
                                        check
                                      </span>
                                    )}
                                  </button>
                                </td>
                                <td className="px-3 py-3 text-[#676B5F] font-bold">
                                  {surah.number}
                                </td>
                                <td className="px-4 py-3">
                                  <button
                                    type="button"
                                    disabled={isSaving}
                                    onClick={() => handleToggleHafalan(surah.name)}
                                    className="text-left cursor-pointer disabled:opacity-50"
                                  >
                                    <p
                                      className={`font-extrabold text-sm ${
                                        passed ? 'text-[#254F1A]' : 'text-[#1E2330]'
                                      }`}
                                    >
                                      {surah.name}
                                    </p>
                                    {record?.notes && (
                                      <p className="text-[11px] text-[#676B5F] italic mt-0.5">
                                        &ldquo;{record.notes}&rdquo;
                                      </p>
                                    )}
                                  </button>
                                </td>
                                <td className="px-4 py-3">
                                  {passed ? (
                                    <span className="bg-[#D1FADF] text-[#254F1A] border border-[#254F1A]/15 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold">
                                      {record.status === 'SEMPURNA' ? 'SEMPURNA' : 'HAFAL'}
                                    </span>
                                  ) : isBelumLancar ? (
                                    <span className="bg-[#FEF3C7] text-[#92400E] border border-[#F59E0B]/25 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold">
                                      BELUM LANCAR
                                    </span>
                                  ) : (
                                    <span className="bg-[#F3F3F1] text-[#676B5F] border border-[#E0E2D9] px-2.5 py-0.5 rounded-full text-[10px] font-extrabold">
                                      BELUM
                                    </span>
                                  )}
                                </td>
                                <td className="px-4 py-3 text-[#676B5F] font-medium hidden sm:table-cell">
                                  {record?.created_at ? formatDate(record.created_at) : '-'}
                                </td>
                                <td className="px-4 py-3 text-right">
                                  {passed ? (
                                    <button
                                      type="button"
                                      onClick={() => handleToggleHafalan(surah.name)}
                                      disabled={isSaving}
                                      className="bg-[#FEE4E2] hover:bg-[#D92D20] text-[#B42318] hover:text-white px-3.5 py-1.5 rounded-full text-xs font-extrabold inline-flex items-center gap-1 transition-all active:scale-95 border border-[#FECDCA] disabled:opacity-50 cursor-pointer"
                                    >
                                      <span
                                        className={`material-symbols-outlined text-sm ${
                                          isSaving ? 'animate-spin' : ''
                                        }`}
                                      >
                                        {isSaving ? 'sync' : 'cancel'}
                                      </span>
                                      Batal
                                    </button>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => handleToggleHafalan(surah.name)}
                                      disabled={isSaving}
                                      className="lt-btn-lime px-3.5 py-1.5 rounded-full text-xs font-extrabold inline-flex items-center gap-1 disabled:opacity-50 cursor-pointer"
                                    >
                                      <span
                                        className={`material-symbols-outlined text-sm ${
                                          isSaving ? 'animate-spin' : ''
                                        }`}
                                      >
                                        {isSaving ? 'sync' : 'check_circle'}
                                      </span>
                                      Hafal
                                    </button>
                                  )}
                                </td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* TAB 2: PENILAIAN SHOLAT CHECKLIST */}
              {activeTab === 'sholat' && (
                <div className="space-y-4">
                  {displayedSholatGroups.length === 0 ? (
                    <div className="border-[1.5px] border-[#E0E2D9] rounded-[24px] p-8 text-center text-[#676B5F] text-xs font-semibold bg-[#F7F7F5]">
                      Tidak ada materi ditemukan.
                    </div>
                  ) : (
                    displayedSholatGroups.map((group) => (
                      <div
                        key={group.name}
                        className="border-[1.5px] border-[#E0E2D9] rounded-[24px] overflow-hidden bg-white"
                      >
                        <div className="bg-[#F7F7F5] px-4 py-2.5 border-b border-[#E0E2D9] flex items-center justify-between">
                          <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#254F1A]">
                            {group.name}
                          </span>
                          <span className="text-[10px] font-extrabold text-[#1E2330] bg-[#D2E823] px-2.5 py-0.5 rounded-full">
                            {
                              group.items.filter((item) =>
                                isPassedStatus(studentSholatMap.get(item.toLowerCase())?.status)
                              ).length
                            }
                            /{group.items.length}
                          </span>
                        </div>

                        <div className="overflow-x-auto">
                          <table className="w-full text-left border-collapse text-xs">
                            <tbody className="divide-y divide-[#EAECE6]">
                              {group.items.map((item) => {
                                const normKey = item.toLowerCase();
                                const record = studentSholatMap.get(normKey);
                                const passed = isPassedStatus(record?.status);
                                const isBelumLancar =
                                  record?.status &&
                                  record.status.toUpperCase() === 'BELUM LANCAR';
                                const loadingKey = `sholat:${selectedStudent.id}:${normKey}`;
                                const isSaving = !!savingKeys[loadingKey];

                                return (
                                  <tr
                                    key={item}
                                    className={`transition-colors ${
                                      passed
                                        ? 'bg-[#E8F8EC]/60 hover:bg-[#E8F8EC]'
                                        : 'hover:bg-[#F7F7F5]'
                                    }`}
                                  >
                                    <td className="px-4 py-3 w-12 text-center">
                                      <button
                                        type="button"
                                        disabled={isSaving}
                                        onClick={() => handleToggleSholat(item)}
                                        aria-label={`Centang penilaian sholat ${item}`}
                                        className={`w-6 h-6 rounded-lg border-[1.5px] flex items-center justify-center mx-auto transition-all cursor-pointer active:scale-90 disabled:opacity-50 ${
                                          passed
                                            ? 'bg-[#D2E823] border-[#1E2330] text-[#1E2330] shadow-[0_2px_0_#1E2330] lt-pop'
                                            : 'bg-white border-[#C4C8BA] hover:border-[#1E2330] text-transparent'
                                        }`}
                                      >
                                        {isSaving ? (
                                          <span className="material-symbols-outlined text-[14px] text-[#1E2330] animate-spin">
                                            sync
                                          </span>
                                        ) : (
                                          <span className="material-symbols-outlined text-[16px] font-bold">
                                            check
                                          </span>
                                        )}
                                      </button>
                                    </td>
                                    <td className="px-4 py-3">
                                      <button
                                        type="button"
                                        disabled={isSaving}
                                        onClick={() => handleToggleSholat(item)}
                                        className="text-left cursor-pointer disabled:opacity-50"
                                      >
                                        <p
                                          className={`font-extrabold text-sm ${
                                            passed ? 'text-[#254F1A]' : 'text-[#1E2330]'
                                          }`}
                                        >
                                          {item}
                                        </p>
                                        {record?.notes && (
                                          <p className="text-[11px] text-[#676B5F] italic mt-0.5">
                                            &ldquo;{record.notes}&rdquo;
                                          </p>
                                        )}
                                      </button>
                                    </td>
                                    <td className="px-4 py-3 w-28">
                                      {passed ? (
                                        <span className="bg-[#D1FADF] text-[#254F1A] border border-[#254F1A]/15 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold">
                                          {record.status === 'SEMPURNA' ? 'SEMPURNA' : 'LULUS'}
                                        </span>
                                      ) : isBelumLancar ? (
                                        <span className="bg-[#FEF3C7] text-[#92400E] border border-[#F59E0B]/25 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold">
                                          BELUM LANCAR
                                        </span>
                                      ) : (
                                        <span className="bg-[#F3F3F1] text-[#676B5F] border border-[#E0E2D9] px-2.5 py-0.5 rounded-full text-[10px] font-extrabold">
                                          BELUM
                                        </span>
                                      )}
                                    </td>
                                    <td className="px-4 py-3 text-[#676B5F] font-medium hidden sm:table-cell w-28">
                                      {record?.created_at ? formatDate(record.created_at) : '-'}
                                    </td>
                                    <td className="px-4 py-3 text-right w-28">
                                      {passed ? (
                                        <button
                                          type="button"
                                          onClick={() => handleToggleSholat(item)}
                                          disabled={isSaving}
                                          className="bg-[#FEE4E2] hover:bg-[#D92D20] text-[#B42318] hover:text-white px-3.5 py-1.5 rounded-full text-xs font-extrabold inline-flex items-center gap-1 transition-all active:scale-95 border border-[#FECDCA] disabled:opacity-50 cursor-pointer"
                                        >
                                          <span
                                            className={`material-symbols-outlined text-sm ${
                                              isSaving ? 'animate-spin' : ''
                                            }`}
                                          >
                                            {isSaving ? 'sync' : 'cancel'}
                                          </span>
                                          Batal
                                        </button>
                                      ) : (
                                        <button
                                          type="button"
                                          onClick={() => handleToggleSholat(item)}
                                          disabled={isSaving}
                                          className="lt-btn-lime px-3.5 py-1.5 rounded-full text-xs font-extrabold inline-flex items-center gap-1 disabled:opacity-50 cursor-pointer"
                                        >
                                          <span
                                            className={`material-symbols-outlined text-sm ${
                                              isSaving ? 'animate-spin' : ''
                                            }`}
                                          >
                                            {isSaving ? 'sync' : 'check_circle'}
                                          </span>
                                          Lulus
                                        </button>
                                      )}
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
