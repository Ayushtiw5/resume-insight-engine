const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const pdfParse = require('pdf-parse');
const Analysis = require('../models/analysis');
const llmService = require('../services/llm');

const upload = multer({ dest: path.join(__dirname, '../../uploads') });

router.post('/upload', upload.single('file'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'No file uploaded' });

    const dataBuffer = fs.readFileSync(req.file.path);
    let text = '';
    try {
      const pdfData = await pdfParse(dataBuffer);
      text = pdfData.text || '';
    } catch (e) {
      console.warn('pdf-parse failed, falling back to raw buffer as utf8');
      text = dataBuffer.toString('utf8');
    }

    // Call LLM service to analyze resume
    const analysisResult = await llmService.analyzeResume(text);
    // include parsed text lines for frontend highlighting
    const parsed = { lines: text.split(/\r?\n/).map(l => l.trim()).filter(Boolean) };
    if (analysisResult && analysisResult.contact && analysisResult.contact.contact_block) {
      parsed.contact_indexes = analysisResult.contact.contact_block.map(cb => parsed.lines.indexOf(cb)).filter(i=>i>=0);
    }

    let doc;
    // Use the Analysis helper API (works for both in-memory and mongoose-backed implementations)
    doc = await Analysis.create({ filename: req.file.originalname, text, analysis: analysisResult, parsed });

  // cleanup uploaded file
  fs.unlinkSync(req.file.path);

  res.json({ id: doc._id, analysis: analysisResult, parsed });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/analysis/:id', async (req, res) => {
  try {
    const doc = await Analysis.findById(req.params.id);
    if (!doc) return res.status(404).json({ error: 'Not found' });
    res.json(doc);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Allow updating stored analysis (partial updates). Body: { analysis: {...}, parsed: {...} }
router.patch('/analysis/:id', async (req, res) => {
  try {
    const updates = {};
    if (req.body.analysis) updates.analysis = req.body.analysis;
    if (req.body.parsed) updates.parsed = req.body.parsed;
    const doc = await Analysis.update(req.params.id, updates);
    if (!doc) return res.status(404).json({ error: 'Not found' });
    res.json(doc);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;
