import { useId } from "react";
import { rupees } from "../../utils/money.js";

/** Choose one option of a product. Native radio buttons, so arrow keys and screen readers just work. */
export default function OptionPicker({ product, value, onChange }) {
  const name = useId();
  const priced = product.variants.some((v) => v.price !== product.variants[0].price);
  return (
    <fieldset className="option-picker">
      <legend>Option</legend>
      <div>
        {product.variants.map((variant) => (
          <label key={variant._id} className={variant.stock < 1 ? "is-out" : undefined}>
            <input type="radio" name={name} checked={value?._id === variant._id} onChange={() => onChange(variant)} />
            <span>
              {variant.name}
              {priced && <small>{rupees(variant.price)}</small>}
              {variant.stock < 1 && <small>Sold out</small>}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
