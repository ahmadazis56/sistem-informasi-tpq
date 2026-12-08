'use server';

import { sql } from './db';
import { revalidatePath } from 'next/cache';
import { createSession, destroySession } from './auth';
import { redirect } from 'next/navigation';
import { cookies } from 'next/headers';
import fs from 'fs';
import path from 'path';

// ─── AUTH ACTIONS ────────────────────────────────────────────────

export async function loginAction(formData: FormData) {
  const email = formData.get('email') as string;
  const password = formData.get('password') as string;

  if (!email || !password) {
    return { error: 'Email dan password harus diisi.' };
  }

  try {
    const result = await sql`
      SELECT id, name, email, password, role FROM users WHERE email = ${email}
    `;

    if (result.rows.length === 0) {
      return { error: 'Email tidak ditemukan.' };
    }

    const user = result.rows[0];

    if (user.password !== password) {
      return { error: 'Password salah.' };
    }

    await createSession({
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
    });

    return { success: true, role: user.role };
  } catch (error: any) {
    console.error('Login error:', error);
    return { error: 'Terjadi kesalahan. Coba lagi.' };
  }
}

export async function logoutAction() {
  await destroySession();
  redirect('/login');
}

// ─── STUDENT ACTIONS ────────────────────────────────────────────

export async function getStudents(search?: string, classFilter?: string) {
  try {
    let result;
    if (search && classFilter && classFilter !== 'Semua') {
      const searchTerm = `%${search}%`;
      result = await sql`
        SELECT * FROM students WHERE name ILIKE ${searchTerm} AND class = ${classFilter} ORDER BY name ASC
      `;
    } else if (search) {
      const searchTerm = `%${search}%`;
      result = await sql`
        SELECT * FROM students WHERE name ILIKE ${searchTerm} ORDER BY name ASC
      `;
    } else if (classFilter && classFilter !== 'Semua') {
      result = await sql`
        SELECT * FROM students WHERE class = ${classFilter} ORDER BY name ASC
      `;
    } else {
      result = await sql`SELECT * FROM students ORDER BY name ASC`;
    }
    return result.rows;
  } catch (error) {
    console.error('Error fetching students:', error);
    return [];
  }
}

export async function getStudentClasses() {
  try {
    const result = await sql`SELECT DISTINCT class FROM students ORDER BY class ASC`;
    return result.rows.map((r: any) => r.class);
  } catch (error) {
    console.error('Error fetching classes:', error);
    return [];
  }
}

export async function addStudent(formData: FormData) {
  const name = formData.get('name') as string;
  const studentClass = formData.get('class') as string;
  const address = formData.get('address') as string;
  const parentName = formData.get('parent_name') as string;
  const phone = formData.get('phone') as string;

  if (!name) return { error: 'Nama harus diisi.' };

  try {
    // Create wali_santri user account
    const username = name.toLowerCase().replace(/[^a-z]/g, '');
    const email = `${username}@tpq.com`;

    const userResult = await sql`
      INSERT INTO users (name, email, password, role)
      VALUES (${name}, ${email}, 'password123', 'wali_santri')
      RETURNING id;
    `;
    const waliId = userResult.rows[0].id;

    await sql`
      INSERT INTO students (wali_santri_id, name, class, address, parent_name, phone)
      VALUES (${waliId}, ${name}, ${studentClass}, ${address}, ${parentName || 'Bpk/Ibu ' + name.split(' ')[0]}, ${phone})
    `;
    revalidatePath('/santri');
    return { success: true, email };
  } catch (error: any) {
    console.error('Error adding student:', error);
    return { error: error.message || 'Gagal menambah santri.' };
  }
}

export async function updateStudent(formData: FormData) {
  const id = formData.get('id') as string;
  const name = formData.get('name') as string;
  const studentClass = formData.get('class') as string;
  const address = formData.get('address') as string;
  const parentName = formData.get('parent_name') as string;
  const phone = formData.get('phone') as string;

  if (!id || !name) return { error: 'Data tidak valid.' };

  try {
    await sql`
      UPDATE students SET name = ${name}, class = ${studentClass}, address = ${address}, parent_name = ${parentName}, phone = ${phone}
      WHERE id = ${parseInt(id)}
    `;
    revalidatePath('/santri');
    return { success: true };
  } catch (error: any) {
    console.error('Error updating student:', error);
    return { error: error.message || 'Gagal mengubah data santri.' };
  }
}

export async function deleteStudent(id: number) {
  try {
    // Get wali_santri_id before deleting
    const student = await sql`SELECT wali_santri_id FROM students WHERE id = ${id}`;
    
    await sql`DELETE FROM students WHERE id = ${id}`;
    
    // Also delete the wali_santri user account only if no siblings still reference it
    const waliId = student.rows[0]?.wali_santri_id;
    if (waliId) {
      const remainingSiblings = await sql`
        SELECT COUNT(*) as count FROM students WHERE wali_santri_id = ${waliId}
      `;
      if (Number(remainingSiblings.rows[0]?.count || 0) === 0) {
        await sql`DELETE FROM users WHERE id = ${waliId}`;
      }
    }

    revalidatePath('/santri');
    revalidatePath('/santri/bersaudara');
    return { success: true };
  } catch (error: any) {
    console.error('Error deleting student:', error);
    return { error: error.message || 'Gagal menghapus santri.' };
  }
}

// ─── SIBLING (BERSAUDARA) MANAGEMENT ACTIONS ────────────────────

export async function getSiblingManagementData() {
  try {
    const result = await sql`
      SELECT
        s.id,
        s.name,
        s.class,
        s.parent_name,
        s.phone,
        s.address,
        s.wali_santri_id,
        u.name AS wali_account_name,
        u.email AS wali_email
      FROM students s
      LEFT JOIN users u ON s.wali_santri_id = u.id
      ORDER BY s.name ASC
    `;
    return result.rows;
  } catch (error) {
    console.error('Error fetching sibling management data:', error);
    return [];
  }
}

