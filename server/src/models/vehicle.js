import mongoose from "mongoose";

const vehicleSchema = new mongoose.Schema(
  {
    registrationNumber: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true,
      minlength: 2,
      maxlength: 20
    },
    make: { type: String, required: true, trim: true, maxlength: 60 },
    model: { type: String, required: true, trim: true, maxlength: 60 },
    year: {
      type: Number,
      required: true,
      min: 1886,
      max: new Date().getFullYear() + 1
    },
    type: {
      type: String,
      required: true,
      enum: ["sedan", "suv", "van", "truck", "bus", "other"]
    },
    status: {
      type: String,
      enum: ["available", "in_use", "maintenance", "inactive"],
      default: "available"
    },
    odometerKm: { type: Number, min: 0, default: 0 },
    notes: { type: String, trim: true, maxlength: 1000, default: "" }
  },
  { timestamps: true }
);

vehicleSchema.index({ status: 1, createdAt: -1 });

const Vehicle = mongoose.model("Vehicle", vehicleSchema);

export default Vehicle;
