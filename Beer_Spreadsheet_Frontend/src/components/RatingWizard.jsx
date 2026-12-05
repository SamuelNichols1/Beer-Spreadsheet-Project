import { useEffect, useRef, useState } from "react";
import DialGauge from "./DialGauge";
import { getWordForValue } from "../utils/scale";

/**
 * Walks through the rating scales one at a time (one dial on screen), then
 * shows a review screen with a confirm button. The confirm button is a normal
 * submit button, so the surrounding <form> owns the actual save.
 *
 * `scales`: [{ key, label, emoji, min, max, points }]
 * `values`: the rating form, keyed by scale key.
 * `resetKey`: change it to send the wizard back to the first scale.
 */
export default function RatingWizard({
  scales,
  values,
  accent,
  resetKey,
  productSummary,
  details,
  detailsComplete,
  saving,
  error,
  onChange,
  onEditDetails,
}) {
  const reviewStep = scales.length;
  const AUTO_ADVANCE_MS = 600;
  const [step, setStep] = useState(0);
  const [direction, setDirection] = useState("forward");
  const [touched, setTouched] = useState(() => new Set());
  const [prevResetKey, setPrevResetKey] = useState(resetKey);
  const [advancing, setAdvancing] = useState(false);
  // Where the dial was when it was first touched on this visit to a scale.
  const [baseline, setBaseline] = useState(null);
  const advanceTimer = useRef(null);
  const swipeStart = useRef(null);

  useEffect(() => () => clearTimeout(advanceTimer.current), []);

  if (prevResetKey !== resetKey) {
    setPrevResetKey(resetKey);
    setStep(0);
    setTouched(new Set());
    setAdvancing(false);
    setBaseline(null);
  }

  // A scale counts as rated once the user has touched its dial, or when it
  // already holds a score (e.g. editing an existing rating).
  const isRated = (scale) =>
    touched.has(scale.key) || Number(values[scale.key]) > 0;

  const firstUnrated = scales.findIndex((scale) => !isRated(scale));
  const maxReachable = firstUnrated === -1 ? reviewStep : firstUnrated;

  function cancelAdvance() {
    clearTimeout(advanceTimer.current);
    setAdvancing(false);
  }

  function scheduleAdvance(fromStep) {
    clearTimeout(advanceTimer.current);
    setAdvancing(true);
    advanceTimer.current = setTimeout(() => {
      setAdvancing(false);
      setBaseline(null);
      setDirection("forward");
      setStep(fromStep + 1);
    }, AUTO_ADVANCE_MS);
  }

  function goTo(next) {
    cancelAdvance();
    setBaseline(null);
    const target = Math.max(0, Math.min(reviewStep, next));
    setDirection(target >= step ? "forward" : "back");
    setStep(target);
  }

  function handleGrab(scale) {
    cancelAdvance();
    if (!baseline && isRated(scale)) {
      setBaseline({ value: Number(values[scale.key]) || 0 });
    }
  }

  function handleChange(scale, v) {
    setTouched((current) =>
      current.has(scale.key) ? current : new Set(current).add(scale.key),
    );
    onChange(scale.key, v);
  }

  const totalMax = scales.reduce((sum, scale) => sum + scale.max, 0);
  const totalScore = scales.reduce(
    (sum, scale) => sum + (Number(values[scale.key]) || 0),
    0,
  );
  const overall = totalMax ? (totalScore / totalMax) * 100 : 0;

  function onPointerDown(event) {
    if (event.pointerType === "mouse" || !event.isPrimary) return;
    if (event.target.closest(".dial-svg, button")) {
      swipeStart.current = null;
      return;
    }
    swipeStart.current = {
      x: event.clientX,
      y: event.clientY,
      time: event.timeStamp,
    };
  }

  function onPointerUp(event) {
    const start = swipeStart.current;
    swipeStart.current = null;
    if (!start) return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
    if (event.timeStamp - start.time > 700) return;

    if (dx < 0) {
      // Swipe left: next, same rule as the Next button.
      if (step < reviewStep && isRated(scales[step])) goTo(step + 1);
    } else if (step === 0) {
      onEditDetails();
    } else {
      goTo(step - 1);
    }
  }

  const onReview = step === reviewStep;
  const scale = scales[step];

  return (
    <div
      className="wizard"
      style={{ "--dial-accent": accent }}
      onPointerDown={onPointerDown}
      onPointerUp={onPointerUp}
      onPointerCancel={() => (swipeStart.current = null)}
    >
      <ol className="wizard-steps" aria-label="Rating progress">
        {[...scales, { key: "review", label: "Review", emoji: "✅" }].map(
          (s, index) => {
            const rated = index < reviewStep && isRated(s);
            return (
              <li key={s.key}>
                <button
                  type="button"
                  className={`wizard-chip ${index === step ? "current" : ""} ${
                    rated ? "done" : ""
                  }`}
                  disabled={index > maxReachable}
                  aria-current={index === step ? "step" : undefined}
                  onClick={() => goTo(index)}
                >
                  <span className="wizard-chip-emoji" aria-hidden="true">
                    {s.emoji}
                  </span>
                  <span className="wizard-chip-label">{s.label}</span>
                  <span className="wizard-chip-score">
                    {rated ? Number(values[s.key]) || 0 : " "}
                  </span>
                </button>
              </li>
            );
          },
        )}
      </ol>

      {productSummary && <p className="wizard-product">{productSummary}</p>}

      <div className={`wizard-step ${direction}`} key={step}>
        {!onReview ? (
          <>
            <div className="wizard-heading">
              <p className="wizard-count">
                Step {step + 1} of {scales.length}
              </p>
              <h3 className="wizard-scale-name">
                <span aria-hidden="true">{scale.emoji}</span> {scale.label}
              </h3>
              {scale.hint && <p className="wizard-scale-hint">{scale.hint}</p>}
            </div>
            <DialGauge
              value={values[scale.key]}
              min={scale.min}
              max={scale.max}
              accent={accent}
              points={scale.points}
              ariaLabel={`${scale.label}, ${scale.min} to ${scale.max}`}
              onChange={(v) => handleChange(scale, v)}
              previous={baseline ? baseline.value : null}
              onGrab={() => handleGrab(scale)}
              onRelease={() => scheduleAdvance(step)}
            />
            <div
              className={`wizard-advance ${advancing ? "running" : ""}`}
              style={{ "--advance-ms": `${AUTO_ADVANCE_MS}ms` }}
              aria-hidden="true"
            />
          </>
        ) : (
          <>
            <h3 className="wizard-title">Review</h3>
            <dl className="wizard-details">
              {details.map(({ label, value }) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{value || "—"}</dd>
                </div>
              ))}
            </dl>
            {!detailsComplete && (
              <p className="error wizard-warning">
                Some details are missing.{" "}
                <button
                  type="button"
                  className="wizard-link"
                  onClick={onEditDetails}
                >
                  Go to details
                </button>
              </p>
            )}
            <ul className="wizard-review">
              {scales.map((s, index) => (
                <li key={s.key}>
                  <button
                    type="button"
                    className="wizard-review-row"
                    onClick={() => goTo(index)}
                    aria-label={`Edit ${s.label}`}
                  >
                    <span className="wizard-review-label">
                      <span aria-hidden="true">{s.emoji}</span> {s.label}
                    </span>
                    <span className="wizard-review-score">
                      <strong>{Number(values[s.key]) || 0}</strong>
                    </span>
                    <span className="wizard-review-word">
                      {getWordForValue(s.points, Number(values[s.key]) || 0)}
                    </span>
                    <span
                      className="wizard-review-bar"
                      style={{
                        "--fill": `${((Number(values[s.key]) || 0) / s.max) * 100}%`,
                      }}
                    />
                  </button>
                </li>
              ))}
            </ul>
            <p className="wizard-overall">
              Overall <strong>{overall.toFixed(1)}</strong>
            </p>
            {error && <p className="error">{error}</p>}
          </>
        )}
      </div>

      <div className="wizard-nav">
        <button
          type="button"
          className="wizard-secondary"
          onClick={() => goTo(step - 1)}
          disabled={step === 0}
        >
          Back
        </button>
        {!onReview ? (
          <button
            key="next"
            type="button"
            onClick={() => goTo(step + 1)}
            disabled={!isRated(scale)}
          >
            {step === scales.length - 1 ? "Review" : "Next"}
          </button>
        ) : (
          <button
            key="confirm"
            type="submit"
            disabled={saving || !detailsComplete}
          >
            {saving ? "Saving..." : "Confirm & save"}
          </button>
        )}
      </div>
    </div>
  );
}
