import type { PoolClient } from "pg";

import { pool } from "../config/database.js";
import { AppError } from "../utils/app-error.js";

import { checkFoodSafety, type Diet } from "../utils/food-safety.js";

import { checkRestaurantAvailability } from "../utils/availability.js";

import { RESTAURANT_AVAILABILITY_MODE } from "../config/availability.js";

import { calculateDistance } from "../utils/distance.js";

import { calculateDeliveryETA } from "../utils/delivery-eta.js";

import { calculatePricing } from "../utils/pricing.js";
import {
  generateConfirmationId,
  generateConfirmationExpiry,
  generateOrderHash,
  requiresExtraApproval,
  isConfirmationExpired,
  verifyOrderHash,
  type OrderSnapshot,
  type OrderSnapshotAddress,
} from "../utils/order-security.js";

import type {
  PreviewOrderInput,
  ConfirmOrderInput,
  ConfirmExtraOrderInput,
  PlaceOrderInput,
} from "../validators/order.validator.js";

// ==========================================
// CONFIGURATION
// ==========================================



// ==========================================
// DATABASE TYPES
// ==========================================

interface OrderCart {
  id: number;
  userId: number;
  restaurantId: string | null;
  version: number;
}

interface OrderProfile {
  diet: Diet;
  allergens: string[];
  defaultBudget: number;
  city: string;
}

interface OrderRestaurant {
  id: string;
  name: string;
  city: string;
  lat: number;
  lng: number;
  is_open: boolean;
  open_hours: string;
}

interface OrderCartItem {
  dishId: string;
  dishName: string;
  restaurant_id: string;
  quantity: number;
  unitPrice: number;
  veg_type: string;
  jain_friendly: boolean;
  allergens: string[];
  prep_minutes: number;
}

interface OrderConfirmation {
  id: string;
  userId: number;
  cartId: number | null;
  groupSessionId: number | null;
  addressId: number;
  cartVersion: number;
  cartHash: string;
  totalAmount: number;
  requiresExtraApproval: boolean;
  confirmedAt: Date | null;
  extraConfirmedAt: Date | null;
  isUsed: boolean;
  expiresAt: Date;
}

// ==========================================
// TRANSACTION AND USER LOCKING
// ==========================================

async function withTransaction<T>(
  operation: (client: PoolClient) => Promise<T>,
): Promise<T> {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const result = await operation(client);

    await client.query("COMMIT");

    return result;
  } catch (error) {
    await client.query("ROLLBACK");

    throw error;
  } finally {
    client.release();
  }
}

async function lockUser(client: PoolClient, userId: number) {
  const result = await client.query(
    `
      SELECT "id"
      FROM "User"
      WHERE "id" = $1
      FOR UPDATE
    `,
    [userId],
  );

  if (result.rows.length === 0) {
    throw new AppError("User not found", 404);
  }
}

// ==========================================
// RETRIEVE CART
// ==========================================

async function getOrderCart(
  client: PoolClient,
  userId: number,
): Promise<OrderCart> {
  const result = await client.query<OrderCart>(
    `
      SELECT
        "id",
        "userId",
        "restaurantId",
        "version"
      FROM "Cart"
      WHERE "userId" = $1
      FOR UPDATE
    `,
    [userId],
  );

  const cart = result.rows[0];

  if (!cart || !cart.restaurantId) {
    throw new AppError("Cart is empty", 400);
  }

  return cart;
}

// ==========================================
// RETRIEVE USER PROFILE
// ==========================================

async function getOrderProfile(
  client: PoolClient,
  userId: number,
): Promise<OrderProfile> {
  const result = await client.query<OrderProfile>(
    `
      SELECT
        "diet",
        "allergens",
        "defaultBudget",
        "city"
      FROM "UserProfile"
      WHERE "userId" = $1
      FOR SHARE
    `,
    [userId],
  );

  const profile = result.rows[0];

  if (!profile) {
    throw new AppError("User profile not found", 404);
  }

  return profile;
}

// ==========================================
// RETRIEVE DELIVERY ADDRESS
// ==========================================

