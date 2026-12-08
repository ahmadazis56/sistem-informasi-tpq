'use client';

import { useState, useRef } from 'react';
import { updateWaliProfile, uploadAvatarAction, selectStudentAction } from '@/lib/actions';
import Link from 'next/link';

interface ProfilClientProps {
  parent: any;
  students: any[];
  activeStudentId: number;
}

export default function ProfilClient({ parent, students, activeStudentId }: ProfilClientProps) {
  const [avatar, setAvatar] = useState(parent?.avatar_url || '/logo.png');
  const [name, setName] = useState(parent?.name || '');
  const [phone, setPhone] = useState(parent?.phone || '');

  const [loadingAvatar, setLoadingAvatar] = useState(false);
  const [loadingProfile, setLoadingProfile] = useState(false);
  const [loadingPassword, setLoadingPassword] = useState(false);

  const [profileMsg, setProfileMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [passwordMsg, setPasswordMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [showCurrentPw, setShowCurrentPw] = useState(false);
  const [showNewPw, setShowNewPw] = useState(false);
  const [showConfirmPw, setShowConfirmPw] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const pwFormRef = useRef<HTMLFormElement>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setLoadingAvatar(true);
    setProfileMsg(null);
    const formData = new FormData();
    formData.append('avatar', file);

    const result = await uploadAvatarAction(formData, parent.id);
    if (result.error) {
      setProfileMsg({ type: 'error', text: result.error });
    } else {
      setAvatar(result.avatarUrl);
      setProfileMsg({ type: 'success', text: 'Foto profil berhasil diperbarui!' });
    }
    setLoadingAvatar(false);
  };

  const handleProfileSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoadingProfile(true);
    setProfileMsg(null);

    const formData = new FormData(e.currentTarget);
    const result = await updateWaliProfile(formData, parent.id);

    if (result?.error) {
      setProfileMsg({ type: 'error', text: result.error });
    } else {
      setProfileMsg({ type: 'success', text: 'Profil berhasil disimpan!' });
    }
    setLoadingProfile(false);
  };

  const handlePasswordSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoadingPassword(true);
    setPasswordMsg(null);

    const formData = new FormData(e.currentTarget);
    const result = await updateWaliProfile(formData, parent.id);

    if (result?.error) {
      setPasswordMsg({ type: 'error', text: result.error });
    } else {
      setPasswordMsg({ type: 'success', text: 'Password berhasil diubah!' });
      pwFormRef.current?.reset();
    }
    setLoadingPassword(false);
  };

  const handleSelectStudent = async (studentId: number) => {
    await selectStudentAction(studentId);
    window.location.reload();
  };

  return (
    <div className="max-w-md mx-auto space-y-6 pb-12">
      {/* Breadcrumbs */}
      <nav className="text-xs text-[#676B5F] flex gap-1 items-center px-1 font-semibold">
        <Link href="/wali" className="hover:text-[#254F1A] transition-colors">Dashboard</Link>
        <span className="material-symbols-outlined text-[12px] text-[#A9AFA0]">chevron_right</span>
        <span className="text-[#1E2330] font-extrabold">Profil Saya</span>
      </nav>

      {/* Profile Card Header */}
      <div className="lt-card rounded-[32px] p-6 text-center relative flex flex-col items-center">
        <div className="relative group">
          <div className="w-28 h-28 rounded-full border-2 border-[#1E2330] overflow-hidden shadow-[0_5px_0_#1E2330] relative bg-[#F3F3F1] flex items-center justify-center">
            {loadingAvatar ? (
              <div className="absolute inset-0 bg-white/80 flex items-center justify-center text-[#254F1A]">
                <span className="animate-spin material-symbols-outlined">sync</span>
              </div>
            ) : null}
            <img src={avatar} alt="Profile Photo" className="w-full h-full object-cover" />
          </div>
          <button
            onClick={() => fileInputRef.current?.click()}
            type="button"
            className="absolute bottom-0 right-0 w-9 h-9 bg-[#D2E823] text-[#1E2330] rounded-full flex items-center justify-center shadow-sm hover:scale-110 transition-transform cursor-pointer border-2 border-[#1E2330]"
          >
            <span className="material-symbols-outlined text-[16px]">edit</span>
          </button>
        </div>

        <h3 className="text-xl font-extrabold text-[#1E2330] mt-4">{name || parent?.name}</h3>
        <p className="text-xs text-[#676B5F] mb-4 font-semibold">{parent?.email}</p>

        <input
          type="file"
          ref={fileInputRef}
          onChange={handleFileChange}
          accept="image/*"
          className="hidden"
        />

        <button
          onClick={() => fileInputRef.current?.click()}
          type="button"
          disabled={loadingAvatar}
          className="lt-btn-outline flex items-center justify-center gap-2 px-6 py-2.5 font-extrabold rounded-full text-xs cursor-pointer"
        >
          <span className="material-symbols-outlined text-[18px] text-[#254F1A]">cloud_upload</span>
          {loadingAvatar ? 'Mengunggah...' : 'Upload Foto Baru'}
        </button>
        <span className="text-[10px] text-[#676B5F] mt-2 font-semibold">JPG, GIF atau PNG. Max size of 2MB</span>
      </div>

      {profileMsg && (
        <div className={`p-4 rounded-2xl flex items-center gap-2 text-xs font-bold border lt-enter ${profileMsg.type === 'success' ? 'bg-[#D1FADF] border-[#A6F4C5] text-[#254F1A]' : 'bg-[#FEE4E2] border-[#FECDCA] text-[#B42318]'}`}>
          <span className="material-symbols-outlined text-[18px]">{profileMsg.type === 'success' ? 'check_circle' : 'error'}</span>
          {profileMsg.text}
        </div>
      )}

      {/* Data Santri (Anak) Card */}
      <div className="lt-card rounded-[28px] p-6">
        <h3 className="text-lg font-extrabold text-[#1E2330] flex items-center gap-2 mb-4">
          <span className="material-symbols-outlined text-[#254F1A] text-[22px] font-bold">group</span>
          Data Santri (Anak)
        </h3>

        <div className="space-y-3">
          {students.map((student) => {
            const isSelected = student.id === activeStudentId;
            return (
              <div
                key={student.id}
                className={`flex justify-between items-center p-3.5 rounded-2xl border-[1.5px] transition-colors ${
                  isSelected ? 'bg-[#D2E823]/25 border-[#1E2330]' : 'bg-[#F7F7F5] border-[#E0E2D9]'
                }`}
              >
                <div>
                  <h4 className="font-extrabold text-[#1E2330] text-sm">{student.name}</h4>
                  <div className="flex gap-2 text-[11px] text-[#676B5F] font-semibold mt-1">
                    <span className="flex items-center gap-0.5">
                      <span className="material-symbols-outlined text-[12px]">school</span>
                      Kelas {student.class}
                    </span>
                    <span className="flex items-center gap-0.5">
                      <span className="material-symbols-outlined text-[12px]">badge</span>
                      NIS: {23000 + student.id}
                    </span>
                  </div>
                </div>

                {isSelected ? (
                  <span className="px-3.5 py-1 bg-[#254F1A] text-[#D2E823] text-xs font-extrabold rounded-full">
                    Terpilih
                  </span>
                ) : (
                  <button
                    onClick={() => handleSelectStudent(student.id)}
                    type="button"
                    className="lt-btn-outline px-3.5 py-1 text-xs font-extrabold rounded-full cursor-pointer"
                  >
                    Pilih
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Informasi Pribadi Card */}
      <div className="lt-card rounded-[28px] p-6">
        <h3 className="text-lg font-extrabold text-[#1E2330] flex items-center gap-2 mb-4">
          <span className="material-symbols-outlined text-[#254F1A] text-[22px]">person</span>
          Informasi Pribadi
        </h3>

        <form onSubmit={handleProfileSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-extrabold uppercase tracking-wider text-[#676B5F] mb-1.5">Nama Lengkap</label>
            <input
              type="text"
              name="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              className="w-full px-4 py-3 bg-[#F3F3F1] focus:bg-white border-[1.5px] border-[#D5D8CE] text-[#1E2330] rounded-2xl focus:ring-2 focus:ring-[#D2E823] focus:border-[#1E2330] outline-none text-sm font-semibold"
            />
          </div>

          <div>
            <label className="block text-xs font-extrabold uppercase tracking-wider text-[#676B5F] mb-1.5">Nomor Telepon (WhatsApp)</label>
            <input
              type="text"
              name="phone"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              required
              className="w-full px-4 py-3 bg-[#F3F3F1] focus:bg-white border-[1.5px] border-[#D5D8CE] text-[#1E2330] rounded-2xl focus:ring-2 focus:ring-[#D2E823] focus:border-[#1E2330] outline-none text-sm font-semibold"
            />
          </div>

          <div>
            <div className="flex justify-between items-center mb-1.5">
              <label className="block text-xs font-extrabold uppercase tracking-wider text-[#676B5F]">Email</label>
              <span className="text-[10px] bg-[#F3F3F1] text-[#676B5F] font-extrabold px-2.5 py-0.5 rounded-full border border-[#E0E2D9] uppercase">Readonly</span>
            </div>
            <input
              type="email"
              value={parent?.email}
              readOnly
              className="w-full px-4 py-3 bg-[#EAECE6] border border-[#D5D8CE] text-[#676B5F] rounded-2xl outline-none text-sm font-semibold cursor-not-allowed"
            />
            <p className="text-[10px] text-[#676B5F] mt-1 font-semibold">Email digunakan untuk login dan tidak dapat diubah.</p>
          </div>

          <button
            type="submit"
            disabled={loadingProfile}
            className="flex items-center justify-center gap-1.5 w-full lt-btn-lime font-extrabold py-3 rounded-full text-xs cursor-pointer"
          >
            <span className="material-symbols-outlined text-[16px]">save</span>
            {loadingProfile ? 'Menyimpan...' : 'Simpan Profil'}
          </button>
        </form>
      </div>

      {passwordMsg && (
        <div className={`p-4 rounded-2xl flex items-center gap-2 text-xs font-bold border lt-enter ${passwordMsg.type === 'success' ? 'bg-[#D1FADF] border-[#A6F4C5] text-[#254F1A]' : 'bg-[#FEE4E2] border-[#FECDCA] text-[#B42318]'}`}>
          <span className="material-symbols-outlined text-[18px]">{passwordMsg.type === 'success' ? 'check_circle' : 'error'}</span>
          {passwordMsg.text}
        </div>
      )}

      {/* Keamanan Akun Card */}
      <div className="lt-card rounded-[28px] p-6">
        <h3 className="text-lg font-extrabold text-[#1E2330] flex items-center gap-2 mb-4">
          <span className="material-symbols-outlined text-[#254F1A] text-[22px]">lock</span>
          Keamanan Akun
        </h3>

        <form ref={pwFormRef} onSubmit={handlePasswordSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-extrabold uppercase tracking-wider text-[#676B5F] mb-1.5">Password Saat Ini</label>
            <div className="relative">
              <input
                type={showCurrentPw ? 'text' : 'password'}
                name="current_password"
                placeholder="••••••••"
                required
                className="w-full px-4 py-3 pr-10 bg-[#F3F3F1] focus:bg-white border-[1.5px] border-[#D5D8CE] text-[#1E2330] placeholder-[#8E9285] rounded-2xl focus:ring-2 focus:ring-[#D2E823] focus:border-[#1E2330] outline-none text-sm font-semibold"
              />
              <button
                type="button"
                onClick={() => setShowCurrentPw(!showCurrentPw)}
                className="absolute inset-y-0 right-0 pr-3 flex items-center text-[#676B5F] hover:text-[#1E2330] cursor-pointer"
              >
                <span className="material-symbols-outlined text-[20px]">
                  {showCurrentPw ? 'visibility_off' : 'visibility'}
                </span>
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-extrabold uppercase tracking-wider text-[#676B5F] mb-1.5">Password Baru</label>
            <div className="relative">
              <input
                type={showNewPw ? 'text' : 'password'}
                name="new_password"
                placeholder="Minimal 8 karakter"
                required
                className="w-full px-4 py-3 pr-10 bg-[#F3F3F1] focus:bg-white border-[1.5px] border-[#D5D8CE] text-[#1E2330] placeholder-[#8E9285] rounded-2xl focus:ring-2 focus:ring-[#D2E823] focus:border-[#1E2330] outline-none text-sm font-semibold"
              />
              <button
                type="button"
                onClick={() => setShowNewPw(!showNewPw)}
                className="absolute inset-y-0 right-0 pr-3 flex items-center text-[#676B5F] hover:text-[#1E2330] cursor-pointer"
              >
                <span className="material-symbols-outlined text-[20px]">
                  {showNewPw ? 'visibility_off' : 'visibility'}
                </span>
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-extrabold uppercase tracking-wider text-[#676B5F] mb-1.5">Konfirmasi Password Baru</label>
            <div className="relative">
              <input
                type={showConfirmPw ? 'text' : 'password'}
                name="confirm_password"
                placeholder="Ulangi password baru"
                required
                className="w-full px-4 py-3 pr-10 bg-[#F3F3F1] focus:bg-white border-[1.5px] border-[#D5D8CE] text-[#1E2330] placeholder-[#8E9285] rounded-2xl focus:ring-2 focus:ring-[#D2E823] focus:border-[#1E2330] outline-none text-sm font-semibold"
              />
              <button
                type="button"
                onClick={() => setShowConfirmPw(!showConfirmPw)}
                className="absolute inset-y-0 right-0 pr-3 flex items-center text-[#676B5F] hover:text-[#1E2330] cursor-pointer"
              >
                <span className="material-symbols-outlined text-[20px]">
                  {showConfirmPw ? 'visibility_off' : 'visibility'}
                </span>
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loadingPassword}
            className="w-full lt-btn-dark font-extrabold py-3 rounded-full text-xs cursor-pointer"
          >
            {loadingPassword ? 'Memproses...' : 'Ubah Password'}
          </button>
        </form>
      </div>
    </div>
  );
}
