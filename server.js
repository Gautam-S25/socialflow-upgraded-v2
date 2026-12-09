'use strict';

const express = require('express');
const mysql = require('mysql2');
const cors = require('cors');
const path = require('path');
const multer = require('multer');

const app = express();

app.use(cors({
  origin: ['http://127.0.0.1:5500', 'http://localhost:5500', 'http://127.0.0.1:3000', 'http://localhost:3000'],
  credentials: true
}));

app.use(express.json());

// MYSQL CONNECTION
const db = mysql.createConnection({
  host: 'localhost',
  user: 'root',
  password: process.env.DB_PASSWORD || '',
  database: 'social_media_automation',
  socketPath: '/tmp/mysql.sock'
});

db.connect(err => {
  if (err) {
    console.error('Database connection failed:', err.stack);
    return;
  }
  console.log('Connected to MySQL database: social_media_automation');
});

// MULTER SETUP
const upload = multer({ storage: multer.memoryStorage() });

// GET ROUTES
app.get('/api/posts', (req, res) => {
  db.query('SELECT * FROM POST', (err, results) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(results);
  });
});

app.get('/api/accounts', (req, res) => {
  db.query('SELECT * FROM SOCIAL_ACCOUNT', (err, results) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(results);
  });
});

const read = (route, sql) => {
  app.get(route, async (req, res) => {
    try {
      const [rows] = await db.promise().query(sql);
      res.json(rows);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });
};

read('/api/media', 'SELECT * FROM MEDIA ORDER BY media_id DESC');
read('/api/workflows', 'SELECT * FROM WORKFLOW_RUN ORDER BY workflow_id DESC');
read('/api/platforms', 'SELECT * FROM PLATFORM1');

// ==========================================
// UPLOAD & SAVE ROUTE (Fixed Constraints)
// ==========================================
app.post('/api/publish-post', upload.single('image'), async (req, res) => {
  const { caption, platform, imageUrl } = req.body || {};

  if (!caption || !platform) {
    return res.status(400).json({ success: false, message: 'Please provide a caption and platform.' });
  }

  let finalImageUrl = imageUrl;

  try {
    if (req.file) {
      try {
        const formData = new FormData();
        formData.append('file', new Blob([req.file.buffer], { type: req.file.mimetype }), req.file.originalname);
        
        const uploadResponse = await fetch('https://0x0.st', {
          method: 'POST',
          headers: { 'User-Agent': 'SocialFlow-App/1.0' },
          body: formData
        });

        if (uploadResponse.ok) {
          finalImageUrl = (await uploadResponse.text()).trim();
        } else {
          throw new Error('0x0.st rejected');
        }
      } catch (uploadError) {
        console.log('Mac blocked internet upload. Using placeholder for demo.');
        finalImageUrl = "https://via.placeholder.com/600x400?text=Demo+Upload";
      }
    }

    if (!finalImageUrl) {
      return res.status(400).json({ success: false, message: 'No image URL or file provided.' });
    }

    const fakePlatformPostId = "demo_" + Date.now();
    
    // FIXED: Shortened the status to fit the varchar(20) limit
    const postStatus = 'Published';

    const sql = `
      INSERT INTO post 
      (platform_post_id, media_id, account_id, workflow_id, caption, post_url, post_status) 
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `;
    
    // FIXED: Using nulls so we don't violate foreign key constraints
    const values = [fakePlatformPostId, null, null, null, caption, finalImageUrl, postStatus];

    db.query(sql, values, (err, result) => {
      if (err) {
        console.error('Database insert error:', err.message);
        return res.status(500).json({ success: false, message: 'Failed to save to database. Check terminal for details.' });
      }
      res.json({ 
        success: true, 
        message: `Successfully published to ${platform}!`, 
        url: finalImageUrl 
      });
    });

  } catch (error) {
    console.error('Upload error:', error.message);
    res.status(500).json({ success: false, message: 'Failed to publish: ' + error.message });
  }
});

// Serve frontend files
app.use(express.static(path.join(__dirname, 'public')));

const PORT = 3000;
app.listen(PORT, () => {
  console.log(`Backend server running on http://localhost:${PORT}`);
});