async function getOrderAddress(
  client: PoolClient,
  userId: number,
  addressId?: number,
): Promise<OrderSnapshotAddress> {
  const result =
    addressId !== undefined
      ? await client.query<OrderSnapshotAddress>(
          `
            SELECT
              "id",
              "label",
              "addressLine",
              "city",
              "pincode",
              "lat",
              "lng"
            FROM "Address"
            WHERE "userId" = $1
              AND "id" = $2
            FOR SHARE
          `,
          [userId, addressId],
        )
      : await client.query<OrderSnapshotAddress>(
          `
            SELECT
              "id",
              "label",
              "addressLine",
              "city",
              "pincode",
              "lat",
              "lng"
            FROM "Address"
            WHERE "userId" = $1
              AND "isDefault" = true
            ORDER BY "id" ASC
            LIMIT 1
            FOR SHARE
          `,
          [userId],
        );

  const address = result.rows[0];

  if (!address) {
    throw new AppError(
      addressId !== undefined
        ? "Delivery address not found"
        : "Please add a default delivery address",
      addressId !== undefined ? 404 : 400,
    );
  }

  return address;
}

// ==========================================
// RETRIEVE RESTAURANT
// ==========================================

async function getOrderRestaurant(
  client: PoolClient,
  restaurantId: string,
): Promise<OrderRestaurant> {
  const result = await client.query<OrderRestaurant>(
    `
        SELECT
          "id",
          "name",
          "city",
          "lat",
          "lng",
          "is_open",
          "open_hours"
        FROM "Restaurant"
        WHERE "id" = $1
        FOR SHARE
      `,
    [restaurantId],
  );

  const restaurant = result.rows[0];

  if (!restaurant) {
    throw new AppError("Restaurant not found", 404);
  }

  return restaurant;
}

// ==========================================
// RETRIEVE CART ITEMS
// ==========================================

async function getOrderCartItems(
  client: PoolClient,
  cartId: number,
): Promise<OrderCartItem[]> {
  const result = await client.query<OrderCartItem>(
    `
        SELECT
          d."id" AS "dishId",
          d."name" AS "dishName",
          d."restaurant_id",
          ci."quantity",
          d."price" AS "unitPrice",
          d."veg_type",
          d."jain_friendly",
          d."allergens",
          d."prep_minutes"
        FROM "CartItem" ci
        INNER JOIN "Dish" d
          ON ci."dishId" = d."id"
        WHERE ci."cartId" = $1
        ORDER BY d."id" ASC
        FOR SHARE OF ci, d
      `,
    [cartId],
  );

  if (result.rows.length === 0) {
    throw new AppError("Cart is empty", 400);
  }

  return result.rows;
}

// ==========================================
// FOOD SAFETY AND RESTAURANT VALIDATION
// ==========================================

function validateOrderItems(
  profile: OrderProfile,
  restaurant: OrderRestaurant,
  items: OrderCartItem[],
) {
  const availability = checkRestaurantAvailability(
    restaurant,
    RESTAURANT_AVAILABILITY_MODE,
  );

  if (!availability.isAvailable) {
    throw new AppError("Restaurant is currently unavailable", 409);
  }

  for (const item of items) {
    if (item.restaurant_id !== restaurant.id) {
      throw new AppError("Cart contains dishes from multiple restaurants", 409);
    }

    if (
      !Number.isInteger(item.quantity) ||
      item.quantity < 1 ||
      item.quantity > 20
    ) {
      throw new AppError(`Invalid quantity for ${item.dishName}`, 400);
    }

    if (!Number.isSafeInteger(item.unitPrice) || item.unitPrice < 0) {
      throw new AppError("Invalid dish price", 409);
    }

    const safety = checkFoodSafety(profile, item);

    if (!safety.safe) {
      throw new AppError(`${item.dishName}: ${safety.reasons.join(". ")}`, 400);
    }
  }
}

// ==========================================
// ORDER PRICING
// ==========================================

function calculateOrderPricing(items: OrderCartItem[]) {
  return calculatePricing(
    items.map((item) => ({
      unitPrice: item.unitPrice,
      quantity: item.quantity,
    })),
  );
}

// ==========================================
// BUILD SECURE ORDER SNAPSHOT
// ==========================================

