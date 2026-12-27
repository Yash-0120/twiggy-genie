import type { City } from "./auth.types";

import type {
  CartItem,
  CartPricing,
  CartBudget,
  CartSafety,
} from "./cart.types";

import type { DeliveryETA } from "./food.types";

// ==========================================
// DELIVERY ADDRESS
// ==========================================

export interface DeliveryAddress {
  id: number;

  userId: number;

  label: string;

  addressLine: string;

  city: City;

  pincode: string;

  lat: number;

  lng: number;

  isDefault: boolean;

  createdAt: string;
}

// ==========================================
// CHECKOUT RESTAURANT
// ==========================================

export interface CheckoutRestaurant {
  id: string;

  name: string;

  city: City;
}

// ==========================================
// ORDER STATUS
// ==========================================

export type OrderStatus =
  | "PLACED"
  | "ACCEPTED"
  | "PREPARING"
  | "OUT_FOR_DELIVERY"
  | "DELIVERED"
  | "CANCELLED";

// ==========================================
// CONFIRMATION STATUS
// ==========================================

export type ConfirmationStatus =
  | "AWAITING_CONFIRMATION"
  | "AWAITING_EXTRA_CONFIRMATION"
  | "READY_TO_PLACE";

// ==========================================
// CONFIRMATION DETAILS
// ==========================================

export interface CheckoutConfirmation {
  required: boolean;

  confirmed: boolean;

  requiresExtraApproval: boolean;

  extraConfirmed: boolean;

  expiresAt: string;

  readyToPlace?: boolean;
}

// ==========================================
// ORDER PREVIEW REQUEST
// ==========================================

export interface PreviewOrderRequest {
  addressId?: number;
}

// ==========================================
// COMPLETE ORDER PREVIEW
// ==========================================

export interface CheckoutPreview {
  confirmationId: string;

  status: ConfirmationStatus;

  restaurant: CheckoutRestaurant;

  deliveryAddress: DeliveryAddress;

  items: CartItem[];

  itemCount: number;

  totalQuantity: number;

  pricing: CartPricing;

  deliveryETA: DeliveryETA;

  budget: CartBudget;

  safety: CartSafety;

  confirmation: CheckoutConfirmation;

  cartVersion: number;

  message?: string;
}

// ==========================================
// CONFIRM ORDER REQUEST
// ==========================================

export interface ConfirmOrderRequest {
  confirmationId: string;

  approved: true;
}

// ==========================================
// HIGH-VALUE APPROVAL REQUEST
// ==========================================

export interface ConfirmExtraRequest {
  confirmationId: string;

  approved: true;
}

// ==========================================
// CONFIRMATION RESPONSE
// ==========================================

export interface ConfirmationResponse {
  confirmationId: string;

  status: ConfirmationStatus;

  message?: string;
}

// ==========================================
// PLACE ORDER REQUEST
// ==========================================

export interface PlaceOrderRequest {
  confirmationId: string;
}

// ==========================================
// ORDER ITEM
// ==========================================

export interface PlacedOrderItem {
  dishId: string;

  dishName: string;

  quantity: number;

  unitPrice: number;

  totalPrice: number;
}

// ==========================================
// ORDER STATUS HISTORY
// ==========================================

export interface OrderStatusHistory {
  status: OrderStatus;

  message: string | null;

  createdAt: string;
}

// ==========================================
// USED CONFIRMATION
// ==========================================

export interface UsedConfirmation {
  confirmationId: string;

  used: boolean;
}

// ==========================================
// SUCCESSFUL ORDER RESPONSE
// ==========================================

export interface PlacedOrder {
  orderId: number;

  status: OrderStatus;

  restaurant: CheckoutRestaurant;

  deliveryAddress: string;

  items: PlacedOrderItem[];

  pricing: CartPricing;

  deliveryETA: DeliveryETA;

  estimatedDeliveryAt: string;

  confirmation: UsedConfirmation;

  statusHistory: OrderStatusHistory[];

  cartCleared: boolean;

  createdAt: string;

  message: string;
}

// ==========================================
// FRONTEND CHECKOUT STATE
// ==========================================

export type CheckoutStage =
  | "idle"
  | "selecting_address"
  | "loading_preview"
  | "reviewing"
  | "confirming"
  | "extra_confirmation"
  | "ready_to_place"
  | "placing"
  | "success"
  | "error";

// ==========================================
// CHECKOUT SOURCE
// ==========================================

export type CheckoutSource = "cart" | "genie";
