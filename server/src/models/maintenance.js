import mongoose from "mongoose";

const maintenanceSchema = new mongoose.Schema(
  {
    vehicleId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Vehicle",
      required: true,
      index: true
    },
    category: {
      type: String,
      required: true,
      enum: ["routine", "repair", "inspection", "tires", "other"]
    },
    description: { type: String, required: true, trim: true, maxlength: 1000 },
    scheduledDate: { type: Date, required: true },
    completedDate: Date,
    cost: { type: Number, min: 0, default: 0 },
    odometerKm: { type: Number, min: 0 },
    status: {
      type: String,
      enum: ["scheduled", "in_progress", "completed", "cancelled"],
      default: "scheduled",
      index: true
    },
    notes: { type: String, trim: true, maxlength: 1000, default: "" }
  },
  { timestamps: true }
);

maintenanceSchema.index({ vehicleId: 1, scheduledDate: -1 });
maintenanceSchema.index({ scheduledDate: 1, status: 1 });

const Maintenance = mongoose.model("Maintenance", maintenanceSchema);

export default Maintenance;
