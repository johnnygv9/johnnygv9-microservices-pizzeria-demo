import { ServiceBroker } from "moleculer";

const broker = new ServiceBroker({
  nodeID: process.env.SERVICE_NAME || "order-service",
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
          service: process.env.SERVICE_NAME || "order-service"
        }
      }
    }
  }
});


  // Import and create the service
(async () => {
  try {
    const service = await import("./chatbot-service.js");
    broker.createService(service);

    await broker.start();
    broker.logger.info("Chatbot-service started successfully!");
  } catch (err) {
    console.error("Error starting Chatbot-service:", err);
    process.exit(1);
  }
})();