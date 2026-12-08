'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { getPaymentStatusReport, togglePaymentStatus, batchTogglePaymentStatus } from '@/lib/actions';
import { downloadStyledExcel } from '@/lib/excelExport';

function formatRupiah(amount: number) {
  return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(amount);
}

export default function BayarClient() {
  const router = useRouter();
  const [message, setMessage] = useState<{ type: 'success' | 'error', text: string } | null>(null);

  const months = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  const currentYear = new Date().getFullYear();
  const years = [currentYear - 1, currentYear, currentYear + 1];
  const currentMonth = months[new Date().getMonth()];

  const [filterType, setFilterType] = useState('SPP');
  const [filterMonth, setFilterMonth] = useState(currentMonth);
  const [filterYear, setFilterYear] = useState(currentYear);
  const [reportData, setReportData] = useState<any[]>([]);
  const [loadingReport, setLoadingReport] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [actionLoading, setActionLoading] = useState<Record<number, boolean>>({});
  const [statusFilter, setStatusFilter] = useState<'semua' | 'lunas' | 'belum'>('semua');

  // Checkbox selection state
  const [selectedStudentIds, setSelectedStudentIds] = useState<number[]>([]);
  const [batchLoading, setBatchLoading] = useState(false);

  // Filter and search logic
  const filteredData = reportData.filter(row => {
    const matchesSearch = row.studentName.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesStatus =
      statusFilter === 'semua' ||
      (statusFilter === 'lunas' && row.status.startsWith('Lunas')) ||
      (statusFilter === 'belum' && row.status === 'Belum Bayar');
    return matchesSearch && matchesStatus;
  });

  const fetchReport = async (type: string, month: string, year: number) => {
    setLoadingReport(true);
    try {
      const data = await getPaymentStatusReport(month, year, type);
      setReportData(data);
    } catch (error) {
      console.error('Gagal mengambil laporan:', error);
    } finally {
      setLoadingReport(false);
    }
  };

  useEffect(() => {
    fetchReport(filterType, filterMonth, filterYear);
    setSelectedStudentIds([]);
  }, [filterType, filterMonth, filterYear]);

  const handleToggleStatus = async (studentId: number, targetStatus: 'Lunas' | 'Belum Bayar') => {
    if (targetStatus === 'Belum Bayar') {
      const confirmCancel = window.confirm('Apakah Anda yakin ingin membatalkan status LUNAS untuk santri ini?');
      if (!confirmCancel) return;
    }

    setActionLoading(prev => ({ ...prev, [studentId]: true }));
    setMessage(null);

    const amount = 50000;

    const result = await togglePaymentStatus(
      studentId,
      filterMonth,
      filterYear,
      filterType,
      targetStatus,
      amount
    );

    if (result?.error) {
      setMessage({ type: 'error', text: result.error });
    } else {
      setMessage({
        type: 'success',
        text: `Status pembayaran berhasil diubah menjadi ${targetStatus === 'Lunas' ? 'Lunas' : 'Belum Bayar'}.`
      });
      await fetchReport(filterType, filterMonth, filterYear);
      router.refresh();
    }
    setActionLoading(prev => ({ ...prev, [studentId]: false }));
  };

  const handleBatchToggleStatus = async (targetStatus: 'Lunas' | 'Belum Bayar') => {
    if (selectedStudentIds.length === 0) return;

    if (targetStatus === 'Belum Bayar') {
      const confirmCancel = window.confirm(`Apakah Anda yakin ingin membatalkan status LUNAS untuk ${selectedStudentIds.length} santri terpilih?`);
      if (!confirmCancel) return;
    }

    setBatchLoading(true);
    setMessage(null);

    const result = await batchTogglePaymentStatus(
      selectedStudentIds,
      filterMonth,
      filterYear,
      filterType,
      targetStatus
    );

    if (result?.error) {
      setMessage({ type: 'error', text: result.error });
    } else {
      setMessage({
        type: 'success',
        text: `Berhasil mengubah status ${result.count || selectedStudentIds.length} santri menjadi ${targetStatus === 'Lunas' ? 'Lunas' : 'Belum Bayar'} untuk periode ${filterType === 'SPP' ? filterMonth + ' ' + filterYear : filterYear}.`
      });
      setSelectedStudentIds([]);
      await fetchReport(filterType, filterMonth, filterYear);
      router.refresh();
    }
    setBatchLoading(false);
  };

  const toggleSelectAll = () => {
    if (filteredData.length === 0) return;
    const allFilteredIds = filteredData.map(r => r.studentId);
    const areAllSelected = allFilteredIds.every(id => selectedStudentIds.includes(id));

    if (areAllSelected) {
      setSelectedStudentIds(prev => prev.filter(id => !allFilteredIds.includes(id)));
    } else {
      setSelectedStudentIds(prev => Array.from(new Set([...prev, ...allFilteredIds])));
    }
  };

  const toggleSelectStudent = (studentId: number) => {
    setSelectedStudentIds(prev =>
      prev.includes(studentId)
        ? prev.filter(id => id !== studentId)
        : [...prev, studentId]
    );
  };

  const selectUnpaidOnly = () => {
    const unpaidIds = filteredData.filter(r => r.status === 'Belum Bayar').map(r => r.studentId);
    if (unpaidIds.length === 0) {
      setMessage({ type: 'error', text: 'Tidak ada santri yang Belum Bayar pada tampilan saat ini.' });
      return;
    }
    setSelectedStudentIds(unpaidIds);
  };

  const handleExportExcel = async () => {
    const period = filterType === 'SPP' ? `${filterMonth} ${filterYear}` : `${filterYear}`;
    const totalNominal = filteredData.reduce(
      (sum, row) => sum + (row.status.startsWith('Lunas') ? Number(row.amount || 0) : 0),
      0
    );
    const paidCount = filteredData.filter((r) => r.status.startsWith('Lunas')).length;
    const unpaidCount = filteredData.filter((r) => r.status === 'Belum Bayar').length;

    const rows = filteredData.map((row, index) => {
      const formattedDate = row.paymentDate
        ? new Intl.DateTimeFormat('id-ID', {
            day: 'numeric',
            month: 'long',
            year: 'numeric',
          }).format(new Date(row.paymentDate))
        : '-';

      const extraMonth =
        row.paymentMonth && row.paymentMonth !== filterMonth && filterType === 'SPP'
          ? ` (Bulan: ${row.paymentMonth})`
          : '';

      return {
        no: index + 1,
        studentName: row.studentName,
        studentClass: row.studentClass || '-',
        status: row.status,
        amount: row.status.startsWith('Lunas') ? Number(row.amount || 0) : 0,
        paymentDate: `${formattedDate}${extraMonth}`,
      };
    });

    const fileName = `Laporan_Pembayaran_${filterType}_${period.replace(/\s+/g, '_')}.xlsx`;

    await downloadStyledExcel(fileName, [
      {
        sheetName: 'Laporan Pembayaran',
        title: 'LAPORAN STATUS PEMBAYARAN - TPQ DARUL IKHLAS',
        subtitle: `Tipe: ${filterType === 'SPP' ? 'SPP Bulanan' : 'Daftar Ulang Tahunan'} | Periode: ${period} | Lunas: ${paidCount} | Belum: ${unpaidCount}`,
        columns: [
          { header: 'No', key: 'no', minWidth: 6, maxWidth: 8, align: 'center' },
          { header: 'Nama Santri', key: 'studentName', minWidth: 24, maxWidth: 36, align: 'left' },
          { header: 'Kelas', key: 'studentClass', minWidth: 14, maxWidth: 18, align: 'center' },
          { header: 'Status', key: 'status', minWidth: 18, maxWidth: 22, align: 'center', isStatusBadge: true },
          { header: 'Nominal', key: 'amount', minWidth: 16, maxWidth: 20, align: 'right', numFmt: '"Rp "#,##0' },
          { header: 'Tanggal Pembayaran', key: 'paymentDate', minWidth: 22, maxWidth: 30, align: 'center' },
        ],
        rows,
        summaryRow: {
          no: '',
          studentName: `TOTAL (${filteredData.length} Santri)`,
          studentClass: '',
          status: `Lunas: ${paidCount} | Belum: ${unpaidCount}`,
          amount: totalNominal,
          paymentDate: '',
        },
      },
    ]);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-[#E9C0E9]/60 border border-[#8129D9]/15 p-1.5 flex items-center justify-center shrink-0">
            <img src="/assets/icon-bayar.png" alt="Pembayaran SPP" className="w-full h-full object-contain" />
          </div>
          <div>
            <h2 className="text-2xl font-extrabold text-[#1E2330] tracking-tight">Pembayaran SPP</h2>
            <p className="text-[#676B5F] text-sm font-semibold">Pantau dan catat pembayaran SPP santri secara cepat dengan centang massal atau 1 klik.</p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <span className="bg-[#254F1A] text-[#D2E823] border border-[#1E2330] px-3.5 py-1.5 rounded-full text-xs font-extrabold">
            SPP: Rp 50.000/bln
          </span>
          <span className="bg-white text-[#1E2330] border border-[#E0E2D9] px-3.5 py-1.5 rounded-full text-xs font-bold">
            Daftar Ulang: Rp 50.000/thn
          </span>
        </div>
      </div>

      {message && (
        <div className={`p-4 rounded-2xl flex items-center gap-2 text-xs font-bold border lt-enter ${message.type === 'success' ? 'bg-[#D1FADF] border-[#A6F4C5] text-[#254F1A]' : 'bg-[#FEE4E2] border-[#FECDCA] text-[#B42318]'}`}>
          <span className="material-symbols-outlined text-[20px]">{message.type === 'success' ? 'check_circle' : 'error'}</span>
          {message.text}
        </div>
      )}

      {/* Laporan Status Pembayaran */}
      <div className="lt-card rounded-[28px] p-6 space-y-6">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b border-[#EAECE6] pb-4">
          <div>
            <h3 className="text-lg font-extrabold text-[#1E2330] flex items-center gap-2 tracking-tight">
              <img src="/assets/icon-progres.png" alt="" className="w-6 h-6 object-contain" />
              Laporan Status Pembayaran
            </h3>
            <p className="text-[#676B5F] text-xs font-semibold">Pantau siapa saja yang sudah lunas atau belum. Gunakan centang untuk menyimpan pembayaran sekaligus banyak.</p>
          </div>

          {/* Stats summary */}
          <div className="flex gap-2.5">
            <span className="bg-[#D1FADF] text-[#254F1A] border border-[#254F1A]/15 px-3.5 py-1.5 rounded-full text-xs font-extrabold flex items-center gap-1.5">
              <span className="material-symbols-outlined text-[16px]">check_circle</span>
              Lunas: {reportData.filter(r => r.status.startsWith('Lunas')).length}
            </span>
            <span className="bg-[#FEE4E2] text-[#B42318] border border-[#FECDCA] px-3.5 py-1.5 rounded-full text-xs font-extrabold flex items-center gap-1.5">
              <span className="material-symbols-outlined text-[16px]">cancel</span>
              Belum: {reportData.filter(r => r.status === 'Belum Bayar').length}
            </span>
          </div>
        </div>

        {/* Filter controls */}
        <div className="flex flex-col md:flex-row gap-4 items-center justify-between">
          <div className="flex flex-wrap gap-2.5 w-full md:w-auto">
            <select
              value={filterType}
              onChange={(e) => setFilterType(e.target.value)}
              className="px-4 py-2.5 rounded-full border-[1.5px] border-[#D5D8CE] text-[#1E2330] bg-[#F3F3F1] focus:bg-white outline-none text-xs font-bold cursor-pointer"
            >
              <option value="SPP" className="bg-white text-[#1E2330]">SPP Bulanan</option>
              <option value="Daftar Ulang" className="bg-white text-[#1E2330]">Daftar Ulang Tahunan</option>
            </select>

            {filterType === 'SPP' && (
              <select
                value={filterMonth}
                onChange={(e) => setFilterMonth(e.target.value)}
                className="px-4 py-2.5 rounded-full border-[1.5px] border-[#1E2330] text-[#1E2330] font-extrabold bg-[#D2E823] outline-none text-xs cursor-pointer shadow-[0_2px_0_#1E2330]"
              >
                {months.map(m => <option key={m} value={m} className="bg-white text-[#1E2330]">{m}</option>)}
              </select>
            )}

            <select
              value={filterYear}
              onChange={(e) => setFilterYear(Number(e.target.value))}
              className="px-4 py-2.5 rounded-full border-[1.5px] border-[#D5D8CE] text-[#1E2330] bg-[#F3F3F1] focus:bg-white outline-none text-xs font-bold cursor-pointer"
            >
              {years.map(y => <option key={y} value={y} className="bg-white text-[#1E2330]">{y}</option>)}
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as any)}
              className="px-4 py-2.5 rounded-full border-[1.5px] border-[#D5D8CE] text-[#1E2330] bg-[#F3F3F1] focus:bg-white outline-none text-xs font-bold cursor-pointer"
            >
              <option value="semua" className="bg-white text-[#1E2330]">Semua Status</option>
              <option value="lunas" className="bg-white text-[#1E2330]">Lunas (Sudah Bayar)</option>
              <option value="belum" className="bg-white text-[#1E2330]">Belum Bayar</option>
            </select>
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5 w-full md:w-auto">
            <button
              onClick={selectUnpaidOnly}
              className="lt-btn-outline px-4 py-2.5 rounded-full text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              title="Pilih otomatis semua santri yang Belum Bayar"
            >
              <span className="material-symbols-outlined text-[16px] text-[#254F1A]">checklist</span>
              Pilih Belum Bayar ({filteredData.filter(r => r.status === 'Belum Bayar').length})
            </button>

            <div className="relative w-full sm:w-56">
              <span className="material-symbols-outlined absolute left-3.5 top-1/2 -translate-y-1/2 text-[#676B5F] text-[18px]">search</span>
              <input
                type="text"
                placeholder="Cari nama santri..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 rounded-full border-[1.5px] border-[#D5D8CE] bg-[#F3F3F1] focus:bg-white text-[#1E2330] text-xs font-semibold placeholder-[#8E9285] outline-none focus:border-[#1E2330] focus:ring-2 focus:ring-[#D2E823]"
              />
            </div>

            <button
              onClick={handleExportExcel}
              className="lt-btn-dark px-4 py-2.5 rounded-full text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <span className="material-symbols-outlined text-[18px] text-[#D2E823]">description</span>
              Ekspor Excel
            </button>
          </div>
        </div>

        {/* Batch Action Bar */}
        {selectedStudentIds.length > 0 && (
          <div className="bg-[#254F1A] border-2 border-[#1E2330] p-4 rounded-3xl flex flex-col sm:flex-row justify-between items-center gap-3 shadow-[0_6px_0_#1E2330] lt-enter">
            <div className="flex items-center gap-3">
              <span className="bg-[#D2E823] text-[#1E2330] font-extrabold px-3.5 py-1 rounded-full text-xs flex items-center gap-1">
                <span className="material-symbols-outlined text-[16px]">check_box</span>
                {selectedStudentIds.length} Santri Terpilih
              </span>
              <span className="text-xs text-[#D8E8D2] font-semibold">
                Periode: <strong className="text-[#D2E823] font-extrabold">{filterType === 'SPP' ? `${filterMonth} ${filterYear}` : filterYear}</strong>
              </span>
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto">
              <button
                onClick={() => handleBatchToggleStatus('Lunas')}
                disabled={batchLoading}
                className="flex-1 sm:flex-initial lt-btn-lime font-extrabold px-4 py-2 rounded-full text-xs flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
              >
                {batchLoading ? (
                  <span className="material-symbols-outlined text-sm animate-spin">sync</span>
                ) : (
                  <span className="material-symbols-outlined text-sm">payments</span>
                )}
                Simpan Bayar Lunas ({selectedStudentIds.length})
              </button>

              <button
                onClick={() => handleBatchToggleStatus('Belum Bayar')}
                disabled={batchLoading}
                className="bg-[#FEE4E2] hover:bg-[#D92D20] text-[#B42318] hover:text-white border border-[#FECDCA] font-extrabold px-3.5 py-2 rounded-full text-xs flex items-center justify-center gap-1 transition-all disabled:opacity-50 cursor-pointer"
                title="Batal Bayar Santri Terpilih"
              >
                <span className="material-symbols-outlined text-sm">cancel</span>
                Batal
              </button>

              <button
                onClick={() => setSelectedStudentIds([])}
                className="bg-white/15 hover:bg-white/25 text-white px-3 py-2 rounded-full text-xs font-bold transition-colors cursor-pointer"
                title="Batal Pilih"
              >
                Reset
              </button>
            </div>
          </div>
        )}

        {/* Table Section */}
        <div className="border-[1.5px] border-[#E0E2D9] rounded-[24px] overflow-hidden bg-white">
          {loadingReport ? (
            <div className="text-center py-10 text-[#676B5F] flex flex-col items-center justify-center gap-2">
              <span className="material-symbols-outlined animate-spin text-[#254F1A]">sync</span>
              <p className="text-xs font-semibold">Memuat laporan...</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#F7F7F5] text-[#676B5F] text-xs uppercase tracking-wider border-b border-[#E0E2D9]">
                    <th className="px-4 py-3.5 w-10 text-center">
                      <input
                        type="checkbox"
                        className="w-4 h-4 rounded border-[#C4C8BA] accent-[#254F1A] cursor-pointer"
                        checked={filteredData.length > 0 && filteredData.every(r => selectedStudentIds.includes(r.studentId))}
                        onChange={toggleSelectAll}
                        title="Pilih / Batal Pilih Semua"
                      />
                    </th>
                    <th className="px-4 py-3.5 font-extrabold">No</th>
                    <th className="px-6 py-3.5 font-extrabold">Nama Santri</th>
                    <th className="px-6 py-3.5 font-extrabold">Kelas</th>
                    <th className="px-6 py-3.5 font-extrabold">Status</th>
                    <th className="px-6 py-3.5 font-extrabold">Nominal</th>
                    <th className="px-6 py-3.5 font-extrabold">Tanggal Pembayaran</th>
                    <th className="px-6 py-3.5 font-extrabold text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EAECE6]">
                  {filteredData.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="px-6 py-8 text-center text-[#676B5F] text-xs font-semibold">
                        Tidak ada data ditemukan.
                      </td>
                    </tr>
                  ) : (
                    filteredData.map((row, idx) => {
                      const isSelected = selectedStudentIds.includes(row.studentId);
                      return (
                        <tr
                          key={row.studentId}
                          className={`transition-colors ${isSelected ? 'bg-[#D2E823]/25 hover:bg-[#D2E823]/35' : 'hover:bg-[#F7F7F5]'}`}
                        >
                          <td className="px-4 py-3.5 text-center">
                            <input
                              type="checkbox"
                              className="w-4 h-4 rounded border-[#C4C8BA] accent-[#254F1A] cursor-pointer"
                              checked={isSelected}
                              onChange={() => toggleSelectStudent(row.studentId)}
                            />
                          </td>
                          <td className="px-4 py-3.5 text-[#676B5F] font-bold">{idx + 1}</td>
                          <td className="px-6 py-3.5 font-extrabold text-[#1E2330]">{row.studentName}</td>
                          <td className="px-6 py-3.5">
                            <span className="bg-[#D1FADF] text-[#254F1A] border border-[#254F1A]/15 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold">
                              {row.studentClass}
                            </span>
                          </td>
                          <td className="px-6 py-3.5">
                            <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold border ${
                              row.status.startsWith('Lunas')
                                ? 'bg-[#D1FADF] text-[#254F1A] border-[#254F1A]/15'
                                : 'bg-[#FEE4E2] text-[#B42318] border-[#FECDCA]'
                            }`}>
                              {row.status.toUpperCase()}
                            </span>
                          </td>
                          <td className="px-6 py-3.5 font-extrabold text-[#1E2330]">
                            {row.amount > 0 ? formatRupiah(row.amount) : '-'}
                          </td>
                          <td className="px-6 py-3.5 text-[#676B5F] font-medium text-xs">
                            {row.paymentDate
                              ? new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(row.paymentDate))
                              : '-'}
                            {row.paymentMonth && row.paymentMonth !== filterMonth && filterType === 'SPP' && ` (di Bulan: ${row.paymentMonth})`}
                          </td>
                          <td className="px-6 py-3.5 text-right">
                            {row.status.startsWith('Lunas') ? (
                              <button
                                onClick={() => handleToggleStatus(row.studentId, 'Belum Bayar')}
                                disabled={actionLoading[row.studentId]}
                                className="bg-[#FEE4E2] hover:bg-[#D92D20] text-[#B42318] hover:text-white px-3.5 py-1.5 rounded-full text-xs font-extrabold inline-flex items-center gap-1 transition-all active:scale-95 border border-[#FECDCA] disabled:opacity-50 cursor-pointer"
                              >
                                {actionLoading[row.studentId] ? (
                                  <span className="material-symbols-outlined text-sm animate-spin">sync</span>
                                ) : (
                                  <span className="material-symbols-outlined text-sm">cancel</span>
                                )}
                                Batal
                              </button>
                            ) : (
                              <button
                                onClick={() => handleToggleStatus(row.studentId, 'Lunas')}
                                disabled={actionLoading[row.studentId]}
                                className="lt-btn-lime px-3.5 py-1.5 rounded-full text-xs font-extrabold inline-flex items-center gap-1 disabled:opacity-50 cursor-pointer"
                              >
                                {actionLoading[row.studentId] ? (
                                  <span className="material-symbols-outlined text-sm animate-spin">sync</span>
                                ) : (
                                  <span className="material-symbols-outlined text-sm">check_circle</span>
                                )}
                                Bayar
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
          )}
        </div>
      </div>
    </div>
  );
}
