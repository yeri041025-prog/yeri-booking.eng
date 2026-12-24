// 읽기 전용: 현재 시간표(config/schedule)와 1월 이후 예약 수를 출력합니다.
import admin from 'firebase-admin';
import fs from 'fs';
admin.initializeApp({ credential: admin.credential.cert(JSON.parse(fs.readFileSync(process.env.GOOGLE_APPLICATION_CREDENTIALS, 'utf8'))), projectId: 'yeris-eng-booking' });
const db = admin.firestore();
const d = await db.doc('config/schedule').get();
if (!d.exists) console.log('SCHEDULE 없음');
else {
  const s = d.data(), T = s.teachers || {};
  console.log('TEACHERS', JSON.stringify(T));
  for (const [id, v] of Object.entries(s.slots || {})) console.log('SLOT', id, v.teacher, JSON.stringify(v.days), v.start + '-' + v.end, v.name, v.from || '', v.to || '', v.room || '');
}
console.log('BOOKINGS from 2027-01-01:', (await db.collection('bookings').where('date', '>=', '2027-01-01').get()).size, '/ all:', (await db.collection('bookings').get()).size);
console.log('MEMBERS', (await db.collection('members').get()).size, 'STAFF', JSON.stringify((await db.collection('staff').get()).docs.map(x => x.id + ':' + x.data().role)));
