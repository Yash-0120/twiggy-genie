import type { PoolClient } from "pg";

import { pool } from "../config/database.js";
import { AppError } from "../utils/app-error.js";
import { checkFoodSafety } from "../utils/food-safety.js";
import type { Diet } from "../utils/food-safety.js";
import { checkRestaurantAvailability } from "../utils/availability.js";
import { RESTAURANT_AVAILABILITY_MODE } from "../config/availability.js";
import { calculatePricing } from "../utils/pricing.js";

import type {
  AddToCartInput,
  UpdateCartItemInput,
} from "../validators/cart.validator.js";

// Cart configuration.
const MAX_DISH_QUANTITY = 20;

// Database types.
interface Cart {
  id: number;
  userId: number;
  restaurantId: string | null;
  version: number;
  createdAt: Date;
  updatedAt: Date;
}

interface CartDish {
  id: string;
  restaurant_id: string;
  name: string;
  price: number;
  veg_type: string;
  jain_friendly: boolean;
  allergens: string[];
  spice_level: number;
  prep_minutes: number;
  restaurant_name: string;
  is_open: boolean;
  open_hours: string;
  city: string;
}

interface CartItem extends CartDish {
  cartItemId: number;
  quantity: number;
}

interface UserProfile {
  diet: Diet;
  allergens: string[];
  defaultBudget: number;
  city: string;
}

// Execute a database transaction.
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

// Lock the user to serialize cart modifications.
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

