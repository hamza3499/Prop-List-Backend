const express = require('express');
const bcrypt = require('bcrypt');
const authMiddleware = require('../middleware/authMiddleware');
const adminMiddleware = require('../middleware/adminMiddleware');
const User = require('../models/User');
const Property = require('../models/Property');

const router = express.Router();

// Protect all routes inside this router
router.use(authMiddleware);
router.use(adminMiddleware);

// GET /users - Return all users
router.get('/users', async (req, res) => {
  try {
    const users = await User.find().select('-password');
    res.status(200).json(users);
  } catch (error) {
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

// PUT /users/:id - Update user details
router.put('/users/:id', async (req, res) => {
  try {
    const { email, password } = req.body;
    const updateData = {};
    if (email) updateData.email = email;
    if (password) updateData.password = await bcrypt.hash(password, 10);
    const updatedUser = await User.findByIdAndUpdate(req.params.id, updateData, { new: true }).select('-password');
    if (!updatedUser) return res.status(404).json({ error: 'User not found' });
    res.status(200).json({ message: 'User updated successfully', user: updatedUser });
  } catch (error) {
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

// DELETE /users/:id - Delete a user
router.delete('/users/:id', async (req, res) => {
  try {
    const deletedUser = await User.findByIdAndDelete(req.params.id);
    if (!deletedUser) return res.status(404).json({ error: 'User not found' });
    await Property.deleteMany({ userId: req.params.id });
    res.status(200).json({ message: 'User deleted successfully' });
  } catch (error) {
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

// GET /properties - Return all properties
router.get('/properties', async (req, res) => {
  try {
    const properties = await Property.find();
    res.status(200).json(properties);
  } catch (error) {
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

// DELETE /properties/:id - Delete any property
router.delete('/properties/:id', async (req, res) => {
  try {
    const deletedProperty = await Property.findByIdAndDelete(req.params.id);
    if (!deletedProperty) return res.status(404).json({ error: 'Property not found' });
    res.status(200).json({ message: 'Property deleted successfully' });
  } catch (error) {
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

// PUT /properties/:id - Update any property
router.put('/properties/:id', async (req, res) => {
  try {
    const updatedProperty = await Property.findByIdAndUpdate(req.params.id, req.body, { new: true });
    if (!updatedProperty) return res.status(404).json({ error: 'Property not found' });
    res.status(200).json({ message: 'Property updated successfully', property: updatedProperty });
  } catch (error) {
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

// GET /verifications - Get all pending verifications
router.get('/verifications', async (req, res) => {
  try {
    const verifications = await User.find({ verificationStatus: 'pending' }).select('-password');
    res.status(200).json(verifications);
  } catch (error) {
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

// POST /verifications/:id/approve - Approve user verification
router.post('/verifications/:id/approve', async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ error: 'User not found' });
    user.isVerified = true;
    user.verificationStatus = 'verified';
    await user.save();
    res.status(200).json({ message: 'User verified successfully', user });
  } catch (error) {
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

// POST /verifications/:id/reject - Reject user verification
router.post('/verifications/:id/reject', async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ error: 'User not found' });
    user.isVerified = false;
    user.verificationStatus = 'rejected';
    await user.save();
    res.status(200).json({ message: 'User verification rejected', user });
  } catch (error) {
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

module.exports = router;
