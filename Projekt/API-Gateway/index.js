import { ServiceBroker } from "moleculer";

// Import the API Gateway service
import ApiService from "moleculer-web";

const broker = new ServiceBroker({
  nodeID: process.env.SERVICE_NAME || "api-gateway",
  // To enable load balancing between multiple instances and define strategy
  registry: {
    strategy: "RoundRobin"
  },
  transporter: "TCP",
  logger: {
    type: "Console",
    options: {
      level: "debug",   // or "trace, debug"
      colors: true,
      moduleColors: true,
      formatter: "full", // "short" | "json"
    }
  },
  // configure tracing with Jaeger to collect communication traces between services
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
          origin: "http://127.0.0.1:5500",                
          methods: ["GET", "OPTIONS", "POST", "PUT", "DELETE"],
          allowedHeaders: ["*"],
        },
        whiteList: [
          // List of allowed actions
          "chatbot-service.getResponse",
          "menu-service.getMenu",
          "order-service.update_order",
          "order-service.get_order",
          "order-service.delete_order",
          "order-service.finish_order",
          "order-service.calculate"
        ],

        aliases: {
          // Chatbot Endpoints
            "POST /chatbot": "chatbot-service.getResponse",

          // Menu Endpoints
            "GET /menu": "menu-service.getMenu",

          // Order Endpoints
            "POST /order": "order-service.update_order",
            "POST /cart": "order-service.get_order",

        }
      }
  ]
}},);

broker.start()
  .then(() => {
    broker.logger.info("API Gateway started on http://localhost:3000/api");
  })
  .catch(err => console.error("Error starting API Gateway:", err));