async function ensureUniqueWaliAccount(baseName: string, studentId: number) {
  const cleanBase = baseName.toLowerCase().replace(/[^a-z0-9]/g, '') || 'santri';
  let candidateEmail = `${cleanBase}_${studentId}@tpq.com`;
  const existing = await sql`SELECT id FROM users WHERE email = ${candidateEmail}`;
  if (existing.rows.length > 0) {
    candidateEmail = `${cleanBase}_${studentId}_${Date.now()}@tpq.com`;
  }

  const userResult = await sql`
    INSERT INTO users (name, email, password, role)
    VALUES (${baseName}, ${candidateEmail}, 'password123', 'wali_santri')
    RETURNING id;
  `;
  return Number(userResult.rows[0].id);
}

export async function linkStudentsAsSiblings(
  primaryStudentId: number,
  studentIdsToLink: number[]
) {
  if (!primaryStudentId || !studentIdsToLink || studentIdsToLink.length === 0) {
    return { error: 'Pilih santri utama dan minimal satu santri yang ingin digabungkan.' };
  }

  try {
    const primaryRes = await sql`
      SELECT id, name, wali_santri_id FROM students WHERE id = ${primaryStudentId}
    `;
    if (primaryRes.rows.length === 0) {
      return { error: 'Santri utama tidak ditemukan.' };
    }

    const primary = primaryRes.rows[0];
    let targetWaliId = primary.wali_santri_id ? Number(primary.wali_santri_id) : null;

    if (targetWaliId) {
      const waliCheck = await sql`SELECT id FROM users WHERE id = ${targetWaliId}`;
      if (waliCheck.rows.length === 0) {
        targetWaliId = null;
      }
    }

    if (!targetWaliId) {
      targetWaliId = await ensureUniqueWaliAccount(primary.name, primary.id);
      await sql`
        UPDATE students SET wali_santri_id = ${targetWaliId} WHERE id = ${primary.id}
      `;
    }

    let linkedCount = 0;
    for (const sId of studentIdsToLink) {
      if (Number(sId) === Number(primaryStudentId)) continue;
      await sql`
        UPDATE students SET wali_santri_id = ${targetWaliId} WHERE id = ${Number(sId)}
      `;
      linkedCount++;
    }

    revalidatePath('/santri');
    revalidatePath('/santri/bersaudara');
    revalidatePath('/bayar');
    revalidatePath('/');
    revalidatePath('/wali');

    return { success: true, linkedCount, waliId: targetWaliId };
  } catch (error: any) {
    console.error('Error linking siblings:', error);
    return { error: error.message || 'Gagal menggabungkan data bersaudara.' };
  }
}

export async function unlinkStudentFromFamily(studentId: number) {
  if (!studentId) return { error: 'Data santri tidak valid.' };

  try {
    const studentRes = await sql`
      SELECT id, name, wali_santri_id FROM students WHERE id = ${studentId}
    `;
    if (studentRes.rows.length === 0) {
      return { error: 'Santri tidak ditemukan.' };
    }

    const student = studentRes.rows[0];
    if (!student.wali_santri_id) {
      return { error: 'Santri ini belum terhubung ke kelompok saudara mana pun.' };
    }

    const familyRes = await sql`
      SELECT COUNT(*) as count FROM students WHERE wali_santri_id = ${student.wali_santri_id}
    `;
    const familyCount = Number(familyRes.rows[0]?.count || 0);
    if (familyCount <= 1) {
      return { error: 'Santri ini sudah berdiri sendiri (tidak memiliki saudara terhubung).' };
    }

    const newWaliId = await ensureUniqueWaliAccount(student.name, student.id);
    await sql`
      UPDATE students SET wali_santri_id = ${newWaliId} WHERE id = ${student.id}
    `;

    revalidatePath('/santri');
    revalidatePath('/santri/bersaudara');
    revalidatePath('/bayar');
    revalidatePath('/');
    revalidatePath('/wali');

    return { success: true };
  } catch (error: any) {
    console.error('Error unlinking sibling:', error);
    return { error: error.message || 'Gagal memisahkan santri dari kelompok saudara.' };
  }
}

// ─── ATTENDANCE ACTIONS ─────────────────────────────────────────

export async function getAttendance(date: string, classFilter?: string) {
  try {
    let result;
    if (classFilter && classFilter !== 'Semua Kelas') {
      result = await sql`
        SELECT s.id as student_id, s.name, s.class, a.status, a.id as attendance_id
        FROM students s
        LEFT JOIN attendance a ON s.id = a.student_id AND a.date = ${date}
        WHERE s.class = ${classFilter}
        ORDER BY s.name ASC
      `;
    } else {
      result = await sql`
        SELECT s.id as student_id, s.name, s.class, a.status, a.id as attendance_id
        FROM students s
        LEFT JOIN attendance a ON s.id = a.student_id AND a.date = ${date}
        ORDER BY s.name ASC
      `;
    }
    return result.rows;
  } catch (error) {
    console.error('Error fetching attendance:', error);
    return [];
  }
}

export async function saveAttendance(records: { studentId: number; date: string; status: string }[]) {
  try {
    for (const record of records) {
      // Upsert: delete existing then insert
      await sql`
        DELETE FROM attendance WHERE student_id = ${record.studentId} AND date = ${record.date}
      `;
      await sql`
        INSERT INTO attendance (student_id, date, status)
        VALUES (${record.studentId}, ${record.date}, ${record.status})
      `;
    }
    revalidatePath('/absensi');
    return { success: true };
  } catch (error: any) {
    console.error('Error saving attendance:', error);
    return { error: error.message || 'Gagal menyimpan absensi.' };
  }
}

// ─── PAYMENT ACTIONS ────────────────────────────────────────────

