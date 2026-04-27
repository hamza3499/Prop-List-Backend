const express = require('express');
const authMiddleware = require('../middleware/authMiddleware');
const upload = require('../middleware/uploadMiddleware');
const User = require('../models/User');

const router = express.Router();

// Upload user avatar (Protected Route)
router.post('/upload-avatar', authMiddleware, upload.single('avatar'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }

    const userId = req.user.id;
    const avatarPath = req.file.path;

    const user = await User.findByIdAndUpdate(
      userId,
      { avatar: avatarPath },
      { new: true }
    ).select('-password');

    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    res.status(200).json({
      message: 'Avatar uploaded successfully',
      avatar: avatarPath,
      user
    });
  } catch (error) {
    console.error("Route Error (POST /upload-avatar):", error);
    res.status(500).json({ error: error.message || 'Internal Server Error' });
  }
});

// GET /profile - Get current user profile (Protected Route)
router.get('/profile', authMiddleware, async (req, res) => {
  try {
    const user = await User.findById(req.user.id).select('-password');
    if (!user) return res.status(404).json({ error: 'User not found' });
    res.status(200).json(user);
  } catch (error) {
    res.status(500).json({ error: 'Error fetching profile' });
  }
});

// Update User Profile (Protected Route)
router.put('/profile', authMiddleware, async (req, res) => {
  try {
    const { name } = req.body;
    const userId = req.user.id;

    if (!name || name.trim().length < 2) {
      return res.status(400).json({ error: 'Name must be at least 2 characters long' });
    }

    const user = await User.findByIdAndUpdate(
      userId,
      { name: name.trim() },
      { new: true }
    ).select('-password');

    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    res.status(200).json({
      message: 'Profile updated successfully',
      user
    });
  } catch (error) {
    console.error("Route Error (PUT /profile):", error);
    res.status(500).json({ error: error.message || 'Internal Server Error' });
  }
});

// POST /verify - Submit verification request (Protected Route)
router.post('/verify', authMiddleware, async (req, res) => {
  try {
    const { cnic, phone, address } = req.body;
    
    // Basic validation
    if (!cnic || !phone || !address) {
      return res.status(400).json({ error: 'All fields (CNIC, Phone, Address) are required' });
    }

    // CNIC Regex (Pakistani format: xxxxx-xxxxxxx-x)
    const cnicRegex = /^\d{5}-\d{7}-\d{1}$/;
    if (!cnicRegex.test(cnic)) {
      return res.status(400).json({ error: 'Invalid CNIC format. Use xxxxx-xxxxxxx-x' });
    }

    // Phone (11 digits)
    if (!/^\d{11}$/.test(phone)) {
      return res.status(400).json({ error: 'Phone number must be exactly 11 digits' });
    }

    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ error: 'User not found' });

    if (user.verificationStatus === 'pending') {
      return res.status(400).json({ error: 'Verification is already pending' });
    }

    // Update user status
    user.cnic = cnic;
    user.verificationPhone = phone;
    user.verificationAddress = address;
    user.verificationStatus = 'pending';
    user.verificationRequestedAt = new Date();

    await user.save();

    res.status(200).json({ 
      message: 'Verification request submitted successfully',
      status: 'pending',
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        verificationStatus: user.verificationStatus,
        isVerified: user.isVerified
      }
    });
  } catch (error) {
    console.error("Verification Error:", error);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

module.exports = router;
