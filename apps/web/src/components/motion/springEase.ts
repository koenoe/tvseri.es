/**
 * A spring as a CSS curve, for the tokens written out in `ease.ts` (only
 * their test draws it, so no page ships the maths)
 */

/** Where a spring from 0 to 1 is after `t` seconds (damping fraction at most 1) */
const springAt = (response: number, dampingFraction: number, t: number) => {
  const natural = (2 * Math.PI) / response;
  if (dampingFraction >= 1) {
    return 1 - (1 + natural * t) * Math.exp(-natural * t);
  }
  const damped = natural * Math.sqrt(1 - dampingFraction ** 2);
  const decay = dampingFraction * natural;
  return (
    1 -
    Math.exp(-decay * t) *
      (Math.cos(damped * t) + (decay / damped) * Math.sin(damped * t))
  );
};

/**
 * The same spring as a CSS `linear()` curve over `ms`, for Web Animations
 * and CSS: 17 points, the last on 1 (the spring is within 0.5% of rest by
 * then).
 */
export const springEase = (
  response: number,
  dampingFraction: number,
  ms: number,
) => {
  const steps = 16;
  const points = Array.from({ length: steps + 1 }, (_, i) =>
    i === steps
      ? 1
      : Number(
          springAt(
            response,
            dampingFraction,
            (i / steps) * (ms / 1000),
          ).toFixed(3),
        ),
  );
  return `linear(${points.join(', ')})`;
};