export async function getDashboardStats() {
  try {
    const months = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
    const today = new Date();
    const currentMonth = months[today.getMonth()];
    const currentYear = today.getFullYear();

    const totalStudentsResult = await sql`SELECT COUNT(*) as count FROM students`;
    const totalStudents = Number(totalStudentsResult.rows[0].count);

    const report = await getPaymentStatusReport(currentMonth, currentYear, 'SPP');

    const paidCount = report.filter(r => r.status.startsWith('Lunas')).length;
    const unpaidCount = report.filter(r => r.status === 'Belum Bayar').length;
    
    // Sum only actual amounts recorded
    const paidTotal = report.reduce((sum, r) => sum + r.amount, 0);

    // Calculate unpaid total dynamically per family
    const studentsResult = await sql`SELECT id, wali_santri_id FROM students`;
    const studentsList = studentsResult.rows;

    const families: Record<string, any[]> = {};
    studentsList.forEach(student => {
      const waliId = student.wali_santri_id ? student.wali_santri_id.toString() : `no-wali-${student.id}`;
      if (!families[waliId]) {
        families[waliId] = [];
      }
      families[waliId].push(student);
    });

    let unpaidTotal = 0;
    Object.keys(families).forEach(waliId => {
      const familyStudents = families[waliId];
      const n = familyStudents.length;
      let required = 50000;
      if (n === 1 || n === 2) {
        required = 50000;
      } else if (n >= 3) {
        required = 75000;
      }

      const familyStudentIds = familyStudents.map(s => s.id);
      const familyReport = report.filter(r => familyStudentIds.includes(r.studentId));
      const familyPaid = familyReport.reduce((sum, r) => sum + r.amount, 0);

      const remaining = Math.max(0, required - familyPaid);
      unpaidTotal += remaining;
    });

    const percentage = totalStudents > 0 ? Math.round((paidCount / totalStudents) * 100) : 0;

    return {
      totalStudents,
      paidCount,
      paidTotal,
      unpaidCount,
      unpaidTotal,
      percentage,
    };
  } catch (error) {
    console.error('Error fetching dashboard stats:', error);
    return { totalStudents: 0, paidCount: 0, paidTotal: 0, unpaidCount: 0, unpaidTotal: 0, percentage: 0 };
  }
}


export async function getPaymentsByMonth(month: string, year: number) {
  try {
    const result = await sql`
      SELECT sp.*, s.name as student_name, s.class as student_class
      FROM spp_payments sp
      JOIN students s ON sp.student_id = s.id
      WHERE sp.month = ${month} AND sp.year = ${year}
      ORDER BY s.name ASC
    `;
    return result.rows;
  } catch (error) {
    console.error('Error fetching payments:', error);
    return [];
  }
}

export async function recordPayment(formData: FormData) {
  const studentId = parseInt(formData.get('student_id') as string);
  const month = formData.get('month') as string;
  const year = parseInt(formData.get('year') as string);
  const amount = parseInt(formData.get('amount') as string);
  const paymentType = (formData.get('payment_type') as string) || 'SPP';

  if (!studentId || !month || !year || !amount) return { error: 'Data tidak lengkap.' };

  try {
    // Check if payment already exists
    const existing = await sql`
      SELECT id FROM spp_payments 
      WHERE student_id = ${studentId} AND month = ${month} AND year = ${year} AND payment_type = ${paymentType}
    `;

    if (existing.rows.length > 0) {
      await sql`
        UPDATE spp_payments SET amount = ${amount}, status = 'Lunas', payment_date = NOW()
        WHERE student_id = ${studentId} AND month = ${month} AND year = ${year} AND payment_type = ${paymentType}
      `;
    } else {
      await sql`
        INSERT INTO spp_payments (student_id, month, year, amount, payment_date, status, payment_type)
        VALUES (${studentId}, ${month}, ${year}, ${amount}, NOW(), 'Lunas', ${paymentType})
      `;
    }

    revalidatePath('/bayar');
    revalidatePath('/');
    return { success: true };
  } catch (error: any) {
    console.error('Error recording payment:', error);
    return { error: error.message || 'Gagal mencatat pembayaran.' };
  }
}

export async function togglePaymentStatus(
  studentId: number,
  month: string,
  year: number,
  paymentType: string,
  newStatus: 'Lunas' | 'Belum Bayar',
  amount: number = 50000
) {
  if (!studentId || !month || !year || !paymentType) {
    return { error: 'Data tidak lengkap.' };
  }

  try {
    // Check sibling count to determine proper required amount
    const studentInfo = await sql`SELECT wali_santri_id FROM students WHERE id = ${studentId}`;
    const waliId = studentInfo.rows[0]?.wali_santri_id;
    let siblingCount = 1;
    if (waliId) {
      const siblings = await sql`SELECT COUNT(*) as count FROM students WHERE wali_santri_id = ${waliId}`;
      siblingCount = Number(siblings.rows[0]?.count || 1);
    }
    const finalAmount = siblingCount >= 3 ? 75000 : 50000;

    // Check if payment already exists
    const existing = await sql`
      SELECT id FROM spp_payments 
      WHERE student_id = ${studentId} AND month = ${month} AND year = ${year} AND payment_type = ${paymentType}
    `;

    if (newStatus === 'Lunas') {
      if (existing.rows.length > 0) {
        await sql`
          UPDATE spp_payments 
          SET amount = ${finalAmount}, status = 'Lunas', payment_date = NOW()
          WHERE student_id = ${studentId} AND month = ${month} AND year = ${year} AND payment_type = ${paymentType}
        `;
      } else {
        await sql`
          INSERT INTO spp_payments (student_id, month, year, amount, payment_date, status, payment_type)
          VALUES (${studentId}, ${month}, ${year}, ${finalAmount}, NOW(), 'Lunas', ${paymentType})
        `;
      }
    } else {
      // Mark as 'Belum Bayar' (Cancel/Batal)
      // Delete the payment records for the student and all their siblings for this period
      if (waliId) {
        const siblingsResult = await sql`SELECT id FROM students WHERE wali_santri_id = ${waliId}`;
        const siblingIds = siblingsResult.rows.map((r: any) => r.id);
        
        for (const sId of siblingIds) {
          await sql`
            DELETE FROM spp_payments 
            WHERE student_id = ${sId} AND month = ${month} AND year = ${year} AND payment_type = ${paymentType}
          `;
        }
      } else {
        await sql`
          DELETE FROM spp_payments 
          WHERE student_id = ${studentId} AND month = ${month} AND year = ${year} AND payment_type = ${paymentType}
        `;
      }
    }

    revalidatePath('/bayar');
    revalidatePath('/');
    return { success: true };
  } catch (error: any) {
    console.error('Error toggling payment status:', error);
    return { error: error.message || 'Gagal mengubah status pembayaran.' };
  }
}

