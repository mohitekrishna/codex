# AI Web Chat Bot

A simple web chat bot app with:

- A browser chat UI.
- A Node.js backend endpoint (`/api/chat`).
- Optional OpenAI integration when `OPENAI_API_KEY` is set.
- Local fallback response logic when no API key is configured.

## Run

```bash
npm start
```

Open: `http://localhost:3000`

## Optional real AI responses

```bash
export OPENAI_API_KEY="your_key_here"
export OPENAI_MODEL="gpt-4.1-mini" # optional
npm start
```
