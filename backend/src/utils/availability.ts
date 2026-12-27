export type AvailabilityMode = "dataset" | "realtime";

export interface RestaurantAvailabilityInput {
  is_open: boolean;
  open_hours: string;
}

export interface RestaurantAvailability {
  isAvailable: boolean;
  datasetOpen: boolean;
  withinOperatingHours: boolean;
  openingHours: string;
  currentTimeIST: string;
  mode: AvailabilityMode;
  reason:
    | "AVAILABLE"
    | "RESTAURANT_CLOSED"
    | "OUTSIDE_OPERATING_HOURS"
    | "INVALID_OPERATING_HOURS";
}

// Convert HH:mm into minutes since midnight.
function parseTime(value: string): number | null {
  const match = /^(\d{2}):(\d{2})$/.exec(value);

  if (!match) {
    return null;
  }

  const hours = Number(match[1]);
  const minutes = Number(match[2]);

  if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) {
    return null;
  }

  return hours * 60 + minutes;
}

// Retrieve the current time in Indian Standard Time.
export function getCurrentTimeIST(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(now);
}

// Validate and parse restaurant operating hours.
function parseOperatingHours(openHours: string) {
  const parts = openHours.trim().split("-");

  if (parts.length !== 2) {
    return null;
  }

  const opening = parseTime(parts[0]!.trim());
  const closing = parseTime(parts[1]!.trim());

  if (opening === null || closing === null || opening === closing) {
    return null;
  }

  return { opening, closing };
}

// Check normal and overnight operating hours.
export function isWithinOperatingHours(
  openHours: string,
  now: Date = new Date(),
): boolean {
  const hours = parseOperatingHours(openHours);

  if (!hours) {
    return false;
  }

  const currentMinutes = parseTime(getCurrentTimeIST(now));

  if (currentMinutes === null) {
    return false;
  }

  const { opening, closing } = hours;

  // Normal operating hours, e.g. 10:00-23:00.
  if (opening < closing) {
    return currentMinutes >= opening && currentMinutes < closing;
  }

  // Overnight operating hours, e.g. 18:00-02:00.
  return currentMinutes >= opening || currentMinutes < closing;
}

// Evaluate whether a restaurant can accept orders.
export function checkRestaurantAvailability(
  restaurant: RestaurantAvailabilityInput,
  mode: AvailabilityMode = "dataset",
  now: Date = new Date(),
): RestaurantAvailability {
  const currentTimeIST = getCurrentTimeIST(now);

  const validHours = parseOperatingHours(restaurant.open_hours) !== null;

  const withinOperatingHours = isWithinOperatingHours(
    restaurant.open_hours,
    now,
  );

  const details = {
    datasetOpen: restaurant.is_open,
    withinOperatingHours,
    openingHours: restaurant.open_hours,
    currentTimeIST,
    mode,
  };

  // Dataset-defined closure always takes priority.
  if (!restaurant.is_open) {
    return {
      ...details,
      isAvailable: false,
      reason: "RESTAURANT_CLOSED",
    };
  }

  // Invalid operating hours must fail safely.
  if (!validHours) {
    return {
      ...details,
      isAvailable: false,
      reason: "INVALID_OPERATING_HOURS",
    };
  }

  // Enforce actual operating hours in realtime mode.
  if (mode === "realtime" && !withinOperatingHours) {
    return {
      ...details,
      isAvailable: false,
      reason: "OUTSIDE_OPERATING_HOURS",
    };
  }

  return {
    ...details,
    isAvailable: true,
    reason: "AVAILABLE",
  };
}
