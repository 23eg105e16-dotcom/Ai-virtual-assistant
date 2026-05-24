const chatBox = document.getElementById("chatBox");
const userInput = document.getElementById("userInput");
const sendBtn = document.getElementById("sendBtn");
const micBtn = document.getElementById("micBtn");
const typingIndicator = document.getElementById("typingIndicator");
const voiceStatus = document.getElementById("voiceStatus");
const clearBtn = document.getElementById("clearBtn");

// Unique session ID for this browser tab
const sessionId = "session_" + Math.random().toString(36).substr(2, 9);

let isListening = false;
let recognition = null;

// ─── Speech Recognition Setup ───────────────────────────────────────────────
const SpeechRecognition =
  window.SpeechRecognition || window.webkitSpeechRecognition;

if (SpeechRecognition) {
  recognition = new SpeechRecognition();
  recognition.lang = "en-US";
  recognition.interimResults = false;
  recognition.maxAlternatives = 1;

  recognition.onresult = (event) => {
    const transcript = event.results[0][0].transcript;
    userInput.value = transcript;
    stopListening();
    sendMessage();
  };

  recognition.onerror = (event) => {
    console.error("Speech error:", event.error);
    stopListening();
    if (event.error === "not-allowed") {
      addMessage("⚠️ Microphone access denied. Please allow microphone in browser settings.", "bot", true);
    }
  };

  recognition.onend = () => {
    if (isListening) stopListening();
  };
} else {
  micBtn.title = "Voice not supported in this browser";
  micBtn.style.opacity = "0.4";
  micBtn.disabled = true;
}

// ─── Text-to-Speech ──────────────────────────────────────────────────────────
function speak(text) {
  if (!window.speechSynthesis) return;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.rate = 1;
  utterance.pitch = 1;
  utterance.volume = 1;
  // Prefer a natural English voice if available
  const voices = window.speechSynthesis.getVoices();
  const preferred = voices.find(
    (v) => v.lang === "en-US" && v.name.includes("Google")
  ) || voices.find((v) => v.lang === "en-US") || voices[0];
  if (preferred) utterance.voice = preferred;
  window.speechSynthesis.speak(utterance);
}

// ─── Mic Controls ────────────────────────────────────────────────────────────
function startListening() {
  if (!recognition) return;
  isListening = true;
  micBtn.classList.add("listening");
  micBtn.textContent = "🔴";
  voiceStatus.style.display = "block";
  recognition.start();
}

function stopListening() {
  isListening = false;
  micBtn.classList.remove("listening");
  micBtn.textContent = "🎤";
  voiceStatus.style.display = "none";
  try { recognition.stop(); } catch (_) {}
}

micBtn.addEventListener("click", () => {
  if (isListening) {
    stopListening();
  } else {
    startListening();
  }
});

// ─── UI Helpers ───────────────────────────────────────────────────────────────
function getTime() {
  return new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function addMessage(text, sender, isError = false) {
  const msgDiv = document.createElement("div");
  msgDiv.classList.add("message", sender === "user" ? "user-message" : "bot-message");
  if (isError) msgDiv.classList.add("error-message");

  const bubble = document.createElement("div");
  bubble.classList.add("message-bubble");
  bubble.innerHTML = text.replace(/\n/g, "<br>");

  const time = document.createElement("div");
  time.classList.add("message-time");
  time.textContent = getTime();

  msgDiv.appendChild(bubble);
  msgDiv.appendChild(time);
  chatBox.appendChild(msgDiv);
  chatBox.scrollTop = chatBox.scrollHeight;
}

function setLoading(loading) {
  sendBtn.disabled = loading;
  typingIndicator.style.display = loading ? "flex" : "none";
  if (loading) chatBox.scrollTop = chatBox.scrollHeight;
}

// ─── Send Message ─────────────────────────────────────────────────────────────
async function sendMessage() {
  const message = userInput.value.trim();
  if (!message) return;

  addMessage(message, "user");
  userInput.value = "";
  setLoading(true);

  try {
    const response = await fetch("http://localhost:3000/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message, sessionId }),
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "Server error");
    }

    addMessage(data.reply, "bot");
    speak(data.reply);
  } catch (error) {
    console.error("Error:", error);
    addMessage(
      "❌ " + (error.message.includes("fetch")
        ? "Cannot connect to server. Make sure the server is running (`node server.js`)."
        : error.message),
      "bot",
      true
    );
  } finally {
    setLoading(false);
  }
}

// ─── Clear Conversation ───────────────────────────────────────────────────────
clearBtn.addEventListener("click", async () => {
  try {
    await fetch(`http://localhost:3000/chat/${sessionId}`, { method: "DELETE" });
  } catch (_) {}
  chatBox.innerHTML = "";
  addMessage("🗑️ Conversation cleared. How can I help you?", "bot");
  window.speechSynthesis && window.speechSynthesis.cancel();
});

// ─── Event Listeners ──────────────────────────────────────────────────────────
sendBtn.addEventListener("click", sendMessage);

userInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && !e.shiftKey) {
    e.preventDefault();
    sendMessage();
  }
});

// Load voices (some browsers need this trigger)
window.speechSynthesis && window.speechSynthesis.getVoices();
