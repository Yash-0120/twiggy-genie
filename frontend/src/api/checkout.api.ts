import { apiClient } from "./client";

import type { ApiResponse } from "../types/api.types";

import type {
  DeliveryAddress,
  CheckoutPreview,
  PreviewOrderRequest,
  ConfirmOrderRequest,
  ConfirmExtraRequest,
  ConfirmationResponse,
  PlaceOrderRequest,
  PlacedOrder,
} from "../types/checkout.types";

// ==========================================
// REQUEST OPTIONS
// ==========================================

interface CheckoutRequestOptions {
  signal?: AbortSignal;
}

// ==========================================
// BACKEND SAFETY RESPONSE
// ==========================================

interface BackendCheckoutSafety {
  dietCompatible: boolean;

  allergenSafe: boolean;

  restaurantAvailable: boolean;

  addressCompatible: boolean;
}

type BackendCheckoutPreview = Omit<CheckoutPreview, "safety"> & {
  safety: BackendCheckoutSafety;
};

// ==========================================
// NORMALIZE CHECKOUT PREVIEW
// ==========================================

function normalizeCheckoutPreview(
  preview: BackendCheckoutPreview,
): CheckoutPreview {
  const safety = preview.safety;

  const dietCompatible = safety?.dietCompatible === true;

  const allergenSafe = safety?.allergenSafe === true;

  const restaurantAvailable = safety?.restaurantAvailable === true;

  const addressCompatible = safety?.addressCompatible === true;

  const canProceedToPreview =
    dietCompatible && allergenSafe && restaurantAvailable && addressCompatible;

  return {
    ...preview,

    safety: {
      ...safety,

      hasSafetyViolations: !dietCompatible || !allergenSafe,

      hasUnavailableItems: !restaurantAvailable,

      canProceedToPreview,
    },
  };
}

// ==========================================
// GET DELIVERY ADDRESSES
// ==========================================

async function getAddresses(
  options: CheckoutRequestOptions = {},
): Promise<DeliveryAddress[]> {
  const response = await apiClient.get<ApiResponse<DeliveryAddress[]>>(
    "/addresses",
    {
      signal: options.signal,
    },
  );

  return response.data.data;
}

// ==========================================
// GENERATE ORDER PREVIEW
// ==========================================

async function previewOrder(
  request: PreviewOrderRequest = {},
): Promise<CheckoutPreview> {
  const response = await apiClient.post<ApiResponse<BackendCheckoutPreview>>(
    "/orders/preview",
    request,
  );

  return normalizeCheckoutPreview(response.data.data);
}

// ==========================================
// RETRIEVE EXISTING ORDER PREVIEW
// ==========================================

async function getOrderPreview(
  confirmationId: string,

  options: CheckoutRequestOptions = {},
): Promise<CheckoutPreview> {
  const response = await apiClient.get<ApiResponse<BackendCheckoutPreview>>(
    `/orders/preview/${encodeURIComponent(confirmationId)}`,
    {
      signal: options.signal,
    },
  );

  return normalizeCheckoutPreview(response.data.data);
}

// ==========================================
// STANDARD ORDER CONFIRMATION
// ==========================================

async function confirmOrder(
  request: ConfirmOrderRequest,
): Promise<ConfirmationResponse> {
  const response = await apiClient.post<ApiResponse<ConfirmationResponse>>(
    "/orders/confirm",
    request,
  );

  return response.data.data;
}

// ==========================================
// HIGH-VALUE ORDER CONFIRMATION
// ==========================================

async function confirmExtra(
  request: ConfirmExtraRequest,
): Promise<ConfirmationResponse> {
  const response = await apiClient.post<ApiResponse<ConfirmationResponse>>(
    "/orders/confirm-extra",
    request,
  );

  return response.data.data;
}

// ==========================================
// PLACE ORDER THROUGH GENIE AND MCP
// ==========================================

async function placeOrder(request: PlaceOrderRequest): Promise<PlacedOrder> {
  const response = await apiClient.post<ApiResponse<PlacedOrder>>(
    "/chat/place-order",
    request,
  );

  return response.data.data;
}

// ==========================================
// CHECKOUT API EXPORT
// ==========================================

export const checkoutApi = {
  getAddresses,

  previewOrder,

  getOrderPreview,

  confirmOrder,

  confirmExtra,

  placeOrder,
};
