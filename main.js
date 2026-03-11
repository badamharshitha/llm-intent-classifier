const { classify_intent, route_and_respond } = require('./router.js');

const TEST_MESSAGES = [
    "how do i sort a list of objects in python?",
    "explain this sql query for me",
    "This paragraph sounds awkward, can you help me fix it?",
    "I'm preparing for a job interview, any tips?",
    "what's the average of these numbers: 12, 45, 23, 67, 34",
    "Help me make this better.",
    "I need to write a function that takes a user id and returns their profile, but also i need help with my resume.",
    "hey",
    "Can you write me a poem about clouds?",
    "Rewrite this sentence to be more professional.",
    "I'm not sure what to do with my career.",
    "what is a pivot table",
    "fxi thsi bug pls: for i in range(10) print(i)",
    "How do I structure a cover letter?",
    "My boss says my writing is too verbose."
];

// Mock OpenAI client
class MockClient {
    constructor() {
        this.chat = {
            completions: {
                create: async (opts) => {
                    const sysMsg = opts.messages.find(m => m.role === 'system');
                    const usrMsg = opts.messages.find(m => m.role === 'user');
                    const msg = usrMsg.content.toLowerCase();

                    if (sysMsg && sysMsg.content.includes("classify the user's intent")) {
                        if (msg.includes("python") || msg.includes("sql query") || msg.includes("bug") || msg.includes("function")) {
                            return { choices: [{ message: { content: '{"intent": "code", "confidence": 0.95}' } }] };
                        } else if (msg.includes("average") || msg.includes("pivot table")) {
                            return { choices: [{ message: { content: '{"intent": "data", "confidence": 0.9}' } }] };
                        } else if (msg.includes("awkward") || msg.includes("rewrite") || msg.includes("verbose") || msg.includes("make this better")) {
                            return { choices: [{ message: { content: '{"intent": "writing", "confidence": 0.85}' } }] };
                        } else if (msg.includes("interview") || msg.includes("career") || msg.includes("cover letter") || msg.includes("resume")) {
                            return { choices: [{ message: { content: '{"intent": "career", "confidence": 0.88}' } }] };
                        } else if (msg.includes("hey") || msg.includes("poem")) {
                            return { choices: [{ message: { content: '{"intent": "unclear", "confidence": 0.6}' } }] };
                        } else if (msg === "malformed") {
                            return { choices: [{ message: { content: '{invalid_json: true' } }] };
                        } else {
                            return { choices: [{ message: { content: '{"intent": "unclear", "confidence": 0.4}' } }] };
                        }
                    }

                    if (sysMsg && sysMsg.content.includes("expert programmer")) {
                        return { choices: [{ message: { content: "```python\n# Assumed code fix\n```" } }] };
                    } else if (sysMsg && sysMsg.content.includes("data analyst")) {
                        return { choices: [{ message: { content: "The average is 36.2." } }] };
                    } else if (sysMsg && sysMsg.content.includes("writing coach")) {
                        return { choices: [{ message: { content: "I notice some passive voice." } }] };
                    } else if (sysMsg && sysMsg.content.includes("career advisor")) {
                        return { choices: [{ message: { content: "What are your long term goals?" } }] };
                    }

                    return { choices: [{ message: { content: "Mock response." } }] };
                }
            }
        };
    }
}

async function runTests() {
    const client = new MockClient();

    for (let i = 0; i < TEST_MESSAGES.length; i++) {
        const msg = TEST_MESSAGES[i];
        console.log(`\nTest ${i + 1}: ${msg}`);

        let intentInfo = await classify_intent(msg, client);
        console.log(`Classified: `, intentInfo);

        let response = await route_and_respond(msg, intentInfo, client);
        console.log(`Response: ${response}`);
    }

    console.log(`\nTesting edge cases:`);
    let badJson = await classify_intent("malformed", client);
    console.log(`Malformed JSON fallback: `, badJson);

    console.log(`\nTesting Manual Override:`);
    let overrideInfo = await classify_intent("@data Here is my dataset.", client);
    console.log(`Manual Override Classification: `, overrideInfo);
    let overrideResp = await route_and_respond("@data Here is my dataset.", overrideInfo, client);
    console.log(`Response for Manual Override: ${overrideResp}`);
}

async function runInteractiveCli() {
    const readline = require('readline');
    const rl = readline.createInterface({
        input: process.stdin,
        output: process.stdout
    });

    const client = new MockClient();
    console.log("\n================================================");
    console.log("🤖 Welcome to the AI Persona Router CLI 🤖");
    console.log("Type your message below (or type 'exit' or 'quit' to stop).");
    console.log("You can also use '@label' to manually route your request.");
    console.log("================================================\n");
    console.log("[Running in Mock Mode]");

    const promptUser = () => {
        rl.question('\nYou: ', async (userInput) => {
            if (['exit', 'quit'].includes(userInput.trim().toLowerCase())) {
                console.log('Goodbye!');
                rl.close();
                return;
            }
            if (!userInput.trim()) {
                promptUser();
                return;
            }

            // 1. Classify
            const intentInfo = await classify_intent(userInput, client);
            console.log(`\n[System] Classified Intent: ${intentInfo.intent.toUpperCase()} (Confidence: ${intentInfo.confidence})`);

            // 2. Route & Respond
            const response = await route_and_respond(userInput, intentInfo, client);
            console.log(`\nAI: ${response}\n`);

            promptUser();
        });
    };

    promptUser();
}

if (process.argv.includes('--interactive')) {
    runInteractiveCli();
} else {
    runTests().then(() => {
        console.log("\nTip: Run `node main.js --interactive` to use the interactive CLI!");
    });
}