async function buildOrderSnapshot(
  client: PoolClient,
  userId: number,
  addressId?: number,
) {
  const cart = await getOrderCart(client, userId);

  const profile = await getOrderProfile(client, userId);

  const address = await getOrderAddress(client, userId, addressId);

  const restaurant = await getOrderRestaurant(client, cart.restaurantId!);

  const items = await getOrderCartItems(client, cart.id);

  // Prevent cross-city delivery.
  if (address.city !== restaurant.city) {
    throw new AppError(
      "Delivery address must be in the restaurant's city",
      400,
    );
  }

  // Revalidate food safety and availability.
  validateOrderItems(profile, restaurant, items);

  const pricing = calculateOrderPricing(items);

  // Calculate geographical delivery distance.
  const distanceKm = calculateDistance(
    restaurant.lat,
    restaurant.lng,
    address.lat,
    address.lng,
  );

  // Assume dishes are prepared in parallel.
  const preparationMinutes = Math.max(
    ...items.map((item) => item.prep_minutes),
  );

  const deliveryETA = calculateDeliveryETA(distanceKm, preparationMinutes);

  // Create exact order snapshot.
  const snapshot: OrderSnapshot = {
    userId,

    cartId: cart.id,

    cartVersion: cart.version,

    restaurantId: restaurant.id,

    address,

    items: items.map((item) => ({
      dishId: item.dishId,
      dishName: item.dishName,
      quantity: item.quantity,
      unitPrice: item.unitPrice,
    })),

    subtotal: pricing.subtotal,

    deliveryFee: pricing.deliveryFee,

    totalAmount: pricing.totalAmount,
  };

  return {
    cart,
    profile,
    restaurant,
    address,
    items,
    pricing,
    deliveryETA,
    snapshot,
    cartHash: generateOrderHash(snapshot),
  };
}

// ==========================================
// GENERATE ORDER PREVIEW
// ==========================================

export async function previewOrder(userId: number, input: PreviewOrderInput) {
  return withTransaction(async (client) => {
    await lockUser(client, userId);

    const order = await buildOrderSnapshot(client, userId, input.addressId);

    const confirmationId = generateConfirmationId();

    const expiresAt = generateConfirmationExpiry();

    const extraApprovalRequired = requiresExtraApproval(
      order.pricing.totalAmount,
    );

    // Invalidate previous unused previews.
    await client.query(
      `
        UPDATE "OrderConfirmation"
        SET "expiresAt" = NOW()
        WHERE "userId" = $1
          AND "cartId" = $2
          AND "isUsed" = false
          AND "expiresAt" > NOW()
      `,
      [userId, order.cart.id],
    );

    // Store the new confirmation.
    await client.query(
      `
        INSERT INTO "OrderConfirmation" (
          "id",
          "userId",
          "cartId",
          "addressId",
          "cartVersion",
          "cartHash",
          "totalAmount",
          "requiresExtraApproval",
          "isUsed",
          "expiresAt",
          "createdAt"
        )
        VALUES (
          $1, $2, $3, $4, $5,
          $6, $7, $8, false, $9, NOW()
        )
      `,
      [
        confirmationId,
        userId,
        order.cart.id,
        order.address.id,
        order.cart.version,
        order.cartHash,
        order.pricing.totalAmount,
        extraApprovalRequired,
        expiresAt,
      ],
    );

    return {
      confirmationId,

      status: "AWAITING_CONFIRMATION",

      restaurant: {
        id: order.restaurant.id,
        name: order.restaurant.name,
        city: order.restaurant.city,
      },

      deliveryAddress: order.address,

      items: order.items.map((item) => ({
        dishId: item.dishId,
        name: item.dishName,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        totalPrice: item.unitPrice * item.quantity,
        veg_type: item.veg_type,
        allergens: item.allergens,
      })),

      itemCount: order.items.length,

      totalQuantity: order.items.reduce(
        (total, item) => total + item.quantity,
        0,
      ),

      pricing: order.pricing,

      deliveryETA: order.deliveryETA,

      budget: {
        defaultBudget: order.profile.defaultBudget,

        withinBudget: order.pricing.totalAmount <= order.profile.defaultBudget,

        remainingBudget:
          order.profile.defaultBudget - order.pricing.totalAmount,
      },

      safety: {
        dietCompatible: true,
        allergenSafe: true,
        restaurantAvailable: true,
        addressCompatible: true,
      },

      confirmation: {
        required: true,
        confirmed: false,

        requiresExtraApproval: extraApprovalRequired,

        extraConfirmed: false,

        expiresAt,
      },

      cartVersion: order.cart.version,

      message: extraApprovalRequired
        ? "Please review your order. Additional confirmation is required because the total exceeds Rs. 2,000."
        : "Please review and confirm your order before placement.",
    };
  });
}

// ==========================================
// RETRIEVE SECURE CONFIRMATION
// ==========================================

