const Moleculer = require("moleculer")

const ServiceBroker = Moleculer.ServiceBroker;

const broker = new ServiceBroker({
  nodeID: "chatbot-service",
  transporter: "TCP",
  logger: true,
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


(async () => {
  try {
    const service = require("./chatbot-service.js");
    broker.createService(service);

    await broker.start();
    broker.logger.info("Chatbot-service started successfully!");
  } catch (err) {
    console.error("Error starting Chatbot-service:", err);
    process.exit(1);
  }
})();