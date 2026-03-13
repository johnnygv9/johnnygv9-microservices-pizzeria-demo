import { GoogleGenAI } from "@google/genai";
import { Errors } from "moleculer";

const { MoleculerRetryableError } = Errors;
const ERR_EXTERNAL_SERVICE = "ERR_EXTERNAL_SERVICE";
const ERR_PARSING = "ERR_PARSING";

// Simulate latency for testing purposes
const simulateLatency = false;
let counter = 0;

const genai = new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
});

const sessions = new Map();




const chatBotFirstResponse = `{
  "toAdd": [],
  "toDelete": [],
  "message": "Alright, I'll advise customers in all languages!"
}`;


// Simulate latency for testing purposes, only if simulateLatency is true
function sleep(ms) {
  if (simulateLatency) {
    return new Promise(resolve => setTimeout(resolve, ms));
  } else {
    return Promise.resolve();
  }
}

// Safely parse JSON from chatbot response, because Gemini may add markdown formatting
function safeParseJSON(text) {
  try {
    const cleaned = text.replace(/```json|```/g, "").trim();
    return JSON.parse(cleaned);
  } catch (err) {
    console.error("JSON parse error:", err);
    throw new MoleculerRetryableError("Failed to parse JSON from chatbot response", 500, ERR_PARSING);
  }
}

// Create a new chat with initial context
function createChat(contextItems) {
    const contextWithMenu = `Act as a chatbot for Luigi's Pizzeria. The customer will send you messages with their order requests, and you will respond with a JSON object that indicates what items they want to add or delete from their order, as well as the current status of the order.: 
                                ${contextItems}
                                Answer in this JSON Format: 
                                {
                                    "toAdd": "ITEM_FROM_MENU_CUSTOMER_WANTS_TO_ADD_TO_ORDER" + quantity: NUMBER_OF_ITEMS,
                                    "toDelete": "ITEM_FROM_MENU_CUSTOMER_WANTS_TO_DELETE_FROM_ORDER" + quantity: NUMBER_OF_ITEMS,
                                    "orderConfirmed": "STATUS_OF_THE_ORDER",
                                    "message": ""
                                }
                                and filter what the customer wants to add or delete from their order. 
                                Write the JSON object from the menu in "toAdd:", or "toDelete", with an additional quantity (quantity) - in the form of a new key value pair.`;
    
    return genai.chats.create({
        model: "gemini-2.5-flash",
        history: [
            {
                role: "user",
                parts: [{ text: contextWithMenu }]
            },
            {
                role: "model",
                parts: [{ text: chatBotFirstResponse }]
            },
        ]
    });
}

// Fetch menu and cart contents to build context for chatbot
async function fetchContext(broker, sessionID) {
    const menu = await getMenuContents(broker);
    const cart = await getCartContents(broker, sessionID);

    // console.log(JSON.stringify({ menu, cart }));
    return { currentMenu:menu, inCart:cart };
}

// Fetch cart contents from order service for given sessionID
async function getCartContents(broker, sessionID) {
    
    let cartContents;
    const id = sessionID;
    // console.log("Fetching cart contents for ID:", id);
    try {
        // Call the order service through Moleculer broker
        cartContents = await broker.call("order-service.getOrder", {id});
    } catch (error) {
        console.error("Error fetching cart contents:", error);

        // Ignore empty cart error for chatbot. If no order exists for the sessionID, we can just return an empty cart context to the chatbot, instead of throwing an error.
        if (error.name === "NoSuchOrderError") {
            cartContents = { id, items: [], totalInEuro: 0.0, status: "PENDING" };
        } else {
            cartContents = `It seems there is an issue with the Order Service. Please try again later.`;
        }
    }

    return cartContents;
}

// Fetch menu contents from menu service
async function getMenuContents(broker) {
    let menuContents;
    try {
        // Call the menu service through Moleculer broker
        menuContents = await broker.call("menu-service.getMenu");
    } catch (error) {
        console.error("Error fetching menu:", error);
        // Fallback to hardcoded menu
        menuContents = `It seems there is an issue with the Menu Service. Please try again later.`;
    }
    
    return menuContents;
}

async function cartOperations(sessionID, toAdd, toDelete, orderConfirmed, broker) {
    const id = sessionID;
    if (toAdd && toAdd.length > 0) {
        for (const data of toAdd) {
            await broker.call("order-service.updateOrder", { id, data, operation: "add" });
        }
    }
    if (toDelete && toDelete.length > 0) {
        for (const item of toDelete) {
            await broker.call("order-service.updateOrder", { id, item, operation: "delete" });
        }
    }
}

// Moleculer service definition
export const name = "chatbot-service";
export const actions = {
    async getResponse(ctx) {
        const { message, sessionID } = ctx.params;
        // for load balancing test - print the sessionID
        console.log(`Received message from ClientID: ${sessionID}; message: ${message}`);

        
        // Get menu contents
        const contextItems = await fetchContext(ctx.broker, sessionID);
        
        let chat;
        if (!sessions.has(sessionID)) {
            chat = await createChat(contextItems);
            sessions.set(sessionID, chat);
        } else {
            chat = sessions.get(sessionID);
        }
        let response;

        // Catch Gemini API errors and log then.
        try {
            response = await chat.sendMessage({
                message: `${message} 
                Kontext: ${JSON.stringify(contextItems)}` 
            });
        } catch (error) {
            console.error("Error communicating with Gemini API:", error);
            throw new MoleculerRetryableError("Failed to communicate with Gemini API", 500, ERR_EXTERNAL_SERVICE);
        }


        const json = safeParseJSON(response.text);
        const answer = json.message;
        const toAdd = json.toAdd;;
        const toDelete = json.toDelete;
        // console.log("Chatbot response:", json);
        await cartOperations(sessionID, toAdd, toDelete, ctx.broker);

        return answer;
    },
};