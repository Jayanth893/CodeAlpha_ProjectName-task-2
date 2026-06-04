const mongoose = require('mongoose');

const commentSchema = new mongoose.Schema({
  post: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Post',
    required: true,
    index: true
  },
  author: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },
  contentText: {
    type: String,
    required: [true, 'Comment content cannot be empty'],
    trim: true,
    maxlength: [280, 'Comment content cannot exceed 280 characters']
  }
}, {
  timestamps: true
});

module.exports = mongoose.model('Comment', commentSchema);
