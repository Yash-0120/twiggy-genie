import { randomBytes, createHash, timingSafeEqual } from "node:crypto";

// Order security configuration.
export const CONFIRMATION_EXPIRY_MINUTES = 10;

export const EXTRA_APPROVAL_THRESHOLD = 2000;

// Represents an item in the order snapshot.
export interface OrderSnapshotItem {
  dishId: string;
  dishName: string;
  quantity: number;
  unitPrice: number;
}

// Represents the selected delivery address.
export interface OrderSnapshotAddress {
  id: number;
  label: string;
  addressLine: string;
  city: string;
  pincode: string;
  lat: number;
  lng: number;
}

// Represents the exact order being approved.
export interface OrderSnapshot {
  userId: number;
  cartId: number;
  cartVersion: number;
  restaurantId: string;

  address: OrderSnapshotAddress;

  items: OrderSnapshotItem[];

  subtotal: number;
  deliveryFee: number;
  totalAmount: number;
}

// Generate a cryptographically secure confirmation ID.
export function generateConfirmationId(): string {
  return randomBytes(32).toString("hex");
}

// Generate confirmation expiry timestamp.
export function generateConfirmationExpiry(now: Date = new Date()): Date {
  return new Date(now.getTime() + CONFIRMATION_EXPIRY_MINUTES * 60 * 1000);
}

// Check whether a confirmation has expired.
export function isConfirmationExpired(
  expiresAt: Date,
  now: Date = new Date(),
): boolean {
  const expiry = expiresAt.getTime();
  const currentTime = now.getTime();

  if (!Number.isFinite(expiry) || !Number.isFinite(currentTime)) {
    return true;
  }

  return expiry <= currentTime;
}

// Check whether additional approval is required.
export function requiresExtraApproval(totalAmount: number): boolean {
  if (!Number.isSafeInteger(totalAmount) || totalAmount < 0) {
    throw new Error("Invalid order total");
  }

  return totalAmount > EXTRA_APPROVAL_THRESHOLD;
}

// Generate a deterministic SHA-256 order hash.
export function generateOrderHash(snapshot: OrderSnapshot): string {
  // Sort items to make hashing independent of query order.
  const sortedItems = [...snapshot.items]
    .sort((a, b) => a.dishId.localeCompare(b.dishId))
    .map((item) => ({
      dishId: item.dishId,
      dishName: item.dishName,
      quantity: item.quantity,
      unitPrice: item.unitPrice,
    }));

  // Build a consistent snapshot structure.
  const normalizedSnapshot = {
    userId: snapshot.userId,

    cartId: snapshot.cartId,

    cartVersion: snapshot.cartVersion,

    restaurantId: snapshot.restaurantId,

    address: {
      id: snapshot.address.id,
      label: snapshot.address.label,
      addressLine: snapshot.address.addressLine,
      city: snapshot.address.city,
      pincode: snapshot.address.pincode,
      lat: snapshot.address.lat,
      lng: snapshot.address.lng,
    },

    items: sortedItems,

    subtotal: snapshot.subtotal,

    deliveryFee: snapshot.deliveryFee,

    totalAmount: snapshot.totalAmount,
  };

  return createHash("sha256")
    .update(JSON.stringify(normalizedSnapshot), "utf8")
    .digest("hex");
}

// Compare two SHA-256 hashes safely.
export function verifyOrderHash(
  expectedHash: string,
  actualHash: string,
): boolean {
  const hashPattern = /^[a-f0-9]{64}$/;

  if (!hashPattern.test(expectedHash) || !hashPattern.test(actualHash)) {
    return false;
  }

  const expected = Buffer.from(expectedHash, "hex");

  const actual = Buffer.from(actualHash, "hex");

  return timingSafeEqual(expected, actual);
}
