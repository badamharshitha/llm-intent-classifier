const http = require('http');
const fs = require('fs');
const path = require('path');
const { classify_intent, route_and_respond } = require('./router.js');

// Mock client exactly like the one in main.js
class MockClient {
    constructor() {
        this.chat = {
            completions: {
                create: async (opts) => {
                    const sysMsg = opts.messages.find(m => m.role === 'system');
                    const usrMsg = opts.messages.find(m => m.role === 'user');
                    const msg = usrMsg.content.toLowerCase();

                    if (sysMsg && sysMsg.content.includes("classify the user's intent")) {
                        if (msg.includes("python") || msg.includes("sql query") || msg.includes("bug") || msg.includes("function") || msg.includes("code")) {
                            return { choices: [{ message: { content: '{"intent": "code", "confidence": 0.95}' } }] };
                        } else if (msg.includes("average") || msg.includes("pivot table") || msg.includes("dataset")) {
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
                        return { choices: [{ message: { content: "```python\n# Assumed code fix\ndef hello_world():\n    print('Hello World')\n```" } }] };
                    } else if (sysMsg && sysMsg.content.includes("data analyst")) {
                        return { choices: [{ message: { content: "The data shows a clearly positive trend. A bar chart would be highly effective here." } }] };
                    } else if (sysMsg && sysMsg.content.includes("writing coach")) {
                        return { choices: [{ message: { content: "I notice some passive voice and filler words in your sentence. To improve clarity..." } }] };
                    } else if (sysMsg && sysMsg.content.includes("career advisor")) {
                        return { choices: [{ message: { content: "Before providing specific career recommendations, what are your long term 5-year goals?" } }] };
                    }

                    return { choices: [{ message: { content: "Here's the result of your request." } }] };
                }
            }
        };
    }
}

const mockClient = new MockClient();

const server = http.createServer(async (req, res) => {
    if (req.method === 'GET' && (req.url === '/' || req.url === '/index.html')) {
        res.writeHead(200, { 'Content-Type': 'text/html' });
        fs.createReadStream(path.join(__dirname, 'index.html')).pipe(res);
    } else if (req.method === 'POST' && req.url === '/chat') {
        let body = '';
        req.on('data', chunk => body += chunk.toString());
        req.on('end', async () => {
            try {
                const parsed = JSON.parse(body);
                // 1. Classify intent
                const intentInfo = await classify_intent(parsed.message, mockClient);
                // 2. Generate response
                const responseText = await route_and_respond(parsed.message, intentInfo, mockClient);

                res.writeHead(200, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({
                    intent: intentInfo.intent,
                    confidence: intentInfo.confidence,
                    response: responseText
                }));
            } catch (err) {
                res.writeHead(500);
                res.end(JSON.stringify({ error: err.message }));
            }
        });
    } else {
        res.writeHead(404);
        res.end("Not Found");
    }
});

const PORT = 3000;
server.listen(PORT, () => {
    console.log(`\n==============================================`);
    console.log(`🚀 Web Interface Running!`);
    console.log(`👉 Open http://localhost:${PORT} in your browser.`);
    console.log(`==============================================\n`);
});
