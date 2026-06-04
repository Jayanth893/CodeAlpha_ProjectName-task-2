const mongoose = require('mongoose');

const connectDB = async () => {
  try {
    const conn = await mongoose.connect(process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/echo_db');
    console.log(`\x1b[32m[Database] Connected successfully to MongoDB: ${conn.connection.host}\x1b[0m`);
  } catch (error) {
    console.error(`\x1b[31m[Database Error] Failed to connect to MongoDB:\x1b[0m`, error.message);
    console.log('\n\x1b[33m💡 TROUBLESHOOTING TIP:\x1b[0m');
    console.log('1. Ensure that MongoDB Community Server is installed and running on your machine.');
    console.log('2. Alternatively, you can update MONGODB_URI in the `.env` file to a MongoDB Atlas cluster URI.');
    console.log('3. Running `mongod` in your terminal can start a local instance.\n');
    process.exit(1);
  }
};

module.exports = connectDB;
