import { AppError } from "./app-error.js";

// ==========================================
// PRICING CONFIGURATION
// ==========================================

export const DELIVERY_FEE = 40;

export const FREE_DELIVERY_THRESHOLD = 500;

interface PricingItem {
  unitPrice: number;
  quantity: number;
}

// ==========================================
// CALCULATE PRICING
// ==========================================

export function calculatePricing(items: PricingItem[]) {
  let subtotal = 0;

  for (const item of items) {
    if (!Number.isSafeInteger(item.unitPrice) || item.unitPrice < 0) {
      throw new AppError("Invalid item price", 400);
    }

    if (!Number.isSafeInteger(item.quantity) || item.quantity <= 0) {
      throw new AppError("Invalid item quantity", 400);
    }

    subtotal += item.unitPrice * item.quantity;
  }

  const deliveryFee =
    items.length === 0 || subtotal >= FREE_DELIVERY_THRESHOLD
      ? 0
      : DELIVERY_FEE;

  const totalAmount = subtotal + deliveryFee;

  if (
    !Number.isSafeInteger(totalAmount) ||
    totalAmount < 0 ||
    totalAmount > 2147483647
  ) {
    throw new AppError("Invalid total amount", 400);
  }

  return {
    subtotal,
    deliveryFee,
    totalAmount,
    currency: "INR",
  };
}
