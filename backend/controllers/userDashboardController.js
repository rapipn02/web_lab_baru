const FirebaseService = require('../services/firebaseService');
const ResponseHelper = require('../utils/responseHelper');
const moment = require('moment-timezone');
const AttendanceController = require('./attendanceController');
moment.tz.setDefault('Asia/Jakarta');

class UserDashboardController {
    static async getMyStats(req, res) {
        try {
            const memberId = req.user.memberId;
            if (!memberId) {
                return ResponseHelper.error(res, 'Akses ditolak: User ini tidak terkait dengan data Member.', 403);
            }

            const attendanceRecords = await FirebaseService.getDocuments('attendance', [
                { field: 'memberId', operator: '==', value: memberId }
            ]);

            const currentMonth = moment().format('YYYY-MM');
            const todayStr = moment().tz('Asia/Jakarta').format('YYYY-MM-DD');
            const fullDayNames = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
            const todayName = fullDayNames[moment().tz('Asia/Jakarta').day()];

            const memberData = await FirebaseService.getDocumentById('members', memberId);

            if (memberData && memberData.hariPiket && memberData.hariPiket.includes(todayName)) {
                const hasRecordToday = attendanceRecords.some(r => r.tanggal === todayStr);
                if (!hasRecordToday) {
                    const autoStatus = AttendanceController.determineStatus(null, null, todayStr);
                    attendanceRecords.push({
                        id: `virtual-${todayStr}`,
                        memberId: memberId,
                        nama: memberData.nama,
                        tanggal: todayStr,
                        tanggalFormatted: moment().tz('Asia/Jakarta').format('DD/MM/YYYY'),
                        jamDatang: null,
                        jamPulang: null,
                        durasi: null,
                        status: autoStatus
                    });
                }
            }

            let allTimeHadir = 0;
            let monthHadir = 0;
            let allTimeTidakHadir = 0;
            let monthTidakHadir = 0;

            let allTimeSeconds = 0;
            let monthSeconds = 0;

            const chartDataRaw = {}; // Tanggal -> data
            const monthNames = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
            
            // Build chart structure for current year (monthly breakdown)
            const currentYear = moment().year();
            const yearData = {};
            monthNames.forEach((m, idx) => {
                yearData[m] = { bulan: m, monthIndex: idx, hadir: 0, tidakHadir: 0 };
            });

            attendanceRecords.forEach(record => {
                // Gunakan rekayasa status yang persis sama dengan Admin Dashboard
                const autoStatus = AttendanceController.determineStatus(record.jamDatang, record.jamPulang, record.tanggal);
                record.status = autoStatus;

                const isHadir = record.status === 'Hadir' || record.status === 'Sedang Piket' || record.status === 'Terlambat';
                // Izin kita abaikan dari tidak hadir agar fair? Atau anggap tidak piket?
                // Biasanya tidak piket itu Alpha, Belum Piket, dll.
                const isTidakHadir = record.status === 'Tidak Piket' || record.status === 'Belum Piket' || record.status === 'Alpha';

                if (isHadir) {
                    allTimeHadir++;
                    if (record.tanggal && record.tanggal.startsWith(currentMonth)) {
                        monthHadir++;
                    }
                } else if (isTidakHadir) {
                    allTimeTidakHadir++;
                    if (record.tanggal && record.tanggal.startsWith(currentMonth)) {
                        monthTidakHadir++;
                    }
                }

                if (record.durasi) {
                    const parts = record.durasi.split(':');
                    if (parts.length === 3) {
                        const sec = parseInt(parts[0]) * 3600 + parseInt(parts[1]) * 60 + parseInt(parts[2]);
                        allTimeSeconds += sec;
                        if (record.tanggal && record.tanggal.startsWith(currentMonth)) {
                            monthSeconds += sec;
                        }
                    }
                }

                // Chart data logic (Yearly view by default for user)
                if (record.tanggal) {
                    const recDate = moment(record.tanggal);
                    if (recDate.year() === currentYear) {
                        const monthLabel = monthNames[recDate.month()];
                        if (isHadir) yearData[monthLabel].hadir++;
                        if (isTidakHadir) yearData[monthLabel].tidakHadir++;
                    }
                }
            });

            const formatDuration = (totalSeconds) => {
                const h = Math.floor(totalSeconds / 3600);
                const m = Math.floor((totalSeconds % 3600) / 60);
                return `${h}j ${m}m`;
            };

            const stats = {
                allTime: {
                    hadir: allTimeHadir,
                    tidakHadir: allTimeTidakHadir,
                    durasi: formatDuration(allTimeSeconds)
                },
                currentMonth: {
                    hadir: monthHadir,
                    tidakHadir: monthTidakHadir,
                    durasi: formatDuration(monthSeconds)
                },
                recent: attendanceRecords.sort((a, b) => new Date(b.tanggal) - new Date(a.tanggal)),
                chartData: Object.values(yearData),
                hariPiket: memberData && memberData.hariPiket ? memberData.hariPiket : []
            };

            return ResponseHelper.success(res, stats, 'Berhasil mengambil statistik user');
        } catch (error) {
            console.error('Error in getMyStats:', error);
            return ResponseHelper.error(res, 'Gagal mengambil statistik user');
        }
    }

