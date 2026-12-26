import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../context/AuthContext.jsx";
import { reviewsApi } from "../../services/api";

function Stars({ value, size = "normal" }) {
  const rounded = Math.round(value);
  return (
    <span className={`stars ${size}`} aria-label={`${value} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((star) => (
        <span key={star} className={star <= rounded ? "star filled" : "star"}>
          ★
        </span>
      ))}
    </span>
  );
}

export default function ReviewSection({ productId, onSummaryChange }) {
  const { session } = useAuth();
  const [data, setData] = useState({
    summary: { average: 0, count: 0, distribution: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 } },
    reviews: [],
    pagination: { page: 1, totalPages: 1, total: 0 }
  });
  const [loading, setLoading] = useState(true);
  const [sort, setSort] = useState("newest");
  const [ratingFilter, setRatingFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState({ rating: 5, title: "", body: "" });
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function load(nextPage = page, nextSort = sort, nextFilter = ratingFilter) {
    setLoading(true);
    try {
      const result = await reviewsApi.list(productId, { sort: nextSort, rating: nextFilter, page: nextPage });
      setData(result);
      onSummaryChange?.(result.summary);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load(page, sort, ratingFilter);
  }, [productId, page, sort, ratingFilter]);

  async function submit(event) {
    event.preventDefault();
    if (!session || saving) return;
    setSaving(true);
    setError("");
    setMessage("");
    try {
      if (editingId) {
        await reviewsApi.update(session.token, editingId, form);
        setMessage("Review updated.");
        setEditingId(null);
      } else {
        await reviewsApi.create(session.token, productId, form);
        setMessage("Thank you — your review is published.");
      }
      setForm({ rating: 5, title: "", body: "" });
      await load(1, sort, ratingFilter);
      setPage(1);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  function startEdit(review) {
    setEditingId(review.id);
    setForm({ rating: review.rating, title: review.title, body: review.body });
    setMessage("");
    setError("");
  }

  async function remove(id) {
    if (!window.confirm("Delete this review?")) return;
    setError("");
    setMessage("");
    try {
      await reviewsApi.remove(session.token, id);
      setMessage("Review deleted.");
      await load(1, sort, ratingFilter);
      setPage(1);
    } catch (err) {
      setError(err.message);
    }
  }

  const { summary, reviews, pagination } = data;
  const userHasReview = session && reviews.some((r) => r.user?.id === String(session.user.id));

  return (
    <section className="reviews-section" aria-labelledby="reviews-heading">
      <div className="section-head">
        <h2 id="reviews-heading">Reviews & ratings</h2>
        {summary.count > 0 && (
          <div className="rating-overview-inline">
            <strong>{summary.average.toFixed(1)}</strong>
            <Stars value={summary.average} />
            <span>({summary.count})</span>
          </div>
        )}
      </div>

      <div className="reviews-layout">
        <div className="rating-summary-card">
          {summary.count > 0 ? (
            <>
              <div className="rating-big">{summary.average.toFixed(1)}</div>
              <Stars value={summary.average} size="large" />
              <p className="lede">{summary.count} published review(s)</p>
              <div className="rating-bars">
                {[5, 4, 3, 2, 1].map((star) => {
                  const count = summary.distribution?.[star] || 0;
                  const pct = summary.count ? Math.round((count / summary.count) * 100) : 0;
                  return (
                    <button
                      type="button"
                      className="rating-bar-row"
                      key={star}
                      onClick={() => {
                        setRatingFilter(ratingFilter === String(star) ? "all" : String(star));
                        setPage(1);
                      }}
                    >
                      <span>{star}★</span>
                      <span className="rating-track">
                        <span className="rating-fill" style={{ width: `${pct}%` }} />
                      </span>
                      <span className="rating-count">{count}</span>
                    </button>
                  );
                })}
              </div>
            </>
          ) : (
            <p className="lede">No customer reviews yet. Be the first to share your experience.</p>
          )}
        </div>

        <div className="reviews-main">
          {session ? (
            !userHasReview || editingId ? (
              <form className="review-form" onSubmit={submit}>
                <h3>{editingId ? "Edit your review" : "Write a review"}</h3>
                <div className="star-picker" role="radiogroup" aria-label="Select star rating">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      role="radio"
                      aria-checked={form.rating === star}
                      className={star <= form.rating ? "star-btn active" : "star-btn"}
                      onClick={() => setForm({ ...form, rating: star })}
                      aria-label={`${star} star${star > 1 ? "s" : ""}`}
                    >
                      ★
                    </button>
                  ))}
                  <span className="star-label">{form.rating} / 5</span>
                </div>
                <label>
                  Title
                  <input
                    value={form.title}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                    minLength={2}
                    maxLength={120}
                    required
                    placeholder="Short headline"
                  />
                </label>
                <label>
                  Review
                  <textarea
                    value={form.body}
                    onChange={(e) => setForm({ ...form, body: e.target.value })}
                    minLength={5}
                    maxLength={2000}
                    rows={3}
                    required
                    placeholder="Share what you liked or what could be better…"
                  />
                </label>
                {error && <p className="form-error">{error}</p>}
                {message && <p className="success-message">{message}</p>}
                <div className="admin-links">
                  <button className="button" type="submit" disabled={saving}>
                    {saving ? "Saving…" : editingId ? "Update review" : "Submit review"} <span>→</span>
                  </button>
                  {editingId && (
                    <button type="button" className="text-button" onClick={() => { setEditingId(null); setForm({ rating: 5, title: "", body: "" }); }}>
                      Cancel
                    </button>
                  )}
                </div>
              </form>
            ) : (
              message && <p className="success-message">{message}</p>
            )
          ) : (
            <p className="lede">
              <Link className="text-button" to="/account">Sign in</Link> to write a review.
            </p>
          )}

          {summary.count > 0 && (
            <div className="catalog-tools">
              <select
                value={sort}
                onChange={(e) => { setSort(e.target.value); setPage(1); }}
                aria-label="Sort reviews"
              >
                <option value="newest">Most recent</option>
                <option value="highest">Highest rated</option>
                <option value="lowest">Lowest rated</option>
              </select>
              <select
                value={ratingFilter}
                onChange={(e) => { setRatingFilter(e.target.value); setPage(1); }}
                aria-label="Filter reviews by rating"
              >
                <option value="all">All ratings</option>
                {[5, 4, 3, 2, 1].map((s) => (
                  <option key={s} value={String(s)}>{s} stars</option>
                ))}
              </select>
            </div>
          )}

          {loading ? (
            <p className="lede">Loading reviews…</p>
          ) : reviews.length ? (
            <div className="review-list">
              {reviews.map((review) => {
                const isOwner = session && review.user?.id === String(session.user.id);
                return (
                  <article className="review-card" key={review.id}>
                    <div className="review-head">
                      <div>
                        <Stars value={review.rating} />
                        <strong>{review.title}</strong>
                      </div>
                      <span className="review-date">{new Date(review.createdAt).toLocaleDateString()}</span>
                    </div>
                    <p className="review-body">{review.body}</p>
                    <div className="review-footer">
                      <span>{review.user?.name || "Customer"}</span>
                      {review.verifiedPurchase && <span className="badge-verified">Verified purchase</span>}
                      {!review.verifiedPurchase && review.demoOrder && <span className="match-chip">Demo order</span>}
                      {isOwner && (
                        <span className="review-actions">
                          <button type="button" className="text-button" onClick={() => startEdit(review)}>Edit</button>
                          <button type="button" className="text-button" onClick={() => remove(review.id)}>Delete</button>
                        </span>
                      )}
                    </div>
                  </article>
                );
              })}
              {pagination.totalPages > 1 && (
                <div className="admin-links">
                  <button className="text-button" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>← Previous</button>
                  <span>Page {pagination.page} of {pagination.totalPages}</span>
                  <button className="text-button" disabled={page >= pagination.totalPages} onClick={() => setPage((p) => p + 1)}>Next →</button>
                </div>
              )}
            </div>
          ) : summary.count > 0 ? (
            <p className="lede">No reviews match this filter.</p>
          ) : null}
        </div>
      </div>
    </section>
  );
}
