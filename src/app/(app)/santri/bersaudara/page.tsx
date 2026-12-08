import { getSiblingManagementData } from '@/lib/actions';
import BersaudaraClient from './BersaudaraClient';

export const metadata = {
  title: 'Manajemen Santri Bersaudara - Darul Ikhlas',
};

export default async function BersaudaraPage() {
  const students = await getSiblingManagementData();
  return <BersaudaraClient initialStudents={students} />;
}
