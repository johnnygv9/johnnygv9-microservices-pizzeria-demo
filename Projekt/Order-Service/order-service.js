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

function addItemsToOrder(order, items) {
    for (const item of items) {
        let existingItem = order.items.find(i => i.item === item.item);
        if (existingItem) {
            existingItem.quantity += item.quantity;
        } else {
            order.items.push(item);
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

    updateOrder(ctx) {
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
            order.items = order.items.filter(item => item.item !== data.item);
        } else if (operation === "add") {
            addItemsToOrder(order, [data]);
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