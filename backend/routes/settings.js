const express = require('express');
const router = express.Router();
const SettingsController = require('../controllers/settingsController');
const { verifyToken, requirePermission } = require('../middleware');

router.get('/', SettingsController.getSettings);

router.put('/', 
  verifyToken,
  requirePermission('admin'),
  SettingsController.updateSettings
);

module.exports = router;
