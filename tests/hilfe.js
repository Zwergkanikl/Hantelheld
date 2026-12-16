export function gleich(a, b, msg = '') {
  const A = JSON.stringify(a), B = JSON.stringify(b);
  if (A !== B) throw new Error(`${msg} erwartet ${B}, bekommen ${A}`);
}
export function nahe(a, b, eps = 0.01, msg = '') {
  if (typeof a !== 'number' || Math.abs(a - b) > eps) throw new Error(`${msg} erwartet ≈${b}, bekommen ${a}`);
}
export function wahr(x, msg = 'erwartet wahr') { if (!x) throw new Error(msg); }
