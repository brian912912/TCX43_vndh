const mongoose = require("mongoose");

async function connectDB() {
  try {
    mongoose.set("strictQuery", false);
    await mongoose.connect(process.env.MONGO_URI);
    console.log("MongoDB connected");
  } catch (error) {
    console.error("MongoDB connection failed (non-blocking):", error.message);
    console.log("Continuing server execution without database connection.");
  }
}

module.exports = connectDB;
