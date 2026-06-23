import React, { useState, useEffect } from 'react';
import { useAuth } from '../hooks/useAuth.js';
import { httpClient } from '../api/index.js';
import {
    BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer
} from 'recharts';
import { ChevronLeft, ChevronRight } from 'lucide-react';

function useAnimatedNumber(endValue, duration = 1500) {
    const [value, setValue] = useState(0);

    useEffect(() => {
        if (typeof endValue !== 'number' || isNaN(endValue)) {
            return;
        }
        
        let startTime = null;
        let animationFrameId;

        const animate = (time) => {
            if (!startTime) startTime = time;
            const progress = Math.min((time - startTime) / duration, 1);
            
            // easeOutQuart
            const easeOutProgress = 1 - Math.pow(1 - progress, 4);
            setValue(Math.floor(easeOutProgress * endValue));

            if (progress < 1) {
                animationFrameId = requestAnimationFrame(animate);
            } else {
                setValue(endValue);
            }
        };

        animationFrameId = requestAnimationFrame(animate);
        return () => cancelAnimationFrame(animationFrameId);
    }, [endValue, duration]);

    return typeof endValue === 'number' ? value : endValue;
}

export default function UserDashboardPage() {
    const { user } = useAuth();
    const [loading, setLoading] = useState(true);
    const [stats, setStats] = useState(null);
    const [leaderboard, setLeaderboard] = useState(null);
    const [currentPage, setCurrentPage] = useState(1);

    useEffect(() => {
        const loadData = async () => {
            try {
                const [statsRes, leadRes] = await Promise.all([
                    httpClient.get('/user-dashboard/stats'),
                    httpClient.get('/user-dashboard/leaderboard')
                ]);
                if (statsRes.success) setStats(statsRes.data);
                if (leadRes.success) setLeaderboard(leadRes.data);
            } catch (err) {
                console.error('Error fetching user dashboard:', err);
            } finally {
                setLoading(false);
            }
        };
        loadData();
    }, []);

    const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

    const getNamaHari = (tanggalStr) => {
        if (!tanggalStr) return '-';
        // tanggal format YYYY-MM-DD, parse safely
        const [y, m, d] = tanggalStr.split('-').map(Number);
        if (!y || !m || !d) return '-';
        const date = new Date(y, m - 1, d);
        return HARI[date.getDay()];
    };

    const allRecent = stats?.recent || [];
    const totalPiket = stats?.allTime?.hadir || 0;
    const totalTidakPiket = stats?.allTime?.tidakHadir || 0;
    const rawRank = leaderboard?.allTime?.myRank || '-';
    // If it's a number string, parse it to animate it
    const rankNum = isNaN(rawRank) ? rawRank : parseInt(rawRank);
    const totalMembers = leaderboard?.allTime?.totalMembers || '-';
    const total = totalPiket + totalTidakPiket;
    const persentase = total > 0 ? Math.round((totalPiket / total) * 100) : 0;
    const chartData = stats?.chartData || [];

    // Animated states
    const animatedPiket = useAnimatedNumber(loading ? 0 : totalPiket);
    const animatedTidakPiket = useAnimatedNumber(loading ? 0 : totalTidakPiket);
    const animatedRank = useAnimatedNumber(loading ? '-' : rankNum);
    const animatedPersentase = useAnimatedNumber(loading ? 0 : persentase);

    if (loading) {
        return (
            <div className="h-full flex items-center justify-center bg-gray-50 min-h-[500px]">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-orange-500"></div>
            </div>
        );
    }

    // Pagination logic 
    const itemsPerPage = 2; // requested by user
    const totalItems = allRecent.length;
    const totalPages = Math.max(1, Math.ceil(totalItems / itemsPerPage));
    
    const startIndex = (currentPage - 1) * itemsPerPage;
    const paginatedRecords = allRecent.slice(startIndex, startIndex + itemsPerPage);

    const goToPage = (pageNumber) => {
        if (pageNumber >= 1 && pageNumber <= totalPages) {
            setCurrentPage(pageNumber);
        }
    };

    const getStatusColor = (status) => {
        if (!status) return 'bg-gray-100 text-gray-800';
        const s = status.toLowerCase();
        if (s === 'hadir' || s === 'sedang piket' || s === 'terlambat') return 'bg-green-100 text-green-800';
        if (s === 'tidak piket' || s.includes('alpha')) return 'bg-red-100 text-red-800';
        if (s === 'belum piket') return 'bg-yellow-100 text-yellow-800';
        if (s.includes('izin')) return 'bg-blue-100 text-blue-800';
        return 'bg-gray-100 text-gray-800';
    };

    return (
        <div className="bg-gray-50 p-4 md:p-8 font-sans antialiased text-gray-900">

            {/* Header */}
            <div className="mb-6 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div>
                    <p className="text-sm md:text-base font-semibold text-gray-800 mb-1">
                        Welcome to Sistem Absensi RESLAB, {user?.nama || 'User'}
                    </p>
                    <h1 className="text-3xl md:text-4xl font-extrabold tracking-tight">
                        Dashboard
                    </h1>
                </div>
                {stats?.hariPiket && stats.hariPiket.length > 0 && (
                    <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-gray-600">Jadwal Anda:</span>
                        <div className="flex gap-1.5">
                            {stats.hariPiket.map((hari, i) => (
                                <span key={i} className="px-3 py-1 bg-orange-100 text-orange-700 text-xs font-bold rounded-lg uppercase tracking-wide">
                                    {hari}
                                </span>
                            ))}
                        </div>
                    </div>
                )}
            </div>

            {/* Top Stat Row */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 md:gap-6 mb-6">
                <div className="bg-white rounded-xl shadow-sm p-6 flex flex-col justify-between h-40">
                    <p className="text-sm font-bold text-gray-800">Total Piket</p>
                    <div className="flex items-baseline justify-center md:justify-end mt-4">
                        <span className="text-6xl md:text-7xl font-extrabold text-black font-sans leading-none">
                            {animatedPiket}
                        </span>
                        <span className="ml-2 text-sm font-bold text-black self-end mb-2">Hari</span>
                    </div>
                </div>

                <div className="bg-white rounded-xl shadow-sm p-6 flex flex-col justify-between h-40">
                    <p className="text-sm font-bold text-gray-800">Total Tidak Piket</p>
                    <div className="flex items-baseline justify-center md:justify-end mt-4">
                        <span className="text-6xl md:text-7xl font-extrabold text-black font-sans leading-none">
                            {animatedTidakPiket}
                        </span>
                        <span className="ml-2 text-sm font-bold text-black self-end mb-2">Hari</span>
                    </div>
                </div>

                <div className="bg-white rounded-xl shadow-sm p-6 flex flex-col justify-between h-40">
                    <p className="text-sm font-bold text-gray-800">Peringkat</p>
                    <div className="flex items-baseline justify-center md:justify-end mt-4">
                        <span className="text-6xl md:text-7xl font-extrabold text-black font-sans leading-none">
                            {animatedRank}
                        </span>
                        <span className="ml-2 text-sm font-bold text-black self-end mb-2">Dari {totalMembers}</span>
                    </div>
                </div>
            </div>

            {/* Middle Row (Charts) */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 md:gap-6 mb-6">
                <div className="bg-white rounded-xl shadow-sm p-6 lg:col-span-2 flex flex-col min-h-[350px]">
                    <div className="flex justify-between items-center mb-6">
                        <p className="text-sm font-bold text-gray-800">Statistik Kehadiran</p>
                    </div>
                    <div className="flex-1 w-full h-[250px]">
                        <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E5E7EB" />
                                <XAxis dataKey="bulan" axisLine={true} tickLine={false} tick={{fill: '#6B7280', fontSize: 12}} dy={10} />
                                <YAxis axisLine={false} tickLine={false} tick={{fill: '#6B7280', fontSize: 12}} />
                                <Tooltip cursor={{fill: '#FFF7ED'}} contentStyle={{ borderRadius: '8px', border: '1px solid #fed7aa', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.1)' }} />
                                {/* Recharts has default animations which look great */}
                                <Bar dataKey="hadir" fill="#f97316" radius={[4, 4, 0, 0]} maxBarSize={40} name="Hadir" />
                            </BarChart>
                        </ResponsiveContainer>
                    </div>
                </div>

                <div className="bg-white rounded-xl shadow-sm p-6 flex flex-col items-center justify-center min-h-[350px]">
                    <p className="text-sm font-bold text-gray-800 w-full mb-8">Persentase Kehadiran</p>
                    <div className="relative w-48 h-48 sm:w-56 sm:h-56">
                        <svg className="w-full h-full transform -rotate-90" viewBox="0 0 36 36">
                            <path
                                className="text-gray-200"
                                stroke="currentColor"
                                strokeWidth="4"
                                fill="none"
                                d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                            />
                            <path
                                className="text-orange-500 transition-all duration-[1500ms] ease-out"
                                stroke="currentColor"
                                strokeWidth="4"
                                strokeDasharray={`${animatedPersentase}, 100`}
                                fill="none"
                                d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                            />
                        </svg>
                        <div className="absolute inset-0 flex items-center justify-center">
                            <span className="text-4xl sm:text-5xl font-extrabold text-black">
                                {animatedPersentase}%
                            </span>
                        </div>
                    </div>
                </div>
            </div>

            {/* Riwayat Absensi — Weekly Pagination */}
            <section className="bg-white rounded-xl p-4 sm:p-6 shadow-md">
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-4 gap-3">
                    <div>
                        <h3 className="text-lg sm:text-xl font-bold text-gray-800">Riwayat Absensi</h3>
                    </div>
                </div>

                <div className="overflow-x-auto -mx-4 sm:mx-0">
                    <div className="min-w-full inline-block align-middle">
                        <table className="min-w-full divide-y divide-gray-200">
                            <thead className="bg-orange-500 text-white">
                                <tr>
                                    <th className="px-3 sm:px-6 py-3 text-left text-xs font-semibold uppercase tracking-wider">Hari</th>
                                    <th className="px-3 sm:px-6 py-3 text-left text-xs font-semibold uppercase tracking-wider">Tanggal</th>
                                    <th className="px-3 sm:px-6 py-3 text-left text-xs font-semibold uppercase tracking-wider">Jam Datang</th>
                                    <th className="px-3 sm:px-6 py-3 text-left text-xs font-semibold uppercase tracking-wider">Jam Pulang</th>
                                    <th className="px-3 sm:px-6 py-3 text-left text-xs font-semibold uppercase tracking-wider">Durasi</th>
                                    <th className="px-3 sm:px-6 py-3 text-left text-xs font-semibold uppercase tracking-wider">Status</th>
                                </tr>
                            </thead>
                            <tbody className="bg-white divide-y divide-gray-200">
                                {paginatedRecords.length > 0 ? (
                                    paginatedRecords.map((item, idx) => (
                                        <tr key={item.id || idx} className="hover:bg-gray-50 transition-colors">
                                            <td className="px-3 sm:px-6 py-2 sm:py-4 whitespace-nowrap text-sm font-semibold text-gray-800">
                                                {getNamaHari(item.tanggal)}
                                            </td>
                                            <td className="px-3 sm:px-6 py-2 sm:py-4 whitespace-nowrap text-sm text-gray-700">
                                                {item.tanggal || '-'}
                                            </td>
                                            <td className="px-3 sm:px-6 py-2 sm:py-4 whitespace-nowrap text-sm text-gray-700">
                                                {item.jamDatang || '-'}
                                            </td>
                                            <td className="px-3 sm:px-6 py-2 sm:py-4 whitespace-nowrap text-sm text-gray-700">
                                                {item.jamPulang || '-'}
                                            </td>
                                            <td className="px-3 sm:px-6 py-2 sm:py-4 whitespace-nowrap text-sm text-gray-700">
                                                {item.durasi || '-'}
                                            </td>
                                            <td className="px-3 sm:px-6 py-2 sm:py-4 whitespace-nowrap">
                                                <span className={`px-2 py-1 rounded-full text-[10px] sm:text-xs font-semibold ${getStatusColor(item.status)}`}>
                                                    {item.status || '-'}
                                                </span>
                                            </td>
                                        </tr>
                                    ))
                                ) : (
                                    <tr>
                                        <td colSpan="6" className="px-3 sm:px-6 py-10 text-center text-sm font-medium text-gray-400">
                                            Tidak ada data absensi
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>

                {totalPages > 1 && (
                    <div className="flex flex-col sm:flex-row justify-between items-center mt-6 gap-4">
                        <div className="text-xs sm:text-sm text-gray-500 text-center sm:text-left">
                            Menampilkan {startIndex + 1} sampai {Math.min(startIndex + itemsPerPage, totalItems)} dari {totalItems} Data
                        </div>
                        <nav className="flex flex-wrap justify-center gap-1 sm:gap-0 sm:inline-flex sm:rounded-md sm:shadow-sm sm:-space-x-px">
                            <button
                                onClick={() => goToPage(currentPage - 1)}
                                disabled={currentPage === 1}
                                className="relative inline-flex items-center px-2 sm:px-3 py-2 rounded sm:rounded-l-md border border-gray-300 bg-white text-xs sm:text-sm font-medium text-gray-500 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                                <ChevronLeft size={14} />
                                <span className="ml-1 hidden sm:inline">Sebelumnya</span>
                            </button>
                        
                            {totalPages <= 7 ? (
                                Array.from({ length: totalPages }, (_, index) => (
                                    <button
                                        key={index}
                                        onClick={() => goToPage(index + 1)}
                                        className={`relative inline-flex items-center px-4 py-2 border border-gray-300 text-sm font-medium ${
                                            index + 1 === currentPage 
                                                ? 'text-white bg-orange-500 font-semibold shadow-inner' 
                                                : 'bg-white text-gray-700 hover:bg-gray-50'
                                        }`}
                                    >
                                        {index + 1}
                                    </button>
                                ))
                            ) : (
                                <>
                                    {currentPage > 3 && (
                                        <>
                                            <button
                                                onClick={() => goToPage(1)}
                                                className="relative inline-flex items-center px-4 py-2 border border-gray-300 bg-white text-sm font-medium text-gray-700 hover:bg-gray-50"
                                            >
                                                1
                                            </button>
                                            <span className="relative inline-flex items-center px-4 py-2 border border-gray-300 bg-white text-sm font-medium text-gray-700">
                                                ...
                                            </span>
                                        </>
                                    )}
                                    
                                    {Array.from({ length: totalPages }, (_, i) => i + 1)
                                        .filter(page => page >= currentPage - 1 && page <= currentPage + 1)
                                        .map(page => (
                                            <button
                                                key={page}
                                                onClick={() => goToPage(page)}
                                                className={`relative inline-flex items-center px-4 py-2 border border-gray-300 text-sm font-medium ${
                                                    page === currentPage 
                                                        ? 'text-white bg-orange-500 font-semibold shadow-inner' 
                                                        : 'bg-white text-gray-700 hover:bg-gray-50'
                                                }`}
                                            >
                                                {page}
                                            </button>
                                        ))
                                    }
                                    
                                    {currentPage < totalPages - 2 && (
                                        <>
                                            <span className="relative inline-flex items-center px-4 py-2 border border-gray-300 bg-white text-sm font-medium text-gray-700">
                                                ...
                                            </span>
                                            <button
                                                onClick={() => goToPage(totalPages)}
                                                className="relative inline-flex items-center px-4 py-2 border border-gray-300 bg-white text-sm font-medium text-gray-700 hover:bg-gray-50"
                                            >
                                                {totalPages}
                                            </button>
                                        </>
                                    )}
                                </>
                            )}
                        
                            <button
                                onClick={() => goToPage(currentPage + 1)}
                                disabled={currentPage === totalPages}
                                className="relative inline-flex items-center px-2 sm:px-3 py-2 rounded sm:rounded-r-md border border-gray-300 bg-white text-xs sm:text-sm font-medium text-gray-500 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                                <span className="mr-1 hidden sm:inline">Selanjutnya</span>
                                <ChevronRight size={14} />
                            </button>
                        </nav>
                    </div>
                )}
            </section>

        </div>
    );
}
