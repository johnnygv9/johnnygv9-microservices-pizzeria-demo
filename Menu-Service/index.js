import { ServiceBroker } from "moleculer";

const broker = new ServiceBroker({
  nodeID: process.env.SERVICE_NAME || "menu-service",
  transporter: "nats://nats:4222", // given in milliseconds
  logger: {
    type: "Console",
    options: {
      level: "debug",
      colors: true,
      moduleColors: true,
      formatter: "full",
    }
  },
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
          service: process.env.SERVICE_NAME || "menu-service"
        }
      }
    }
  }
});

// Import and create the service
(async () => {
  try {
    const service = await import("./menu-service.js");
    broker.createService(service.default);

    await broker.start();
    broker.logger.info("Menu-service started successfully!");
  } catch (err) {
    console.error("Error starting Menu-service:", err);
    process.exit(1);
  }
})();