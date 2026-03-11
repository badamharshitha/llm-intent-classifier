const fs = require('fs');
const { SYSTEM_PROMPTS, CLASSIFIER_PROMPT } = require('./prompts.js');

const LOG_FILE_PATH = 'route_log.jsonl';

function appendToLog(intent, confidence, user_message, final_response, logPath = LOG_FILE_PATH) {
    const logEntry = {
        intent,
        confidence,
        user_message,
        final_response
    };
    fs.appendFileSync(logPath, JSON.stringify(logEntry) + '\n', 'utf8');
}

// Mock implementation of classify_intent for testing
async function classify_intent(message, client) {
    const defaultFallback = { intent: "unclear", confidence: 0.0 };
    const validIntents = ["code", "data", "writing", "career", "unclear"];

    // Check for Stretch Goal: Manual Override
    const messageTrimmed = message.trim();
    if (messageTrimmed.startsWith('@')) {
        const parts = messageTrimmed.split(/\s+/);
        if (parts.length > 0) {
            const potentialIntent = parts[0].substring(1).toLowerCase();
            if (validIntents.includes(potentialIntent)) {
                return { intent: potentialIntent, confidence: 1.0 };
            }
        }
    }

    try {
        const response = await client.chat.completions.create({
            model: "gpt-3.5-turbo",
            messages: [
                { role: "system", content: CLASSIFIER_PROMPT },
                { role: "user", content: message }
            ],
            response_format: { type: "json_object" },
            temperature: 0.0
        });

        const responseText = response.choices[0].message.content;

        try {
            const parsed = JSON.parse(responseText);
            let intent = parsed.intent || "unclear";
            const confidence = parseFloat(parsed.confidence) || 0.0;

            if (!validIntents.includes(intent)) {
                intent = "unclear";
            }

            return { intent, confidence };
        } catch (e) {
            return defaultFallback;
        }
    } catch (e) {
        return defaultFallback;
    }
}

async function route_and_respond(message, intentInfo, client) {
    let { intent, confidence } = intentInfo;

    if (confidence < 0.7 && intent !== "unclear") {
        intent = "unclear";
    }

    let final_response;

    if (intent === "unclear" || !SYSTEM_PROMPTS[intent]) {
        final_response = "I'm not quite sure how to help with that. Are you asking for help with coding, data analysis, writing, or career advice? Please clarify.";
    } else {
        const systemPrompt = SYSTEM_PROMPTS[intent];
        try {
            const response = await client.chat.completions.create({
                model: "gpt-4-turbo",
                messages: [
                    { role: "system", content: systemPrompt },
                    { role: "user", content: message }
                ],
                temperature: 0.7
            });
            final_response = response.choices[0].message.content;
        } catch (e) {
            final_response = "An error occurred while generating the response.";
        }
    }

    appendToLog(intent, confidence, message, final_response);
    return final_response;
}

module.exports = {
    classify_intent,
    route_and_respond
};
