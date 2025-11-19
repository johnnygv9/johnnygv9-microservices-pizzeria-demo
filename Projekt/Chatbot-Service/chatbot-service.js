import { GoogleGenAI } from "@google/genai";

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
  "orderConfirmed": "false",
  "message": "Alles klar, ich bin in allen Sprachen verfügbar!"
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
    return { message: "Entschuldigung, ich konnte das gerade nicht verstehen." };
  }
}

// Create a new chat with initial context
function createChat(contextItems) {
    const contextWithMenu = `Agiere bitte als Chatbot für Luigi's Pizza & Pastaria. Benutze diesen Kontext: 
                                ${contextItems}
                                Antworte in diesem JSON Format: 
                                {
                                    "toAdd": "ITEM_FROM_MENU_CUSTOMER_WANTS_TO_ADD_TO_ORDER" + quantity: NUMBER_OF_ITEMS,
                                    "toDelete": "ITEM_FROM_MENU_CUSTOMER_WANTS_TO_DELETE_FROM_ORDER" + quantity: NUMBER_OF_ITEMS,
                                    "orderConfirmed": "STATUS_OF_THE_ORDER",
                                    "message": ""
                                }
                                und filtere was der Kunde zur Bestellung hinzufügen, bzw entfernen möchte. 
                                Schreibe das JSON Object aus dem menu in "toAdd:", oder "toDelete", mit zusätzlicher Angabe der Menge (quantity) - in From eines neuen key value pair.`;
    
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
        cartContents = await broker.call("order-service.get_order", {id});
    } catch (error) {
        console.error("Error fetching cart contents:", error);
        // Fallback to hardcoded cart content
        cartContents = `Es scheint leider ein Problem mit dem Bestell-Service zu geben. Bitte versuche es später erneut.`;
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
        menuContents = `Es scheint leider ein Problem mit dem Menü-Service zu geben. Bitte versuche es später erneut.`;
    }
    
    return menuContents;
}

async function cartOperations(sessionID, toAdd, toDelete, orderConfirmed, broker) {
    const id = sessionID;
    if (toAdd && toAdd.length > 0) {
        for (const data of toAdd) {
            await broker.call("order-service.update_order", { id, data});
        }
    }
    // if (toDelete && toDelete.length > 0) {
    //     for (const item of toDelete) {
    //         await broker.call("order-service.update_order", { id, item, operation: "delete" });
    //     }
    // }
    // if (orderConfirmed) {
    //     await broker.call("order-service.confirm_order", { id });
    // }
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
        //  Future plan: throw RetryableError for Moleculer to retry
        try {
            response = await chat.sendMessage({
                message: `${message} 
                Kontext: ${JSON.stringify(contextItems)}` 
            });
        } catch (error) {
            console.error("Error communicating with Gemini API:", error);
            return { message: "Entschuldigung, im Moment gibt es ein Problem mit dem Chatbot-Service." };
        }

        console.log(response);
        // if (response.status !== "success") {
        //     console.error("Error from Gemini API:", response);
        //     return { message: "Entschuldigung, im Moment gibt es ein Problem mit dem Chatbot-Service." };
        // }

        const json = safeParseJSON(response.text);
        const answer = json.message;
        const toAdd = json.toAdd;;
        const toDelete = json.toDelete;
        const orderConfirmed = json.orderConfirmed;
        // console.log("Chatbot response:", json);
        await cartOperations(sessionID, toAdd, toDelete, orderConfirmed, ctx.broker);

        // Simulate latency for load testing
        // if (counter % 3 === 0) {
        //     await sleep(3000);
        // }
        // counter++;
        return answer;
    },
};