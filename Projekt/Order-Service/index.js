import { ServiceBroker } from "moleculer";

const broker = new ServiceBroker({
  nodeID: process.env.SERVICE_NAME || "order-service",
  transporter: "TCP",
  logger: true,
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
          service: process.env.SERVICE_NAME || "order-service"
        }
      }
    }
  }
});

// In-Memory Speicher (Beispiel)
const orders = [];

broker.createService({
  name: "order-service",

  actions: {

    get_order(ctx) {
      const { id } = ctx.params;
      const order = orders.find(order => order.id === id);
      console.log("Fetching order for id:", id, "->", order);
      return order;
      },

    // Bestellung anlegen oder aktualisieren
    update_order(ctx) {
      const { id, data } = ctx.params;
      if (!orders.find(order => order.id === id)) {
        orders.push({id: id, items: []});
      }
      orders.find(order => order.id === id).items.push(data);
      console.log("Updated order for ID:", id, "->", orders.find(order => order.id === id));
      // orders[id] = { ...orders[id], ...data, status: orders[id]?.status || "open" };
      return orders.find(order => order.id === id);
    },

    // Bestellung löschen
    delete_order(ctx) {
      const { id } = ctx.params;
        if (!orders[id]) {
          throw new Error(`Order with ID ${id} not found`);
        }
        delete orders[id];
        return { message: `Order ${id} deleted` };
      }
    },

    // Bestellung abschließen
    finish_order(ctx) {
        const { id } = ctx.params;
        if (!orders[id]) {
          throw new Error(`Order with ID ${id} not found`);
        }
        orders[id].status = "finished";
        return orders[id];
      },

    // Preis berechnen (Beispiel: items: [{ price, qty }])
    calculate(ctx) {
        const { id, data } = ctx.params;
        const { items } = data;

        if (!Array.isArray(items)) {
          throw new Error("data.items must be an array");
        }

        const total = items.reduce((sum, item) => sum + (item.price * item.qty), 0);
        orders[id] = { ...orders[id], items, total };

        return { id, total };
      }
});

broker.start()
  .then(() => {
    broker.logger.info("Order-service started successfully!");
  })
  .catch(err => {
    console.error("Error starting Order-service:", err);
    process.exit(1);
  });
