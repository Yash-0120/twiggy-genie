import { apiClient } from "./client";

import type { ApiResponse } from "../types/api.types";

import type {
  Cart,
  AddCartItemRequest,
  UpdateCartItemRequest,
} from "../types/cart.types";

// ==========================================
// CART REQUEST OPTIONS
// ==========================================

interface CartRequestOptions {
  signal?: AbortSignal;
}

// ==========================================
// GET CURRENT CART
// ==========================================

async function getCart(options: CartRequestOptions = {}): Promise<Cart> {
  const response = await apiClient.get<ApiResponse<Cart>>("/cart", {
    signal: options.signal,
  });

  return response.data.data;
}

// ==========================================
// ADD ITEM TO CART
// ==========================================

async function addItem(request: AddCartItemRequest): Promise<Cart> {
  const response = await apiClient.post<ApiResponse<Cart>>("/cart/items", {
    dishId: request.dishId,

    quantity: request.quantity ?? 1,
  });

  return response.data.data;
}

// ==========================================
// UPDATE ITEM QUANTITY
// ==========================================

async function updateItem(
  dishId: string,

  request: UpdateCartItemRequest,
): Promise<Cart> {
  const response = await apiClient.patch<ApiResponse<Cart>>(
    `/cart/items/${encodeURIComponent(dishId)}`,

    {
      quantity: request.quantity,
    },
  );

  return response.data.data;
}

// ==========================================
// REMOVE ITEM FROM CART
// ==========================================

async function removeItem(dishId: string): Promise<Cart> {
  const response = await apiClient.delete<ApiResponse<Cart>>(
    `/cart/items/${encodeURIComponent(dishId)}`,
  );

  return response.data.data;
}

// ==========================================
// CLEAR ENTIRE CART
// ==========================================

async function clearCart(): Promise<Cart> {
  const response = await apiClient.delete<ApiResponse<Cart>>("/cart");

  return response.data.data;
}

// ==========================================
// EXPORT CART API
// ==========================================

export const cartApi = {
  getCart,

  addItem,

  updateItem,

  removeItem,

  clearCart,
};
