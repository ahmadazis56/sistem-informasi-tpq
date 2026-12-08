'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { recordPayment, getPaymentStatusReport, togglePaymentStatus, batchTogglePaymentStatus } from '@/lib/actions';
import SearchableSelect from '@/components/SearchableSelect';
import * as XLSX from 'xlsx';

function formatRupiah(amount: number) {
  return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(amount);
}

export default function BayarClient({ students, recentPayments }: { students: any[], recentPayments: any[] }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error', text: string } | null>(null);

  const months = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  const currentYear = new Date().getFullYear();
  const years = [currentYear - 1, currentYear, currentYear + 1];
  const currentMonth = months[new Date().getMonth()];

  const [filterType, setFilterType] = useState('SPP');
  const [filterMonth, setFilterMonth] = useState(currentMonth);
  const [filterYear, setFilterYear] = useState(currentYear);
  const [formMonth, setFormMonth] = useState(currentMonth);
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

  const handleSubmit = async (formData: FormData) => {
    setLoading(true);
    setMessage(null);
    const submittedMonth = formData.get('month') as string;
    const result = await recordPayment(formData);

    if (result?.error) {
      setMessage({ type: 'error', text: result.error });
    } else {
      setMessage({ type: 'success', text: 'Pembayaran SPP berhasil dicatat.' });
      if (submittedMonth && months.includes(submittedMonth)) {
        setFilterMonth(submittedMonth);
        await fetchReport(filterType, submittedMonth, filterYear);
      } else {
        await fetchReport(filterType, filterMonth, filterYear);
      }
      router.refresh();
    }
    setLoading(false);
  };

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

  const handleExportExcel = () => {
    const period = filterType === 'SPP' ? `${filterMonth} ${filterYear}` : filterYear;
    const title = `LAPORAN STATUS PEMBAYARAN - TPQ DARUL IKHLAS`;
    const subtitle = `Tipe: ${filterType === 'SPP' ? 'SPP Bulanan' : 'Daftar Ulang Tahunan'} (${period})`;
    const exportTime = `Tanggal Unduh: ${new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(new Date())}`;

    const aoaData = [
      [title],
      [subtitle],
      [exportTime],
      [],
      ['No', 'Nama Santri', 'Kelas', 'Status', 'Nominal', 'Tanggal Pembayaran']
    ];

    filteredData.forEach((row, index) => {
      const formattedDate = row.paymentDate
        ? new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(row.paymentDate))
        : '-';

      aoaData.push([
        index + 1,
        row.studentName,
        row.studentClass,
        row.status,
        row.status.startsWith('Lunas') ? row.amount : 0,
        formattedDate
      ]);
    });

    const worksheet = XLSX.utils.aoa_to_sheet(aoaData);

    const colWidths = [5, 25, 12, 15, 15, 20];
    aoaData.forEach((row) => {
      row.forEach((cellVal, colIdx) => {
        if (cellVal !== undefined && cellVal !== null) {
          const valStr = cellVal.toString();
          if (valStr.length > colWidths[colIdx]) {
            colWidths[colIdx] = valStr.length;
          }
        }
      });
    });

    worksheet['!cols'] = colWidths.map(w => ({ wch: w + 3 }));

    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Laporan Pembayaran');

    const fileName = `Laporan_Pembayaran_${filterType}_${period.toString().replace(/\s+/g, '_')}.xlsx`;
    XLSX.writeFile(workbook, fileName);
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-extrabold text-[#1E2330] tracking-tight">Pembayaran SPP</h2>
        <p className="text-[#676B5F] text-sm font-semibold">Catat pembayaran SPP bulanan santri secara perorangan atau kolektif (centang massal).</p>
      </div>

      <div className="flex flex-col lg:flex-row gap-6">
        {/* Form Section */}
        <div className="flex-grow lg:w-2/3">
          <div className="lt-card rounded-[28px] p-6">
            <h3 className="font-extrabold text-[#1E2330] mb-6 flex items-center gap-2 text-base">
              <span className="material-symbols-outlined text-[#254F1A]">add_card</span>
              Form Pencatatan SPP (Perorangan)
            </h3>

            {message && (
              <div className={`p-4 rounded-2xl flex items-center gap-2 mb-6 text-xs font-bold border lt-enter ${message.type === 'success' ? 'bg-[#D1FADF] border-[#A6F4C5] text-[#254F1A]' : 'bg-[#FEE4E2] border-[#FECDCA] text-[#B42318]'}`}>
                <span className="material-symbols-outlined text-[20px]">{message.type === 'success' ? 'check_circle' : 'error'}</span>
                {message.text}
              </div>
            )}

            <form action={handleSubmit} className="space-y-5">
              <div>
                <label className="block text-xs font-extrabold uppercase tracking-wider text-[#676B5F] mb-1.5">Pilih Santri</label>
                <SearchableSelect
                  options={students}
                  name="student_id"
                  required
                  placeholder="-- Pilih/Cari Santri --"
                />
              </div>

              <div>
                <label className="block text-xs font-extrabold uppercase tracking-wider text-[#676B5F] mb-1.5">Tipe Pembayaran</label>
                <select name="payment_type" required className="w-full px-4 py-3 border-[1.5px] border-[#D5D8CE] text-[#1E2330] font-bold rounded-2xl outline-none bg-[#F3F3F1] focus:bg-white focus:border-[#1E2330] focus:ring-2 focus:ring-[#D2E823] text-sm cursor-pointer">
                  <option value="SPP" className="bg-white text-[#1E2330]">SPP Bulanan</option>
                  <option value="Daftar Ulang" className="bg-white text-[#1E2330]">Daftar Ulang Tahunan</option>
                </select>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div>
                  <label className="block text-xs font-extrabold uppercase tracking-wider text-[#676B5F] mb-1.5">Bulan</label>
                  <select
                    name="month"
                    value={formMonth}
                    onChange={(e) => setFormMonth(e.target.value)}
                    required
                    className="w-full px-4 py-3 border-[1.5px] border-[#D5D8CE] text-[#1E2330] font-bold rounded-2xl outline-none bg-[#F3F3F1] focus:bg-white focus:border-[#1E2330] focus:ring-2 focus:ring-[#D2E823] text-sm cursor-pointer"
                  >
                    {months.map(m => <option key={m} value={m} className="bg-white text-[#1E2330]">{m}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-extrabold uppercase tracking-wider text-[#676B5F] mb-1.5">Tahun</label>
                  <select name="year" defaultValue={currentYear} required className="w-full px-4 py-3 border-[1.5px] border-[#D5D8CE] text-[#1E2330] font-bold rounded-2xl outline-none bg-[#F3F3F1] focus:bg-white focus:border-[#1E2330] focus:ring-2 focus:ring-[#D2E823] text-sm cursor-pointer">
                    {years.map(y => <option key={y} value={y} className="bg-white text-[#1E2330]">{y}</option>)}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-extrabold uppercase tracking-wider text-[#676B5F] mb-1.5">Nominal (Rp)</label>
                <input type="number" name="amount" defaultValue={50000} required className="w-full px-4 py-3 border-[1.5px] border-[#D5D8CE] text-[#1E2330] rounded-2xl outline-none bg-[#F3F3F1] focus:bg-white focus:border-[#1E2330] focus:ring-2 focus:ring-[#D2E823] text-sm font-extrabold" />
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full lt-btn-lime py-3.5 rounded-full font-extrabold text-xs disabled:opacity-50 flex justify-center items-center gap-2 cursor-pointer"
                >
                  {loading ? 'Menyimpan...' : (
                    <>
                      <span className="material-symbols-outlined text-[18px]">save</span>
                      Simpan Pembayaran
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>

        {/* Info & History Section */}
        <div className="w-full lg:w-1/3 space-y-6">
          <div className="bg-[#254F1A] p-6 rounded-[28px] text-white shadow-[0_8px_0_#1E2330] border-2 border-[#1E2330] relative overflow-hidden">
            <span className="material-symbols-outlined absolute right-[-20px] bottom-[-20px] text-[120px] opacity-15 text-[#D2E823]">payments</span>
            <h3 className="font-extrabold text-[#D2E823] text-xs uppercase tracking-wider mb-1">Iuran SPP Bulanan</h3>
            <p className="text-3xl font-extrabold text-white mb-2">Rp 50.000</p>
            <p className="text-xs text-[#D2E823] font-bold">Per bulan / santri</p>
            <div className="mt-3 pt-3 border-t border-white/15 text-xs text-[#D8E8D2] font-semibold">
              Daftar Ulang: Rp 50.000 (1x setahun)
            </div>
          </div>

          <div className="lt-card rounded-[28px] p-6">
            <h3 className="font-extrabold text-[#1E2330] mb-4 flex items-center gap-2 text-sm">
              <span className="material-symbols-outlined text-[#254F1A]">history</span>
              Riwayat Terbaru
            </h3>

            <div className="space-y-4">
              {recentPayments.length === 0 ? (
                <p className="text-xs text-[#676B5F] text-center py-4 font-semibold">Belum ada pembayaran.</p>
              ) : (
                recentPayments.map(payment => (
                  <div key={payment.id} className="flex justify-between items-center border-b border-[#EAECE6] pb-3 last:border-0 last:pb-0">
                    <div>
                      <p className="font-extrabold text-sm text-[#1E2330]">{payment.student_name}</p>
                      <p className="text-xs text-[#676B5F] font-semibold">{payment.month} {payment.year} • <span className="font-bold text-[#254F1A]">{payment.payment_type || 'SPP'}</span></p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-extrabold text-[#1E2330]">{formatRupiah(payment.amount)}</p>
                      <span className="text-[10px] bg-[#D1FADF] text-[#254F1A] px-2.5 py-0.5 rounded-full font-extrabold">LUNAS</span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Laporan Status Pembayaran */}
      <div className="lt-card rounded-[28px] p-6 space-y-6">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b border-[#EAECE6] pb-4">
          <div>
            <h3 className="text-lg font-extrabold text-[#1E2330] flex items-center gap-2 tracking-tight">
              <span className="material-symbols-outlined text-[#254F1A]">analytics</span>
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
