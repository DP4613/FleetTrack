export const resources = {
  vehicles: {
    title: "Vehicles",
    singular: "vehicle",
    description: "Manage fleet vehicles, registration details, and availability.",
    endpoint: "/vehicles",
    searchPlaceholder: "Search registration, make, or model",
    columns: [
      { key: "registrationNumber", label: "Registration" },
      { key: "make", label: "Make" },
      { key: "model", label: "Model" },
      { key: "type", label: "Type" },
      { key: "status", label: "Status", kind: "status" },
      { key: "odometerKm", label: "Odometer", suffix: " km" }
    ],
    fields: [
      { key: "registrationNumber", label: "Registration number", required: true },
      { key: "make", label: "Make", required: true },
      { key: "model", label: "Model", required: true },
      { key: "year", label: "Model year", type: "number", required: true },
      {
        key: "type",
        label: "Vehicle type",
        type: "select",
        required: true,
        options: ["sedan", "suv", "van", "truck", "bus", "other"]
      },
      {
        key: "status",
        label: "Status",
        type: "select",
        options: ["available", "in_use", "maintenance", "inactive"]
      },
      { key: "odometerKm", label: "Odometer (km)", type: "number", min: 0 },
      { key: "notes", label: "Notes", type: "textarea" }
    ]
  },
  drivers: {
    title: "Drivers",
    singular: "driver",
    description: "Keep driver contact, license, and availability information up to date.",
    endpoint: "/drivers",
    searchPlaceholder: "Search name or license",
    columns: [
      { key: "fullName", label: "Driver" },
      { key: "licenseNumber", label: "License" },
      { key: "licenseExpiry", label: "License expiry", kind: "date" },
      { key: "phone", label: "Phone" },
      { key: "status", label: "Status", kind: "status" }
    ],
    fields: [
      { key: "fullName", label: "Full name", required: true },
      { key: "licenseNumber", label: "License number", required: true },
      { key: "licenseExpiry", label: "License expiry", type: "date", required: true },
      { key: "phone", label: "Phone number", type: "tel", required: true },
      {
        key: "status",
        label: "Status",
        type: "select",
        options: ["active", "inactive"]
      },
      { key: "notes", label: "Notes", type: "textarea" }
    ]
  },
  trips: {
    title: "Trips",
    singular: "trip",
    description: "Schedule journeys and track their assigned vehicle and driver.",
    endpoint: "/trips",
    searchPlaceholder: "Search route locations",
    related: [
      { key: "vehicleId", endpoint: "/vehicles", labelKey: "registrationNumber" },
      { key: "driverId", endpoint: "/drivers", labelKey: "fullName" }
    ],
    columns: [
      { key: "startLocation", label: "From" },
      { key: "endLocation", label: "To" },
      { key: "vehicleId", label: "Vehicle", kind: "related", labelKey: "registrationNumber" },
      { key: "driverId", label: "Driver", kind: "related", labelKey: "fullName" },
      { key: "scheduledStart", label: "Departure", kind: "datetime" },
      { key: "status", label: "Status", kind: "status" }
    ],
    fields: [
      { key: "vehicleId", label: "Vehicle", type: "related", required: true },
      { key: "driverId", label: "Driver", type: "related", required: true },
      { key: "startLocation", label: "Start location", required: true },
      { key: "endLocation", label: "Destination", required: true },
      { key: "scheduledStart", label: "Scheduled start", type: "datetime-local", required: true },
      { key: "scheduledEnd", label: "Scheduled end", type: "datetime-local", required: true },
      { key: "actualStart", label: "Actual start", type: "datetime-local" },
      { key: "actualEnd", label: "Actual end", type: "datetime-local" },
      { key: "distanceKm", label: "Distance (km)", type: "number", min: 0 },
      {
        key: "status",
        label: "Status",
        type: "select",
        options: ["planned", "in_progress", "completed", "cancelled"]
      },
      { key: "notes", label: "Notes", type: "textarea" }
    ]
  },
  maintenance: {
    title: "Maintenance",
    singular: "maintenance record",
    description: "Schedule services, record repairs, and track maintenance costs.",
    endpoint: "/maintenance",
    searchPlaceholder: "Search maintenance description",
    related: [
      { key: "vehicleId", endpoint: "/vehicles", labelKey: "registrationNumber" }
    ],
    columns: [
      { key: "vehicleId", label: "Vehicle", kind: "related", labelKey: "registrationNumber" },
      { key: "category", label: "Category" },
      { key: "description", label: "Description" },
      { key: "scheduledDate", label: "Scheduled", kind: "date" },
      { key: "cost", label: "Cost" },
      { key: "status", label: "Status", kind: "status" }
    ],
    fields: [
      { key: "vehicleId", label: "Vehicle", type: "related", required: true },
      {
        key: "category",
        label: "Category",
        type: "select",
        required: true,
        options: ["routine", "repair", "inspection", "tires", "other"]
      },
      { key: "description", label: "Description", required: true },
      { key: "scheduledDate", label: "Scheduled date", type: "date", required: true },
      { key: "completedDate", label: "Completed date", type: "date" },
      { key: "cost", label: "Cost", type: "number", min: 0 },
      { key: "odometerKm", label: "Odometer (km)", type: "number", min: 0 },
      {
        key: "status",
        label: "Status",
        type: "select",
        options: ["scheduled", "in_progress", "completed", "cancelled"]
      },
      { key: "notes", label: "Notes", type: "textarea" }
    ]
  }
};

export const navigation = [
  { key: "dashboard", label: "Dashboard" },
  { key: "vehicles", label: "Vehicles" },
  { key: "drivers", label: "Drivers" },
  { key: "trips", label: "Trips" },
  { key: "maintenance", label: "Maintenance" },
  { key: "reports", label: "Reports" }
];
