import { readFileSync } from "fs";
import { fileURLToPath } from "url";
import { dirname, join } from "path";
import pool, { ensureSchema, query } from "./db.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const ITEM_CONFIG = {
  drink: {
    table: "drinks",
    idColumn: "dr_id",
    nameColumn: "dr_name",
    amountColumn: "dr_available_amount"
  },
  dish: {
    table: "dishes",
    idColumn: "di_id",
    nameColumn: "di_name",
    amountColumn: "di_available_amount"
  }
};

function resolveItemConfig(type) {
  const normalizedType = typeof type === "string" ? type.toLowerCase() : "";

  if (normalizedType === "drink") {
    return ITEM_CONFIG.drink;
  }

  if (normalizedType) {
    return ITEM_CONFIG.dish;
  }

  return undefined;
}

function mapMenuItems(rows, itemType) {
  return rows.map((row) => ({
    item: row.item,
    type: itemType === "drink" ? "drink" : row.type,
    ...(itemType === "drink" ? { alcohol: !!row.dr_alcohol } : {}),
    ...(itemType === "dish" ? { ingredients: row.ingredients?.length ? row.ingredients : undefined } : {}),
    price: Number(itemType === "drink" ? row.dr_price : row.di_price),
    allergens: row.allergens?.length ? row.allergens : undefined,
    available_amount: itemType === "drink" ? row.dr_available_amount : row.di_available_amount
  }));
}

async function fetchAllergenMap() {
  const allergenResult = await query("SELECT al_code, al_description FROM allergens");
  return Object.fromEntries(
    allergenResult.rows.map((row) => [row.al_code, row.al_description])
  );
}

async function fetchDrinks() {
  const drinksSql = `
    SELECT d.dr_id, d.dr_name AS item, d.dr_price, d.dr_alcohol, d.dr_available_amount,
           ARRAY_REMOVE(ARRAY_AGG(DISTINCT a.al_code), NULL) AS allergens
    FROM drinks d
    LEFT JOIN drink_allergens da ON d.dr_id = da.dral_dr_id
    LEFT JOIN allergens a ON da.dral_al_id = a.al_id
    GROUP BY d.dr_id, d.dr_name, d.dr_price, d.dr_alcohol, d.dr_available_amount
    ORDER BY d.dr_name
  `;

  const result = await query(drinksSql);
  return mapMenuItems(result.rows, "drink");
}

async function fetchDishes() {
  const dishesSql = `
    SELECT d.di_id, d.di_name AS item, dt.dt_name AS type,
           ARRAY_REMOVE(ARRAY_AGG(DISTINCT i.in_name), NULL) AS ingredients,
           d.di_price, d.di_available_amount,
           ARRAY_REMOVE(ARRAY_AGG(DISTINCT a.al_code), NULL) AS allergens
    FROM dishes d
    LEFT JOIN dish_types dt ON d.di_type_id = dt.dt_id
    LEFT JOIN dish_ingredients di ON d.di_id = di.din_di_id
    LEFT JOIN ingredients i ON di.din_in_id = i.in_id
    LEFT JOIN dish_allergens da ON d.di_id = da.dial_di_id
    LEFT JOIN allergens a ON da.dial_al_id = a.al_id
    GROUP BY d.di_id, d.di_name, dt.dt_name, d.di_price, d.di_available_amount
    ORDER BY dt.dt_name, d.di_name
  `;

  const result = await query(dishesSql);
  return mapMenuItems(result.rows, "dish");
}

function validateUpdateAmountInput(type, amount) {
  if (amount < 0) {
    throw new Error("Amount cannot be negative");
  }

  if (!resolveItemConfig(type)) {
    throw new Error("Type must be either 'drink' or a dish category");
  }
}

async function updateItemAmount(type, name, amount) {
  const itemConfig = resolveItemConfig(type);
  const { table, idColumn, nameColumn, amountColumn } = itemConfig;
  const sql = `UPDATE ${table} SET ${amountColumn} = $1 WHERE LOWER(${nameColumn}) = LOWER($2) RETURNING ${idColumn} AS id, ${nameColumn} AS name, ${amountColumn} AS available_amount`;
  const result = await pool.query(sql, [amount, name]);

  if (result.rowCount === 0) {
    throw new Error(`${type} with name '${name}' not found`);
  }

  return result.rows[0];
}

function validateQuantity(quantity) {
  if (!Number.isFinite(quantity) || quantity <= 0) {
    throw new Error("Quantity must be a positive number");
  }
}

async function reserveItemStock(type, name, quantity) {
  const itemConfig = resolveItemConfig(type);
  if (!itemConfig) {
    throw new Error("Type must be either 'drink' or a dish category");
  }

  validateQuantity(quantity);

  const { table, idColumn, nameColumn, amountColumn } = itemConfig;
  const sql = `
    UPDATE ${table}
    SET ${amountColumn} = ${amountColumn} - $1
    WHERE LOWER(${nameColumn}) = LOWER($2) AND ${amountColumn} >= $1
    RETURNING ${idColumn} AS id, ${nameColumn} AS name, ${amountColumn} AS available_amount
  `;

  const result = await pool.query(sql, [quantity, name]);
  if (result.rowCount === 0) {
    throw new Error(`Insufficient stock for '${name}'.`);
  }

  return result.rows[0];
}

