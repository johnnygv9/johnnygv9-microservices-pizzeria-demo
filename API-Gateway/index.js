import { ServiceBroker } from "moleculer";

// Import the API Gateway service
import ApiService from "moleculer-web";

const corsOrigins = (process.env.CORS_ORIGINS || "http://127.0.0.1:5500,http://localhost:5500")
  .split(",")
  .map(origin => origin.trim())
  .filter(Boolean);

const broker = new ServiceBroker({
  nodeID: process.env.SERVICE_NAME || "api-gateway",
  transporter: "nats://nats:4222",
  // Maximum time to wait for response from other services
  registry: {
    strategy: "RoundRobin"
  },
  // Maximum time to wait for response from other services
  requestTimeout: 30 * 1000, // given in milliseconds
  // Enable retries for failed requests with RetryableErrors (need to throw MoleculerRetryableError in services)
  retryPolicy: {
    enabled: true,
    retries: 3,     // Number of retries
    delay: 200,
    maxDelay: 2000,
    factor: 2,
    check: err => err && !!err.retryable
  },
  // Enable Circuit Breaker to stop requests to failing services, give them time to recover
  circuitBreaker: {
    enabled: true,
    threshold: 0.5,  // Threshold value. 0.5 means that 50% should be failed for tripping.
    minRequestCount: 20,  // Minimum request count before CB can trip.
    windowTime: 60, // in seconds
    halfOpenTime: 10 * 1000, // in milliseconds
    check: err => err && err.code >= 500
  },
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
        defaultTags: null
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
          origin: corsOrigins,
          methods: ["GET", "OPTIONS", "POST", "PUT", "DELETE"],
          allowedHeaders: ["*"],
        },
        whiteList: [
          // List of allowed actions
          "chatbot-service.getResponse",
          "menu-service.getMenu",
          "menu-service.setStock",
          "menu-service.reserveStock",
          "menu-service.releaseStock",
          "order-service.updateOrder",
          "order-service.getOrder",
          "order-service.confirmOrder"
        ],

        aliases: {
          // Chatbot Endpoints
            "POST /chatbot": "chatbot-service.getResponse",

          // Menu Endpoints
            "GET /menu": "menu-service.getMenu",
            "POST /menu": "menu-service.setStock",

          // Order Endpoints
            "POST /order": "order-service.updateOrder",
            "POST /cart": "order-service.getOrder",
            "POST /confirm": "order-service.confirmOrder",

        }
      }
  ]
}},);

broker.start()
  .then(() => {
    broker.logger.info("API Gateway started on http://localhost:3000/api");
  })
  .catch(err => console.error("Error starting API Gateway:", err));