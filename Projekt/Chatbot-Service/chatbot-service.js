import { GoogleGenAI } from "@google/genai";

const genai = new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
});

const sessions = new Map();

let menuContents;

const chatBotFirstResponse = `{
                                    "toAdd": "[]",
                                    "toDelete": "[]",
                                    "orderConfirmed": false,
                                    "totalPrice": 0,
                                    "message": "Alles klar, ich bin ein echter Italiener!"
                                }`;


function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function createChat(menuContent) {
    const contextWithMenu = `Agiere bitte als Chatbot für Luigi's Pizza & Pastaria. Benutze dieses menü: ${menuContent}
                                Antworte außerdem in diesem Format: 
                                {
                                    "toAdd": "ITEM_FROM_MENU_CUSTOMER_WANTS_TO_ADD_TO_ORDER",
                                    "toDelete": "ITEM_FROM_MENU_CUSTOMER_WANTS_TO_DELETE_FROM_ORDER",
                                    "orderConfirmed": "STATUS_OF_THE_ORDER",
                                    "totalPrice": THE_TOTAL_PRICE_SO_FAR,
                                    "message": ""
                                }
                                und filtere was der Kunde zur Bestellung hinzufügen, bzw entfernen möchte. 
                                Schreibe das JSON Object aus dem menu in "toAdd:", oder "toDelete".
                                Falls das gleiche Object mehrmals hinzugefügt, oder gelöscht werden muss, schreibe es genauso oft in "toAdd", bzw "toDelete".`;
    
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

let counter = 0;

async function getMenuContents(broker) {
    if (!menuContents) {
        try {
            // Call the menu service through Moleculer broker
            menuContents = await broker.call("menu-service.getMenu");
        } catch (error) {
            console.error("Error fetching menu:", error);
            // Fallback to hardcoded menu
            menuContents = `1. Margherita Pizza - Tomato sauce, mozzarella, fresh basil - €8.00
2. Spaghetti Carbonara - Spaghetti, eggs, pancetta, pecorino cheese - €10.00
3. Lasagna - Layers of pasta, meat sauce, béchamel, parmesan - €12.00
4. Tiramisu - Coffee-soaked ladyfingers, mascarpone cream, cocoa powder - €6.00
5. Bruschetta - Grilled bread, tomatoes, garlic, basil, olive oil - €5.00`;
        }
    }
    return menuContents;
}

export const name = "chatbot-service";
export const actions = {
    async getResponse(ctx) {
        const { message, sessionID } = ctx.params;
        
        // Get menu contents
        const currentMenuContents = await getMenuContents(ctx.broker);
        
        let chat;
        if (!sessions.has(sessionID)) {
            chat = await createChat(currentMenuContents);
            sessions.set(sessionID, chat);
        } else {
            chat = sessions.get(sessionID);
        }
        const response = await chat.sendMessage({
            message: message,
        });

        const json = JSON.parse(response.text.replace("json", " ").replaceAll("`", " ").trim());

        const answer = json.message;
        console.log("Chatbot response:", json);

        if (counter % 3 === 0) {
            await sleep(3000);
        }
        counter++;
        return answer;
    },
};