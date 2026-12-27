import type { Request, Response, NextFunction } from "express";

import {
  createAddress,
  getAddresses,
  updateAddress,
  deleteAddress,
  setDefaultAddress,
} from "../services/address.service.js";

import {
  createAddressSchema,
  updateAddressSchema,
  addressIdSchema,
} from "../validators/address.validator.js";

import { AppError } from "../utils/app-error.js";

// Create a new delivery address
export async function addUserAddress(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError("Authentication required", 401);
    }

    const input = createAddressSchema.parse(req.body);

    const address = await createAddress(req.user.userId, input);

    res.status(201).json({
      success: true,
      message: "Address created successfully",
      data: address,
    });
  } catch (error) {
    next(error);
  }
}

// Retrieve all saved addresses
export async function getUserAddresses(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError("Authentication required", 401);
    }

    const addresses = await getAddresses(req.user.userId);

    res.status(200).json({
      success: true,
      message: "Addresses retrieved successfully",
      data: addresses,
    });
  } catch (error) {
    next(error);
  }
}

// Update an existing address
export async function updateUserAddress(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError("Authentication required", 401);
    }

    const addressId = addressIdSchema.parse(req.params.id);
    const input = updateAddressSchema.parse(req.body);

    const address = await updateAddress(req.user.userId, addressId, input);

    res.status(200).json({
      success: true,
      message: "Address updated successfully",
      data: address,
    });
  } catch (error) {
    next(error);
  }
}

// Delete an existing address
export async function deleteUserAddress(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError("Authentication required", 401);
    }

    const addressId = addressIdSchema.parse(req.params.id);

    await deleteAddress(req.user.userId, addressId);

    res.status(200).json({
      success: true,
      message: "Address deleted successfully",
    });
  } catch (error) {
    next(error);
  }
}

// Set the default delivery address
export async function setUserDefaultAddress(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError("Authentication required", 401);
    }

    const addressId = addressIdSchema.parse(req.params.id);

    const address = await setDefaultAddress(req.user.userId, addressId);

    res.status(200).json({
      success: true,
      message: "Default address updated successfully",
      data: address,
    });
  } catch (error) {
    next(error);
  }
}
