import Database from "better-sqlite3";
import { mkdirSync } from "fs";
import { dirname } from "path";

const dbPath = process.env.ORDER_DB_PATH || "./orders.db";
mkdirSync(dirname(dbPath), { recursive: true });

const db = new Database(dbPath);
db.pragma("foreign_keys = ON");

db.exec(`
  CREATE TABLE IF NOT EXISTS orders (
    id TEXT PRIMARY KEY,
    total_in_euro REAL NOT NULL DEFAULT 0,
    status TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS order_items (
    order_id TEXT NOT NULL,
    item TEXT NOT NULL,
    type TEXT NOT NULL,
    quantity INTEGER NOT NULL,
    price REAL NOT NULL,
    PRIMARY KEY (order_id, item, type),
    FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE
  );
`);

const ensureOrderStmt = db.prepare(`
  INSERT INTO orders (id, status)
  VALUES (?, ?)
  ON CONFLICT(id) DO NOTHING
`);

const getOrderStmt = db.prepare(`
  SELECT id, total_in_euro, status
  FROM orders
  WHERE id = ?
`);

const getOrderItemsStmt = db.prepare(`
  SELECT item, type, quantity, price
  FROM order_items
  WHERE order_id = ?
`);

const getOrderItemStmt = db.prepare(`
  SELECT item, type, quantity, price
  FROM order_items
  WHERE order_id = ? AND item = ? AND type = ?
`);

const upsertOrderItemStmt = db.prepare(`
  INSERT INTO order_items (order_id, item, type, quantity, price)
  VALUES (?, ?, ?, ?, ?)
  ON CONFLICT(order_id, item, type)
  DO UPDATE SET
    quantity = excluded.quantity,
    price = excluded.price
`);

const deleteOrderItemStmt = db.prepare(`
  DELETE FROM order_items
  WHERE order_id = ? AND item = ? AND type = ?
`);

const setOrderTotalStmt = db.prepare(`
  UPDATE orders
  SET total_in_euro = ?, updated_at = datetime('now')
  WHERE id = ?
`);

const setOrderStatusStmt = db.prepare(`
  UPDATE orders
  SET status = ?, updated_at = datetime('now')
  WHERE id = ?
`);

export function ensureOrder(id, initialStatus) {
  ensureOrderStmt.run(id, initialStatus);
}

export function getOrder(id) {
  const order = getOrderStmt.get(id);
  if (!order) {
    return null;
  }

  const items = getOrderItemsStmt.all(id).map((row) => ({
    item: row.item,
    type: row.type,
    quantity: row.quantity,
    price: row.price
  }));

  return {
    id: order.id,
    items,
    totalInEuro: Number(order.total_in_euro),
    status: order.status
  };
}

export function getOrderItem(orderId, itemName, itemType) {
  return getOrderItemStmt.get(orderId, itemName, itemType) || null;
}

export function addOrIncreaseOrderItem(orderId, item) {
  const existingItem = getOrderItem(orderId, item.item, item.type);
  const nextQuantity = (existingItem?.quantity || 0) + item.quantity;

  upsertOrderItemStmt.run(
    orderId,
    item.item,
    item.type,
    nextQuantity,
    item.price
  );
}

export function decreaseOrRemoveOrderItem(orderId, item) {
  const existingItem = getOrderItem(orderId, item.item, item.type);
  if (!existingItem) {
    return false;
  }

  const nextQuantity = existingItem.quantity - item.quantity;
  if (nextQuantity <= 0) {
    deleteOrderItemStmt.run(orderId, item.item, item.type);
    return true;
  }

  upsertOrderItemStmt.run(
    orderId,
    item.item,
    item.type,
    nextQuantity,
    existingItem.price
  );

  return true;
}

export function recalculateOrderTotal(orderId) {
  const result = db.prepare(`
    SELECT COALESCE(SUM(quantity * price), 0) AS total
    FROM order_items
    WHERE order_id = ?
  `).get(orderId);

  const total = Number(result?.total || 0);
  setOrderTotalStmt.run(total, orderId);
  return total;
}

export function setOrderStatus(orderId, status) {
  setOrderStatusStmt.run(status, orderId);
}
