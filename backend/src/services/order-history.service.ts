import { pool } from "../config/database.js";
import { AppError } from "../utils/app-error.js";

import type { OrderHistoryInput } from "../validators/order.validator.js";

// ==========================================
// GET USER ORDER HISTORY
// ==========================================

export async function getOrderHistory(
  userId: number,
  input: OrderHistoryInput,
) {
  const conditions: string[] = ['o."userId" = $1'];

  const values: (string | number)[] = [userId];

  // Optional order status filter.
  if (input.status) {
    values.push(input.status);

    conditions.push(`o."status" = $${values.length}`);
  }

  const whereClause = conditions.join(" AND ");

  // Count matching orders.
  const countResult = await pool.query(
    `
      SELECT COUNT(*)::int AS "total"
      FROM "Order" o
      WHERE ${whereClause}
    `,
    values,
  );

  const total = countResult.rows[0].total;

  const offset = (input.page - 1) * input.limit;

  const queryValues = [...values, input.limit, offset];

  // Retrieve paginated order history.
  const result = await pool.query(
    `
      SELECT
        o."id" AS "orderId",
        o."restaurantId",
        r."name" AS "restaurantName",
        r."city",
        o."status",
        o."subtotal",
        o."deliveryFee",
        o."totalAmount",
        o."estimatedMinutes",
        o."createdAt",
        o."updatedAt",
        o."deliveredAt",
        o."cancelledAt",
        o."groupSessionId",

        COALESCE(
          (
            SELECT SUM(oi."quantity")::int
            FROM "OrderItem" oi
            WHERE oi."orderId" = o."id"
          ),
          0
        ) AS "totalQuantity"

      FROM "Order" o

      INNER JOIN "Restaurant" r
        ON o."restaurantId" = r."id"

      WHERE ${whereClause}

      ORDER BY
        o."createdAt" DESC,
        o."id" DESC

      LIMIT $${values.length + 1}
      OFFSET $${values.length + 2}
    `,
    queryValues,
  );

  const orders = result.rows.map((order) => ({
    orderId: order.orderId,

    restaurant: {
      id: order.restaurantId,
      name: order.restaurantName,
      city: order.city,
    },

    status: order.status,

    totalQuantity: order.totalQuantity,

    pricing: {
      subtotal: order.subtotal,
      deliveryFee: order.deliveryFee,
      totalAmount: order.totalAmount,
      currency: "INR",
    },

    estimatedMinutes: order.estimatedMinutes,

    isGroupOrder: order.groupSessionId !== null,

    createdAt: order.createdAt,
    updatedAt: order.updatedAt,
    deliveredAt: order.deliveredAt,
    cancelledAt: order.cancelledAt,
  }));

  const totalPages = Math.ceil(total / input.limit);

  return {
    orders,

    pagination: {
      page: input.page,
      limit: input.limit,
      total,
      totalPages,

      hasNextPage: input.page < totalPages,

      hasPreviousPage: input.page > 1,
    },

    filters: {
      status: input.status ?? null,
    },
  };
}

// ==========================================
// GET SINGLE ORDER DETAILS
// ==========================================

export async function getOrderById(userId: number, orderId: number) {
  const client = await pool.connect();

  try {
    // Read a consistent order snapshot.
    await client.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");

    const orderResult = await client.query(
      `
        SELECT
          o."id" AS "orderId",
          o."restaurantId",
          r."name" AS "restaurantName",
          r."city",
          o."addressId",
          o."deliveryAddress",
          o."deliveryLat",
          o."deliveryLng",
          o."subtotal",
          o."deliveryFee",
          o."totalAmount",
          o."status",
          o."estimatedMinutes",
          o."createdAt",
          o."updatedAt",
          o."cancelledAt",
          o."deliveredAt",
          o."groupSessionId"

        FROM "Order" o

        INNER JOIN "Restaurant" r
          ON o."restaurantId" = r."id"

        WHERE o."id" = $1
          AND o."userId" = $2
      `,
      [orderId, userId],
    );

    const order = orderResult.rows[0];

    // Do not reveal another user's order.
    if (!order) {
      throw new AppError("Order not found", 404);
    }

    // Retrieve permanent order item snapshots.
    const itemsResult = await client.query(
      `
        SELECT
          "id" AS "orderItemId",
          "dishId",
          "dishName",
          "quantity",
          "unitPrice",
          "totalPrice"

        FROM "OrderItem"

        WHERE "orderId" = $1

        ORDER BY "id" ASC
      `,
      [orderId],
    );

    // Retrieve order lifecycle history.
    const historyResult = await client.query(
      `
        SELECT
          "status",
          "message",
          "createdAt"

        FROM "OrderStatusHistory"

        WHERE "orderId" = $1

        ORDER BY
          "createdAt" ASC,
          "id" ASC
      `,
      [orderId],
    );

    const estimatedDeliveryAt = new Date(
      new Date(order.createdAt).getTime() + order.estimatedMinutes * 60 * 1000,
    );

    const response = {
      orderId: order.orderId,

      status: order.status,

      restaurant: {
        id: order.restaurantId,
        name: order.restaurantName,
        city: order.city,
      },

      deliveryAddress: {
        id: order.addressId,
        addressLine: order.deliveryAddress,
        lat: order.deliveryLat,
        lng: order.deliveryLng,
      },

      items: itemsResult.rows,

      itemCount: itemsResult.rows.length,

      totalQuantity: itemsResult.rows.reduce(
        (total, item) => total + item.quantity,
        0,
      ),

      pricing: {
        subtotal: order.subtotal,
        deliveryFee: order.deliveryFee,
        totalAmount: order.totalAmount,
        currency: "INR",
      },

      estimatedMinutes: order.estimatedMinutes,

      estimatedDeliveryAt,

      statusHistory: historyResult.rows,

      isGroupOrder: order.groupSessionId !== null,

      createdAt: order.createdAt,
      updatedAt: order.updatedAt,
      cancelledAt: order.cancelledAt,
      deliveredAt: order.deliveredAt,
    };

    await client.query("COMMIT");

    return response;
  } catch (error) {
    await client.query("ROLLBACK");

    throw error;
  } finally {
    client.release();
  }
}
