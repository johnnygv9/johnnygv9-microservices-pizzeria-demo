import { ServiceBroker as _ServiceBroker } from "moleculer";

const ServiceBroker = _ServiceBroker;


const broker = new ServiceBroker({
  nodeID: process.env.NODEID || "chatbot-service", // given in milliseconds
  transporter: "nats://nats:4222",
  requestTimeout: 5 * 1000, // given in milliseconds
  logger: {
    type: "Console",
    options: {
      level: "info",   // or "trace"
      colors: true,
      moduleColors: true,
      formatter: "full", // "short" | "json"
    }
  },
  tracing: {
    enabled: true,
    exporter: {
      type: "Jaeger",
      options: {
        host: "jaeger", // use docker service name if running via docker-compose
        port: 6832,
        sampler: {
          type: "Const",
          options: {}
        },
        defaultTags: {
          service: process.env.SERVICE_NAME || "chatbot-service"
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