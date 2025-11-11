import { ServiceBroker } from "moleculer";

const broker = new ServiceBroker({
  nodeID: "order-service",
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
const orders = {};

broker.createService({
  name: "order-service",

  actions: {

    // Bestellung abrufen
    get_order: {
      params: {
        id: "string"
      },
      handler(ctx) {
        const { id } = ctx.params;
        if (!orders[id]) {
          throw new Error(`Order with ID ${id} not found`);
        }
        return orders[id];
      }
    },

    // Bestellung anlegen oder aktualisieren
    update_order: {
      params: {
        id: "string",
        data: "object"
      },
      handler(ctx) {
        const { id, data } = ctx.params;
        orders[id] = { ...orders[id], ...data, status: orders[id]?.status || "open" };
        return orders[id];
      }
    },

    // Bestellung löschen
    delete_order: {
      params: {
        id: "string"
      },
      handler(ctx) {
        const { id } = ctx.params;
        if (!orders[id]) {
          throw new Error(`Order with ID ${id} not found`);
        }
        delete orders[id];
        return { message: `Order ${id} deleted` };
      }
    },

    // Bestellung abschließen
    finish_order: {
      params: {
        id: "string"
      },
      handler(ctx) {
        const { id } = ctx.params;
        if (!orders[id]) {
          throw new Error(`Order with ID ${id} not found`);
        }
        orders[id].status = "finished";
        return orders[id];
      }
    },

    // Preis berechnen (Beispiel: items: [{ price, qty }])
    calculate: {
      params: {
        id: "string",
        data: "object"
      },
      handler(ctx) {
        const { id, data } = ctx.params;
        const { items } = data;

        if (!Array.isArray(items)) {
          throw new Error("data.items must be an array");
        }

        const total = items.reduce((sum, item) => sum + (item.price * item.qty), 0);
        orders[id] = { ...orders[id], items, total };

        return { id, total };
      }
    }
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
