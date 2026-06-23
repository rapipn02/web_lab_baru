import React, { useState } from 'react';
import { Mail, EyeOff, Eye, AlertTriangle, CheckCircle } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth.js';
import { AuthApi } from '../api/index.js';
import ReslabLogo from '../assets/reslablogo.png'

export default function LoginPage() {
    const [showPassword, setShowPassword] = useState(false);
    const [formData, setFormData] = useState({
        email: '',
        password: ''
    });
    const [errors, setErrors] = useState({});
    const [isLoading, setIsLoading] = useState(false);
    const [showAlert, setShowAlert] = useState({ show: false, message: '', type: '' });
    
    // Change password modal
    const [showChangePasswordModal, setShowChangePasswordModal] = useState(false);
    const [passwordData, setPasswordData] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
    const [isChangingPassword, setIsChangingPassword] = useState(false);

    const navigate = useNavigate();
    const { login } = useAuth();

    const showNotification = (message, type = 'success') => {
        setShowAlert({ show: true, message, type });
        setTimeout(() => {
            setShowAlert({ show: false, message: '', type: '' });
        }, 3000);
    };

    const validateForm = () => {
        const newErrors = {};

        
        if (!formData.email.trim()) {
            newErrors.email = 'Email/NIM wajib diisi';
        }

        
        if (!formData.password) {
            newErrors.password = 'Password wajib diisi';
        } else if (formData.password.length < 6) {
            newErrors.password = 'Password minimal 6 karakter';
        }

        setErrors(newErrors);
        return Object.keys(newErrors).length === 0;
    };

    const handleInputChange = (e) => {
        const { name, value } = e.target;
        setFormData(prev => ({
            ...prev,
            [name]: value
        }));

        
        if (errors[name]) {
            setErrors(prev => ({
                ...prev,
                [name]: ''
            }));
        }
    };

    const handleLogin = async (e) => {
        e.preventDefault();

        if (!validateForm()) {
            showNotification('Mohon perbaiki kesalahan pada form', 'error');
            return;
        }

        setIsLoading(true);

        try {
            
            const result = await login({
                email: formData.email,
                password: formData.password
            });

            if (result.success) {
                if (result.user && result.user.isFirstLogin) {
                    setPasswordData(prev => ({ ...prev, currentPassword: formData.password }));
                    setShowChangePasswordModal(true);
                    setIsLoading(false);
                } else {
                    showNotification('Login berhasil! Mengarahkan ke dashboard...', 'success');
                    setTimeout(() => {
                        navigate('/dashboard');
                    }, 1500);
                }
            } else {
                showNotification(result.message || 'Login gagal. Silakan coba lagi.', 'error');
                setIsLoading(false);
            }
        } catch (error) {
            console.error('Login error:', error);
            showNotification('Terjadi kesalahan. Silakan coba lagi.', 'error');
            setIsLoading(false);
        }
    };

    const handleForgotPassword = (e) => {
        e.preventDefault();
        showNotification('Fitur lupa password belum tersedia. Hubungi administrator.', 'error');
    };

    return (
        <div data-aos="fade-up" className="flex justify-center items-center min-h-screen bg-gray-100 p-4 font-sans">
            {}
            {showAlert.show && (
                <div className={`fixed top-4 right-4 z-50 p-4 rounded-lg shadow-lg border-l-4 ${
                    showAlert.type === 'success' 
                        ? 'bg-green-50 border-green-400 text-green-800' 
                        : 'bg-red-50 border-red-400 text-red-800'
                }`}>
                    <div className="flex items-center">
                        {showAlert.type === 'success' ? (
                            <CheckCircle size={20} className="mr-2" />
                        ) : (
                            <AlertTriangle size={20} className="mr-2" />
                        )}
                        <span className="font-medium">{showAlert.message}</span>
                    </div>
                </div>
            )}

            <div className="flex flex-col lg:flex-row w-full max-w-5xl rounded-2xl overflow-hidden shadow-xl">
                {}
                <div className="w-full lg:w-1/2 bg-white p-8 sm:p-12 flex flex-col justify-center">
                    <div className="flex items-center mb-6 md:mb-10">
                        <img src={ReslabLogo} alt="Reslab Logo" className="w-8 h-8 mr-3" />
                        <div className="text-sm">
                            <p className="font-semibold text-gray-700">ROBOTIC AND EMBEDDED SYSTEM LABORATORY</p>
                            <p className="text-gray-500">TEKNIK KOMPUTER</p>
                        </div>
                    </div>
                    
                    <h2 className="text-2xl md:text-3xl font-bold text-gray-800 mb-2">Login</h2>
                    <p className="text-gray-600 mb-6 md:mb-8 text-sm">
                        Masukkan kredensial Anda untuk mengakses sistem
                    </p>

                    
                    <form onSubmit={handleLogin} className="space-y-4 md:space-y-6">
                        <div className="space-y-2">
                            <label htmlFor="email" className="block text-sm font-medium text-gray-700">
                                Email / NIM <span className="text-red-500">*</span>
                            </label>
                            <div className="relative">
                                <input
                                    type="text"
                                    id="email"
                                    name="email"
                                    value={formData.email}
                                    onChange={handleInputChange}
                                    className={`w-full pr-10 pl-4 py-2 rounded-md border focus:ring-1 focus:ring-orange-500 text-sm md:text-base ${
                                        errors.email ? 'border-red-500 focus:border-red-500' : 'border-gray-300 focus:border-orange-500'
                                    }`}
                                    placeholder="Enter your email or NIM"
                                />
                                <Mail size={20} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400" />
                            </div>
                            {errors.email && (
                                <p className="text-red-500 text-xs mt-1">{errors.email}</p>
                            )}
                        </div>

                        <div className="space-y-2">
                            <label htmlFor="password" className="block text-sm font-medium text-gray-700">
                                Password <span className="text-red-500">*</span>
                            </label>
                            <div className="relative">
                                <input
                                    type={showPassword ? "text" : "password"}
                                    id="password"
                                    name="password"
                                    value={formData.password}
                                    onChange={handleInputChange}
                                    className={`w-full pr-10 pl-4 py-2 rounded-md border focus:ring-1 focus:ring-orange-500 text-sm md:text-base ${
                                        errors.password ? 'border-red-500 focus:border-red-500' : 'border-gray-300 focus:border-orange-500'
                                    }`}
                                    placeholder="Enter your password"
                                />
                                <button
                                    type="button"
                                    onClick={() => setShowPassword(!showPassword)}
                                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                                >
                                    {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
                                </button>
                            </div>
                            {errors.password && (
                                <p className="text-red-500 text-xs mt-1">{errors.password}</p>
                            )}
                        </div>

                      

                        <button
                            type="submit"
                            disabled={isLoading}
                            className="w-full py-2 md:py-3 px-4 rounded-full bg-orange-500 text-white font-semibold shadow-md hover:bg-orange-600 disabled:bg-orange-300 disabled:cursor-not-allowed transition-colors focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-orange-500"
                        >
                            {isLoading ? 'Logging in...' : 'Log in'}
                        </button>
                    </form>

                    {}
                    <div className="mt-6 text-center">
                        <p className="text-xs text-gray-500">
                            Sistem Absensi RFID - Reslab Teknik Komputer
                        </p>
                    </div>
                </div>

                {}
                <div className="hidden lg:flex lg:w-1/2 bg-orange-500 relative justify-center items-center overflow-hidden">
                    <div className="absolute inset-0 z-0">
                        <div className="absolute top-0 right-0 h-64 w-64 rounded-full bg-orange-400 opacity-50 transform -translate-y-1/2 translate-x-1/2"></div>
                        <div className="absolute bottom-0 left-0 h-96 w-96 rounded-full bg-orange-400 opacity-50 transform translate-y-1/2 -translate-x-1/2"></div>
                        <div className="absolute top-1/2 left-1/4 h-32 w-32 rounded-full bg-orange-300 opacity-30 transform -translate-y-1/2"></div>
                    </div>
                    
                    <div className="relative z-10 text-white text-center p-8">
                        <div className="mb-6">
                            <div className="w-24 h-24 mx-auto bg-white bg-opacity-20 rounded-full flex items-center justify-center mb-4">
                                <div className="w-16 h-16 bg-white bg-opacity-30 rounded-full flex items-center justify-center">
                                    <img src={ReslabLogo} alt="Reslab Logo" className="w-15 h-15 m-2" />
                                </div>
                            </div>
                        </div>
                        <h1 className="text-3xl md:text-5xl font-extrabold mb-2 tracking-tight">Sistem Absensi</h1>
                        <h2 className="text-4xl md:text-6xl font-extrabold tracking-wide mb-4">RESLAB</h2>
                        <p className="text-lg md:text-xl opacity-90 max-w-md mx-auto leading-relaxed">
                            Solusi modern untuk manajemen kehadiran dengan teknologi RFID
                        </p>
                    </div>
                </div>
            </div>

            {/* Change Password Modal */}
            {showChangePasswordModal && (
                <div className="fixed inset-0 bg-black bg-opacity-50 z-50 flex items-center justify-center p-4">
                    <div className="bg-white rounded-xl shadow-xl w-full max-w-md overflow-hidden">
                        <div className="p-6 border-b border-gray-200">
                            <h3 className="text-xl font-bold text-gray-800">Ganti Password Wajib</h3>
                            <p className="text-sm text-gray-500 mt-1">
                                Anda login untuk pertama kali. Demi keamanan, silakan ganti password bawaan Anda.
                            </p>
                        </div>
                        <div className="p-6 space-y-4">
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">Password Baru</label>
                                <input
                                    type="password"
                                    value={passwordData.newPassword}
                                    onChange={(e) => setPasswordData({...passwordData, newPassword: e.target.value})}
                                    className="w-full px-4 py-2 rounded-md border border-gray-300 focus:ring-1 focus:ring-orange-500"
                                    placeholder="Minimal 6 karakter"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">Konfirmasi Password</label>
                                <input
                                    type="password"
                                    value={passwordData.confirmPassword}
                                    onChange={(e) => setPasswordData({...passwordData, confirmPassword: e.target.value})}
                                    className="w-full px-4 py-2 rounded-md border border-gray-300 focus:ring-1 focus:ring-orange-500"
                                    placeholder="Ketik ulang password baru"
                                />
                            </div>
                        </div>
                        <div className="p-6 bg-gray-50 border-t border-gray-200 flex justify-end space-x-3">
                            <button
                                onClick={async () => {
                                    if (passwordData.newPassword.length < 6) {
                                        showNotification('Password baru minimal 6 karakter', 'error');
                                        return;
                                    }
                                    if (passwordData.newPassword !== passwordData.confirmPassword) {
                                        showNotification('Konfirmasi password tidak cocok', 'error');
                                        return;
                                    }
                                    setIsChangingPassword(true);
                                    const resp = await AuthApi.changePassword({
                                        currentPassword: passwordData.currentPassword,
                                        newPassword: passwordData.newPassword
                                    });
                                    setIsChangingPassword(false);
                                    if (resp.success) {
                                        setShowChangePasswordModal(false);
                                        showNotification('Password berhasil diperbarui!', 'success');
                                        setTimeout(() => navigate('/dashboard'), 1500);
                                    } else {
                                        showNotification(resp.message || 'Gagal mengganti password', 'error');
                                    }
                                }}
                                disabled={isChangingPassword}
                                className="px-6 py-2 bg-orange-500 text-white rounded-md font-medium hover:bg-orange-600 disabled:bg-orange-300"
                            >
                                {isChangingPassword ? 'Memproses...' : 'Simpan & Lanjutkan'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}