import { getStudents, getProgressSholat, getProgressHafalan } from '@/lib/actions';
import ProgresClient from './ProgresClient';

export default async function ProgresPage() {
  const [students, sholatProgress, hafalanProgress] = await Promise.all([
    getStudents(),
    getProgressSholat(),
    getProgressHafalan(),
  ]);

  return (
    <ProgresClient
      students={students}
      sholatProgress={sholatProgress}
      hafalanProgress={hafalanProgress}
    />
  );
}
