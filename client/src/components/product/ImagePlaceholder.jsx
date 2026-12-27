/** Stands in for a picture that is still being made. Never appears in the live shop. */
export default function ImagePlaceholder({ name, small = false }) {
  if (small) return <span className="image-placeholder is-small" role="img" aria-label={`${name}: development placeholder`} />;
  return (
    <span className="image-placeholder" role="img" aria-label={`${name}: development placeholder, picture not ready`}>
      <strong>Development placeholder</strong>
      <span>Picture not ready</span>
    </span>
  );
}
