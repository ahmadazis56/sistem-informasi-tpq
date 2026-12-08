'use client';

import { useState } from 'react';
import Link from 'next/link';

interface LaporanClientProps {
  studentName: string;
  iqroHistory: any[];
  sholatHistory: any[];
  hafalanHistory: any[];
}

const surahsJuz30 = [
  "An-Naba'", "An-Nazi'at", "'Abasa", "At-Takwir", "Al-Infitar",
  "Al-Mutaffifin", "Al-Insyiqaq", "Al-Buruj", "At-Tariq", "Al-A'la",
  "Al-Ghasyiyah", "Al-Fajr", "Al-Balad", "Asy-Syams", "Al-Lail",
  "Ad-Duha", "Al-Insyirah", "At-Tin", "Al-'Alaq", "Al-Qadr",
  "Al-Bayyinah", "Az-Zalzalah", "Al-'Adiyat", "Al-Qari'ah", "At-Takasur",
  "Al-'Asr", "Al-Humazah", "Al-Fil", "Quraisy", "Al-Ma'un",
  "Al-Kausar", "Al-Kafirun", "An-Nasr", "Al-Lahab", "Al-Ikhlas",
  "Al-Falaq", "An-Nas"
];

function normalizeSurah(name: string) {
  return name
    .trim()
    .toLowerCase()
    .replace(/al-ghasyiyah/g, 'al-gasyiyah')
    .replace(/asy-syarh|al-insyiroh/g, 'al-insyirah');
}

function formatDate(dateStr: string) {
  if (!dateStr) return '-';
  const date = new Date(dateStr);
  return new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }).format(date);
}

