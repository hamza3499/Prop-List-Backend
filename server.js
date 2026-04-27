require('dotenv').config();
const express = require('express');
const cors = require('cors');
const authRoutes = require('./routes/authRoutes');
const propertyRoutes = require('./routes/propertyRoutes');
const adminRoutes = require('./routes/adminRoutes');
const userRoutes = require('./routes/userRoutes');
const connectDB = require('./config/db');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 5000;

// Connect to Database
connectDB();

// Middleware
app.use(cors());
app.use(express.json());
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Routes
// API Prefix Support (Preferred)
app.use('/api', authRoutes);
app.use('/api', propertyRoutes);
app.use('/api/users', userRoutes);
app.use('/api/admin', adminRoutes);

// Root Level Support (Backward Compatibility)
app.use('/', authRoutes);
app.use('/', propertyRoutes);

// General 404 Error handler
app.use((req, res, next) => {
  res.status(404).json({ error: 'Not Found' });
});

// General 500 Error handler
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ error: 'Internal Server Error' });
});

app.listen(PORT, () => {
  console.log(`Server is running on http://localhost:${PORT}`);
});
