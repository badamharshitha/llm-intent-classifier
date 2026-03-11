import os
from router import classify_intent, route_and_respond

# Test messages provided in the spec
TEST_MESSAGES = [
    "how do i sort a list of objects in python?",
    "explain this sql query for me",
    "This paragraph sounds awkward, can you help me fix it?",
    "I'm preparing for a job interview, any tips?",
    "what's the average of these numbers: 12, 45, 23, 67, 34",
    "Help me make this better.",
    "I need to write a function that takes a user id and returns their profile, but also i need help with my resume.",
    "hey",
    "Can you write me a poem about clouds?", # Should be 'unclear'
    "Rewrite this sentence to be more professional.",
    "I'm not sure what to do with my career.",
    "what is a pivot table",
    "fxi thsi bug pls: for i in range(10) print(i)",
    "How do I structure a cover letter?",
    "My boss says my writing is too verbose."
]

class MockMessage:
    def __init__(self, content):
        self.content = content

class MockChoice:
    def __init__(self, content):
        self.message = MockMessage(content)

class MockResponse:
    def __init__(self, content):
        self.choices = [MockChoice(content)]

class MockChatCompletions:
    def create(self, model, messages, **kwargs):
        system_msg = next((m for m in messages if m["role"] == "system"), None)
        user_msg = next((m for m in messages if m["role"] == "user"), None)
        
        # Classification mock
        if system_msg and "classify the user's intent" in system_msg["content"]:
            msg = user_msg["content"].lower()
            if "python" in msg or "sql query" in msg or "bug" in msg or "function" in msg:
                return MockResponse('{"intent": "code", "confidence": 0.95}')
            elif "average" in msg or "pivot table" in msg:
                return MockResponse('{"intent": "data", "confidence": 0.9}')
            elif "awkward" in msg or "rewrite" in msg or "verbose" in msg or "make this better" in msg:
                return MockResponse('{"intent": "writing", "confidence": 0.85}')
            elif "interview" in msg or "career" in msg or "cover letter" in msg:
                return MockResponse('{"intent": "career", "confidence": 0.88}')
            elif "poem" in msg or msg == "hey":
                return MockResponse('{"intent": "unclear", "confidence": 0.6}') # Notice low confidence
            else:
                # Deliberately returning malformed JSON for "hey" or other to test fallback
                if msg == "malformed":
                    return MockResponse('{invalid_json: true')
                return MockResponse('{"intent": "unclear", "confidence": 0.4}')
                
        # Generation mock
        if system_msg and "expert programmer" in system_msg["content"]:
            return MockResponse("```python\n# Assumed code fix or explanation\ndef sorted_objects():\n    pass\n```")
        elif system_msg and "data analyst" in system_msg["content"]:
            return MockResponse("The average of the provided numbers is 36.2. A bar chart would be effective here.")
        elif system_msg and "writing coach" in system_msg["content"]:
            return MockResponse("I notice some passive voice and filler words. You can fix them by...")
        elif system_msg and "career advisor" in system_msg["content"]:
            return MockResponse("Before providing recommendations, what are your long-term goals?")
            
        return MockResponse("Mock response for: " + user_msg["content"])

class MockChat:
    def __init__(self):
        self.completions = MockChatCompletions()

class MockClient:
    def __init__(self):
        self.chat = MockChat()

def run_tests(use_mock=True):
    print(f"Running tests (Mock mode: {use_mock})...")
    
    # Initialize client based on mode
    if use_mock:
        client = MockClient()
    else:
        # Assumes OPENAI_API_KEY is in environment
        import openai
        client = openai.Client()

    for idx, msg in enumerate(TEST_MESSAGES, 1):
        print(f"\n--- Test {idx} ---")
        print(f"User Message : {msg}")
        
        # 1. Classify
        intent_info = classify_intent(msg, client=client)
        print(f"Classification: Intent='{intent_info['intent']}', Confidence={intent_info['confidence']}")
        
        # 2. Route & Respond
        response = route_and_respond(msg, intent_info, client=client)
        print(f"Response     : {response[:100]}..." if len(response) > 100 else f"Response     : {response}")

    print("\n--- Additional Edge Case Testing ---")
    
    print("\nTesting Malformed JSON from LLM:")
    bad_json_info = classify_intent("malformed", client=MockClient())
    print(f"Fallback for malformed JSON: {bad_json_info}")
    
    print("\nTesting with confidence < 0.7 threshold mechanism:")
    low_confidence_info = {"intent": "code", "confidence": 0.5}
    response = route_and_respond("write some code", low_confidence_info, client=MockClient())
    print(f"Response for < 0.7 confidence: {response}")

    print("\nTesting Manual Override:")
    override_info = classify_intent("@data Here is my dataset.", client=MockClient())
    print(f"Manual Override Classification: {override_info}")
    response = route_and_respond("@data Here is my dataset.", override_info, client=MockClient())
    print(f"Response for Manual Override: {response}")

def run_interactive_cli(use_mock=True):
    print("\n================================================")
    print("🤖 Welcome to the AI Persona Router CLI 🤖")
    print("Type your message below (or type 'exit' or 'quit' to stop).")
    print("You can also use '@label' to manually route your request.")
    print("================================================\n")
    
    if use_mock:
        client = MockClient()
        print("[Running in Mock Mode]")
    else:
        import openai
        client = openai.Client()

    while True:
        try:
            user_input = input("\nYou: ")
            if user_input.strip().lower() in ['exit', 'quit']:
                print("Goodbye!")
                break
            if not user_input.strip():
                continue
            
            # 1. Classify
            intent_info = classify_intent(user_input, client=client)
            print(f"\n[System] Classified Intent: {intent_info['intent'].upper()} (Confidence: {intent_info['confidence']})")
            
            # 2. Route & Respond
            response = route_and_respond(user_input, intent_info, client=client)
            print(f"\nAI: {response}\n")
            
        except (KeyboardInterrupt, EOFError):
            print("\nGoodbye!")
            break

if __name__ == "__main__":
    import sys
    # If OPENAI_API_KEY is available, we could test against real API.
    # We will default to mock to ensure the code reliably executes without an API key right now.
    if "--interactive" in sys.argv:
        run_interactive_cli(use_mock=True)
    else:
        run_tests(use_mock=True)
        print("\nTip: Run `python main.py --interactive` to use the interactive CLI!")
