import json
import os
import openai
from typing import Dict, Any

from prompts import SYSTEM_PROMPTS, CLASSIFIER_PROMPT

# Configure default paths
LOG_FILE_PATH = "route_log.jsonl"

def append_to_log(intent: str, confidence: float, user_message: str, final_response: str, log_path: str = LOG_FILE_PATH):
    """
    Appends a routing decision and response to a JSON Lines log file.
    """
    log_entry = {
        "intent": intent,
        "confidence": confidence,
        "user_message": user_message,
        "final_response": final_response
    }
    with open(log_path, "a", encoding="utf-8") as f:
        f.write(json.dumps(log_entry) + "\n")

def get_llm_client() -> openai.Client:
    """Returns the OpenAI client, instantiating it if necessary."""
    # This will automatically use the OPENAI_API_KEY environment variable if it's set
    return openai.Client()

def classify_intent(message: str, client: openai.Client = None) -> Dict[str, Any]:
    """
    Makes a lightweight LLM call to classify the intent of a user message.
    Returns a dictionary parsed from JSON containing 'intent' and 'confidence'.
    Handles malformed responses gracefully.
    """
    if client is None:
        client = get_llm_client()

    default_fallback = {"intent": "unclear", "confidence": 0.0}
    valid_intents = {"code", "data", "writing", "career", "unclear"}

    # Check for Stretch Goal: Manual Override
    message_trimmed = message.strip()
    if message_trimmed.startswith("@"):
        parts = message_trimmed.split(maxsplit=1)
        if len(parts) > 0:
            potential_intent = parts[0][1:].lower()
            if potential_intent in valid_intents:
                return {"intent": potential_intent, "confidence": 1.0}

    try:
        response = client.chat.completions.create(
            model="gpt-3.5-turbo",  # Using a fast, cheap model for classification
            messages=[
                {"role": "system", "content": CLASSIFIER_PROMPT},
                {"role": "user", "content": message}
            ],
            # Use response_format to guarantee valid JSON if the model supports it
            response_format={ "type": "json_object" },
            temperature=0.0,
            max_tokens=50
        )
        
        response_text = response.choices[0].message.content
        
        # Try to parse the resulting text into JSON
        try:
            parsed = json.loads(response_text)
            intent = parsed.get("intent", "unclear")
            confidence = float(parsed.get("confidence", 0.0))
            
            # Enforce intent constraints
            if intent not in valid_intents:
                intent = "unclear"
                
            return {"intent": intent, "confidence": confidence}
        except (json.JSONDecodeError, ValueError, TypeError):
            # If the LLM returns invalid JSON or wrong types, fail gracefully
            return default_fallback

    except Exception as e:
        # Catch unexpected API errors, rate limits, network issues, etc.
        print(f"[Warning] Classification failed due to API error: {e}")
        return default_fallback


def route_and_respond(message: str, intent_info: Dict[str, Any], client: openai.Client = None) -> str:
    """
    Routes the message to the appropriate persona based on classified intent,
    makes a second LLM call, and logs the result.
    """
    if client is None:
        client = get_llm_client()

    intent = intent_info.get("intent", "unclear")
    confidence = intent_info.get("confidence", 0.0)
    
    # Check for stretch goal: Confidence Threshold
    if confidence < 0.7 and intent != "unclear":
        intent = "unclear"

    if intent == "unclear" or intent not in SYSTEM_PROMPTS:
        final_response = "I'm not quite sure how to help with that. Are you asking for help with coding, data analysis, writing, or career advice? Please clarify."
    else:
        system_prompt = SYSTEM_PROMPTS[intent]
        try:
            response = client.chat.completions.create(
                model="gpt-4-turbo",  # Using a more capable model for generation
                messages=[
                    {"role": "system", "content": system_prompt},
                    {"role": "user", "content": message}
                ],
                temperature=0.7,
            )
            final_response = response.choices[0].message.content
        except Exception as e:
            print(f"[Warning] Generation failed due to API error: {e}")
            final_response = "An error occurred while generating the response. Please try again later."

    # Log the interaction
    append_to_log(intent, confidence, message, final_response)
    
    return final_response
