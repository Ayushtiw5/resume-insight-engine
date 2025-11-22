const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
const mongoose = require('mongoose');
const path = require('path');

dotenv.config();

const app = express();
app.use(cors());
app.use(express.json());

const uploadRoute = require('./src/routes/upload');

app.use('/api', uploadRoute);

const MONGO = process.env.MONGO_URI;
// Connect to MongoDB only when MONGO_URI provided and NO_MONGO not set
if (process.env.NO_MONGO === 'true' || !MONGO) {
  console.log('NO_MONGO or no MONGO_URI set — running without MongoDB (in-memory storage)');
} else {
  mongoose.connect(MONGO, { useNewUrlParser: true, useUnifiedTopology: true })
    .then(() => console.log('MongoDB connected'))
    .catch(err => console.error('MongoDB connection error', err));
}

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`Server listening on ${PORT}`));