export async function batchTogglePaymentStatus(
  studentIds: number[],
  month: string,
  year: number,
  paymentType: string,
  newStatus: 'Lunas' | 'Belum Bayar'
) {
  if (!studentIds || studentIds.length === 0 || !month || !year || !paymentType) {
    return { error: 'Pilih setidaknya satu santri.' };
  }

  try {
    for (const studentId of studentIds) {
      // Check sibling count to determine proper required amount
      const studentInfo = await sql`SELECT wali_santri_id FROM students WHERE id = ${studentId}`;
      const waliId = studentInfo.rows[0]?.wali_santri_id;
      let siblingCount = 1;
      if (waliId) {
        const siblings = await sql`SELECT COUNT(*) as count FROM students WHERE wali_santri_id = ${waliId}`;
        siblingCount = Number(siblings.rows[0]?.count || 1);
      }
      const finalAmount = siblingCount >= 3 ? 75000 : 50000;

      const existing = await sql`
        SELECT id FROM spp_payments 
        WHERE student_id = ${studentId} AND month = ${month} AND year = ${year} AND payment_type = ${paymentType}
      `;

      if (newStatus === 'Lunas') {
        if (existing.rows.length > 0) {
          await sql`
            UPDATE spp_payments 
            SET amount = ${finalAmount}, status = 'Lunas', payment_date = NOW()
            WHERE student_id = ${studentId} AND month = ${month} AND year = ${year} AND payment_type = ${paymentType}
          `;
        } else {
          await sql`
            INSERT INTO spp_payments (student_id, month, year, amount, payment_date, status, payment_type)
            VALUES (${studentId}, ${month}, ${year}, ${finalAmount}, NOW(), 'Lunas', ${paymentType})
          `;
        }
      } else {
        if (waliId) {
          const siblingsResult = await sql`SELECT id FROM students WHERE wali_santri_id = ${waliId}`;
          const siblingIds = siblingsResult.rows.map((r: any) => r.id);
          
          for (const sId of siblingIds) {
            await sql`
              DELETE FROM spp_payments 
              WHERE student_id = ${sId} AND month = ${month} AND year = ${year} AND payment_type = ${paymentType}
            `;
          }
        } else {
          await sql`
            DELETE FROM spp_payments 
            WHERE student_id = ${studentId} AND month = ${month} AND year = ${year} AND payment_type = ${paymentType}
          `;
        }
      }
    }

    revalidatePath('/bayar');
    revalidatePath('/');
    return { success: true, count: studentIds.length };
  } catch (error: any) {
    console.error('Error in batchTogglePaymentStatus:', error);
    return { error: error.message || 'Gagal memproses pembayaran massal.' };
  }
}



export async function getRecentPayments(limit: number = 10) {
  try {
    const result = await sql`
      SELECT sp.*, s.name as student_name, s.class as student_class
      FROM spp_payments sp
      JOIN students s ON sp.student_id = s.id
      WHERE sp.status = 'Lunas'
      ORDER BY sp.payment_date DESC
      LIMIT ${limit}
    `;
    return result.rows;
  } catch (error) {
    console.error('Error fetching recent payments:', error);
    return [];
  }
}

// ─── PROGRESS ACTIONS ───────────────────────────────────────────

export async function getProgressIqro(studentId?: number) {
  try {
    let result;
    if (studentId) {
      result = await sql`
        SELECT p.*, s.name as student_name, s.class as student_class
        FROM progress_iqro_quran p
        JOIN students s ON p.student_id = s.id
        WHERE p.student_id = ${studentId}
        ORDER BY p.created_at DESC
      `;
    } else {
      result = await sql`
        SELECT p.*, s.name as student_name, s.class as student_class
        FROM progress_iqro_quran p
        JOIN students s ON p.student_id = s.id
        ORDER BY p.created_at DESC
      `;
    }
    return result.rows;
  } catch (error) {
    console.error('Error fetching iqro progress:', error);
    return [];
  }
}

export async function saveProgressIqro(formData: FormData) {
  const studentId = parseInt(formData.get('student_id') as string);
  const level = formData.get('level') as string;
  let pageSurah = formData.get('page_surah') as string;
  const notes = formData.get('notes') as string;
  const ayat = formData.get('ayat') as string;

  if (!studentId || !level || !pageSurah) return { error: 'Data tidak lengkap.' };

  if (ayat && !level.includes("Iqra")) {
    pageSurah = `${pageSurah}, Ayat ${ayat}`;
  }

  try {
    await sql`
      INSERT INTO progress_iqro_quran (student_id, level, page_surah, notes)
      VALUES (${studentId}, ${level}, ${pageSurah}, ${notes})
    `;
    revalidatePath('/progres');
    return { success: true };
  } catch (error: any) {
    console.error('Error saving iqro progress:', error);
    return { error: error.message || 'Gagal menyimpan progres.' };
  }
}

export async function getProgressSholat(studentId?: number) {
  try {
    let result;
    if (studentId) {
      result = await sql`
        SELECT p.*, s.name as student_name, s.class as student_class
        FROM progress_sholat p
        JOIN students s ON p.student_id = s.id
        WHERE p.student_id = ${studentId}
        ORDER BY p.created_at DESC
      `;
    } else {
      result = await sql`
        SELECT p.*, s.name as student_name, s.class as student_class
        FROM progress_sholat p
        JOIN students s ON p.student_id = s.id
        ORDER BY p.created_at DESC
      `;
    }
    return result.rows;
  } catch (error) {
    console.error('Error fetching sholat progress:', error);
    return [];
  }
}

