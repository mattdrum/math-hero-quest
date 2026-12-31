window.MH = window.MH || {};

MH.clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
MH.lerp = function (a, b, t) { return a + (b - a) * t; };
MH.rand = function (a, b) { return a + Math.random() * (b - a); };
MH.randi = function (a, b) { return (a + Math.floor(Math.random() * (b - a + 1))); };
MH.pick = function (arr) { return arr[Math.floor(Math.random() * arr.length)]; };
MH.shuffle = function (arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const t = a[i]; a[i] = a[j]; a[j] = t;
  }
  return a;
};
MH.aabb = function (a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
};
MH.approach = function (v, target, delta) {
  if (v < target) return Math.min(target, v + delta);
  if (v > target) return Math.max(target, v - delta);
  return target;
};
MH.gcd = function (a, b) {
  a = Math.abs(a); b = Math.abs(b);
  while (b) { const t = b; b = a % b; a = t; }
  return a || 1;
};
MH.fracStr = function (n, d) {
  if (d < 0) { n = -n; d = -d; }
  const g = MH.gcd(n, d);
  n /= g; d /= g;
  if (d === 1) return String(n);
  return n + "/" + d;
};
MH.formatTime = function (s) {
  s = Math.max(0, s | 0);
  const m = (s / 60) | 0;
  const r = s % 60;
  return m + ":" + (r < 10 ? "0" : "") + r;
};
MH.deepClone = function (o) { return JSON.parse(JSON.stringify(o)); };
