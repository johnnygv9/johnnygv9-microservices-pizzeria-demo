import { ServiceBroker } from "moleculer";
import { readFileSync } from "fs";
import { fileURLToPath } from "url";
import { dirname, join } from "path";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const broker = new ServiceBroker({
  nodeID: "menu-service",
  transporter: "TCP",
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
          service: process.env.SERVICE_NAME || "menu-service"
        }
      }
    }
  }
});

broker.createService({
  name: "menu-service",
  actions: {
    getMenu() {
      try {
        const menuPath = join(__dirname, "menu.json");
        const menuData = readFileSync(menuPath, "utf8");
        return JSON.parse(menuData);
      } catch (error) {
        this.logger.error("Error reading menu:", error);
        throw error;
      }
    }
  }
});

broker.start()
  .then(() => {
    broker.logger.info("Menu-service started successfully!");
  })
  .catch(err => {
    console.error("Error starting Menu-service:", err);
    process.exit(1);
  });