export default function LaporanClient({ studentName, iqroHistory, sholatHistory, hafalanHistory }: LaporanClientProps) {
  const [activeTab, setActiveTab] = useState<'hafalan' | 'iqro' | 'sholat'>('hafalan');
  const [expandedSurah, setExpandedSurah] = useState<string | null>(null);

  const memorizedSurahs = hafalanHistory.filter(
    (h: any) => h.status === 'SEMPURNA' || h.status === 'LANCAR'
  );
  const totalMemorized = memorizedSurahs.length;
  const percentage = Math.round((totalMemorized / surahsJuz30.length) * 100);

  const sholatGrouped = sholatHistory.reduce((acc: any, curr: any) => {
    if (!acc[curr.category]) acc[curr.category] = [];
    acc[curr.category].push(curr);
    return acc;
  }, {});

  return (
    <div className="max-w-md mx-auto space-y-6 pb-12">
      {/* Breadcrumbs */}
      <nav className="text-xs text-[#676B5F] flex gap-1 items-center px-1 font-semibold">
        <Link href="/wali" className="hover:text-[#254F1A] transition-colors">Dashboard</Link>
        <span className="material-symbols-outlined text-[12px] text-[#A9AFA0]">chevron_right</span>
        <span className="text-[#1E2330] font-extrabold">Laporan Progres</span>
      </nav>

      <div>
        <h2 className="text-2xl font-extrabold text-[#1E2330] tracking-tight">Rapor Progres Santri</h2>
        <p className="text-[#676B5F] text-sm font-semibold">Laporan pencapaian belajar untuk <strong className="text-[#254F1A]">{studentName}</strong>.</p>
      </div>

      {/* Tabs */}
      <div className="flex bg-white rounded-full shadow-xs p-1.5 border-[1.5px] border-[#E0E2D9] gap-1">
        <button
          onClick={() => setActiveTab('hafalan')}
          className={`flex-1 py-2.5 text-xs font-extrabold rounded-full transition-all flex flex-col items-center justify-center gap-1 cursor-pointer ${
            activeTab === 'hafalan' ? 'bg-[#D2E823] text-[#1E2330] border-[1.5px] border-[#1E2330] shadow-[0_2px_0_#1E2330]' : 'text-[#676B5F] hover:text-[#1E2330]'
          }`}
        >
          <img src="/assets/icon-hafalan.png" alt="" className="w-5 h-5 object-contain" />
          Juz 30
        </button>
        <button
          onClick={() => setActiveTab('iqro')}
          className={`flex-1 py-2.5 text-xs font-extrabold rounded-full transition-all flex flex-col items-center justify-center gap-1 cursor-pointer ${
            activeTab === 'iqro' ? 'bg-[#D2E823] text-[#1E2330] border-[1.5px] border-[#1E2330] shadow-[0_2px_0_#1E2330]' : 'text-[#676B5F] hover:text-[#1E2330]'
          }`}
        >
          <img src="/assets/icon-progres.png" alt="" className="w-5 h-5 object-contain" />
          Mengaji
        </button>
        <button
          onClick={() => setActiveTab('sholat')}
          className={`flex-1 py-2.5 text-xs font-extrabold rounded-full transition-all flex flex-col items-center justify-center gap-1 cursor-pointer ${
            activeTab === 'sholat' ? 'bg-[#D2E823] text-[#1E2330] border-[1.5px] border-[#1E2330] shadow-[0_2px_0_#1E2330]' : 'text-[#676B5F] hover:text-[#1E2330]'
          }`}
        >
          <img src="/assets/icon-sholat.png" alt="" className="w-5 h-5 object-contain" />
          Sholat
        </button>
      </div>

      {/* Hafalan Juz 30 Tab */}
      {activeTab === 'hafalan' && (
        <div className="space-y-6">
          {/* Summary Banner */}
          <div className="bg-[#254F1A] border-2 border-[#1E2330] rounded-[28px] p-5 shadow-[0_6px_0_#1E2330] text-white">
            <h3 className="font-extrabold text-[#D2E823] text-xs flex items-center gap-1.5 mb-2 uppercase tracking-wider">
              <span className="material-symbols-outlined text-[18px]">verified</span>
              Pencapaian Hafalan Juz 30
            </h3>
            <div className="flex justify-between items-baseline mb-2">
              <span className="text-3xl font-black text-white">{totalMemorized} <span className="text-sm font-semibold text-[#D8E8D2]">dari {surahsJuz30.length} surah</span></span>
              <span className="text-xs font-extrabold bg-[#D2E823] text-[#1E2330] px-2.5 py-0.5 rounded-full">{percentage}% Selesai</span>
            </div>
            <div className="w-full bg-white/20 rounded-full h-2.5 overflow-hidden">
              <div className="bg-[#D2E823] h-2.5 rounded-full transition-all duration-500" style={{ width: `${percentage}%` }}></div>
            </div>
          </div>

          {/* Surah List */}
          <div className="lt-card rounded-[28px] p-4">
            <div className="flex justify-between items-center mb-4 px-1">
              <h4 className="text-sm font-extrabold text-[#1E2330]">Checklist Hafalan Surah</h4>
              <span className="text-[10px] text-[#676B5F] font-semibold italic">Klik surah untuk detail</span>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {surahsJuz30.map((surah) => {
                const record = hafalanHistory.find(
                  (h: any) => normalizeSurah(String(h.surah_name || '')) === normalizeSurah(surah)
                );
                const status = record?.status || 'BELUM';
                const isExpanded = expandedSurah === surah;

                const getStatusStyles = () => {
                  switch (status) {
                    case 'SEMPURNA':
                      return 'bg-[#D1FADF] border-[#254F1A]/25 text-[#254F1A] hover:border-[#1E2330]';
                    case 'LANCAR':
                      return 'bg-[#D2E823]/35 border-[#1E2330]/20 text-[#1E2330] hover:border-[#1E2330]';
                    case 'BELUM LANCAR':
                      return 'bg-[#FEF3C7] border-[#F59E0B]/25 text-[#92400E] hover:border-[#92400E]';
                    default:
                      return 'bg-[#F7F7F5] border-[#E0E2D9] text-[#676B5F] hover:bg-white hover:border-[#1E2330]';
                  }
                };

                return (
                  <div key={surah} className="col-span-2">
                    <button
                      onClick={() => setExpandedSurah(isExpanded ? null : surah)}
                      type="button"
                      className={`w-full flex justify-between items-center px-4 py-3 rounded-2xl border-[1.5px] text-xs text-left transition-all cursor-pointer active:scale-[0.99] ${getStatusStyles()}`}
                    >
                      <span className="font-extrabold flex items-center gap-2">
                        <span className="material-symbols-outlined text-[16px]">
                          {status === 'SEMPURNA' ? 'check_circle' :
                           status === 'LANCAR' ? 'stars' :
                           status === 'BELUM LANCAR' ? 'pending' : 'circle'}
                        </span>
                        {surah}
                      </span>
                      <span className="text-[10px] font-black uppercase tracking-wider">
                        {status === 'BELUM' ? 'Belum Hafal' : status}
                      </span>
                    </button>

                    {isExpanded && (
                      <div className="mt-1.5 p-4 rounded-2xl bg-[#F7F7F5] border border-[#E0E2D9] text-xs text-[#676B5F] space-y-2 mx-1 lt-enter">
                        <div className="flex justify-between">
                          <span>Status Belajar:</span>
                          <strong className="font-extrabold text-[#1E2330]">{status === 'BELUM' ? 'Belum Hafal' : status}</strong>
                        </div>
                        {record?.created_at && (
                          <div className="flex justify-between">
                            <span>Diupdate Pada:</span>
                            <strong className="font-extrabold text-[#1E2330]">{formatDate(record.created_at)}</strong>
                          </div>
                        )}
                        <div>
                          <span>Catatan Pengajar:</span>
                          <p className="mt-1 italic text-[#1E2330] bg-white p-2.5 rounded-xl border border-[#E0E2D9]">
                            {record?.notes ? `"${record.notes}"` : 'Tidak ada catatan khusus.'}
                          </p>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Iqro / Quran Tab */}
      {activeTab === 'iqro' && (
        <div className="lt-card rounded-[28px] p-6">
          <h3 className="text-lg font-extrabold text-[#1E2330] flex items-center gap-2 mb-6">
            <span className="material-symbols-outlined text-[#254F1A] text-[22px]">history</span>
            Riwayat Pembelajaran Mengaji
          </h3>

          {iqroHistory.length === 0 ? (
            <p className="text-[#676B5F] text-sm text-center py-8 font-semibold">Belum ada riwayat perkembangan mengaji.</p>
          ) : (
            <div className="relative border-l-2 border-[#254F1A]/30 pl-4 ml-2 space-y-6">
              {iqroHistory.map((item: any, idx: number) => (
                <div key={item.id || idx} className="relative">
                  <span className="absolute -left-[23px] top-1.5 w-3 h-3 bg-[#D2E823] border-2 border-[#1E2330] rounded-full"></span>

                  <div className="p-4 rounded-2xl bg-[#F7F7F5] border border-[#E0E2D9] space-y-1">
                    <div className="flex justify-between items-start">
                      <span className="text-[10px] text-[#676B5F] font-semibold">{formatDate(item.created_at)}</span>
                      <span className="bg-[#D1FADF] text-[#254F1A] text-[10px] font-extrabold px-2.5 py-0.5 rounded-full">
                        {item.level}
                      </span>
                    </div>
                    <h4 className="font-extrabold text-[#1E2330] text-sm">{item.page_surah}</h4>
                    {item.notes && (
                      <p className="text-xs text-[#676B5F] italic mt-1.5 bg-white p-2.5 rounded-xl border border-[#E0E2D9]">
                        &ldquo;{item.notes}&rdquo;
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Sholat Tab */}
      {activeTab === 'sholat' && (
        <div className="space-y-4">
          {sholatHistory.length === 0 ? (
            <div className="lt-card rounded-[28px] p-6 text-center py-8">
              <p className="text-[#676B5F] text-sm font-semibold">Belum ada riwayat penilaian sholat.</p>
            </div>
          ) : (
            Object.entries(sholatGrouped).map(([category, items]: [string, any]) => (
              <div key={category} className="lt-card rounded-[28px] p-5">
                <h4 className="font-extrabold text-[#1E2330] text-sm mb-3 flex items-center gap-1.5 pb-2 border-b border-[#EAECE6]">
                  <span className="material-symbols-outlined text-[#254F1A] text-[18px]">bookmark</span>
                  {category}
                </h4>

                <div className="space-y-3">
                  {items.map((item: any) => (
                    <div key={item.id} className="p-3.5 bg-[#F7F7F5] border border-[#E0E2D9] rounded-2xl space-y-1.5">
                      <div className="flex justify-between items-start">
                        <span className="text-xs font-extrabold text-[#1E2330]">{item.item_name}</span>
                        <span className={`text-[9px] font-black px-2.5 py-0.5 rounded-full uppercase tracking-wider ${
                          item.status === 'SEMPURNA' ? 'bg-[#D1FADF] text-[#254F1A]' :
                          item.status === 'LANCAR' ? 'bg-[#D2E823]/40 text-[#1E2330]' :
                          'bg-[#FEF3C7] text-[#92400E]'
                        }`}>
                          {item.status}
                        </span>
                      </div>
                      {item.notes && (
                        <p className="text-xs text-[#676B5F] italic bg-white p-2.5 rounded-xl border border-[#E0E2D9]">
                          &ldquo;{item.notes}&rdquo;
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
