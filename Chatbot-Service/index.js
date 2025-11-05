const Moleculer = require("moleculer")

const ServiceBroker = Moleculer.ServiceBroker;

const broker = new ServiceBroker({
  nodeID: "chatbot-service",
  transporter: "TCP",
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