import { apiClient } from "./client";

import type { ApiResponse } from "../types/api.types";

import type { City } from "../types/auth.types";

import type { DeliveryAddress } from "../types/checkout.types";

// ==========================================
// ADDRESS REQUEST TYPES
// ==========================================

export interface CreateAddressRequest {
  label: string;

  addressLine: string;

  city: City;

  pincode: string;

  lat: number;

  lng: number;

  isDefault?: boolean;
}

export type UpdateAddressRequest = Partial<CreateAddressRequest>;

interface AddressRequestOptions {
  signal?: AbortSignal;
}

// ==========================================
// GET ALL SAVED ADDRESSES
// ==========================================

async function getAddresses(
  options: AddressRequestOptions = {},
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
// CREATE DELIVERY ADDRESS
// ==========================================

async function createAddress(
  request: CreateAddressRequest,
): Promise<DeliveryAddress> {
  const response = await apiClient.post<ApiResponse<DeliveryAddress>>(
    "/addresses",
    request,
  );

  return response.data.data;
}

// ==========================================
// UPDATE DELIVERY ADDRESS
// ==========================================

async function updateAddress(
  addressId: number,

  request: UpdateAddressRequest,
): Promise<DeliveryAddress> {
  const response = await apiClient.patch<ApiResponse<DeliveryAddress>>(
    `/addresses/${addressId}`,
    request,
  );

  return response.data.data;
}

// ==========================================
// DELETE DELIVERY ADDRESS
// ==========================================

async function deleteAddress(addressId: number): Promise<void> {
  await apiClient.delete(`/addresses/${addressId}`);
}

// ==========================================
// SET DEFAULT DELIVERY ADDRESS
// ==========================================

async function setDefaultAddress(addressId: number): Promise<void> {
  await apiClient.patch(`/addresses/${addressId}/default`);
}

// ==========================================
// EXPORT ADDRESS API
// ==========================================

export const addressApi = {
  getAddresses,

  createAddress,

  updateAddress,

  deleteAddress,

  setDefaultAddress,
};
