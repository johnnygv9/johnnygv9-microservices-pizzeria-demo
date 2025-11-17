-- Create normalized schema for menu
CREATE TABLE IF NOT EXISTS allergens (
  code TEXT PRIMARY KEY,
  description TEXT
);

CREATE TABLE IF NOT EXISTS dish_types (
  id SERIAL PRIMARY KEY,
  name TEXT UNIQUE NOT NULL
);

CREATE TABLE IF NOT EXISTS ingredients (
  id SERIAL PRIMARY KEY,
  name TEXT UNIQUE NOT NULL
);

CREATE TABLE IF NOT EXISTS dishes (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  price NUMERIC(8,2) NOT NULL,
  dish_type_id INTEGER REFERENCES dish_types(id) ON DELETE SET NULL,
  available_amount INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

CREATE TABLE IF NOT EXISTS drinks (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  price NUMERIC(8,2) NOT NULL,
  alcohol BOOLEAN DEFAULT false,
  available_amount INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

CREATE TABLE IF NOT EXISTS dish_ingredients (
  dish_id INTEGER REFERENCES dishes(id) ON DELETE CASCADE,
  ingredient_id INTEGER REFERENCES ingredients(id) ON DELETE CASCADE,
  PRIMARY KEY (dish_id, ingredient_id)
);

CREATE TABLE IF NOT EXISTS dish_allergens (
  dish_id INTEGER REFERENCES dishes(id) ON DELETE CASCADE,
  allergen_code TEXT REFERENCES allergens(code) ON DELETE CASCADE,
  PRIMARY KEY (dish_id, allergen_code)
);

CREATE TABLE IF NOT EXISTS drink_allergens (
  drink_id INTEGER REFERENCES drinks(id) ON DELETE CASCADE,
  allergen_code TEXT REFERENCES allergens(code) ON DELETE CASCADE,
  PRIMARY KEY (drink_id, allergen_code)
);

-- Create case-insensitive unique indexes for names
CREATE UNIQUE INDEX IF NOT EXISTS idx_dishes_name_ci ON dishes (LOWER(name));
CREATE UNIQUE INDEX IF NOT EXISTS idx_drinks_name_ci ON drinks (LOWER(name));

