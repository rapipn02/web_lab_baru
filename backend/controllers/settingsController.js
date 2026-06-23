const ResponseHelper = require('../utils/responseHelper');
const { adminDb: db } = require('../config/firebase');

class SettingsController {
    static async getSettings(req, res) {
        try {
            const settingsDoc = await db.collection('system_settings').doc('global').get();
            if (!settingsDoc.exists) {
                return ResponseHelper.success(res, { isAttendanceEnabled: true }, 'Settings not found, returning default', 200);
            }
            return ResponseHelper.success(res, settingsDoc.data(), 'Settings retrieved successfully', 200);
        } catch (error) {
            console.error('Error in getSettings:', error);
            return ResponseHelper.error(res, 'Internal server error', 500);
        }
    }

    static async updateSettings(req, res) {
        try {
            const { isAttendanceEnabled } = req.body;
            
            if (typeof isAttendanceEnabled !== 'boolean') {
                return ResponseHelper.error(res, 'isAttendanceEnabled must be a boolean', 400);
            }

            await db.collection('system_settings').doc('global').set({
                isAttendanceEnabled,
                updatedAt: new Date()
            }, { merge: true });

            return ResponseHelper.success(res, { isAttendanceEnabled }, 'Settings updated successfully', 200);
        } catch (error) {
            console.error('Error in updateSettings:', error);
            return ResponseHelper.error(res, 'Internal server error', 500);
        }
    }
}

module.exports = SettingsController;
