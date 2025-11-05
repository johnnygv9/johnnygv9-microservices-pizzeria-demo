const GoogleGenAI = require("@google/genai").GoogleGenAI;

const genai = new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
});

const sessions = new Map();

const menuContents = `1. Margherita Pizza - Tomato sauce, mozzarella, fresh basil - €8.00
2. Spaghetti Carbonara - Spaghetti, eggs, pancetta, pecorino cheese - €10.00
3. Lasagna - Layers of pasta, meat sauce, béchamel, parmesan - €12.00
4. Tiramisu - Coffee-soaked ladyfingers, mascarpone cream, cocoa powder - €6.00
5. Bruschetta - Grilled bread, tomatoes, garlic, basil, olive oil - €5.00`;

const chatBotContext = `Agiere bitte als Chatbot für Luigi's Pizza & Pastaria. Benutze dieses menü: " + ${menuContents}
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
const chatBotFirstResponse = `{
                                    "toAdd": "[]",
                                    "toDelete": "[]",
                                    "orderConfirmed": false,
                                    "totalPrice": 0,
                                    "message": "Alles klar, ich bin ein echter Italiener!"
                                }`;

function createChat() {
    return genai.chats.create({
        model: "gemini-2.5-flash",
        history: [
            {
                role: "user",
                parts: [{ text: chatBotContext }]
            },
            {
                role: "model",
                parts: [{ text: chatBotFirstResponse }]
            },
        ]
    });
}


module.exports = {
    name: "chatbot-service",
    actions: {
        async getResponse(ctx) {
            const { message } = ctx.params;
            let chat;
            if (!sessions.has(ctx.meta.sessionID)) {
                chat = await createChat();
                sessions.set(ctx.meta.sessionID, chat);
            } else {
                chat = sessions.get(ctx.meta.sessionID);
            }
            const response = await chat.sendMessage({
                message: message,
            })

            const json = JSON.parse(response.text.replace("json", " ").replaceAll("`", " ").trim());

            const answer = json.message;
            console.log("Chatbot response:", json);
            return answer;
        },
    },
};