import {
    addOrIncreaseOrderItem,
    decreaseOrRemoveOrderItem,
    ensureOrder,
    getOrder,
    getOrderItem,
    recalculateOrderTotal,
    setOrderStatus
} from "./db.js";

const NoSuchOrderError = function(id) {
    const NoSuchOrderError = new Error(`Order with ID ${id} not found`);
    NoSuchOrderError.name = "NoSuchOrderError";
    return NoSuchOrderError;
}

const OrderStatus = {
    PENDING: "pending",
    CONFIRMED: "confirmed",
    FINISHED: "finished",
    DELIVERED: "delivered"
}

function validateOrderItem(data) {
    if (!data || !data.item || !data.type) {
        throw new Error("Item payload must include 'item' and 'type'.");
    }

    if (!Number.isFinite(data.quantity) || data.quantity <= 0) {
        throw new Error("Quantity must be a positive number.");
    }

    if (!Number.isFinite(data.price) || data.price < 0) {
        throw new Error("Price must be a non-negative number.");
    }
}

function ensureOrderExists(id) {
    ensureOrder(id, OrderStatus.PENDING);
}

async function addItemToOrder(id, item, broker) {
    validateOrderItem(item);

    await broker.call("menu-service.reserveStock", {
        type: item.type,
        name: item.item,
        quantity: item.quantity
    });

    try {
        addOrIncreaseOrderItem(id, item);
        recalculateOrderTotal(id);
    } catch (error) {
        try {
            await broker.call("menu-service.releaseStock", {
                type: item.type,
                name: item.item,
                quantity: item.quantity
            });
        } catch (compensationError) {
            console.error(`Compensation failed while releasing stock for ${item.item}:`, compensationError);
        }

        throw error;
    }
}

async function removeItemFromOrder(id, item, broker) {
    validateOrderItem(item);

    const existingItem = getOrderItem(id, item.item, item.type);
    if (!existingItem || existingItem.quantity < item.quantity) {
        throw new Error(`Cannot remove ${item.quantity} '${item.item}'. Item is not present in the requested quantity.`);
    }

    await broker.call("menu-service.releaseStock", {
        type: item.type,
        name: item.item,
        quantity: item.quantity
    });

    try {
        const removed = decreaseOrRemoveOrderItem(id, item);
        if (!removed) {
            throw new Error(`Item '${item.item}' not found in order.`);
        }
        recalculateOrderTotal(id);
    } catch (error) {
        try {
            await broker.call("menu-service.reserveStock", {
                type: item.type,
                name: item.item,
                quantity: item.quantity
            });
        } catch (compensationError) {
            console.error(`Compensation failed while re-reserving stock for ${item.item}:`, compensationError);
        }

        throw error;
    }
}

// Moleculer service definition
export const name = "order-service";
export const actions = {
    getOrder(ctx) {
        const { id } = ctx.params;
        const order = getOrder(id);
        if (!order) {
            throw NoSuchOrderError(id);
        }

        return order;
    },

    async updateOrder(ctx) {
        const { id, data, operation} = ctx.params;
        console.log(data, operation);

        ensureOrderExists(id);
        const order = getOrder(id);

        if (order.status !== OrderStatus.PENDING) {
            throw new Error(`Order with ID ${id} cannot be modified as it is already ${order.status}`);
        }

        if (operation === "delete") {
            await removeItemFromOrder(id, data, ctx.broker);
        } else if (operation === "add") {
            await addItemToOrder(id, data, ctx.broker);
        } else {
            throw new Error(`Unsupported operation '${operation}'. Use 'add' or 'delete'.`);
        }

        return getOrder(id);
    },

    // confirm order - set status to "confirmed"
    confirmOrder(ctx) {
        const { id } = ctx.params;
        const order = getOrder(id);
        if (!order) {
            throw NoSuchOrderError(id);
        }

        if (order.status !== OrderStatus.PENDING) {
            throw new Error(`Order with ID ${id} cannot be confirmed as it is already ${order.status}`);
        }

        setOrderStatus(id, OrderStatus.CONFIRMED);
        return getOrder(id);
    }

};