export async function saveProgressSholat(formData: FormData) {
  const studentId = parseInt(formData.get('student_id') as string);
  let category = formData.get('category') as string;
  const itemName = formData.get('item_name') as string;
  const status = formData.get('status') as string;
  const notes = formData.get('notes') as string;

  if (!category && itemName) {
    const prepItems = ['Wudhu', 'Lafaz Sebelum Azan', 'Azan', 'Doa Setelah Azan', 'Doa Sebelum Azan', 'Iqomah'];
    const movementItems = ['Niat', 'Iftitah', 'Fatihah', 'Ayat', 'Ruku', 'I\'tidal', 'Sujud', 'Duduk diantara dua sujud', 'Tahiyat', 'Salam', 'Takbiratul Ihram', 'Al-Fatihah & Ayat', 'Rukuk & I\'tidal', 'Sujud & Duduk', 'Tasyahud & Salam'];
    const zikirItems = ['Zikir', 'Doa', 'Doa Setelah Sholat'];

    if (prepItems.includes(itemName)) {
      category = 'Azan & Persiapan';
    } else if (movementItems.includes(itemName)) {
      category = 'Gerakan & Bacaan';
    } else if (zikirItems.includes(itemName)) {
      category = 'Zikir & Doa';
    } else {
      category = 'Lainnya';
    }
  }

  if (!studentId || !category || !itemName || !status) return { error: 'Data tidak lengkap.' };

  try {
    // Upsert: update if exists, insert if not
    const existing = await sql`
      SELECT id FROM progress_sholat WHERE student_id = ${studentId} AND item_name = ${itemName}
    `;

    if (existing.rows.length > 0) {
      await sql`
        UPDATE progress_sholat SET status = ${status}, notes = ${notes}, category = ${category}, created_at = NOW()
        WHERE student_id = ${studentId} AND item_name = ${itemName}
      `;
    } else {
      await sql`
        INSERT INTO progress_sholat (student_id, category, item_name, status, notes)
        VALUES (${studentId}, ${category}, ${itemName}, ${status}, ${notes})
      `;
    }
    revalidatePath('/progres');
    return { success: true };
  } catch (error: any) {
    console.error('Error saving sholat progress:', error);
    return { error: error.message || 'Gagal menyimpan progres.' };
  }
}

// ─── WALI SANTRI ACTIONS ────────────────────────────────────────

export async function getWaliDashboard(userId: number, studentId?: number) {
  try {
    // Get all student(s) linked to this wali
    const studentsResult = await sql`
      SELECT * FROM students WHERE wali_santri_id = ${userId}
    `;
    const students = studentsResult.rows;

    if (students.length === 0) return null;

    // Fetch parent profile info
    const parentResult = await sql`
      SELECT id, name, email, phone, avatar_url FROM users WHERE id = ${userId}
    `;
    const parent = parentResult.rows[0] || null;

    // Determine which student is selected
    let selectedStudent = students[0];
    if (studentId) {
      const match = students.find((s: any) => s.id === studentId);
      if (match) selectedStudent = match;
    } else {
      const cookieStore = await cookies();
      const cookieVal = cookieStore.get('selected_student_id')?.value;
      if (cookieVal) {
        const parsedId = parseInt(cookieVal);
        const match = students.find((s: any) => s.id === parsedId);
        if (match) selectedStudent = match;
      }
    }

    const currentStudentId = selectedStudent.id;

    // Get attendance summary (last 30 days)
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    const dateString = thirtyDaysAgo.toISOString().split('T')[0];

    const attendance = await sql`
      SELECT status, COUNT(*) as count FROM attendance 
      WHERE student_id = ${currentStudentId} AND date >= ${dateString}
      GROUP BY status
    `;

    // Get latest SPP payments for all students of this parent (family)
    const paymentResult = await sql`
      SELECT sp.*, s.name as student_name
      FROM spp_payments sp
      JOIN students s ON sp.student_id = s.id
      WHERE s.wali_santri_id = ${userId}
      ORDER BY sp.year DESC, sp.created_at DESC
    `;
    const familyPayments = paymentResult.rows;

    const siblingCount = students.length;
    const requiredAmount = siblingCount >= 3 ? 75000 : 50000;

    // Group family payments by period
    const periodPaidAmounts: Record<string, number> = {};
    familyPayments.filter((p: any) => p.status === 'Lunas').forEach((p: any) => {
      const periodKey = `${p.year}-${p.month || 'none'}-${p.payment_type || 'SPP'}`;
      periodPaidAmounts[periodKey] = (periodPaidAmounts[periodKey] || 0) + Number(p.amount || 0);
    });

    // Map family payments adjusting status based on total paid
    const adjustedPayments = familyPayments.map((p: any) => {
      const periodKey = `${p.year}-${p.month || 'none'}-${p.payment_type || 'SPP'}`;
      const totalPaid = periodPaidAmounts[periodKey] || 0;
      return {
        ...p,
        status: totalPaid >= requiredAmount ? 'Lunas' : 'Belum Bayar'
      };
    });

    const payments = adjustedPayments.slice(0, 6);


    // Get iqro progress
    const iqro = await sql`
      SELECT * FROM progress_iqro_quran WHERE student_id = ${currentStudentId}
      ORDER BY created_at DESC LIMIT 1
    `;

    // Get sholat progress
    const sholat = await sql`
      SELECT * FROM progress_sholat WHERE student_id = ${currentStudentId}
      ORDER BY created_at DESC
    `;

    // Get recent attendance
    const recentAttendance = await sql`
      SELECT * FROM attendance WHERE student_id = ${currentStudentId}
      ORDER BY date DESC LIMIT 10
    `;

    // Get hafalan progress
    const hafalan = await sql`
      SELECT * FROM progress_hafalan WHERE student_id = ${currentStudentId}
      ORDER BY created_at DESC
    `;

    return {
      student: selectedStudent,
      students: students,
      parent: parent,
      attendanceSummary: attendance.rows,
      payments: payments,
      iqroProgress: iqro.rows[0] || null,
      sholatProgress: sholat.rows,
      recentAttendance: recentAttendance.rows,
      hafalanProgress: hafalan.rows,
    };
  } catch (error) {
    console.error('Error fetching wali dashboard:', error);
    return null;
  }
}

