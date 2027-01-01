import { useState } from "react";
import { Link } from "react-router-dom";
import { askAI } from "../../services/api";
import { getPrimaryImage } from "../../utils/productMedia.js";
import { IconClose, IconMessage } from "../common/Icons.jsx";
import { rupees } from "../../utils/money.js";

const INITIAL_MESSAGE = {
  role: "assistant",
  text: "Ask about budgets, categories, materials, or side-by-side comparisons. Replies pull directly from the current catalog.",
  products: [],
  suggestedQuestions: [
    "Best headphones for studying under ₹2,000",
    "Affordable products for college students",
    "Compare sneakers and canvas tote"
  ]
};

export default function Chatbot({ open: controlledOpen, setOpen: setControlledOpen }) {
  const [internalOpen, setInternalOpen] = useState(false);
  const open = controlledOpen !== undefined ? controlledOpen : internalOpen;
  const setOpen = setControlledOpen || setInternalOpen;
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

  const latestSuggestions =
    [...messages].reverse().find((m) => m.role === "assistant" && m.suggestedQuestions?.length)?.suggestedQuestions || [];

  return (
    <div className="chatbot">
      <button
        type="button"
        className={`chat-toggle ${open ? "is-open" : ""}`}
        onClick={() => setOpen(!open)}
        aria-label={open ? "Close AI shopping assistant" : "Open AI shopping assistant"}
        aria-expanded={open}
      >
        {open ? <IconClose size={18} /> : (
          <span className="chat-toggle-inner">
            <IconMessage size={16} />
            <span className="chat-toggle-label">Assistant</span>
          </span>
        )}
      </button>

      {open && (
        <section className="chat-panel" aria-label="Shopwise+ shopping assistant">
          <div className="chat-header">
            <div className="chat-header-row">
              <div className="chat-brand">
                <div>
                  <strong>Shopping Assistant</strong>
                  <span>Answers from our catalog</span>
                </div>
              </div>
              <div className="chat-header-actions">
                <button
                  type="button"
                  className="chat-reset"
                  onClick={resetConversation}
                  aria-label="Reset conversation"
                  title="Reset conversation"
                >
                  ↺
                </button>
                <button
                  type="button"
                  className="chat-reset mobile-only"
                  onClick={() => setOpen(false)}
                  aria-label="Close assistant panel"
                >
                  <IconClose size={18} />
                </button>
              </div>
            </div>
          </div>

          <div className="chat-messages">
            {messages.map((message, index) => (
              <div className={`chat-bubble-wrap ${message.role}`} key={`${message.role}-${index}`}>
                <p className={`chat-message ${message.role}`}>{message.text}</p>
                {message.products?.length > 0 && (
                  <div className="chat-products">
                    {message.products.map((p) => {
                      const img = getPrimaryImage(p);
                      return (
                        <Link
                          to={`/products/${p.id}`}
                          className="chat-product-link"
                          key={p.id}
                          onClick={() => setOpen(false)}
                        >
                          {img && <img src={img.url} alt={p.name} className="chat-product-thumb" />}
                          <div className="chat-product-info">
                            <span className="chat-product-name">{p.name}</span>
                            <strong>{rupees(p.price)}</strong>
                          </div>
                        </Link>
                      );
                    })}
                  </div>
                )}
              </div>
            ))}
            {loading && (
              <div className="chat-message assistant typing-indicator" aria-label="Assistant is thinking">
                <span /><span /><span />
              </div>
            )}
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
