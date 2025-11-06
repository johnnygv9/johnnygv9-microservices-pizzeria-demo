const {ServiceBroker} = require("moleculer");
const ApiService = require("moleculer-web");



const broker = new ServiceBroker({
  nodeID: "api-gateway",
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
          service: process.env.SERVICE_NAME || "api-gateway"
        }
      }
    }
  }
});

broker.createService({
  name: "api",
  mixins: [ApiService],
  settings: {
    port: 3000,
    routes: [
      {
        path: "/api",
        cors: {   // For Browser to not throw CORS errors
          origin: "*",                
          methods: ["GET", "OPTIONS", "POST"],
          allowedHeaders: ["Content-Type", "Authorization"],
        },
        whiteList: [
          "chatbot-service.getResponse"
        ],

        aliases: {
            "POST /chatbot": "chatbot-service.getResponse"
        }
      }
  ]
}},);

broker.start()
  .then(() => {
    broker.logger.info("API Gateway started on http://localhost:3000/api");
  })
  .catch(err => console.error("Error starting API Gateway:", err));
