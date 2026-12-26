export default function SceneFallback({ src, alt, className = "", note = "", eager = true }) {
  return (
    <div className={`scene-fallback ${className}`}>
      <img
        src={src}
        alt={alt}
        width="800"
        height="800"
        loading={eager ? "eager" : "lazy"}
        fetchPriority={eager ? "high" : undefined}
        decoding="async"
      />
      {note && <span className="scene-note">{note}</span>}
    </div>
  );
}