async function getOrderConfirmation(
  client: PoolClient,
  userId: number,
  confirmationId: string,
): Promise<OrderConfirmation> {
  const result = await client.query<OrderConfirmation>(
    `
        SELECT *
        FROM "OrderConfirmation"
        WHERE "id" = $1
          AND "userId" = $2
        FOR UPDATE
      `,
    [confirmationId, userId],
  );

  const confirmation = result.rows[0];

  if (!confirmation) {
    throw new AppError("Order confirmation not found", 404);
  }

  // Only personal order confirmations
  // are accepted by this service.
  if (confirmation.cartId === null || confirmation.groupSessionId !== null) {
    throw new AppError("Invalid personal order confirmation", 409);
  }

  // Prevent replay attacks.
  if (confirmation.isUsed) {
    throw new AppError("This confirmation has already been used", 409);
  }

  // Reject expired confirmations.
  if (isConfirmationExpired(confirmation.expiresAt)) {
    throw new AppError(
      "Order confirmation has expired. Generate a new preview.",
      409,
    );
  }

  return confirmation;
}

// ==========================================
// VERIFY CONFIRMATION SNAPSHOT
// ==========================================

async function validateConfirmationSnapshot(
  client: PoolClient,
  userId: number,
  confirmation: OrderConfirmation,
) {
  const order = await buildOrderSnapshot(
    client,
    userId,
    confirmation.addressId,
  );

  // Verify cart ownership and version.
  if (
    order.cart.id !== confirmation.cartId ||
    order.cart.version !== confirmation.cartVersion
  ) {
    throw new AppError("Cart has changed. Generate a new order preview.", 409);
  }

  // Verify order integrity.
  if (!verifyOrderHash(confirmation.cartHash, order.cartHash)) {
    throw new AppError(
      "Order details have changed. Generate a new preview.",
      409,
    );
  }

  // Verify the approved price.
  if (order.pricing.totalAmount !== confirmation.totalAmount) {
    throw new AppError("Order price has changed. Generate a new preview.", 409);
  }

  // Verify high-value approval requirements.
  if (
    requiresExtraApproval(order.pricing.totalAmount) !==
    confirmation.requiresExtraApproval
  ) {
    throw new AppError("Order approval requirements have changed", 409);
  }

  // Recheck expiry after acquiring locks.
  if (isConfirmationExpired(confirmation.expiresAt)) {
    throw new AppError("Order confirmation has expired", 409);
  }

  return order;
}

// ==========================================
// STANDARD USER CONFIRMATION
// ==========================================

// SECURITY:
// Only a trusted user-approval endpoint should
// call this service. Do not expose it as an AI tool.

export async function confirmOrder(userId: number, input: ConfirmOrderInput) {
  if (input.approved !== true) {
    throw new AppError("Explicit approval is required", 400);
  }

  return withTransaction(async (client) => {
    await lockUser(client, userId);

    const confirmation = await getOrderConfirmation(
      client,
      userId,
      input.confirmationId,
    );

    await validateConfirmationSnapshot(client, userId, confirmation);

    const result = await client.query(
      `
        UPDATE "OrderConfirmation"
        SET "confirmedAt" =
          COALESCE(
            "confirmedAt",
            clock_timestamp()
          )
        WHERE "id" = $1
          AND "isUsed" = false
          AND "expiresAt" > clock_timestamp()
        RETURNING "confirmedAt"
      `,
      [confirmation.id],
    );

    if (result.rowCount !== 1) {
      throw new AppError("Order confirmation is no longer valid", 409);
    }

    const extraApprovalPending =
      confirmation.requiresExtraApproval &&
      confirmation.extraConfirmedAt === null;

    return {
      confirmationId: confirmation.id,

      status: extraApprovalPending
        ? "AWAITING_EXTRA_CONFIRMATION"
        : "READY_TO_PLACE",

      confirmed: true,

      confirmedAt: result.rows[0].confirmedAt,

      requiresExtraApproval: confirmation.requiresExtraApproval,

      extraConfirmed: confirmation.extraConfirmedAt !== null,

      totalAmount: confirmation.totalAmount,

      expiresAt: confirmation.expiresAt,

      message: extraApprovalPending
        ? "Additional approval is required because the order exceeds Rs. 2,000."
        : "Order confirmed and ready for placement.",
    };
  });
}

// ==========================================
// ADDITIONAL HIGH-VALUE CONFIRMATION
// ==========================================

// SECURITY:
// Additional approval must also come from
// a trusted user interaction.

