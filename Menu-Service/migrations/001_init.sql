-- Create normalized schema for menu
CREATE TABLE IF NOT EXISTS allergens (
  al_id SERIAL PRIMARY KEY,
  al_code TEXT UNIQUE NOT NULL,
  al_description TEXT
);

CREATE TABLE IF NOT EXISTS dish_types (
  dt_id SERIAL PRIMARY KEY,
  dt_name character varying(100) UNIQUE NOT NULL
);

CREATE TABLE IF NOT EXISTS ingredients (
  in_id SERIAL PRIMARY KEY,
  in_name character varying(100) UNIQUE NOT NULL
);

CREATE TABLE IF NOT EXISTS dishes (
  di_id SERIAL PRIMARY KEY,
  di_name character varying(100) UNIQUE NOT NULL,
  di_price NUMERIC(8,2) NOT NULL,
  di_type_id INTEGER REFERENCES dish_types(dt_id) ON DELETE SET NULL,
  di_available_amount INTEGER NOT NULL DEFAULT 0,
  di_created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  di_updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

CREATE TABLE IF NOT EXISTS drinks (
  dr_id SERIAL PRIMARY KEY,
  dr_name character varying(100) NOT NULL,
  dr_price NUMERIC(8,2) NOT NULL,
  dr_alcohol BOOLEAN DEFAULT false,
  dr_available_amount INTEGER NOT NULL DEFAULT 0,
  dr_created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  dr_updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

CREATE TABLE IF NOT EXISTS dish_ingredients (
  din_di_id INTEGER REFERENCES dishes(di_id) ON DELETE CASCADE,
  din_in_id INTEGER REFERENCES ingredients(in_id) ON DELETE CASCADE,
  PRIMARY KEY (din_di_id, din_in_id)
);

CREATE TABLE IF NOT EXISTS dish_allergens (
  dial_di_id INTEGER REFERENCES dishes(di_id) ON DELETE CASCADE,
  dial_al_id INTEGER REFERENCES allergens(al_id) ON DELETE CASCADE,
  PRIMARY KEY (dial_di_id, dial_al_id)
);

CREATE TABLE IF NOT EXISTS drink_allergens (
  dral_dr_id INTEGER REFERENCES drinks(dr_id) ON DELETE CASCADE,
  dral_al_id INTEGER REFERENCES allergens(al_id) ON DELETE CASCADE,
  PRIMARY KEY (dral_dr_id, dral_al_id)
);

-- Create case-insensitive unique indexes for names
CREATE UNIQUE INDEX IF NOT EXISTS idx_dishes_name_ci ON dishes (LOWER(di_name));
CREATE UNIQUE INDEX IF NOT EXISTS idx_drinks_name_ci ON drinks (LOWER(dr_name));

