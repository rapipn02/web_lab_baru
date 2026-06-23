/**
 * Script untuk menghapus semua data di collection 'attendance'
 * Collection tetap ada, hanya datanya yang dihapus
 * 
 * Cara pakai:
 *   node scripts/resetAttendance.js
 */

require('dotenv').config({ path: '../.env' });
const admin = require('firebase-admin');

// Init Firebase
let serviceAccount;
try {
  serviceAccount = require('../config/absensi-reslab-db-firebase-adminsdk-fbsvc-b5a3a5b423.json');
} catch (e) {
  console.error('Service account key tidak ditemukan!');
  process.exit(1);
}

// Cek apakah sudah ada app yang ter-init
if (!admin.apps.length) {
  admin.initializeApp({
    credential: admin.credential.cert(serviceAccount),
    databaseURL: process.env.FIREBASE_DATABASE_URL
  });
}

const db = admin.firestore();

async function resetAttendance() {
  const collectionName = 'attendance';
  
  console.log('======================================');
  console.log('  RESET COLLECTION: ' + collectionName);
  console.log('======================================');

  try {
    // Ambil semua dokumen
    const snapshot = await db.collection(collectionName).get();
    
    if (snapshot.empty) {
      console.log('Collection sudah kosong, tidak ada yang perlu dihapus.');
      process.exit(0);
    }

    const total = snapshot.size;
    console.log(`Ditemukan ${total} dokumen. Menghapus...`);

    // Hapus dalam batch (max 500 per batch)
    const batchSize = 400;
    const docs = snapshot.docs;
    let deleted = 0;

    for (let i = 0; i < docs.length; i += batchSize) {
      const batch = db.batch();
      const chunk = docs.slice(i, i + batchSize);
      
      chunk.forEach(doc => {
        batch.delete(doc.ref);
      });

      await batch.commit();
      deleted += chunk.length;
      console.log(`Progress: ${deleted}/${total} dokumen dihapus...`);
    }

    console.log('======================================');
    console.log(`SELESAI! ${deleted} dokumen berhasil dihapus.`);
    console.log(`Collection '${collectionName}' sekarang kosong.`);
    console.log('======================================');

  } catch (error) {
    console.error('ERROR:', error.message);
    process.exit(1);
  }

  process.exit(0);
}

// Konfirmasi sebelum hapus
const readline = require('readline');
const rl = readline.createInterface({ input: process.stdin, output: process.stdout });

rl.question(
  '\n⚠️  PERINGATAN: Semua data attendance akan dihapus permanen!\nKetik "YA" untuk konfirmasi: ',
  (answer) => {
    rl.close();
    if (answer.trim().toUpperCase() === 'YA') {
      resetAttendance();
    } else {
      console.log('Dibatalkan. Tidak ada data yang dihapus.');
      process.exit(0);
    }
  }
);
