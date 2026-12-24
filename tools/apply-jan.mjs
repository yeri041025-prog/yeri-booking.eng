// 2026-12-24 요청: 영어 1월 시간표로 교체 (1월 영어 이미지 + 강의실 배정표). DRY=1 이면 계획만 출력.
// 기존 수업은 12/31 로 종료(예약 기록 보존), 새 수업은 1/1 부터. Isabel 1:1 은 2.5크레딧.
import admin from 'firebase-admin';
import fs from 'fs';
admin.initializeApp({ credential: admin.credential.cert(JSON.parse(fs.readFileSync(process.env.GOOGLE_APPLICATION_CREDENTIALS, 'utf8'))), projectId: 'yeris-eng-booking' });
const db = admin.firestore(), DRY = process.env.DRY === '1';
const ref = db.doc('config/schedule'); const sched = (await ref.get()).data(); const next = JSON.parse(JSON.stringify(sched));
for (const d of (await db.collection('staff').get()).docs) console.log('STAFF', d.id, JSON.stringify(d.data()));
if (!next.teachers.hyun || !next.teachers.isabel) throw new Error('hyun/isabel TR 가 없습니다');
next.teachers.isabel.oneCredits = 2.5;
const R = { a: '207-1호', b: '207-2호', c: '211호-4호실', d: '211호-5호실' };
const [ST, PT, IS, IE, UP, ONE] = ['영어 스타터', '영어 패턴회화', 'Intermediate Speaking', 'Intermediate English', 'Upper-Intermediate', 'Isabel 1:1'];
// [이름, 분류, 센세, 요일, 시작, 끝, 강의실, 1:1여부]
const ROWS = [
  [ST, 'starter', 'hyun', [1, 3, 5], '14:00', '15:30', R.a], [PT, 'pattern', 'hyun', [1, 3, 5], '12:00', '12:50', R.a], [PT, 'pattern', 'hyun', [2, 4], '19:15', '20:45', R.c], [IS, 'inter', 'hyun', [1], '18:30', '20:00', R.b],
  [IE, 'inter', 'isabel', [2, 4], '12:05', '12:55', R.b], [IE, 'inter', 'isabel', [2, 4], '18:30', '20:00', R.b], [IE, 'inter', 'isabel', [3], '19:15', '20:45', R.b], [IE, 'inter', 'isabel', [5], '19:15', '20:45', R.d], [IE, 'inter', 'isabel', [6], '11:30', '13:00', R.d],
  [UP, 'upper', 'isabel', [2, 4], '10:30', '12:00', R.b], [UP, 'upper', 'isabel', [6], '14:00', '15:30', R.d],
  [ONE, 'one', 'isabel', [2, 4], '14:00', '14:50', R.b, true], [ONE, 'one', 'isabel', [3], '18:10', '19:00', R.b, true], [ONE, 'one', 'isabel', [5], '14:00', '15:30', R.d, true], [ONE, 'one', 'isabel', [5], '18:10', '19:00', R.d, true], [ONE, 'one', 'isabel', [6], '15:45', '16:30', R.d, true],
];
// 현쌤 로그인 계정이 슬롯에 안 쓰는 중복 'TR'(현TR 이 두 개)에 연결돼 있으면 hyun 으로 옮기고 중복 TR 는 지움
const dupStaff = [];
for (const d of (await db.collection('staff').get()).docs) { const v = d.data(); if (v.role === 'teacher' && v.teacher !== 'hyun' && v.teacher !== 'isabel' && next.teachers[v.teacher] && next.teachers[v.teacher].name === next.teachers.hyun.name && !Object.values(next.slots).some(x => x.teacher === v.teacher)) dupStaff.push([d.ref, v.teacher]); }
for (const [r, old] of dupStaff) { console.log('FIXSTAFF', r.id, old, '→ hyun'); delete next.teachers[old]; }
const mins = (a, b) => (+b.slice(0, 2)) * 60 + (+b.slice(3)) - (+a.slice(0, 2)) * 60 - (+a.slice(3));
const cap = m => (m >= 120 ? 14 : (m >= 70 ? 10 : 5));
const FROM = '2027-01-01', LAST = '2026-12-31'; let ended = 0, n = 0;
for (const [id, s] of Object.entries(next.slots)) if (!s.to || s.to > LAST) { s.to = LAST; ended++; if (s.from && s.from > LAST) delete next.slots[id]; }
for (const [name, cat, teacher, days, start, end, room, one] of ROWS) {
  const id = 'jan' + String(++n).padStart(2, '0');
  const s = { name, teacher, cap: one ? 1 : cap(mins(start, end)), days, start, end, from: FROM, room };
  if (one) s.one = true; else s.cat = cat;
  next.slots[id] = s; console.log('NEW', id, teacher, days.join(''), start + '-' + end, name, room, one ? '1:1' : 'cap ' + s.cap);
}
console.log('SUMMARY 기존 수업 12/31 종료', ended, '건; 새 수업', n, '건', DRY ? '(DRY)' : '');
if (!DRY) { await db.doc('config/backup_schedule_20261224').set({ saved: Date.now(), schedule: JSON.stringify(sched) }); await ref.set(next); for (const [r] of dupStaff) await r.update({ teacher: 'hyun' }); console.log('SUMMARY 반영 완료'); }
