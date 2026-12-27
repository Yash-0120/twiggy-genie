// Delivery simulation configuration.
const ROAD_DISTANCE_MULTIPLIER = 1.3;
const AVERAGE_DELIVERY_SPEED_KMPH = 25;
const PICKUP_BUFFER_MINUTES = 5;

export interface DeliveryETA {
  distanceKm: number;
  estimatedRoadDistanceKm: number;
  preparationMinutes: number;
  travelMinutes: number;
  pickupMinutes: number;
  estimatedMinutes: number;
}

// Calculate estimated delivery time.
export function calculateDeliveryETA(
  distanceKm: number,
  preparationMinutes: number,
): DeliveryETA {
  // Validate distance.
  if (!Number.isFinite(distanceKm) || distanceKm < 0) {
    throw new Error("Invalid delivery distance");
  }

  // Validate preparation time.
  if (!Number.isFinite(preparationMinutes) || preparationMinutes < 0) {
    throw new Error("Invalid preparation time");
  }

  // Estimate actual road distance.
  const estimatedRoadDistanceKm = distanceKm * ROAD_DISTANCE_MULTIPLIER;

  // Calculate travel time in minutes.
  const travelMinutes =
    (estimatedRoadDistanceKm / AVERAGE_DELIVERY_SPEED_KMPH) * 60;

  // Calculate total estimated delivery time.
  const estimatedMinutes = Math.ceil(
    preparationMinutes + travelMinutes + PICKUP_BUFFER_MINUTES,
  );

  return {
    distanceKm: Number(distanceKm.toFixed(2)),

    estimatedRoadDistanceKm: Number(estimatedRoadDistanceKm.toFixed(2)),

    preparationMinutes,

    travelMinutes: Number(travelMinutes.toFixed(2)),

    pickupMinutes: PICKUP_BUFFER_MINUTES,

    estimatedMinutes,
  };
}