export async function selectStudentAction(studentId: number) {
  const cookieStore = await cookies();
  cookieStore.set('selected_student_id', studentId.toString(), {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 60 * 60 * 24 * 30, // 30 days
  });
  revalidatePath('/wali');
  revalidatePath('/wali/laporan');
  revalidatePath('/wali/presensi');
  revalidatePath('/wali/profil');
  return { success: true };
}

export async function saveProgressHafalan(formData: FormData) {
  const studentId = parseInt(formData.get('student_id') as string);
  const surahName = formData.get('surah_name') as string;
  const status = formData.get('status') as string;
  const notes = formData.get('notes') as string;

  if (!studentId || !surahName || !status) return { error: 'Data tidak lengkap.' };

  try {
    const existing = await sql`
      SELECT id FROM progress_hafalan WHERE student_id = ${studentId} AND surah_name = ${surahName}
    `;

    if (existing.rows.length > 0) {
      await sql`
        UPDATE progress_hafalan SET status = ${status}, notes = ${notes}, created_at = CURRENT_TIMESTAMP
        WHERE student_id = ${studentId} AND surah_name = ${surahName}
      `;
    } else {
      await sql`
        INSERT INTO progress_hafalan (student_id, surah_name, status, notes)
        VALUES (${studentId}, ${surahName}, ${status}, ${notes})
      `;
    }
    revalidatePath('/progres');
    revalidatePath('/wali');
    return { success: true };
  } catch (error: any) {
    console.error('Error saving hafalan progress:', error);
    return { error: error.message || 'Gagal menyimpan progres hafalan.' };
  }
}

export async function toggleProgressHafalan(
  studentId: number,
  surahName: string,
  isMemorized: boolean
) {
  if (!studentId || !surahName) return { error: 'Data tidak lengkap.' };

  const normalizeSurah = (name: string) =>
    name
      .trim()
      .toLowerCase()
      .replace(/al-ghasyiyah/g, 'al-gasyiyah')
      .replace(/asy-syarh|al-insyiroh/g, 'al-insyirah');

  try {
    const existingResult = await sql`
      SELECT id, surah_name, status, notes
      FROM progress_hafalan
      WHERE student_id = ${studentId}
    `;

    const targetNorm = normalizeSurah(surahName);
    const matches = existingResult.rows.filter(
      (r: any) => normalizeSurah(String(r.surah_name || '')) === targetNorm
    );

    const nowIso = new Date().toISOString();

    if (isMemorized) {
      if (matches.length > 0) {
        const primary = matches[0];
        const nextStatus = primary.status === 'SEMPURNA' ? 'SEMPURNA' : 'LANCAR';
        await sql`
          UPDATE progress_hafalan
          SET status = ${nextStatus}, created_at = CURRENT_TIMESTAMP
          WHERE id = ${primary.id}
        `;
        revalidatePath('/progres');
        revalidatePath('/wali');
        revalidatePath('/wali/laporan');
        return {
          success: true,
          status: nextStatus,
          notes: primary.notes || '',
          created_at: nowIso,
        };
      } else {
        await sql`
          INSERT INTO progress_hafalan (student_id, surah_name, status, notes)
          VALUES (${studentId}, ${surahName}, 'LANCAR', '')
        `;
        revalidatePath('/progres');
        revalidatePath('/wali');
        revalidatePath('/wali/laporan');
        return {
          success: true,
          status: 'LANCAR',
          notes: '',
          created_at: nowIso,
        };
      }
    } else {
      for (const row of matches) {
        await sql`DELETE FROM progress_hafalan WHERE id = ${row.id}`;
      }
      revalidatePath('/progres');
      revalidatePath('/wali');
      revalidatePath('/wali/laporan');
      return { success: true, status: null, notes: '', created_at: null };
    }
  } catch (error: any) {
    console.error('Error toggling hafalan progress:', error);
    return { error: error.message || 'Gagal memperbarui status hafalan.' };
  }
}

