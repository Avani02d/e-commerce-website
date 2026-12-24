import { useState } from "react";
import { Link } from "react-router-dom";
import { askAI } from "../services/api";

const INITIAL_MESSAGE = {
  role: "assistant",
  text: "Hi — I’m your Shopwise+ assistant. Ask about budgets, categories, gifts, or compare products from our live catalog.",
  products: [],
  suggestedQuestions: [
    "Best headphones for studying under ₹2,000",
    "Affordable products for college students",
    "Compare sneakers and canvas tote"
  ]
};

export default function Chatbot() {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState([INITIAL_MESSAGE]);
  const [loading, setLoading] = useState(false);

  async function submitText(rawText) {
    const text = rawText.trim();
    if (!text || loading) return;
    setInput("");
    const priorHistory = messages.slice(-8).map((m) => ({ role: m.role, text: m.text }));
    setMessages((current) => [...current, { role: "user", text, products: [] }]);
    setLoading(true);
    try {
      const result = await askAI(text, priorHistory);
      setMessages((current) => [
        ...current,
        {
          role: "assistant",
          text: result.reply,
          products: Array.isArray(result.products) ? result.products : [],
          suggestedQuestions: Array.isArray(result.suggestedQuestions) ? result.suggestedQuestions : []
        }
      ]);
    } catch (error) {
      setMessages((current) => [...current, { role: "assistant", text: error.message, products: [] }]);
    } finally {
      setLoading(false);
    }
  }

  function send(event) {
    event.preventDefault();
    submitText(input);
  }

  function resetConversation() {
    setMessages([INITIAL_MESSAGE]);
    setInput("");
  }

  const latestSuggestions = [...messages].reverse().find((m) => m.role === "assistant" && m.suggestedQuestions?.length)?.suggestedQuestions || [];

  return (
    <div className="chatbot">
      <button
        className="chat-toggle"
        onClick={() => setOpen(!open)}
        aria-label={open ? "Close AI shopping assistant" : "Open AI shopping assistant"}
        aria-expanded={open}
      >
        {open ? "×" : "✦"}
      </button>
      {open && (
        <section className="chat-panel" aria-label="Shopwise+ AI shopping assistant">
          <div className="chat-header">
            <div className="chat-header-row">
              <strong>Shopwise+ AI</strong>
              <button
                type="button"
                className="chat-reset"
                onClick={resetConversation}
                aria-label="Reset conversation"
                title="Reset conversation"
              >
                ↺
              </button>
            </div>
            <span>Catalog-aware shopping assistant</span>
          </div>
          <div className="chat-messages">
            {messages.map((message, index) => (
              <div className={`chat-bubble-wrap ${message.role}`} key={`${message.role}-${index}`}>
                <p className={`chat-message ${message.role}`}>{message.text}</p>
                {message.products?.length > 0 && (
                  <div className="chat-products">
                    {message.products.map((p) => (
                      <Link
                        to={`/products/${p.id}`}
                        className="chat-product-link"
                        key={p.id}
                        onClick={() => setOpen(false)}
                      >
                        <span>{p.name}</span>
                        <strong>₹{p.price.toLocaleString("en-IN")}</strong>
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            ))}
            {loading && <p className="chat-message assistant">Thinking…</p>}
          </div>
          {!loading && latestSuggestions.length > 0 && (
            <div className="chat-suggestions">
              {latestSuggestions.slice(0, 3).map((q) => (
                <button key={q} type="button" onClick={() => submitText(q)}>
                  {q}
                </button>
              ))}
            </div>
          )}
          <form onSubmit={send} className="chat-form">
            <input
              value={input}
              onChange={(event) => setInput(event.target.value)}
              placeholder="Ask about budgets, gifts, compare…"
              maxLength={1000}
              aria-label="Ask the AI assistant"
            />
            <button type="submit" disabled={loading || !input.trim()} aria-label="Send message">
              ↑
            </button>
          </form>
        </section>
      )}
    </div>
  );
}
