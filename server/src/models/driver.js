import mongoose from "mongoose";

const driverSchema = new mongoose.Schema(
  {
    fullName: { type: String, required: true, trim: true, maxlength: 120 },
    licenseNumber: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true,
      minlength: 3,
      maxlength: 32
    },
    licenseExpiry: { type: Date, required: true },
    phone: { type: String, required: true, trim: true, maxlength: 24 },
    status: {
      type: String,
      enum: ["active", "inactive"],
      default: "active"
    },
    notes: { type: String, trim: true, maxlength: 1000, default: "" }
  },
  { timestamps: true }
);

driverSchema.index({ status: 1, createdAt: -1 });

const Driver = mongoose.model("Driver", driverSchema);

export default Driver;
