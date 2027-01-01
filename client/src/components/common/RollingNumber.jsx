import { useLayoutEffect, useRef, useState } from "react";
import { useMotion } from "../../context/MotionContext.jsx";
import { rupees } from "../../utils/money.js";

const ROLL_MS = 300;

/** A number whose changed digits roll to the new value. At rest it is plain text. */
export default function RollingNumber({ value, money = false }) {
  const { reduced } = useMotion();
  const last = useRef(value);
  const [from, setFrom] = useState(null);
  const write = (n) => (money ? rupees(n) : String(n));

  // Before the browser paints, so the new value never flashes ahead of its animation.
  useLayoutEffect(() => {
    const before = last.current;
    last.current = value;
    if (reduced || before === value) return undefined;
    setFrom(before);
    const timer = setTimeout(() => setFrom(null), ROLL_MS);
    return () => clearTimeout(timer);
  }, [value, reduced]);

  if (from === null || from === value || reduced) return write(value);
  const next = write(value);
  const old = write(from).padStart(next.length);
  const shift = old.length - next.length;
  return (
    <span className="roll" data-dir={value > from ? "up" : "down"} key={`${from}-${value}`}>
      {[...next].map((char, i) => {
        const was = old[i + shift];
        return (
          <span className="roll-digit" key={i} data-old={was === char ? undefined : was}>
            <span>{char}</span>
          </span>
        );
      })}
    </span>
  );
}