async function releaseItemStock(type, name, quantity) {
  const itemConfig = resolveItemConfig(type);
  if (!itemConfig) {
    throw new Error("Type must be either 'drink' or a dish category");
  }

  validateQuantity(quantity);

  const { table, idColumn, nameColumn, amountColumn } = itemConfig;
  const sql = `
    UPDATE ${table}
    SET ${amountColumn} = ${amountColumn} + $1
    WHERE LOWER(${nameColumn}) = LOWER($2)
    RETURNING ${idColumn} AS id, ${nameColumn} AS name, ${amountColumn} AS available_amount
  `;

  const result = await pool.query(sql, [quantity, name]);
  if (result.rowCount === 0) {
    throw new Error(`${type} with name '${name}' not found`);
  }

  return result.rows[0];
}

function readMenuFile() {
  const menuPath = join(__dirname, "menu.json");
  const menuData = readFileSync(menuPath, "utf8");
  return JSON.parse(menuData);
}

async function upsertAllergens(client, allergenes) {
  for (const [code, description] of Object.entries(allergenes)) {
    await client.query(
      `INSERT INTO allergens(al_code, al_description) VALUES($1,$2)
       ON CONFLICT (al_code) DO UPDATE SET al_description = EXCLUDED.al_description`,
      [code, description]
    );
  }
}

async function upsertDishTypes(client, dishesByCategory) {
  const dishTypeIdByName = new Map();

  for (const category of Object.keys(dishesByCategory)) {
    const insertResult = await client.query(
      `INSERT INTO dish_types(dt_name) VALUES($1)
       ON CONFLICT (dt_name) DO NOTHING
       RETURNING dt_id`,
      [category]
    );

    if (insertResult.rowCount > 0) {
      dishTypeIdByName.set(category, insertResult.rows[0].dt_id);
      continue;
    }

    const selectResult = await client.query(
      "SELECT dt_id FROM dish_types WHERE dt_name = $1",
      [category]
    );

    if (selectResult.rowCount > 0) {
      dishTypeIdByName.set(category, selectResult.rows[0].dt_id);
    }
  }

  return dishTypeIdByName;
}

async function ensureIngredient(client, ingredientName) {
  if (!ingredientName) {
    return null;
  }

  const insertResult = await client.query(
    `INSERT INTO ingredients(in_name) VALUES($1)
     ON CONFLICT (in_name) DO NOTHING
     RETURNING in_id`,
    [ingredientName]
  );

  if (insertResult.rowCount > 0) {
    return insertResult.rows[0].in_id;
  }

  const selectResult = await client.query(
    "SELECT in_id FROM ingredients WHERE in_name = $1",
    [ingredientName]
  );

  return selectResult.rowCount > 0 ? selectResult.rows[0].in_id : null;
}

async function linkDrinkAllergens(client, drinkId, allergens = []) {
  for (const allergenCode of allergens) {
    await client.query(
      `INSERT INTO drink_allergens(dral_dr_id, dral_al_id)
       SELECT $1, al_id FROM allergens WHERE al_code = $2
       ON CONFLICT DO NOTHING`,
      [drinkId, allergenCode]
    );
  }
}

async function upsertDrink(client, drink, resetStockOnSeed) {
  const name = drink.item;
  const price = Number(drink.price || 0);
  const alcohol = !!drink.alcohol;
  const available = drink.available_amount ?? 20;

  const existingDrink = await client.query(
    "SELECT dr_id FROM drinks WHERE LOWER(dr_name) = LOWER($1)",
    [name]
  );

  if (existingDrink.rowCount > 0) {
    const drinkId = existingDrink.rows[0].dr_id;
    if (resetStockOnSeed) {
      await client.query(
        `UPDATE drinks
         SET dr_price = $1, dr_alcohol = $2, dr_available_amount = $3, dr_updated_at = now()
         WHERE dr_id = $4`,
        [price, alcohol, available, drinkId]
      );
    } else {
      await client.query(
        `UPDATE drinks
         SET dr_price = $1, dr_alcohol = $2, dr_updated_at = now()
         WHERE dr_id = $3`,
        [price, alcohol, drinkId]
      );
    }
    return drinkId;
  }

  const insertResult = await client.query(
    `INSERT INTO drinks(dr_name, dr_price, dr_alcohol, dr_available_amount)
     VALUES($1,$2,$3,$4)
     RETURNING dr_id`,
    [name, price, alcohol, available]
  );

  return insertResult.rows[0].dr_id;
}

