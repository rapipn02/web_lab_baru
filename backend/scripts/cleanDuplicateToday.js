// Script: cleanDuplicateToday.js
// Jalankan: node scripts/cleanDuplicateToday.js
// Membersihkan record duplikasi attendance hari ini dari Firebase

require('dotenv').config({ path: require('path').resolve(__dirname, '../.env') });

const AutoAttendanceService = require('../services/autoAttendanceService');

(async () => {
    try {
        console.log('===== CLEANUP DUPLIKASI ATTENDANCE =====');
        const service = new AutoAttendanceService();
        
        // Tunggu konstruktor selesai inisialisasi (cron)
        await new Promise(resolve => setTimeout(resolve, 500));
        
        const result = await service.cleanDuplicateAttendance();
        
        console.log('\n===== HASIL CLEANUP =====');
        console.log(JSON.stringify(result, null, 2));
        
        if (result.duplicatesRemoved > 0) {
            console.log(`\n Berhasil menghapus ${result.duplicatesRemoved} record duplikat!`);
        } else {
            console.log('\n Tidak ada duplikat ditemukan hari ini.');
        }
        
        process.exit(0);
    } catch (error) {
        console.error('Error:', error.message);
        process.exit(1);
    }
})();
