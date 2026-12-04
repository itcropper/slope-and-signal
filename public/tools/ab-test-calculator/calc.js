/* Slope & Signal A/B test traffic calculator. Two-proportion sample size, normal approximation
   (the same closed form as R's power.prop.test with its default strict=FALSE). */
(function (root) {
  'use strict';
  // Inverse standard normal CDF (Acklam's rational approximation, relative error under 1.2e-9).
  function zq(p) {
    if (!(p > 0 && p < 1)) throw new RangeError('p must be between 0 and 1');
    var a = [-39.69683028665376, 220.9460984245205, -275.9285104469687, 138.3577518672690, -30.66479806614716, 2.506628277459239];
    var b = [-54.47609879822406, 161.5858368580409, -155.6989798598866, 66.80131188771972, -13.28068155288572];
    var c = [-0.007784894002430293, -0.3223964580411365, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783];
    var d = [0.007784695709041462, 0.3224671290700398, 2.445134137142996, 3.754408661907416];
    var lo = 0.02425, x, q, r;
    if (p < lo) { q = Math.sqrt(-2 * Math.log(p)); x = (((((c[0]*q+c[1])*q+c[2])*q+c[3])*q+c[4])*q+c[5]) / ((((d[0]*q+d[1])*q+d[2])*q+d[3])*q+1); }
    else if (p <= 1 - lo) { q = p - 0.5; r = q * q; x = (((((a[0]*r+a[1])*r+a[2])*r+a[3])*r+a[4])*r+a[5])*q / (((((b[0]*r+b[1])*r+b[2])*r+b[3])*r+b[4])*r+1); }
    else { q = Math.sqrt(-2 * Math.log(1 - p)); x = -(((((c[0]*q+c[1])*q+c[2])*q+c[3])*q+c[4])*q+c[5]) / ((((d[0]*q+d[1])*q+d[2])*q+d[3])*q+1); }
    return x;
  }
  // Visitors needed in EACH variant to detect a relative lift `lift` on baseline rate p1.
  function nPerVariant(p1, lift, alpha, power, sides) {
    alpha = alpha == null ? 0.05 : alpha; power = power == null ? 0.8 : power; sides = sides || 2;
    var p2 = p1 * (1 + lift);
    if (!(p1 > 0 && p1 < 1)) throw new RangeError('baseline must be between 0 and 1');
    if (!(lift > 0)) throw new RangeError('lift must be above 0');
    if (!(p2 < 1)) throw new RangeError('lift pushes conversion to 100% or more');
    var za = zq(1 - alpha / sides), zb = zq(power), pb = (p1 + p2) / 2;
    var s = za * Math.sqrt(2 * pb * (1 - pb)) + zb * Math.sqrt(p1 * (1 - p1) + p2 * (1 - p2));
    return s * s / ((p2 - p1) * (p2 - p1));
  }
  // Smallest relative lift detectable with n visitors per variant (bisection).
  function mdeForN(p1, n, alpha, power, sides) {
    var lo = 1e-6, hi = (1 - 1e-9) / p1 - 1;
    if (nPerVariant(p1, hi, alpha, power, sides) > n) return Infinity;
    for (var i = 0; i < 200; i++) { var mid = (lo + hi) / 2; if (nPerVariant(p1, mid, alpha, power, sides) > n) lo = mid; else hi = mid; }
    return hi;
  }
  // Thresholds for the verdict. Ian to confirm.
  var MAX_WEEKS = 6, BIG_LIFT = 0.25, MIN_WEEKS = 2;
  function verdict(weekly, p1, lift, opts) {
    opts = opts || {};
    var n = nPerVariant(p1, lift, opts.alpha, opts.power, opts.sides);
    var weeks = 2 * n / weekly;
    var mde6 = mdeForN(p1, MAX_WEEKS * weekly / 2, opts.alpha, opts.power, opts.sides);
    var bucket = weeks <= MAX_WEEKS ? 'run' : (mde6 <= BIG_LIFT ? 'big_only' : 'dont');
    return { perVariant: Math.ceil(n), total: 2 * Math.ceil(n), weeks: weeks, mdeAtMax: mde6, bucket: bucket };
  }
  var api = { zq: zq, nPerVariant: nPerVariant, mdeForN: mdeForN, verdict: verdict, MAX_WEEKS: MAX_WEEKS, BIG_LIFT: BIG_LIFT, MIN_WEEKS: MIN_WEEKS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.SSCalc = api;
})(this);