// Retrieve the user's dietary profile.
async function getUserProfile(
  client: PoolClient,
  userId: number,
): Promise<UserProfile> {
  const result = await client.query<UserProfile>(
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

// Retrieve or create a personal cart.
async function getOrCreateCart(
  client: PoolClient,
  userId: number,
): Promise<Cart> {
  await client.query(
    `
      INSERT INTO "Cart" (
        "userId",
        "version",
        "createdAt",
        "updatedAt"
      )
      VALUES ($1, 1, NOW(), NOW())
      ON CONFLICT ("userId") DO NOTHING
    `,
    [userId],
  );

  const result = await client.query<Cart>(
    `
      SELECT *
      FROM "Cart"
      WHERE "userId" = $1
      FOR UPDATE
    `,
    [userId],
  );

  const cart = result.rows[0];

  if (!cart) {
    throw new AppError("Unable to retrieve cart", 500);
  }

  return cart;
}

// Retrieve a dish and its restaurant.
async function getCartDish(
  client: PoolClient,
  dishId: string,
): Promise<CartDish> {
  const result = await client.query<CartDish>(
    `
      SELECT
        d."id",
        d."restaurant_id",
        d."name",
        d."price",
        d."veg_type",
        d."jain_friendly",
        d."allergens",
        d."spice_level",
        d."prep_minutes",
        r."name" AS "restaurant_name",
        r."is_open",
        r."open_hours",
        r."city"
      FROM "Dish" d
      INNER JOIN "Restaurant" r
        ON d."restaurant_id" = r."id"
      WHERE d."id" = $1
    `,
    [dishId],
  );

  const dish = result.rows[0];

  if (!dish) {
    throw new AppError("Dish not found", 404);
  }

  return dish;
}

// Enforce food safety and restaurant availability.
function validateDishSafety(profile: UserProfile, dish: CartDish) {
  const availability = checkRestaurantAvailability(
    dish,
    RESTAURANT_AVAILABILITY_MODE,
  );

  if (!availability.isAvailable) {
    throw new AppError("Restaurant is currently unavailable", 409);
  }

  const safety = checkFoodSafety(profile, dish);

  if (!safety.safe) {
    throw new AppError(safety.reasons.join(". "), 400);
  }
}

// Calculate cart pricing.
function calculateCartPricing(items: CartItem[]) {
  return calculatePricing(
    items.map((item) => ({
      unitPrice: item.price,
      quantity: item.quantity,
    })),
  );
}

// Expire unused order confirmations.
async function invalidateConfirmations(client: PoolClient, cartId: number) {
  await client.query(
    `
      UPDATE "OrderConfirmation"
      SET "expiresAt" = NOW()
      WHERE "cartId" = $1
        AND "isUsed" = false
        AND "expiresAt" > NOW()
    `,
    [cartId],
  );
}

// Increment cart version after a modification.
async function updateCartVersion(
  client: PoolClient,
  cartId: number,
  restaurantId: string | null,
) {
  await client.query(
    `
      UPDATE "Cart"
      SET
        "restaurantId" = $2,
        "version" = "version" + 1,
        "updatedAt" = NOW()
      WHERE "id" = $1
    `,
    [cartId, restaurantId],
  );

  await invalidateConfirmations(client, cartId);
}

// Retrieve all cart items.
async function getCartItems(
  client: PoolClient,
  cartId: number,
): Promise<CartItem[]> {
  const result = await client.query<CartItem>(
    `
      SELECT
        ci."id" AS "cartItemId",
        ci."quantity",
        d."id",
        d."restaurant_id",
        d."name",
        d."price",
        d."veg_type",
        d."jain_friendly",
        d."allergens",
        d."spice_level",
        d."prep_minutes",
        r."name" AS "restaurant_name",
        r."is_open",
        r."open_hours",
        r."city"
      FROM "CartItem" ci
      INNER JOIN "Dish" d
        ON ci."dishId" = d."id"
      INNER JOIN "Restaurant" r
        ON d."restaurant_id" = r."id"
      WHERE ci."cartId" = $1
      ORDER BY ci."id" ASC
    `,
    [cartId],
  );

  return result.rows;
}

// Build the complete cart response.
async function buildCartResponse(client: PoolClient, userId: number) {
  const cart = await getOrCreateCart(client, userId);

  const profile = await getUserProfile(client, userId);

  const items = await getCartItems(client, cart.id);

  const pricing = calculateCartPricing(items);

  const now = new Date();

  const formattedItems = items.map((item) => {
    const safety = checkFoodSafety(profile, item);

    const availability = checkRestaurantAvailability(
      item,
      RESTAURANT_AVAILABILITY_MODE,
      now,
    );

    return {
      cartItemId: item.cartItemId,
      dishId: item.id,
      name: item.name,
      restaurantId: item.restaurant_id,
      restaurantName: item.restaurant_name,
      quantity: item.quantity,
      unitPrice: item.price,
      totalPrice: item.price * item.quantity,
      veg_type: item.veg_type,
      jain_friendly: item.jain_friendly,
      allergens: item.allergens,
      spice_level: item.spice_level,
      prep_minutes: item.prep_minutes,
      safety,
      availability,
    };
  });

  const hasSafetyViolations = formattedItems.some((item) => !item.safety.safe);

  const hasUnavailableItems = formattedItems.some(
    (item) => !item.availability.isAvailable,
  );

  return {
    id: cart.id,
    userId: cart.userId,
    restaurantId: cart.restaurantId,
    restaurantName: items[0]?.restaurant_name ?? null,
    version: cart.version,
    items: formattedItems,

    itemCount: items.length,

    totalQuantity: items.reduce((total, item) => total + item.quantity, 0),

    pricing,

    budget: {
      defaultBudget: profile.defaultBudget,
      withinBudget: pricing.totalAmount <= profile.defaultBudget,
      remainingBudget: profile.defaultBudget - pricing.totalAmount,
    },

    safety: {
      hasSafetyViolations,
      hasUnavailableItems,
      canProceedToPreview:
        items.length > 0 && !hasSafetyViolations && !hasUnavailableItems,
    },

    createdAt: cart.createdAt,
    updatedAt: cart.updatedAt,
  };
}

// View the user's cart.
export async function getCart(userId: number) {
  return withTransaction(async (client) => {
    await lockUser(client, userId);

    return buildCartResponse(client, userId);
  });
}

// Add a dish to the cart.
export async function addToCart(userId: number, input: AddToCartInput) {
  return withTransaction(async (client) => {
    await lockUser(client, userId);

    const cart = await getOrCreateCart(client, userId);

    const profile = await getUserProfile(client, userId);

    const dish = await getCartDish(client, input.dishId);

    validateDishSafety(profile, dish);

    // Prevent mixing different restaurants.
    if (
      cart.restaurantId !== null &&
      cart.restaurantId !== dish.restaurant_id
    ) {
      throw new AppError(
        "Cart already contains dishes from another restaurant. Clear the cart before switching restaurants.",
        409,
      );
    }

    const existing = await client.query<{
      quantity: number;
    }>(
      `
        SELECT "quantity"
        FROM "CartItem"
        WHERE "cartId" = $1
          AND "dishId" = $2
      `,
      [cart.id, input.dishId],
    );

    const currentQuantity = existing.rows[0]?.quantity ?? 0;

    const newQuantity = currentQuantity + input.quantity;

    if (newQuantity > MAX_DISH_QUANTITY) {
      throw new AppError("Total quantity cannot exceed 20 per dish", 400);
    }

    await client.query(
      `
        INSERT INTO "CartItem" (
          "cartId",
          "dishId",
          "quantity"
        )
        VALUES ($1, $2, $3)
        ON CONFLICT ("cartId", "dishId")
        DO UPDATE SET
          "quantity" = EXCLUDED."quantity"
      `,
      [cart.id, input.dishId, newQuantity],
    );

    await updateCartVersion(client, cart.id, dish.restaurant_id);

    return buildCartResponse(client, userId);
  });
}

// Update an existing dish quantity.
export async function updateCartItem(
  userId: number,
  dishId: string,
  input: UpdateCartItemInput,
) {
  return withTransaction(async (client) => {
    await lockUser(client, userId);

    const cart = await getOrCreateCart(client, userId);

    const existing = await client.query<{
      quantity: number;
    }>(
      `
        SELECT "quantity"
        FROM "CartItem"
        WHERE "cartId" = $1
          AND "dishId" = $2
      `,
      [cart.id, dishId],
    );

    const item = existing.rows[0];

    if (!item) {
      throw new AppError("Dish not found in cart", 404);
    }

    // Increasing quantity requires fresh safety checks.
    // Decreasing quantity remains possible for unsafe items.
    if (input.quantity > item.quantity) {
      const profile = await getUserProfile(client, userId);

      const dish = await getCartDish(client, dishId);

      validateDishSafety(profile, dish);
    }

    // Avoid unnecessary version changes.
    if (input.quantity === item.quantity) {
      return buildCartResponse(client, userId);
    }

    await client.query(
      `
        UPDATE "CartItem"
        SET "quantity" = $3
        WHERE "cartId" = $1
          AND "dishId" = $2
      `,
      [cart.id, dishId, input.quantity],
    );

    await updateCartVersion(client, cart.id, cart.restaurantId);

    return buildCartResponse(client, userId);
  });
}

// Remove a dish from the cart.
export async function removeCartItem(userId: number, dishId: string) {
  return withTransaction(async (client) => {
    await lockUser(client, userId);

    const cart = await getOrCreateCart(client, userId);

    const result = await client.query(
      `
        DELETE FROM "CartItem"
        WHERE "cartId" = $1
          AND "dishId" = $2
        RETURNING "id"
      `,
      [cart.id, dishId],
    );

    if (result.rows.length === 0) {
      throw new AppError("Dish not found in cart", 404);
    }

    const remainingItems = await getCartItems(client, cart.id);

    await updateCartVersion(
      client,
      cart.id,
      remainingItems.length > 0 ? cart.restaurantId : null,
    );

    return buildCartResponse(client, userId);
  });
}

// Clear the user's cart.
export async function clearCart(userId: number) {
  return withTransaction(async (client) => {
    await lockUser(client, userId);

    const cart = await getOrCreateCart(client, userId);

    const result = await client.query(
      `
        DELETE FROM "CartItem"
        WHERE "cartId" = $1
      `,
      [cart.id],
    );

    if ((result.rowCount ?? 0) > 0 || cart.restaurantId !== null) {
      await updateCartVersion(client, cart.id, null);
    }

    return buildCartResponse(client, userId);
  });
}
