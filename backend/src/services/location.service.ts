import { pool } from "../config/database.js";
import { AppError } from "../utils/app-error.js";
import { calculateDistance } from "../utils/distance.js";

export interface DeliveryLocation {
  id: number;
  city: string;
  lat: number;
  lng: number;
}

// Retrieve the user's selected or default delivery address.
export async function getDeliveryLocation(
  userId: number,
  addressId?: number,
): Promise<DeliveryLocation | null> {
  if (addressId !== undefined) {
    const result = await pool.query<DeliveryLocation>(
      `SELECT "id", "city", "lat", "lng"
       FROM "Address"
       WHERE "userId" = $1
       AND "id" = $2`,
      [userId, addressId],
    );

    const address = result.rows[0];

    if (!address) {
      throw new AppError("Delivery address not found", 404);
    }

    return address;
  }

  const result = await pool.query<DeliveryLocation>(
    `SELECT "id", "city", "lat", "lng"
     FROM "Address"
     WHERE "userId" = $1
     AND "isDefault" = true
     LIMIT 1`,
    [userId],
  );

  return result.rows[0] ?? null;
}

// Calculate restaurant distance from the delivery address.
export function getRestaurantDistance(
  location: DeliveryLocation,
  restaurantLat: number,
  restaurantLng: number,
): number {
  return calculateDistance(
    location.lat,
    location.lng,
    restaurantLat,
    restaurantLng,
  );
}