    static async getLeaderboard(req, res) {
        try {
            const currentMemberId = req.user.memberId;
            const currentMonth = moment().format('YYYY-MM');
            const activeMembers = await FirebaseService.getDocuments('members', [
                { field: 'status', operator: '==', value: 'active' }
            ]);

            const memberMapAll = {};
            const memberMapMonth = {};

            // Hanya daftarkan member yang aktif
            activeMembers.forEach(m => {
                memberMapAll[m.id] = { memberId: m.id, nama: m.nama, hadir: 0, seconds: 0 };
                memberMapMonth[m.id] = { memberId: m.id, nama: m.nama, hadir: 0, seconds: 0 };
            });

            const attendanceRecords = await FirebaseService.getDocuments('attendance');

            attendanceRecords.forEach(record => {
                const mId = record.memberId;
                
                // Abaikan log absensi dari ID yang bodong/sudah dihapus/bukan member aktif
                if (!mId || !memberMapAll[mId]) return;

                const autoStatus = AttendanceController.determineStatus(record.jamDatang, record.jamPulang, record.tanggal);
                record.status = autoStatus;
                
                const isHadir = record.status === 'Hadir' || record.status === 'Sedang Piket' || record.status === 'Terlambat';
                let sec = 0;
                if (record.durasi) {
                    const parts = record.durasi.split(':');
                    if (parts.length === 3) {
                        sec = parseInt(parts[0]) * 3600 + parseInt(parts[1]) * 60 + parseInt(parts[2]);
                    }
                }

                if (isHadir) {
                    memberMapAll[mId].hadir++;
                    if (record.tanggal && record.tanggal.startsWith(currentMonth)) {
                        memberMapMonth[mId].hadir++;
                    }
                }

                memberMapAll[mId].seconds += sec;
                if (record.tanggal && record.tanggal.startsWith(currentMonth)) {
                    memberMapMonth[mId].seconds += sec;
                }
            });

            const formatDuration = (totalSeconds) => {
                const h = Math.floor(totalSeconds / 3600);
                const m = Math.floor((totalSeconds % 3600) / 60);
                return `${h}j ${m}m`;
            };

            const sortMembers = (a, b) => {
                if (b.hadir !== a.hadir) return b.hadir - a.hadir;
                return b.seconds - a.seconds;
            };

            const allTimeList = Object.values(memberMapAll).sort(sortMembers);
            const monthList = Object.values(memberMapMonth).sort(sortMembers);

            const allTimeRank = allTimeList.findIndex(m => m.memberId === currentMemberId) + 1;
            const monthRank = monthList.findIndex(m => m.memberId === currentMemberId) + 1;

            const formatList = (list) => list.map(m => ({
                nama: m.nama,
                hadir: m.hadir,
                durasi: formatDuration(m.seconds),
                memberId: m.memberId
            }));

            return ResponseHelper.success(res, {
                allTime: {
                    top3: formatList(allTimeList.slice(0, 3)),
                    myRank: allTimeRank > 0 ? allTimeRank : null,
                    totalMembers: allTimeList.length
                },
                currentMonth: {
                    top3: formatList(monthList.slice(0, 3)),
                    myRank: monthRank > 0 ? monthRank : null,
                    totalMembers: monthList.length
                }
            }, 'Berhasil mengambil leaderboard');
        } catch (error) {
            console.error('Error in getLeaderboard:', error);
            return ResponseHelper.error(res, 'Gagal mengambil leaderboard');
        }
    }
}

module.exports = UserDashboardController;
