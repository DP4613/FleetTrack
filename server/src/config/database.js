import mongoose from "mongoose";

export async function connectToDatabase(uri = process.env.MONGODB_URI) {
  if (!uri) {
    throw new Error("MONGODB_URI must be set before starting the server.");
  }

  await mongoose.connect(uri);
}
