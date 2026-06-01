const mongoose = require('mongoose');

const errorLogSchema = new mongoose.Schema({
  message: { type: String, required: true },
  stack: { type: String, default: '' },
  method: { type: String, default: '' },
  url: { type: String, default: '' },
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
}, { timestamps: true });

module.exports = mongoose.model('ErrorLog', errorLogSchema);
