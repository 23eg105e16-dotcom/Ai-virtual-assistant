require("dotenv").config();
const express = require("express");
const cors = require("cors");
const OpenAI = require("openai");
const path = require("path");

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname)));

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

// Store conversation history per session
const conversationHistory = {};

app.post("/chat", async (req, res) => {
  const { message, sessionId } = req.body;

  if (!message) {
    return res.status(400).json({ error: "Message is required" });
  }

  const id = sessionId || "default";

  if (!conversationHistory[id]) {
    conversationHistory[id] = [
      {
        role: "system",
        content:
          "You are a helpful, friendly, and intelligent AI virtual assistant. Answer clearly and concisely.",
      },
    ];
  }

  conversationHistory[id].push({ role: "user", content: message });

  // Keep only last 20 messages to avoid token overflow
  if (conversationHistory[id].length > 21) {
    conversationHistory[id] = [
      conversationHistory[id][0],
      ...conversationHistory[id].slice(-20),
    ];
  }

  try {
    const completion = await openai.chat.completions.create({
      model: "gpt-3.5-turbo",
      messages: conversationHistory[id],
      max_tokens: 500,
      temperature: 0.7,
    });

    const reply = completion.choices[0].message.content;
    conversationHistory[id].push({ role: "assistant", content: reply });

    res.json({ reply });
  } catch (error) {
    console.error("OpenAI Error:", error.message);
    res.status(500).json({ error: "Failed to get response from AI. Check your API key." });
  }
});

app.delete("/chat/:sessionId", (req, res) => {
  delete conversationHistory[req.params.sessionId];
  res.json({ message: "Conversation cleared" });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`✅ AI Virtual Assistant running at http://localhost:${PORT}`);
});
