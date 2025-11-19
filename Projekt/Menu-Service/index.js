import { ServiceBroker } from "moleculer";
import { readFileSync } from "fs";
import { fileURLToPath } from "url";
import { dirname, join } from "path";
import pool, { ensureSchema, query } from "./db.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const broker = new ServiceBroker({
  nodeID: process.env.SERVICE_NAME || "menu-service",
  transporter: "TCP", // given in milliseconds
  logger: {
    type: "Console",
    options: {
      level: "debug",
      colors: true,
      moduleColors: true,
      formatter: "full",
    }
  },
  tracing: {
    enabled: true,
    exporter: {
      type: "Jaeger",
      options: {
        host: "jaeger",
        port: 6832,
        sampler: {
          type: "Const",
          options: {}
        },
        defaultTags: {
          service: process.env.SERVICE_NAME || "menu-service"
        }
      }
    }
  }
});

broker.createService({
  name: "menu-service",
  
  actions: {
    async getMenu() {
      console.log("getMenu called");
      try {
        // const client = await pool.connect();
        // try {
        //   await client.query('BEGIN');
        //   const resDrinks = await client.query(`
        //     SELECT d.name AS item, d.price AS price, d.alcohol AS alcohol, ARRAY_REMOVE(ARRAY_AGG(DISTINCT da.allergen_code), NULL) AS allergens
        //     FROM drinks d 
        //     LEFT JOIN drink_allergens da ON d.id = da.drink_id
        //     GROUP BY d.name, d.price, d.alcohol`);
        //   // console.log("Drinks: " + resDrinks.rows);

        //   const resDishes = await client.query(`
        //     SELECT d.name AS item, dt.name AS type, ARRAY_REMOVE(ARRAY_AGG(DISTINCT i.name), NULL) as ingredients, d.price AS price, ARRAY_REMOVE(ARRAY_AGG(DISTINCT da.allergen_code), NULL) AS allergens 
        //     FROM dishes d 
        //     LEFT JOIN dish_types dt ON d.dish_type_id = dt.id 
        //     LEFT JOIN dish_ingredients di ON d.id = di.dish_id
        //     LEFT JOIN ingredients i ON di.ingredient_id = i.id
        //     LEFT JOIN dish_allergens da ON d.id = da.dish_id
        //     GROUP BY d.id, d.name, dt.name, d.price
        //   `);
        //   // console.log("Dishes: ", resDishes.rows);
          
        //   const resAllergens = await client.query('SELECT code, description FROM allergens');
        //   // console.log("Allergens: ", resAllergens.rows);
        //   await client.query('COMMIT');
        // } catch (err) {

        // }
        const menuPath = join(__dirname, "menu.json");
        const menuData = readFileSync(menuPath, "utf8");
        console.log("returning menu");
        return JSON.parse(menuData);
      } catch (error) {
        this.logger.error("Error reading menu:", error);
        throw error;
      }
    }
  }
});
async function seedMenu() {
  try {
    await ensureSchema();
    const menuPath = join(__dirname, "menu.json");
    const menuData = readFileSync(menuPath, "utf8");
    const menu = JSON.parse(menuData);

    // Migrate menu.json into normalized schema (transactions)
    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      // Insert allergens
      const allergenes = menu.allergenes || {};
      for (const [code, desc] of Object.entries(allergenes)) {
        await client.query(
          `INSERT INTO allergens(code, description) VALUES($1,$2)
           ON CONFLICT (code) DO UPDATE SET description = EXCLUDED.description`,
          [code, desc]
        );
      }

      // Insert dish types (categories)
      const categories = menu.dishes ? Object.keys(menu.dishes) : [];
      const dishTypeIdByName = new Map();
      for (const cat of categories) {
        const res = await client.query('INSERT INTO dish_types(name) VALUES($1) ON CONFLICT (name) DO NOTHING RETURNING id', [cat]);
        if (res.rowCount > 0) dishTypeIdByName.set(cat, res.rows[0].id);
        else {
          const r2 = await client.query('SELECT id FROM dish_types WHERE name = $1', [cat]);
          if (r2.rowCount > 0) dishTypeIdByName.set(cat, r2.rows[0].id);
        }
      }

      // Helper to ensure ingredient exists
      const ensureIngredient = async (name) => {
        if (!name) return null;
        const res = await client.query('INSERT INTO ingredients(name) VALUES($1) ON CONFLICT (name) DO NOTHING RETURNING id', [name]);
        if (res.rowCount > 0) return res.rows[0].id;
        const r2 = await client.query('SELECT id FROM ingredients WHERE name = $1', [name]);
        return r2.rowCount > 0 ? r2.rows[0].id : null;
      };

      // Insert drinks
      if (Array.isArray(menu.drinks)) {
        for (const d of menu.drinks) {
          const name = d.item;
          const price = Number(d.price || 0);
          const alcohol = !!d.alcohol;
          const available = d.available_amount ?? 20;

          // upsert by name (case-insensitive)
          const sel = await client.query('SELECT id FROM drinks WHERE LOWER(name)=LOWER($1)', [name]);
          let drinkId;
          if (sel.rowCount > 0) {
            drinkId = sel.rows[0].id;
            await client.query('UPDATE drinks SET price=$1, alcohol=$2, available_amount=$3, updated_at=now() WHERE id=$4', [price, alcohol, available, drinkId]);
          } else {
            const ins = await client.query('INSERT INTO drinks(name, price, alcohol, available_amount) VALUES($1,$2,$3,$4) RETURNING id', [name, price, alcohol, available]);
            drinkId = ins.rows[0].id;
          }

          // allergens for drink
          if (Array.isArray(d.allergens)) {
            for (const a of d.allergens) {
              await client.query('INSERT INTO drink_allergens(drink_id, allergen_code) VALUES($1,$2) ON CONFLICT DO NOTHING', [drinkId, a]);
            }
          }
        }
      }

      // Insert dishes and their relationships
      if (menu.dishes && typeof menu.dishes === 'object') {
        for (const [category, arr] of Object.entries(menu.dishes)) {
          const dishTypeId = dishTypeIdByName.get(category) || null;
          if (!Array.isArray(arr)) continue;
          for (const it of arr) {
            const name = it.item;
            const price = Number(it.price || 0);
            const available = it.available_amount ?? 10;

            const sel = await client.query('SELECT id FROM dishes WHERE LOWER(name)=LOWER($1)', [name]);
            let dishId;
            if (sel.rowCount > 0) {
              dishId = sel.rows[0].id;
              await client.query('UPDATE dishes SET price=$1, dish_type_id=$2, available_amount=$3, updated_at=now() WHERE id=$4', [price, dishTypeId, available, dishId]);
            } else {
              const ins = await client.query('INSERT INTO dishes(name, price, dish_type_id, available_amount) VALUES($1,$2,$3,$4) RETURNING id', [name, price, dishTypeId, available]);
              dishId = ins.rows[0].id;
            }

            // ingredients
            if (Array.isArray(it.ingredients)) {
              for (const ing of it.ingredients) {
                const ingId = await ensureIngredient(ing);
                if (ingId) {
                  await client.query('INSERT INTO dish_ingredients(dish_id, ingredient_id) VALUES($1,$2) ON CONFLICT DO NOTHING', [dishId, ingId]);
                }
              }
            }

            // allergens
            if (Array.isArray(it.allergens)) {
              for (const a of it.allergens) {
                await client.query('INSERT INTO dish_allergens(dish_id, allergen_code) VALUES($1,$2) ON CONFLICT DO NOTHING', [dishId, a]);
              }
            }
          }
        }
      }

      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  } catch (err) {
    console.error('Error seeding menu:', err);
    throw err;
  }
}

broker.start()
  .then(async () => {
    broker.logger.info("Menu-service started successfully!");
    await seedMenu();
    broker.logger.info("Menu seeded into database.");
  })
  .catch(err => {
    console.error("Error starting Menu-service:", err);
    process.exit(1);
  });