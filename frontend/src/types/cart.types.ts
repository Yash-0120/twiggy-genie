import type { Allergen } from "./auth.types";

import type { VegType, FoodAvailability } from "./food.types";

// ==========================================
// CART ITEM SAFETY
// ==========================================

export interface CartItemSafety {
  safe: boolean;

  dietCompatible: boolean;

  conflictingAllergens: Allergen[];

  reasons: string[];
}

// ==========================================
// CART ITEM
// ==========================================

export interface CartItem {
  cartItemId: number;

  dishId: string;

  name: string;

  restaurantId: string;

  restaurantName: string;

  quantity: number;

  unitPrice: number;

  totalPrice: number;

  veg_type: VegType;

  jain_friendly: boolean;

  allergens: Allergen[];

  spice_level: number;

  prep_minutes: number;

  safety: CartItemSafety;

  availability: FoodAvailability;
}

// ==========================================
// CART PRICING
// ==========================================

export interface CartPricing {
  subtotal: number;

  deliveryFee: number;

  totalAmount: number;

  currency: string;
}

// ==========================================
// CART BUDGET
// ==========================================

export interface CartBudget {
  defaultBudget: number;

  withinBudget: boolean;

  remainingBudget: number;
}

// ==========================================
// CART SAFETY SUMMARY
// ==========================================

export interface CartSafety {
  hasSafetyViolations: boolean;

  hasUnavailableItems: boolean;

  canProceedToPreview: boolean;
}

// ==========================================
// COMPLETE CART RESPONSE
// ==========================================

export interface Cart {
  id: number;

  userId: number;

  restaurantId: string | null;

  restaurantName: string | null;

  version: number;

  items: CartItem[];

  itemCount: number;

  totalQuantity: number;

  pricing: CartPricing;

  budget: CartBudget;

  safety: CartSafety;

  createdAt: string;

  updatedAt: string;
}

// ==========================================
// CART REQUEST TYPES
// ==========================================

export interface AddCartItemRequest {
  dishId: string;

  quantity?: number;
}

export interface UpdateCartItemRequest {
  quantity: number;
}
