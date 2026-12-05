import { useRef, useState } from "react";
import { getWordForValue } from "../utils/scale";

// A 240° speedometer-style dial. Geometry is all in SVG user units so the
// component scales to whatever width it is given.
const SWEEP = 240;
const HALF = SWEEP / 2;
const VB_W = 220;
const VB_H = 176;
const CX = 110;
const CY = 108;
const R = 86;

// Angle is measured clockwise from straight up.
function polar(deg, radius = R) {
  const rad = (deg * Math.PI) / 180;
  return [CX + radius * Math.sin(rad), CY - radius * Math.cos(rad)];
}

const ARC_PATH = (() => {
  const [x0, y0] = polar(-HALF);
  const [x1, y1] = polar(HALF);
  return `M ${x0} ${y0} A ${R} ${R} 0 1 1 ${x1} ${y1}`;
})();

function clamp(n, lo, hi) {
  return Math.max(lo, Math.min(hi, n));
}

export default function DialGauge({
  value,
  min,
  max,
  accent,
  points,
  onChange,
  previous = null,
  onGrab,
  onRelease,
  ariaLabel,
}) {
  const svgRef = useRef(null);
  const lastWord = useRef(null);
  const [dragging, setDragging] = useState(false);

  const numeric = value === "" || value == null ? null : Number(value);
  const current = clamp(numeric ?? min, min, max);
  const fraction = (current - min) / (max - min);
  const angle = -HALF + fraction * SWEEP;
  const word = getWordForValue(points, current);

  // Optional "where it was before" marker.
  const hasPrevious = previous !== null && previous !== current;
  const previousClamped = hasPrevious ? clamp(previous, min, max) : null;
  const previousAngle = hasPrevious
    ? -HALF + ((previousClamped - min) / (max - min)) * SWEEP
    : 0;
  const delta = hasPrevious ? current - previousClamped : 0;

  const span = max - min;
  const minorStep = span <= 20 ? 1 : span <= 50 ? 5 : 10;
  const minorTicks = [];
  for (let v = min; v <= max; v += minorStep) minorTicks.push(v);

  function commit(next) {
    const v = clamp(Math.round(next), min, max);
    const nextWord = getWordForValue(points, v);
    if (lastWord.current !== null && nextWord !== lastWord.current) {
      navigator.vibrate?.(8);
    }
    lastWord.current = nextWord;
    onChange(v);
  }

  function valueFromPointer(event) {
    const rect = svgRef.current.getBoundingClientRect();
    // The svg uses preserveAspectRatio "meet", so account for letterboxing.
    const scale = Math.min(rect.width / VB_W, rect.height / VB_H);
    const x = (event.clientX - rect.left - (rect.width - VB_W * scale) / 2) / scale;
    const y = (event.clientY - rect.top - (rect.height - VB_H * scale) / 2) / scale;
    const deg = (Math.atan2(x - CX, -(y - CY)) * 180) / Math.PI;
    const clamped = clamp(deg, -HALF, HALF);
    return min + ((clamped + HALF) / SWEEP) * span;
  }

  function onPointerDown(event) {
    event.currentTarget.setPointerCapture(event.pointerId);
    onGrab?.();
    setDragging(true);
    commit(valueFromPointer(event));
  }

  function onPointerMove(event) {
    if (!dragging) return;
    commit(valueFromPointer(event));
  }

  function endDrag() {
    setDragging(false);
  }

  function onPointerUp() {
    if (dragging) onRelease?.();
    endDrag();
  }

  function onKeyDown(event) {
    const big = Math.max(1, Math.round(span / 10));
    const moves = {
      ArrowRight: current + 1,
      ArrowUp: current + 1,
      ArrowLeft: current - 1,
      ArrowDown: current - 1,
      PageUp: current + big,
      PageDown: current - big,
      Home: min,
      End: max,
    };
    if (!(event.key in moves)) return;
    event.preventDefault();
    onGrab?.();
    commit(moves[event.key]);
  }

  const [minX, minY] = polar(-HALF, R + 2);
  const [maxX, maxY] = polar(HALF, R + 2);

  return (
    <div className="dial" style={{ "--dial-accent": accent }}>
      {/* The readout sits above the dial: on a phone the thumb comes up from
          below, so anything under or inside the arc gets covered. */}
      <div className="dial-readout" aria-live="polite">
        <span className="dial-readout-value">
          {numeric === null ? "–" : current}
        </span>
        <span className="dial-readout-word">{word}</span>
        <span className="dial-readout-was">
          {hasPrevious
            ? `was ${previousClamped} · ${delta > 0 ? "+" : "−"}${Math.abs(delta)}`
            : " "}
        </span>
      </div>
      <svg
        ref={svgRef}
        className={`dial-svg ${dragging ? "dragging" : ""}`}
        viewBox={`0 0 ${VB_W} ${VB_H}`}
        role="slider"
        tabIndex={0}
        aria-label={ariaLabel}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={current}
        aria-valuetext={word ? `${current}, ${word}` : String(current)}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={endDrag}
        onKeyDown={onKeyDown}
      >
        <path className="dial-track" d={ARC_PATH} pathLength="100" />
        <path
          className="dial-fill"
          d={ARC_PATH}
          pathLength="100"
          strokeDasharray={`${fraction * 100} 200`}
        />

        {minorTicks.map((v) => {
          const deg = -HALF + ((v - min) / span) * SWEEP;
          const [x0, y0] = polar(deg, R - 15);
          const [x1, y1] = polar(deg, R - 10);
          return (
            <line key={v} className="dial-tick" x1={x0} y1={y0} x2={x1} y2={y1} />
          );
        })}
        {(points || []).map((point) => {
          const deg = -HALF + ((point.value - min) / span) * SWEEP;
          const [x0, y0] = polar(deg, R - 21);
          const [x1, y1] = polar(deg, R - 10);
          return (
            <line
              key={`${point.value}-${point.label}`}
              className="dial-tick major"
              x1={x0}
              y1={y0}
              x2={x1}
              y2={y1}
            />
          );
        })}

        {hasPrevious && (
          <g
            className="dial-ghost"
            style={{
              transformOrigin: `${CX}px ${CY}px`,
              transform: `rotate(${previousAngle}deg)`,
            }}
          >
            <circle cx={CX} cy={CY - R} r="9" />
          </g>
        )}

        <g
          className="dial-needle"
          style={{ transformOrigin: `${CX}px ${CY}px`, transform: `rotate(${angle}deg)` }}
        >
          <line x1={CX} y1={CY} x2={CX} y2={CY - (R - 26)} />
          <circle className="dial-knob" cx={CX} cy={CY - R} r="12" />
        </g>
        <circle className="dial-hub" cx={CX} cy={CY} r="8" />

        <text className="dial-end" x={minX} y={minY + 14} textAnchor="middle">
          {min}
        </text>
        <text className="dial-end" x={maxX} y={maxY + 14} textAnchor="middle">
          {max}
        </text>
      </svg>


      <div className="dial-nudge">
        <button
          type="button"
          className="dial-nudge-btn"
          aria-label="Decrease"
          onClick={() => {
            onGrab?.();
            commit(current - 1);
          }}
          disabled={current <= min}
        >
          −
        </button>
        <button
          type="button"
          className="dial-nudge-btn"
          aria-label="Increase"
          onClick={() => {
            onGrab?.();
            commit(current + 1);
          }}
          disabled={current >= max}
        >
          +
        </button>
      </div>
    </div>
  );
}