export async function toggleProgressSholat(
  studentId: number,
  itemName: string,
  isCompleted: boolean
) {
  if (!studentId || !itemName) return { error: 'Data tidak lengkap.' };

  const prepItems = ['Wudhu', 'Lafaz Sebelum Azan', 'Azan', 'Doa Setelah Azan', 'Doa Sebelum Azan', 'Iqomah'];
  const movementItems = ['Niat', 'Iftitah', 'Fatihah', 'Ayat', 'Ruku', "I'tidal", 'Sujud', 'Duduk diantara dua sujud', 'Tahiyat', 'Salam', 'Takbiratul Ihram', 'Al-Fatihah & Ayat', "Rukuk & I'tidal", 'Sujud & Duduk', 'Tasyahud & Salam'];
  const zikirItems = ['Zikir', 'Doa', 'Doa Setelah Sholat'];

  let category = 'Lainnya';
  if (prepItems.some(i => i.toLowerCase() === itemName.toLowerCase())) {
    category = 'Azan & Persiapan';
  } else if (movementItems.some(i => i.toLowerCase() === itemName.toLowerCase())) {
    category = 'Gerakan & Bacaan';
  } else if (zikirItems.some(i => i.toLowerCase() === itemName.toLowerCase())) {
    category = 'Zikir & Doa';
  }

  try {
    const existingResult = await sql`
      SELECT id, category, item_name, status, notes
      FROM progress_sholat
      WHERE student_id = ${studentId}
    `;

    const targetNorm = itemName.trim().toLowerCase();
    const matches = existingResult.rows.filter(
      (r: any) => String(r.item_name || '').trim().toLowerCase() === targetNorm
    );

    const nowIso = new Date().toISOString();

    if (isCompleted) {
      if (matches.length > 0) {
        const primary = matches[0];
        const nextStatus = primary.status === 'SEMPURNA' ? 'SEMPURNA' : 'LANCAR';
        const resolvedCategory = primary.category || category;
        await sql`
          UPDATE progress_sholat
          SET status = ${nextStatus}, category = ${resolvedCategory}, created_at = CURRENT_TIMESTAMP
          WHERE id = ${primary.id}
        `;
        revalidatePath('/progres');
        revalidatePath('/wali');
        revalidatePath('/wali/laporan');
        return {
          success: true,
          status: nextStatus,
          category: resolvedCategory,
          notes: primary.notes || '',
          created_at: nowIso,
        };
      } else {
        await sql`
          INSERT INTO progress_sholat (student_id, category, item_name, status, notes)
          VALUES (${studentId}, ${category}, ${itemName}, 'LANCAR', '')
        `;
        revalidatePath('/progres');
        revalidatePath('/wali');
        revalidatePath('/wali/laporan');
        return {
          success: true,
          status: 'LANCAR',
          category,
          notes: '',
          created_at: nowIso,
        };
      }
    } else {
      for (const row of matches) {
        await sql`DELETE FROM progress_sholat WHERE id = ${row.id}`;
      }
      revalidatePath('/progres');
      revalidatePath('/wali');
      revalidatePath('/wali/laporan');
      return { success: true, status: null, category, notes: '', created_at: null };
    }
  } catch (error: any) {
    console.error('Error toggling sholat progress:', error);
    return { error: error.message || 'Gagal memperbarui penilaian sholat.' };
  }
}

export async function updateWaliProfile(formData: FormData, userId: number) {
  const name = formData.get('name') as string;
  const phone = formData.get('phone') as string;
  const currentPassword = formData.get('current_password') as string;
  const newPassword = formData.get('new_password') as string;
  const confirmPassword = formData.get('confirm_password') as string;

  if (!name) return { error: 'Nama harus diisi.' };

  try {
    const userResult = await sql`
      SELECT password FROM users WHERE id = ${userId}
    `;
    const user = userResult.rows[0];

    if (currentPassword || newPassword || confirmPassword) {
      if (!currentPassword || !newPassword || !confirmPassword) {
        return { error: 'Semua field password harus diisi untuk mengubah password.' };
      }
      if (user.password !== currentPassword) {
        return { error: 'Password saat ini salah.' };
      }
      if (newPassword.length < 8) {
        return { error: 'Password baru minimal 8 karakter.' };
      }
      if (newPassword !== confirmPassword) {
        return { error: 'Konfirmasi password baru tidak cocok.' };
      }

      await sql`
        UPDATE users SET name = ${name}, phone = ${phone}, password = ${newPassword} WHERE id = ${userId}
      `;
    } else {
      await sql`
        UPDATE users SET name = ${name}, phone = ${phone} WHERE id = ${userId}
      `;
    }

    revalidatePath('/wali/profil');
    revalidatePath('/wali');
    return { success: true };
  } catch (error: any) {
    console.error('Error updating profile:', error);
    return { error: error.message || 'Gagal memperbarui profil.' };
  }
}

export async function uploadAvatarAction(formData: FormData, userId: number) {
  const file = formData.get('avatar') as any;
  if (!file || file.size === 0) return { error: 'File tidak ditemukan.' };

  const validTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp', 'image/jpg'];
  if (!validTypes.includes(file.type)) {
    return { error: 'Format file tidak didukung. Gunakan JPG, GIF, atau PNG.' };
  }

  if (file.size > 2 * 1024 * 1024) {
    return { error: 'Ukuran file melebihi batas 2MB.' };
  }

  try {
    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);

    const uploadDir = path.join(process.cwd(), 'public', 'uploads');
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }

    const filename = `avatar_${userId}_${Date.now()}${path.extname(file.name)}`;
    const filePath = path.join(uploadDir, filename);

    fs.writeFileSync(filePath, buffer);
    const avatarUrl = `/uploads/${filename}`;

    await sql`
      UPDATE users SET avatar_url = ${avatarUrl} WHERE id = ${userId}
    `;

    revalidatePath('/wali/profil');
    revalidatePath('/wali');
    return { success: true, avatarUrl };
  } catch (error: any) {
    console.error('Error uploading avatar:', error);
    return { error: 'Gagal mengunggah foto profil.' };
  }
}

export async function getStudentCount() {
  try {
    const result = await sql`SELECT COUNT(*) as count FROM students`;
    return Number(result.rows[0].count);
  } catch {
    return 0;
  }
}

export async function getAttendanceSummaryToday() {
  try {
    const today = new Date().toISOString().split('T')[0];
    const result = await sql`
      SELECT status, COUNT(*) as count FROM attendance
      WHERE date = ${today}
      GROUP BY status
    `;
    return result.rows;
  } catch {
    return [];
  }
}

