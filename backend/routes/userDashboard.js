const express = require('express');
const router = express.Router();
const UserDashboardController = require('../controllers/userDashboardController');

// Middleware
const AuthMiddleware = require('../middleware/auth');
const verifyToken = AuthMiddleware.verifyToken;

// Route untuk mengambil statistik personal
router.get('/stats', verifyToken, UserDashboardController.getMyStats);

// Route untuk mengambil leaderboard
router.get('/leaderboard', verifyToken, UserDashboardController.getLeaderboard);

module.exports = router;
