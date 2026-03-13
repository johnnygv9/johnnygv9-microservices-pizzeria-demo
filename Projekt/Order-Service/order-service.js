
// In-Memory Speicher (Example, in production use a database)
const orders = [];

const OrderStatus = {
    PENDING: "pending",
    CONFIRMED: "confirmed",
    FINISHED: "finished",
    DELIVERED: "delivered"
}

function createOrder(id) {
    orders.push({ id, items: [], total: 0.0, status: OrderStatus.PENDING });
}

function calculateTotal(order) {
    order.total = order.items.reduce((sum, item) => sum + item.price * item.quantity, 0);
}

// Moleculer service definition
export const name = "order-service";
export const actions = {
    getOrder(ctx) {
        const { id } = ctx.params;
        if (!orders.find(order => order.id === id)) {
            throw new Error(`Order with ID ${id} not found`);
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
        if (operation === "delete") {
            order.items = order.items.filter(item => item.name !== data.name);
        } else {
            order.items.push(data);
        }
        calculateTotal(order);
        return order;
    },

    // confirm order - set status to "confirmed"
    confirmOrder(ctx) {
        const { id } = ctx.params;
        let order;
        try {
            order = orders.find(order => order.id === id);
            } catch (error) {
               throw new Error(`Order with ID ${id} not found`);
            }
        order.status = OrderStatus.CONFIRMED;
        return order
    }

};