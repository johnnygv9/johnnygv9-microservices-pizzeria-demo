export function validateOrderItem(data, options = {}) {
    const { requirePrice = true } = options;

    if (!data || !data.item || !data.type) {
        throw new Error("Item payload must include 'item' and 'type'.");
    }

    if (!Number.isFinite(data.quantity) || data.quantity <= 0) {
        throw new Error("Quantity must be a positive number.");
    }

    if (requirePrice && (!Number.isFinite(data.price) || data.price < 0)) {
        throw new Error("Price must be a non-negative number.");
    }
}