export async function confirmExtraOrder(
  userId: number,
  input: ConfirmExtraOrderInput,
) {
  if (input.approved !== true) {
    throw new AppError("Explicit additional approval is required", 400);
  }

  return withTransaction(async (client) => {
    await lockUser(client, userId);

    const confirmation = await getOrderConfirmation(
      client,
      userId,
      input.confirmationId,
    );

    // Standard confirmation must happen first.
    if (!confirmation.confirmedAt) {
      throw new AppError("Complete standard confirmation first", 409);
    }

    if (!confirmation.requiresExtraApproval) {
      throw new AppError("Additional approval is not required", 400);
    }

    await validateConfirmationSnapshot(client, userId, confirmation);

    const result = await client.query(
      `
        UPDATE "OrderConfirmation"
        SET "extraConfirmedAt" =
          COALESCE(
            "extraConfirmedAt",
            clock_timestamp()
          )
        WHERE "id" = $1
          AND "isUsed" = false
          AND "expiresAt" > clock_timestamp()
        RETURNING "extraConfirmedAt"
      `,
      [confirmation.id],
    );

    if (result.rowCount !== 1) {
      throw new AppError("Order confirmation is no longer valid", 409);
    }

    return {
      confirmationId: confirmation.id,

      status: "READY_TO_PLACE",

      confirmed: true,

      requiresExtraApproval: true,

      extraConfirmed: true,

      extraConfirmedAt: result.rows[0].extraConfirmedAt,

      totalAmount: confirmation.totalAmount,

      expiresAt: confirmation.expiresAt,

      message: "Additional approval recorded successfully.",
    };
  });
}

// ==========================================
// SECURE ORDER PLACEMENT
// ==========================================

export async function placeOrder(userId: number, input: PlaceOrderInput) {
  return withTransaction(async (client) => {
    await lockUser(client, userId);

    const confirmation = await getOrderConfirmation(
      client,
      userId,
      input.confirmationId,
    );

    // Standard approval is mandatory.
    if (!confirmation.confirmedAt) {
      throw new AppError(
        "User confirmation is required before placing the order",
        409,
      );
    }

    // Additional approval above Rs. 2,000.
    if (confirmation.requiresExtraApproval && !confirmation.extraConfirmedAt) {
      throw new AppError(
        "Additional confirmation is required for orders above Rs. 2,000",
        409,
      );
    }

    // Final validation of prices, address,
    // food safety and cart integrity.
    const order = await validateConfirmationSnapshot(
      client,
      userId,
      confirmation,
    );

    // Atomically consume the confirmation.
    const consumed = await client.query(
      `
        UPDATE "OrderConfirmation"
        SET "isUsed" = true
        WHERE "id" = $1
          AND "userId" = $2
          AND "isUsed" = false
          AND "confirmedAt" IS NOT NULL
          AND "expiresAt" > clock_timestamp()
          AND (
            "requiresExtraApproval" = false
            OR "extraConfirmedAt" IS NOT NULL
          )
        RETURNING "id"
      `,
      [confirmation.id, userId],
    );

    if (consumed.rowCount !== 1) {
      throw new AppError("Confirmation is no longer valid", 409);
    }

    // Preserve the delivery address.
    const deliveryAddress = [
      order.address.addressLine,
      order.address.city,
      order.address.pincode,
    ].join(", ");

    // Create the order.
    const orderResult = await client.query(
      `
        INSERT INTO "Order" (
          "userId",
          "restaurantId",
          "addressId",
          "confirmationId",
          "deliveryAddress",
          "deliveryLat",
          "deliveryLng",
          "subtotal",
          "deliveryFee",
          "totalAmount",
          "status",
          "estimatedMinutes",
          "createdAt",
          "updatedAt"
        )
        VALUES (
          $1, $2, $3, $4, $5,
          $6, $7, $8, $9, $10,
          'PLACED', $11, NOW(), NOW()
        )
        RETURNING *
      `,
      [
        userId,
        order.restaurant.id,
        order.address.id,
        confirmation.id,
        deliveryAddress,
        order.address.lat,
        order.address.lng,
        order.pricing.subtotal,
        order.pricing.deliveryFee,
        order.pricing.totalAmount,
        order.deliveryETA.estimatedMinutes,
      ],
    );

    const placedOrder = orderResult.rows[0];

    // Save permanent order item snapshots.
    const orderItems = [];

    for (const item of order.items) {
      const result = await client.query(
        `
          INSERT INTO "OrderItem" (
            "orderId",
            "dishId",
            "dishName",
            "quantity",
            "unitPrice",
            "totalPrice"
          )
          VALUES (
            $1, $2, $3, $4, $5, $6
          )
          RETURNING *
        `,
        [
          placedOrder.id,
          item.dishId,
          item.dishName,
          item.quantity,
          item.unitPrice,
          item.unitPrice * item.quantity,
        ],
      );

      orderItems.push(result.rows[0]);
    }

    // Record initial order status.
    const historyResult = await client.query(
      `
        INSERT INTO "OrderStatusHistory" (
          "orderId",
          "status",
          "message",
          "createdAt"
        )
        VALUES (
          $1,
          'PLACED',
          'Order placed successfully',
          NOW()
        )
        RETURNING *
      `,
      [placedOrder.id],
    );

    // Remove purchased cart items.
    await client.query(
      `
        DELETE FROM "CartItem"
        WHERE "cartId" = $1
      `,
      [order.cart.id],
    );

    // Reset cart and increment its version.
    await client.query(
      `
        UPDATE "Cart"
        SET
          "restaurantId" = NULL,
          "version" = "version" + 1,
          "updatedAt" = NOW()
        WHERE "id" = $1
      `,
      [order.cart.id],
    );

    // Invalidate all remaining unused confirmations.
    await client.query(
      `
        UPDATE "OrderConfirmation"
        SET "expiresAt" = NOW()
        WHERE "cartId" = $1
          AND "isUsed" = false
          AND "expiresAt" > NOW()
      `,
      [order.cart.id],
    );

    // Return successful order response.
    return {
      orderId: placedOrder.id,

      status: placedOrder.status,

      restaurant: {
        id: order.restaurant.id,
        name: order.restaurant.name,
        city: order.restaurant.city,
      },

      deliveryAddress,

      items: orderItems,

      pricing: order.pricing,

      deliveryETA: order.deliveryETA,

      estimatedDeliveryAt: new Date(
        new Date(placedOrder.createdAt).getTime() +
          order.deliveryETA.estimatedMinutes * 60 * 1000,
      ),

      confirmation: {
        confirmationId: confirmation.id,
        used: true,
      },

      statusHistory: [historyResult.rows[0]],

      cartCleared: true,

      createdAt: placedOrder.createdAt,

      message: "Order placed successfully",
    };
  });
}


