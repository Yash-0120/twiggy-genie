import { pool } from "../config/database.js";
import { AppError } from "../utils/app-error.js";

import type {
  CreateAddressInput,
  UpdateAddressInput,
} from "../validators/address.validator.js";

interface Address {
  id: number;
  userId: number;
  label: string;
  addressLine: string;
  city: string;
  pincode: string;
  lat: number;
  lng: number;
  isDefault: boolean;
  createdAt: Date;
}

// Create a new address
export async function createAddress(
  userId: number,
  input: CreateAddressInput,
): Promise<Address> {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    // Lock the user to prevent concurrent default address changes
    const userResult = await client.query(
      `SELECT "id" FROM "User"
       WHERE "id" = $1
       FOR UPDATE`,
      [userId],
    );

    if (userResult.rowCount === 0) {
      throw new AppError("User not found", 404);
    }

    // Check whether the user already has addresses
    const existingAddresses = await client.query(
      `SELECT "id" FROM "Address"
       WHERE "userId" = $1
       LIMIT 1`,
      [userId],
    );

    const isDefault = existingAddresses.rows.length === 0 || input.isDefault;

    // Remove the previous default if necessary
    if (isDefault) {
      await client.query(
        `UPDATE "Address"
         SET "isDefault" = false
         WHERE "userId" = $1`,
        [userId],
      );
    }

    const result = await client.query<Address>(
      `INSERT INTO "Address" (
        "userId",
        "label",
        "addressLine",
        "city",
        "pincode",
        "lat",
        "lng",
        "isDefault",
        "createdAt"
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW())
      RETURNING *`,
      [
        userId,
        input.label,
        input.addressLine,
        input.city,
        input.pincode,
        input.lat,
        input.lng,
        isDefault,
      ],
    );

    const address = result.rows[0];

    if (!address) {
      throw new AppError("Failed to create address", 500);
    }

    await client.query("COMMIT");

    return address;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

// Retrieve all addresses belonging to a user
export async function getAddresses(userId: number): Promise<Address[]> {
  const result = await pool.query<Address>(
    `SELECT *
     FROM "Address"
     WHERE "userId" = $1
     ORDER BY "isDefault" DESC, "createdAt" DESC, "id" DESC`,
    [userId],
  );

  return result.rows;
}

// Update an existing address
export async function updateAddress(
  userId: number,
  addressId: number,
  input: UpdateAddressInput,
): Promise<Address> {
  const result = await pool.query<Address>(
    `UPDATE "Address"
     SET
       "label" = COALESCE($1, "label"),
       "addressLine" = COALESCE($2, "addressLine"),
       "city" = COALESCE($3, "city"),
       "pincode" = COALESCE($4, "pincode"),
       "lat" = COALESCE($5, "lat"),
       "lng" = COALESCE($6, "lng")
     WHERE "id" = $7 AND "userId" = $8
     RETURNING *`,
    [
      input.label ?? null,
      input.addressLine ?? null,
      input.city ?? null,
      input.pincode ?? null,
      input.lat ?? null,
      input.lng ?? null,
      addressId,
      userId,
    ],
  );

  const address = result.rows[0];

  if (!address) {
    throw new AppError("Address not found", 404);
  }

  return address;
}

// Set an address as the default delivery address
export async function setDefaultAddress(
  userId: number,
  addressId: number
): Promise<Address> {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    // Lock the user record
    await client.query(
      `SELECT "id" FROM "User"
       WHERE "id" = $1
       FOR UPDATE`,
      [userId]
    );

    // Verify address ownership
    const existingAddress = await client.query(
      `SELECT "id" FROM "Address"
       WHERE "id" = $1 AND "userId" = $2`,
      [addressId, userId]
    );

    if (existingAddress.rows.length === 0) {
      throw new AppError("Address not found", 404);
    }

    // Remove the existing default address
    await client.query(
      `UPDATE "Address"
       SET "isDefault" = false
       WHERE "userId" = $1`,
      [userId]
    );

    // Set the selected address as default
    const result = await client.query<Address>(
      `UPDATE "Address"
       SET "isDefault" = true
       WHERE "id" = $1 AND "userId" = $2
       RETURNING *`,
      [addressId, userId]
    );

    const address = result.rows[0];

    if (!address) {
      throw new AppError("Address not found", 404);
    }

    await client.query("COMMIT");

    return address;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}
// Delete an existing delivery address
export async function deleteAddress(
  userId: number,
  addressId: number
): Promise<void> {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    // Lock the user record
    await client.query(
      `SELECT "id" FROM "User"
       WHERE "id" = $1
       FOR UPDATE`,
      [userId]
    );

    // Verify address ownership
    const result = await client.query<Address>(
      `SELECT * FROM "Address"
       WHERE "id" = $1 AND "userId" = $2
       FOR UPDATE`,
      [addressId, userId]
    );

    const address = result.rows[0];

    if (!address) {
      throw new AppError("Address not found", 404);
    }

    // Check whether the address is linked to an order
    const linkedOrders = await client.query(
      `SELECT "id" FROM "Order"
       WHERE "addressId" = $1
       LIMIT 1`,
      [addressId]
    );

    if (linkedOrders.rows.length > 0) {
      throw new AppError(
        "Cannot delete an address linked to existing orders",
        409
      );
    }

    // Check whether the address is linked to a confirmation
    const linkedConfirmations = await client.query(
      `SELECT "id" FROM "OrderConfirmation"
       WHERE "addressId" = $1
       LIMIT 1`,
      [addressId]
    );

    if (linkedConfirmations.rows.length > 0) {
      throw new AppError(
        "Cannot delete an address linked to order confirmations",
        409
      );
    }

    // Delete the address
    await client.query(
      `DELETE FROM "Address"
       WHERE "id" = $1 AND "userId" = $2`,
      [addressId, userId]
    );

    // Assign another default if necessary
    if (address.isDefault) {
      await client.query(
        `UPDATE "Address"
         SET "isDefault" = true
         WHERE "id" = (
           SELECT "id" FROM "Address"
           WHERE "userId" = $1
           ORDER BY "createdAt" DESC, "id" DESC
           LIMIT 1
         )`,
        [userId]
      );
    }

    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");

    // Handle foreign key constraint violations
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "23503"
    ) {
      throw new AppError(
        "Cannot delete an address linked to other records",
        409
      );
    }

    throw error;
  } finally {
    client.release();
  }
}