async function seedDrinks(client, drinks = [], resetStockOnSeed = false) {
  for (const drink of drinks) {
    const drinkId = await upsertDrink(client, drink, resetStockOnSeed);
    await linkDrinkAllergens(client, drinkId, drink.allergens);
  }
}

async function linkDishIngredients(client, dishId, ingredients = []) {
  for (const ingredientName of ingredients) {
    const ingredientId = await ensureIngredient(client, ingredientName);
    if (!ingredientId) {
      continue;
    }

    await client.query(
      `INSERT INTO dish_ingredients(din_di_id, din_in_id) VALUES($1,$2)
       ON CONFLICT DO NOTHING`,
      [dishId, ingredientId]
    );
  }
}

async function linkDishAllergens(client, dishId, allergens = []) {
  for (const allergenCode of allergens) {
    await client.query(
      `INSERT INTO dish_allergens(dial_di_id, dial_al_id)
       SELECT $1, al_id FROM allergens WHERE al_code = $2
       ON CONFLICT DO NOTHING`,
      [dishId, allergenCode]
    );
  }
}

async function upsertDish(client, dish, dishTypeId, resetStockOnSeed) {
  const name = dish.item;
  const price = Number(dish.price || 0);
  const available = dish.available_amount ?? 10;

  const existingDish = await client.query(
    "SELECT di_id FROM dishes WHERE LOWER(di_name) = LOWER($1)",
    [name]
  );

  if (existingDish.rowCount > 0) {
    const dishId = existingDish.rows[0].di_id;
    if (resetStockOnSeed) {
      await client.query(
        `UPDATE dishes
         SET di_price = $1, di_type_id = $2, di_available_amount = $3, di_updated_at = now()
         WHERE di_id = $4`,
        [price, dishTypeId, available, dishId]
      );
    } else {
      await client.query(
        `UPDATE dishes
         SET di_price = $1, di_type_id = $2, di_updated_at = now()
         WHERE di_id = $3`,
        [price, dishTypeId, dishId]
      );
    }
    return dishId;
  }

  const insertResult = await client.query(
    `INSERT INTO dishes(di_name, di_price, di_type_id, di_available_amount)
     VALUES($1,$2,$3,$4)
     RETURNING di_id`,
    [name, price, dishTypeId, available]
  );

  return insertResult.rows[0].di_id;
}

async function seedDishes(client, dishesByCategory, dishTypeIdByName, resetStockOnSeed = false) {
  for (const [category, dishes] of Object.entries(dishesByCategory)) {
    if (!Array.isArray(dishes)) {
      continue;
    }

    const dishTypeId = dishTypeIdByName.get(category) || null;
    for (const dish of dishes) {
      const dishId = await upsertDish(client, dish, dishTypeId, resetStockOnSeed);
      await linkDishIngredients(client, dishId, dish.ingredients);
      await linkDishAllergens(client, dishId, dish.allergens);
    }
  }
}

async function seedMenu() {
  await ensureSchema();
  const resetStockOnSeed = String(process.env.MENU_RESEED_STOCK || "false").toLowerCase() === "true";
  const menu = readMenuFile();
  const client = await pool.connect();

  try {
    await client.query("BEGIN");
    await upsertAllergens(client, menu.allergenes || {});
    const dishTypeIdByName = await upsertDishTypes(client, menu.dishes || {});
    await seedDrinks(client, menu.drinks || [], resetStockOnSeed);
    await seedDishes(client, menu.dishes || {}, dishTypeIdByName, resetStockOnSeed);
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export default {
  name: "menu-service",

  actions: {
    async getMenu() {
      try {
        const [drinks, dishes, allergenes] = await Promise.all([
          fetchDrinks(),
          fetchDishes(),
          fetchAllergenMap()
        ]);
        console.log(drinks, dishes, allergenes);
        return { drinks, dishes, allergenes };
      } catch (error) {
        this.logger.error("Error building menu from DB:", error);
        throw error;
      }
    },

    async setStock(ctx) {
      const { type, name, amount } = ctx.params;

      try {
        validateUpdateAmountInput(type, amount);
        return await updateItemAmount(type, name, amount);
      } catch (error) {
        this.logger.error("Error setting stock:", error);
        throw error;
      }
    },

    async reserveStock(ctx) {
      const { type, name, quantity } = ctx.params;

      try {
        return await reserveItemStock(type, name, quantity);
      } catch (error) {
        this.logger.error("Error reserving stock:", error);
        throw error;
      }
    },

    async releaseStock(ctx) {
      const { type, name, quantity } = ctx.params;

      try {
        return await releaseItemStock(type, name, quantity);
      } catch (error) {
        this.logger.error("Error releasing stock:", error);
        throw error;
      }
    }
  },


  async started() {
    try {
      await seedMenu();
      this.logger.info("Menu seeded into database.");
    } catch (error) {
      this.logger.error("Error seeding menu:", error);
      throw error;
    }
  }
};