import "dotenv/config";

import type { AvailabilityMode } from "../utils/availability.js";

// Retrieve the configured restaurant availability mode.
const mode = process.env.RESTAURANT_AVAILABILITY_MODE ?? "dataset";

// Validate configuration at application startup.
if (mode !== "dataset" && mode !== "realtime") {
  throw new Error(
    "Invalid RESTAURANT_AVAILABILITY_MODE. Expected dataset or realtime",
  );
}

// Export validated availability configuration.
export const RESTAURANT_AVAILABILITY_MODE: AvailabilityMode = mode;
