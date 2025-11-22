const mongoose = require('mongoose');

if (process.env.NO_MONGO === 'true') {
  // simple in-memory store
  const store = new Map();
  module.exports = {
    create: async (obj) => {
      const id = (Math.random() + 1).toString(36).substring(7);
      const doc = { _id: id, ...obj, createdAt: new Date() };
      store.set(id, doc);
      return doc;
    },
    findById: async (id) => store.get(id),
    update: async (id, updates) => {
      const existing = store.get(id);
      if (!existing) return null;
      // deep merge shallowly for analysis/parsed
      const merged = { ...existing, ...updates };
      if (updates.analysis) merged.analysis = { ...existing.analysis, ...updates.analysis };
      if (updates.parsed) merged.parsed = updates.parsed;
      store.set(id, merged);
      return merged;
    }
  };
} else {
  const AnalysisSchema = new mongoose.Schema({
    filename: String,
    text: String,
    analysis: mongoose.Schema.Types.Mixed,
    parsed: mongoose.Schema.Types.Mixed,
    createdAt: { type: Date, default: Date.now }
  });
  const Model = mongoose.model('Analysis', AnalysisSchema);
  module.exports = {
    create: async (obj) => {
      const m = new Model(obj);
      await m.save();
      return m.toObject();
    },
    findById: async (id) => Model.findById(id).lean(),
    update: async (id, updates) => Model.findByIdAndUpdate(id, updates, { new: true }).lean()
  };
}
