import httpClient from './httpClient.js';
import { API_ENDPOINTS } from './config.js';
import { handleApiError } from './errorHandler.js';

class SettingsApi {
  /**
   * Mendapatkan semua pengaturan sistem
   * @returns {Promise<Object>} Data pengaturan
   */
  static async getSettings() {
    try {
      const response = await httpClient.get('/settings');
      return response.data;
    } catch (error) {
      throw handleApiError(error);
    }
  }

  /**
   * Mengupdate status absensi
   * @param {boolean} isAttendanceEnabled - Status absensi yang baru
   * @returns {Promise<Object>} Response update
   */
  static async updateAttendanceStatus(isAttendanceEnabled) {
    try {
      const response = await httpClient.put('/settings', { isAttendanceEnabled });
      return response.data;
    } catch (error) {
      throw handleApiError(error);
    }
  }
}

export default SettingsApi;
