const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = process.env.PORT || 3000;
const OPENAI_API_KEY = process.env.OPENAI_API_KEY;
const MODEL = process.env.OPENAI_MODEL || 'gpt-4.1-mini';

const mimeTypes = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8'
};

function sendJson(res, statusCode, body) {
  res.writeHead(statusCode, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(body));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', (chunk) => {
      data += chunk;
      if (data.length > 1_000_000) {
        req.destroy();
        reject(new Error('Payload too large'));
      }
    });
    req.on('end', () => resolve(data));
    req.on('error', reject);
  });
}

function fallbackReply(message) {
  const cleaned = String(message || '').trim();
  if (!cleaned) {
    return 'Please type a message and I will do my best to help.';
  }

  const lower = cleaned.toLowerCase();
  if (lower.includes('hello') || lower.includes('hi')) {
    return 'Hello! 👋 I am your AI web chat bot. Ask me anything.';
  }
  if (lower.includes('name')) {
    return 'I am a simple AI web chat bot running in a Node.js app.';
  }

  return `You said: "${cleaned}"\n\nHere is a quick AI-style response: break your request into steps, solve one step at a time, and verify the result.`;
}

async function getAiReply(userMessage) {
  if (!OPENAI_API_KEY) {
    return {
      reply: fallbackReply(userMessage),
      source: 'fallback'
    };
  }

  const prompt = [
    'You are a concise and friendly chat assistant in a demo web app.',
    'Keep responses short unless the user asks for detail.',
    `User message: ${userMessage}`
  ].join('\n');

  const response = await fetch('https://api.openai.com/v1/responses', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${OPENAI_API_KEY}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      model: MODEL,
      input: prompt
    })
  });

  if (!response.ok) {
    const errText = await response.text();
    return {
      reply: `OpenAI API error (${response.status}). Falling back locally.`,
      source: 'error',
      detail: errText
    };
  }

  const data = await response.json();
  const outputText = data.output_text || 'No response text returned.';

  return {
    reply: outputText,
    source: 'openai'
  };
}

const server = http.createServer(async (req, res) => {
  try {
    if (req.method === 'POST' && req.url === '/api/chat') {
      const raw = await readBody(req);
      const body = JSON.parse(raw || '{}');
      const message = body.message;

      if (typeof message !== 'string') {
        return sendJson(res, 400, { error: 'message must be a string' });
      }

      const result = await getAiReply(message);
      return sendJson(res, 200, result);
    }

    const filePath = req.url === '/' ? '/index.html' : req.url;
    const safePath = path.normalize(filePath).replace(/^\.\.(\/|\\|$)/, '');
    const absolutePath = path.join(__dirname, 'public', safePath);

    if (!absolutePath.startsWith(path.join(__dirname, 'public'))) {
      res.writeHead(403);
      res.end('Forbidden');
      return;
    }

    fs.readFile(absolutePath, (err, content) => {
      if (err) {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Not Found');
        return;
      }

      const ext = path.extname(absolutePath);
      const mime = mimeTypes[ext] || 'application/octet-stream';
      res.writeHead(200, { 'Content-Type': mime });
      res.end(content);
    });
  } catch (error) {
    sendJson(res, 500, {
      error: 'Server error',
      detail: error.message
    });
  }
});

server.listen(PORT, () => {
  console.log(`AI web chat bot running on http://localhost:${PORT}`);
});
