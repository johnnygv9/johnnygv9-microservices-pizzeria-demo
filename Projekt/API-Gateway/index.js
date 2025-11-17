import { ServiceBroker } from "moleculer";
import ApiService from "moleculer-web";

const broker = new ServiceBroker({
  nodeID: "api-gateway",
  registry: {
    strategy: "RoundRobin"
  },
  transporter: "TCP",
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
          methods: ["GET", "OPTIONS", "POST", "PUT"],
          allowedHeaders: ["*"],
          credentials: false
        },
        whiteList: [
          "chatbot-service.getResponse",
          "menu-service.getMenu",
          "order-service.update_order",
          "order-service.get_order",
          "order-service.delete_order",
          "order-service.finish_order",
          "order-service.calculate"
        ],

        aliases: {
            "POST /chatbot": "chatbot-service.getResponse",
            "GET /menu": "menu-service.getMenu",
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