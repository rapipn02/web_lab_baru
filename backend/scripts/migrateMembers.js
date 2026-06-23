require('dotenv').config({ path: '../.env' });
const admin = require('firebase-admin');
const bcrypt = require('bcryptjs');

let serviceAccount;
try {
  serviceAccount = require('../config/absensi-reslab-db-firebase-adminsdk-fbsvc-b5a3a5b423.json');
} catch (e) {
  console.error('Service account key tidak ditemukan!');
  process.exit(1);
}

if (!admin.apps.length) {
  admin.initializeApp({
    credential: admin.credential.cert(serviceAccount),
    databaseURL: process.env.FIREBASE_DATABASE_URL
  });
}

const db = admin.firestore();

async function migrate() {
    try {
        console.log('Fetching members...');
        const membersSnapshot = await db.collection('members').get();
        if (membersSnapshot.empty) {
            console.log('No members found.');
            return;
        }

        const members = [];
        membersSnapshot.forEach(doc => members.push({ id: doc.id, ...doc.data() }));
        console.log(`Found ${members.length} members.`);

        let createdCount = 0;
        let skippedCount = 0;

        for (const member of members) {
            if (!member.nim) {
                console.log(`Skipping member ${member.nama} as they have no nim.`);
                skippedCount++;
                continue;
            }

            // Check if user account exists
            const userQuery = await db.collection('users').where('nim', '==', member.nim).get();
            if (!userQuery.empty) {
                console.log(`User account for NIM ${member.nim} (${member.nama}) already exists. Skipping.`);
                skippedCount++;
                continue;
            }

            // Create account
            const saltRounds = 12;
            const hashedPassword = await bcrypt.hash('reslab123', saltRounds);

            const newUser = {
                nim: member.nim,
                nama: member.nama,
                password: hashedPassword,
                role: 'user',
                memberId: member.id,
                isFirstLogin: true,
                status: 'active',
                createdAt: admin.firestore.FieldValue.serverTimestamp(),
                lastLogin: null
            };

            await db.collection('users').add(newUser);
            console.log(`Created user account for ${member.nama} (NIM: ${member.nim})`);
            createdCount++;
        }

        console.log('---------------------------');
        console.log(`Migration completed.`);
        console.log(`Created: ${createdCount}`);
        console.log(`Skipped: ${skippedCount}`);
        process.exit(0);
    } catch (e) {
        console.error('Error during migration:', e);
        process.exit(1);
    }
}

migrate();
