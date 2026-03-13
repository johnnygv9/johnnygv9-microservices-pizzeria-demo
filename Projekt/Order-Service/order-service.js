const NoSuchOrderError = function(id) {
    const NoSuchOrderError = new Error(`Order with ID ${id} not found`);
    NoSuchOrderError.name = "NoSuchOrderError";
    return NoSuchOrderError;
}


// In-Memory Speicher (Example, in production use a database)
const orders = [];

const OrderStatus = {
    PENDING: "pending",
    CONFIRMED: "confirmed",
    FINISHED: "finished",
    DELIVERED: "delivered"
}

function createOrder(id) {
    orders.push({ id, items: [], totalInEuro: 0.0, status: OrderStatus.PENDING });
}

function calculateTotal(order) {
    order.totalInEuro = order.items.reduce((sum, item) => sum + item.price * item.quantity, 0);
}

async function addItemsToOrder(order, items, broker) {
    for (const item of items) {
        try {
            const availableAmount = await broker.call("menu-service.getAvailableAmount", { type: item.type, name: item.item });
            if (item.quantity > availableAmount) {
                throw new Error(`Only ${availableAmount} ${item.type}(s) available for '${item.item}'.`);
            }
            const updatedAmount = availableAmount - item.quantity;
            await broker.call("menu-service.updateAmount", { type: item.type, name: item.item, amount: updatedAmount });
        } catch (error) {
            console.error(`Error updating menu for item ${item.item}:`, error);
            throw new Error(`It seems Item ${item.item} is not available.`);
        }
        let existingItem = order.items.find(i => i.item === item.item);
        if (existingItem) {
            existingItem.quantity += item.quantity;
        } else {
            order.items.push(item);
        }
    }
}

async function removeItemsFromOrder(order, items, broker) {
    for (const item of items) {
        if (!order.items.find(i => i.item === item.item)) {
            continue; // Item not in order, skip
        }
        try {
            const currentAmount = await broker.call("menu-service.getAvailableAmount", { type: item.type, name: item.item });
            const updatedAmount = currentAmount + item.quantity;
            await broker.call("menu-service.updateAmount", { type: item.type, name: item.item, amount: updatedAmount });
        } catch (error) {
            console.error(`Error updating menu for item ${item.item}:`, error);
            throw new Error(`It seems Item ${item.item} is not available.`);
        }
        let entry = order.items.find(i => i.item === item.item);
        entry.quantity -= item.quantity;
        if (entry.quantity <= 0) {
            order.items = order.items.filter(i => i.item !== item.item);
        }
    }
}

// Moleculer service definition
export const name = "order-service";
export const actions = {
    getOrder(ctx) {
        console.log(orders);
        const { id } = ctx.params;
        if (!orders.find(order => order.id === id)) {
            throw NoSuchOrderError(id);
        }
        const order = orders.find(order => order.id === id);
        console.log("Fetching order for id:", id, "->", order);
        return order;
    },

    async updateOrder(ctx) {
        const { id, data, operation} = ctx.params;
        console.log("fetching order for id:" + id);
        if (!orders.find(order => order.id === id)) {
            createOrder(id);
        }
        const order = orders.find(order => order.id === id);
        if (order.status !== OrderStatus.PENDING) {
            throw new Error(`Order with ID ${id} cannot be modified as it is already ${order.status}`);
        }

        if (operation === "delete") {
            await removeItemsFromOrder(order, [data], ctx.broker);
        } else if (operation === "add") {
            await addItemsToOrder(order, [data], ctx.broker);
        }
        calculateTotal(order);
        console.log(orders);
        return order;
    },

    // confirm order - set status to "confirmed"
    confirmOrder(ctx) {
        const { id } = ctx.params;
        let order;
        try {
            order = orders.find(order => order.id === id);
            } catch (error) {
               throw NoSuchOrderError(id);
            }
        if (order.status !== OrderStatus.PENDING) {
            throw new Error(`Order with ID ${id} cannot be confirmed as it is already ${order.status}`);
        }
        order.status = OrderStatus.CONFIRMED;
        return order
    }

};