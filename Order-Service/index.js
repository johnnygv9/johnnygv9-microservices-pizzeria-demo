import { ServiceBroker } from "moleculer";

const broker = new ServiceBroker({
  nodeID: process.env.NODEID || "order-service",
  transporter: "nats://nats:4222",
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
          service: process.env.NODEID || process.env.SERVICE_NAME || "order-service"
        }
      }
    }
  }
});


  // Import and create the service
(async () => {
  try {
    const service = await import("./order-service.js");
    broker.createService(service);

    await broker.start();
    broker.logger.info("Order-service started successfully!");
  } catch (err) {
    console.error("Error starting Order-service:", err);
    process.exit(1);
  }
})();