// ==========================================
// RETRIEVE EXISTING ORDER PREVIEW
// ==========================================

export async function getExistingOrderPreview(
    userId: number,
    confirmationId: string
) {

    return withTransaction(async (client) => {

        await lockUser(client, userId);

        const confirmation =
            await getOrderConfirmation(
                client,
                userId,
                confirmationId
            );

        const order =
            await validateConfirmationSnapshot(
                client,
                userId,
                confirmation
            );

        const confirmed =
            confirmation.confirmedAt !== null;

        const extraConfirmed =
            confirmation.extraConfirmedAt !== null;

        const readyToPlace =
            confirmed &&
            (
                !confirmation.requiresExtraApproval ||
                extraConfirmed
            );

        const status = readyToPlace
            ? "READY_TO_PLACE"
            : confirmed
                ? "AWAITING_EXTRA_CONFIRMATION"
                : "AWAITING_CONFIRMATION";

        return {

            confirmationId,

            status,

            restaurant: {
                id: order.restaurant.id,
                name: order.restaurant.name,
                city: order.restaurant.city,
            },

            deliveryAddress: order.address,

            items: order.items.map((item) => ({

                dishId: item.dishId,

                name: item.dishName,

                quantity: item.quantity,

                unitPrice: item.unitPrice,

                totalPrice:
                    item.unitPrice * item.quantity,

                veg_type: item.veg_type,

                allergens: item.allergens,
            })),

            itemCount: order.items.length,

            totalQuantity: order.items.reduce(
                (total, item) =>
                    total + item.quantity,
                0
            ),

            pricing: order.pricing,

            deliveryETA: order.deliveryETA,

            budget: {

                defaultBudget:
                    order.profile.defaultBudget,

                withinBudget:
                    order.pricing.totalAmount <=
                    order.profile.defaultBudget,

                remainingBudget:
                    order.profile.defaultBudget -
                    order.pricing.totalAmount,
            },

            safety: {

                dietCompatible: true,

                allergenSafe: true,

                restaurantAvailable: true,

                addressCompatible: true,
            },

            confirmation: {

                required: true,

                confirmed,

                requiresExtraApproval:
                    confirmation.requiresExtraApproval,

                extraConfirmed,

                expiresAt:
                    confirmation.expiresAt,

                readyToPlace,
            },

            cartVersion: order.cart.version,

            message: readyToPlace
                ? "Order is approved and ready for placement."
                : "Please review and complete the required approvals.",
        };
    });
}