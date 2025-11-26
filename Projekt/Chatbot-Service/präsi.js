import { Errors } from "moleculer";

const { MoleculerRetryableError } = Errors;
const ERR_EXTERNAL_SERVICE = "ERR_EXTERNAL_SERVICE";
const ERR_PARSING = "ERR_PARSING";

function safeParseTest(text) {
    try {
        // parsing Gemini response
    } catch (error) {
        throw new MoleculerRetryableError("Failed to parse Gemini response", 500, ERR_PARSING);
    }
}

function getChatbotResponse(sessionID, message) {
    try {
        // Communicate with Gemini API
    } catch (error) {
        throw new MoleculerRetryableError("Failed to communicate with Gemini API", 500, ERR_EXTERNAL_SERVICE);
    }
}