export async function getPaymentStatusReport(month: string, year: number, paymentType: string) {
  try {
    const studentsResult = await sql`SELECT id, name, class, wali_santri_id FROM students ORDER BY name ASC`;
    const students = studentsResult.rows;

    let paymentsResult;
    if (paymentType === 'Daftar Ulang') {
      paymentsResult = await sql`
        SELECT student_id, amount, payment_date, status, month
        FROM spp_payments 
        WHERE year = ${year} AND payment_type = 'Daftar Ulang'
      `;
    } else {
      paymentsResult = await sql`
        SELECT student_id, amount, payment_date, status
        FROM spp_payments 
        WHERE month = ${month} AND year = ${year} AND payment_type = 'SPP'
      `;
    }
    const payments = paymentsResult.rows;

    // Group students by wali_santri_id
    const families: Record<string, any[]> = {};
    students.forEach((student: any) => {
      const waliId = student.wali_santri_id ? student.wali_santri_id.toString() : `no-wali-${student.id}`;
      if (!families[waliId]) {
        families[waliId] = [];
      }
      families[waliId].push(student);
    });

    // Calculate requiredAmount and totalPaid for each family
    const familyStats: Record<string, { requiredAmount: number; totalPaid: number; paymentsList: any[] }> = {};
    Object.keys(families).forEach(waliId => {
      const familyStudents = families[waliId];
      const siblingCount = familyStudents.length;
      const requiredAmount = siblingCount >= 3 ? 75000 : 50000;
      
      const familyStudentIds = familyStudents.map(s => s.id);
      const familyPaymentsList = payments.filter(p => familyStudentIds.includes(p.student_id));
      const totalPaid = familyPaymentsList.filter(p => p.status === 'Lunas').reduce((sum, p) => sum + Number(p.amount || 0), 0);

      familyStats[waliId] = {
        requiredAmount,
        totalPaid,
        paymentsList: familyPaymentsList,
      };
    });

    // Map students with their sibling-aware payment status
    const report = students.map((student: any) => {
      const waliId = student.wali_santri_id ? student.wali_santri_id.toString() : `no-wali-${student.id}`;
      const stats = familyStats[waliId];
      
      const directPayment = stats.paymentsList.find(p => p.student_id === student.id);
      const isFamilyLunas = stats.totalPaid >= stats.requiredAmount;

      let status = 'Belum Bayar';
      let amount = (directPayment && directPayment.status === 'Lunas') ? Number(directPayment.amount) : 0;
      let paymentDate = null;
      let paymentMonth = null;

      if (isFamilyLunas) {
        if (directPayment && Number(directPayment.amount || 0) > 0 && directPayment.status === 'Lunas') {
          status = 'Lunas';
          paymentDate = directPayment.payment_date;
          paymentMonth = directPayment.month || null;
        } else {
          status = 'Lunas (Saudara)';
          const siblingPayment = stats.paymentsList.find(p => Number(p.amount || 0) > 0 && p.status === 'Lunas');
          paymentDate = siblingPayment ? siblingPayment.payment_date : null;
          paymentMonth = siblingPayment ? (siblingPayment.month || null) : null;
        }
      } else {
        status = 'Belum Bayar';
        if (directPayment && directPayment.status === 'Lunas') {
          paymentDate = directPayment.payment_date;
          paymentMonth = directPayment.month || null;
        }
      }

      return {
        studentId: student.id,
        studentName: student.name,
        studentClass: student.class,
        status,
        amount,
        paymentDate,
        paymentMonth,
      };
    });

    return report;
  } catch (error) {
    console.error('Error generating payment report:', error);
    return [];
  }
}


export async function getProgressHafalan(studentId?: number) {
  try {
    let result;
    if (studentId) {
      result = await sql`
        SELECT p.*, s.name as student_name, s.class as student_class
        FROM progress_hafalan p
        JOIN students s ON p.student_id = s.id
        WHERE p.student_id = ${studentId}
        ORDER BY p.created_at DESC
      `;
    } else {
      result = await sql`
        SELECT p.*, s.name as student_name, s.class as student_class
        FROM progress_hafalan p
        JOIN students s ON p.student_id = s.id
        ORDER BY p.created_at DESC
      `;
    }
    return result.rows;
  } catch (error) {
    console.error('Error fetching hafalan progress:', error);
    return [];
  }
}

// ─── TEACHER ATTENDANCE ACTIONS ─────────────────────────────────

export async function getTeachers() {
  try {
    const result = await sql`
      SELECT id, name, email, role FROM users WHERE role = 'guru' ORDER BY id ASC
    `;
    const requiredTeachers = [
      { name: 'Bpk Acah', email: 'acah@tpq.com' },
      { name: 'Kk Bana', email: 'bana@tpq.com' },
      { name: 'Kk Badriah', email: 'badriah@tpq.com' },
      { name: 'Kk Pitri', email: 'pitri@tpq.com' },
      { name: 'Kk Azis', email: 'azis@gmail.com' }
    ];

    const existingEmails = new Set(result.rows.map((r: any) => r.email));
    let databaseUpdated = false;

    for (const teacher of requiredTeachers) {
      if (!existingEmails.has(teacher.email)) {
        await sql`
          INSERT INTO users (name, email, password, role)
          VALUES (${teacher.name}, ${teacher.email}, 'password123', 'guru')
        `;
        databaseUpdated = true;
      }
    }

    if (databaseUpdated) {
      const refetched = await sql`
        SELECT id, name, email, role FROM users WHERE role = 'guru' ORDER BY id ASC
      `;
      return refetched.rows;
    }

    return result.rows;
  } catch (error) {
    console.error('Error fetching teachers:', error);
    return [];
  }
}

export async function getTeacherAttendance(date: string) {
  try {
    // Ensure all 5 teachers exist
    await getTeachers();

    const result = await sql`
      SELECT u.id as teacher_id, u.name, ta.status, ta.id as attendance_id
      FROM users u
      LEFT JOIN teacher_attendance ta ON u.id = ta.teacher_id AND ta.date = ${date}
      WHERE u.role = 'guru'
      ORDER BY u.name ASC
    `;
    return result.rows;
  } catch (error) {
    console.error('Error fetching teacher attendance:', error);
    return [];
  }
}

export async function saveTeacherAttendance(records: { teacherId: number; date: string; status: string }[]) {
  try {
    for (const record of records) {
      await sql`
        DELETE FROM teacher_attendance WHERE teacher_id = ${record.teacherId} AND date = ${record.date}
      `;
      await sql`
        INSERT INTO teacher_attendance (teacher_id, date, status)
        VALUES (${record.teacherId}, ${record.date}, ${record.status})
      `;
    }
    revalidatePath('/absensi');
    return { success: true };
  } catch (error: any) {
    console.error('Error saving teacher attendance:', error);
    return { error: error.message || 'Gagal menyimpan absensi ustaz.' };
  }
}
