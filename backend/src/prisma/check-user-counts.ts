import { pool } from "../config/database.js";

async function checkUserCounts(): Promise<void> {
  try {
    const result = await pool.query(`
      SELECT
        (SELECT COUNT(*) FROM "User") AS users,
        (SELECT COUNT(*) FROM "UserProfile") AS profiles
    `);

    console.log(JSON.stringify(result.rows[0]));
  } catch (error) {
    console.error("Database count check failed:", error);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}

checkUserCounts();
