import dotenv from "dotenv";
import { fileURLToPath } from "node:url";
import { validateAuthConfiguration } from "./controllers/authController.js";
import { connectToDatabase } from "./config/database.js";

dotenv.config({ path: fileURLToPath(new URL("../../.env", import.meta.url)) });
const { default: app } = await import("./app.js");

const port = Number(process.env.PORT) || 5000;

try {
  validateAuthConfiguration();
  await connectToDatabase();
  app.listen(port, () => {
    console.log(`FleetTrack API listening on port ${port}`);
  });
} catch {
  console.error("Failed to start FleetTrack API. Check server configuration and database availability.");
  process.exitCode = 1;
}
