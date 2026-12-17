import mongoose from "mongoose";

const tripSchema = new mongoose.Schema(
  {
    vehicleId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Vehicle",
      required: true,
      index: true
    },
    driverId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Driver",
      required: true,
      index: true
    },
    startLocation: { type: String, required: true, trim: true, maxlength: 200 },
    endLocation: { type: String, required: true, trim: true, maxlength: 200 },
    scheduledStart: { type: Date, required: true },
    scheduledEnd: { type: Date, required: true },
    actualStart: Date,
    actualEnd: Date,
    distanceKm: { type: Number, min: 0 },
    status: {
      type: String,
      enum: ["planned", "in_progress", "completed", "cancelled"],
      default: "planned",
      index: true
    },
    notes: { type: String, trim: true, maxlength: 1000, default: "" }
  },
  { timestamps: true }
);

tripSchema.index({ status: 1, scheduledStart: 1, scheduledEnd: 1 });
tripSchema.index({ scheduledStart: 1, status: 1 });

const Trip = mongoose.model("Trip", tripSchema);

export default Trip;
