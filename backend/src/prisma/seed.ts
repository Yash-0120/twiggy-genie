import "dotenv/config";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { z } from "zod";
import { Pool } from "pg";

const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) {
  throw new Error("DATABASE_URL is not configured");
}

const pool = new Pool({
  connectionString: databaseUrl,
});

// Dataset location
const datasetPath = resolve(process.cwd(), "../dataset/twiggy_genie_v1");

// Restaurant validation schema
const restaurantSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  city: z.string().min(1),
  cuisine: z.string().min(1),
  description: z.string(),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  rating: z.number().min(0).max(5),
  open_hours: z.string(),
  is_open: z.boolean(),
  price_band: z.number().int().min(1).max(4),
});

// Dish validation schema
const dishSchema = z.object({
  id: z.string().min(1),
  restaurant_id: z.string().min(1),
  name: z.string().min(1),
  veg_type: z.enum(["veg", "egg", "nonveg"]),
  jain_friendly: z.boolean(),
  spice_level: z.number().int().min(0).max(5),
  allergens: z.array(z.string()),
  price: z.number().int().positive(),
  prep_minutes: z.number().int().positive(),
  rating: z.number().min(0).max(5),
});

async function main() {
  console.log("================================");
  console.log("Twiggy Genie - Dataset Validation");
  console.log("================================");

  // Read JSON files
  const restaurantData = JSON.parse(
    readFileSync(resolve(datasetPath, "restaurants.json"), "utf-8"),
  );

  const dishData = JSON.parse(
    readFileSync(resolve(datasetPath, "dishes.json"), "utf-8"),
  );

  // Validate dataset
  const restaurants = z.array(restaurantSchema).parse(restaurantData);

  const dishes = z.array(dishSchema).parse(dishData);

  // Check expected record counts
  if (restaurants.length !== 120) {
    throw new Error("Expected 120 restaurants");
  }

  if (dishes.length !== 3000) {
    throw new Error("Expected 3000 dishes");
  }

  // Check duplicate restaurant IDs
  const restaurantIds = new Set(restaurants.map((restaurant) => restaurant.id));

  if (restaurantIds.size !== restaurants.length) {
    throw new Error("Duplicate restaurant IDs found");
  }

  // Check duplicate dish IDs
  const dishIds = new Set(dishes.map((dish) => dish.id));

  if (dishIds.size !== dishes.length) {
    throw new Error("Duplicate dish IDs found");
  }

  // Check restaurant references
  for (const dish of dishes) {
    if (!restaurantIds.has(dish.restaurant_id)) {
      throw new Error(`Invalid restaurant reference: ${dish.id}`);
    }
  }

  // Extract dataset statistics
  const cities = new Set(restaurants.map((restaurant) => restaurant.city));

  const allergens = new Set(dishes.flatMap((dish) => dish.allergens));

  console.log("Restaurants:", restaurants.length);
  console.log("Dishes:", dishes.length);
  console.log("Cities:", [...cities].join(", "));
  console.log("Allergens:", [...allergens].join(", "));

  console.log("Duplicate restaurant IDs: None");
  console.log("Duplicate dish IDs: None");
  console.log("Invalid restaurant references: None");

  console.log("================================");
  console.log("Dataset validation successful!");
  console.log("================================");
  console.log("\nStarting database seeding...");

  const client = await pool.connect();

  try {
    // Start transaction
    await client.query("BEGIN");

    // Insert restaurants
    for (const restaurant of restaurants) {
      await client.query(
        `
        INSERT INTO "Restaurant" (
          id,
          name,
          city,
          cuisine,
          description,
          lat,
          lng,
          rating,
          open_hours,
          is_open,
          price_band
        )
        VALUES (
          $1, $2, $3, $4, $5, $6,
          $7, $8, $9, $10, $11
        )
        ON CONFLICT (id) DO UPDATE SET
          name = EXCLUDED.name,
          city = EXCLUDED.city,
          cuisine = EXCLUDED.cuisine,
          description = EXCLUDED.description,
          lat = EXCLUDED.lat,
          lng = EXCLUDED.lng,
          rating = EXCLUDED.rating,
          open_hours = EXCLUDED.open_hours,
          is_open = EXCLUDED.is_open,
          price_band = EXCLUDED.price_band
        `,
        [
          restaurant.id,
          restaurant.name,
          restaurant.city,
          restaurant.cuisine,
          restaurant.description,
          restaurant.lat,
          restaurant.lng,
          restaurant.rating,
          restaurant.open_hours,
          restaurant.is_open,
          restaurant.price_band,
        ],
      );
    }

    console.log(`Restaurants processed: ${restaurants.length}`);

    // Insert dishes
    for (const dish of dishes) {
      await client.query(
        `
        INSERT INTO "Dish" (
          id,
          restaurant_id,
          name,
          veg_type,
          jain_friendly,
          spice_level,
          allergens,
          price,
          prep_minutes,
          rating
        )
        VALUES (
          $1, $2, $3, $4, $5,
          $6, $7, $8, $9, $10
        )
        ON CONFLICT (id) DO UPDATE SET
          restaurant_id = EXCLUDED.restaurant_id,
          name = EXCLUDED.name,
          veg_type = EXCLUDED.veg_type,
          jain_friendly = EXCLUDED.jain_friendly,
          spice_level = EXCLUDED.spice_level,
          allergens = EXCLUDED.allergens,
          price = EXCLUDED.price,
          prep_minutes = EXCLUDED.prep_minutes,
          rating = EXCLUDED.rating
        `,
        [
          dish.id,
          dish.restaurant_id,
          dish.name,
          dish.veg_type,
          dish.jain_friendly,
          dish.spice_level,
          dish.allergens,
          dish.price,
          dish.prep_minutes,
          dish.rating,
        ],
      );
    }

    console.log(`Dishes processed: ${dishes.length}`);

    // Verify database record counts
    const restaurantCount = await client.query(
      'SELECT COUNT(*) FROM "Restaurant"',
    );

    const dishCount = await client.query('SELECT COUNT(*) FROM "Dish"');

    if (
      Number(restaurantCount.rows[0].count) !== 120 ||
      Number(dishCount.rows[0].count) !== 3000
    ) {
      throw new Error("Database record count mismatch");
    }

    // Save all changes
    await client.query("COMMIT");

    console.log("================================");
    console.log("Database seeding successful!");
    console.log("Total restaurants:", restaurantCount.rows[0].count);
    console.log("Total dishes:", dishCount.rows[0].count);
    console.log("================================");
  } catch (error) {
    // Undo changes if anything fails
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

main()
  .catch((error) => {
    console.error("Seeding failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await pool.end();
  });
