window.MH = window.MH || {};

MH.MathGen = {};

MH.MathGen._choice = function (prompt, answer, distractors, topic, extra) {
  const ans = String(answer);
  const seen = {};
  seen[ans] = true;
  const ds = [];
  (distractors || []).forEach(function (d) {
    const parts = String(d).split("/");
    const s = parts.length === 2 ? MH.fracStr(+parts[0], +parts[1]) : String(d);
    if (!seen[s] && s !== "NaN" && s !== "undefined" && s !== "") {
      seen[s] = true;
      ds.push(s);
    }
  });
  let guard = 0;
  while (ds.length < 3 && guard++ < 40) {
    let fake;
    if (typeof answer === "number" || /^-?\d+(\.\d+)?$/.test(ans)) {
      const n = Number(ans);
      fake = String(Math.round((n + MH.pick([-3, -2, -1, 1, 2, 3, 10, -10])) * 100) / 100);
    } else if (ans.indexOf("/") >= 0) {
      fake = MH.fracStr(MH.randi(1, 8), MH.randi(2, 9));
    } else {
      fake = MH.pick(["<", ">", "="]);
    }
    if (!seen[fake]) { seen[fake] = true; ds.push(fake); }
  }
  const need = (extra && extra.choiceCount) ? extra.choiceCount - 1 : 3;
  const choices = MH.shuffle([ans].concat(ds.slice(0, need)));
  return Object.assign({
    prompt: prompt,
    answer: ans,
    choices: choices,
    topic: topic,
    typedOk: true
  }, extra || {});
};

MH.MathGen._nums = function (diff, easyMax, midMax, hardMax) {
  if (diff <= 3) return easyMax;
  if (diff <= 6) return midMax;
  return hardMax;
};

MH.MathGen.add = function (diff) {
  const max = MH.MathGen._nums(diff, 10, 40, 120);
  const a = MH.randi(diff <= 2 ? 1 : 4, max);
  const b = MH.randi(1, max);
  const ans = a + b;
  const distract = [a + b + 1, a + b - 1, a + b + 10, a + b - 10, a * b === ans ? a + b + 2 : a * b, Math.abs(a - b), a + b + 9];
  if ((a % 10) + (b % 10) >= 10) distract.push(a + b - 10); // forgot carry
  return MH.MathGen._choice(a + " + " + b + " = ?", ans, distract, "add");
};

MH.MathGen.sub = function (diff) {
  const max = MH.MathGen._nums(diff, 10, 40, 120);
  let a = MH.randi(diff <= 2 ? 2 : 6, max);
  let b = MH.randi(1, diff <= 3 ? a : max);
  if (diff <= 4 && b > a) { const t = a; a = b; b = t; }
  if (diff >= 7 && Math.random() < 0.45) { /* allow negative results on hard via negatives topic mostly */ }
  if (b > a && diff < 7) { const t = a; a = b; b = t; }
  const ans = a - b;
  const distract = [a - b + 1, a - b - 1, a + b, b - a, a - b + 10, a - b - 10, Math.abs(a - b) + 2];
  if ((a % 10) < (b % 10)) distract.push(a - b + 10); // borrow error
  return MH.MathGen._choice(a + " − " + b + " = ?", ans, distract, "sub");
};

MH.MathGen.mul = function (diff) {
  const aMax = diff <= 4 ? 5 : diff <= 6 ? 10 : 12;
  const bMax = diff <= 4 ? 5 : diff <= 7 ? 10 : 12;
  const a = MH.randi(2, aMax);
  const b = MH.randi(2, bMax);
  const ans = a * b;
  const distract = [a * (b + 1), a * (b - 1) || a, (a + 1) * b, a + b, a * b + a, a * b - b, a * b + 1, a * b - 1];
  return MH.MathGen._choice(a + " × " + b + " = ?", ans, distract, "mul");
};

MH.MathGen.div = function (diff) {
  const b = MH.randi(2, diff <= 5 ? 5 : diff <= 7 ? 10 : 12);
  const q = MH.randi(2, diff <= 5 ? 5 : diff <= 7 ? 10 : 12);
  const a = b * q;
  const distract = [q + 1, q - 1, q + 2, b, a - b, q * 2, Math.floor(a / (b + 1)) || 1, a - q];
  return MH.MathGen._choice(a + " ÷ " + b + " = ?", q, distract, "div");
};

MH.MathGen.missing = function (diff) {
  const kind = MH.pick(diff <= 3 ? ["add", "sub"] : ["add", "sub", "mul", "div"]);
  if (kind === "add") {
    const x = MH.randi(1, MH.MathGen._nums(diff, 9, 20, 40));
    const b = MH.randi(1, MH.MathGen._nums(diff, 9, 20, 40));
    const sum = x + b;
    if (Math.random() < 0.5) return MH.MathGen._choice("? + " + b + " = " + sum, x, [x + 1, x - 1, sum, b, sum + b, x + 2], "missing");
    return MH.MathGen._choice(x + " + ? = " + sum, b, [b + 1, b - 1, sum, x, sum + x], "missing");
  }
  if (kind === "sub") {
    const x = MH.randi(4, MH.MathGen._nums(diff, 12, 24, 50));
    const b = MH.randi(1, x - 1);
    const d = x - b;
    if (Math.random() < 0.5) return MH.MathGen._choice("? − " + b + " = " + d, x, [d, b, x + 1, x - 1, d + b + 1], "missing");
    return MH.MathGen._choice(x + " − ? = " + d, b, [b + 1, d, x, b - 1, x - d + 1], "missing");
  }
  if (kind === "mul") {
    const x = MH.randi(2, diff <= 6 ? 8 : 12);
    const b = MH.randi(2, diff <= 6 ? 8 : 12);
    const p = x * b;
    return MH.MathGen._choice(b + " × ? = " + p, x, [x + 1, x - 1, p, b, x + 2, Math.floor(p / (b + 1))], "missing");
  }
  const x = MH.randi(2, 10);
  const b = MH.randi(2, 10);
  const p = x * b;
  return MH.MathGen._choice(p + " ÷ ? = " + x, b, [b + 1, x, p, b - 1, x + 1], "missing");
};

MH.MathGen.frac = function (diff) {
  const denoms = diff <= 5 ? [2, 3, 4, 5, 6, 8] : [2, 3, 4, 5, 6, 8, 10, 12];
  const mode = MH.pick(diff <= 5 ? ["simp", "addsame", "compare"] : ["simp", "addsame", "adddiff", "mul", "of"]);
  if (mode === "simp") {
    const d = MH.pick(denoms);
    const n = MH.randi(1, d - 1);
    const k = MH.randi(2, diff <= 6 ? 3 : 5);
    const ans = MH.fracStr(n, d);
    return MH.MathGen._choice("Simplify " + (n * k) + "/" + (d * k), ans, [n + "/" + d, (n * k) + "/" + d, n + "/" + (d * k), MH.fracStr(n + 1, d), MH.fracStr(n, d + 1)], "frac");
  }
  if (mode === "addsame") {
    const d = MH.pick(denoms);
    const a = MH.randi(1, d - 1);
    const b = MH.randi(1, d - a);
    const ans = MH.fracStr(a + b, d);
    return MH.MathGen._choice(a + "/" + d + " + " + b + "/" + d + " = ?", ans, [
      (a + b) + "/" + (d + d),
      (a + b) + "/" + d,
      MH.fracStr(a + b, d + 1),
      a + "/" + d,
      MH.fracStr(Math.abs(a - b) || 1, d)
    ], "frac");
  }
  if (mode === "adddiff") {
    const d1 = MH.pick([2, 3, 4, 5]);
    const d2 = MH.pick([2, 3, 4, 6]);
    const a = MH.randi(1, d1 - 1);
    const b = MH.randi(1, d2 - 1);
    const num = a * d2 + b * d1;
    const den = d1 * d2;
    const ans = MH.fracStr(num, den);
    return MH.MathGen._choice(a + "/" + d1 + " + " + b + "/" + d2 + " = ?", ans, [
      (a + b) + "/" + (d1 + d2),
      (a + b) + "/" + (d1 * d2),
      MH.fracStr(a * b, d1 * d2),
      MH.fracStr(num + 1, den),
      a + "/" + d1
    ], "frac");
  }
  if (mode === "mul") {
    const d1 = MH.pick([2, 3, 4, 5]);
    const d2 = MH.pick([2, 3, 4]);
    const a = MH.randi(1, d1 - 1);
    const b = MH.randi(1, d2 - 1);
    const ans = MH.fracStr(a * b, d1 * d2);
    return MH.MathGen._choice(a + "/" + d1 + " × " + b + "/" + d2 + " = ?", ans, [
      MH.fracStr(a + b, d1 + d2),
      MH.fracStr(a * b, d1 + d2),
      MH.fracStr(a + b, d1 * d2),
      a + "/" + d1
    ], "frac");
  }
  if (mode === "of") {
    const d = MH.pick([2, 3, 4, 5]);
    const n = MH.randi(1, d - 1);
    const whole = d * MH.randi(2, 6);
    const ans = (n * whole) / d;
    return MH.MathGen._choice(n + "/" + d + " of " + whole + " = ?", ans, [whole / d, n * whole, ans + 1, ans - 1, n + whole], "frac");
  }
  const d = MH.pick(denoms);
  const a = MH.randi(1, d);
  const b = MH.randi(1, d);
  const left = a / d, right = b / d;
  const ans = left === right ? "=" : left > right ? ">" : "<";
  return MH.MathGen._choice(a + "/" + d + "  ?  " + b + "/" + d, ans, ["<", ">", "="], "frac", { typedOk: false, choiceCount: 3 });
};

MH.MathGen.dec = function (diff) {
  const places = diff <= 6 ? 1 : 2;
  const scale = places === 1 ? 10 : 100;
  const a = MH.randi(1, diff <= 6 ? 40 : 80) / scale;
  const b = MH.randi(1, diff <= 6 ? 40 : 80) / scale;
  const A = Math.round(a * scale) / scale;
  const B = Math.round(b * scale) / scale;
  const op = MH.pick(diff <= 6 ? ["+", "−"] : ["+", "−", "×"]);
  let ans, prompt, distract;
  if (op === "+") {
    ans = Math.round((A + B) * scale) / scale;
    prompt = A + " + " + B + " = ?";
    distract = [ans + 0.1, ans - 0.1, Math.round((A + B) * 10) / 10, A + B + 1, Math.abs(A - B)];
  } else if (op === "−") {
    const hi = Math.max(A, B), lo = Math.min(A, B);
    ans = Math.round((hi - lo) * scale) / scale;
    prompt = hi + " − " + lo + " = ?";
    distract = [ans + 0.1, ans - 0.1, hi + lo, lo - hi, ans + 1];
  } else {
    const X = A;
    const Y = MH.randi(2, 6);
    ans = Math.round(X * Y * scale) / scale;
    prompt = X + " × " + Y + " = ?";
    distract = [X + Y, ans + 0.1, ans - 1, X * (Y + 1), Math.round(X * Y)];
  }
  distract = distract.map(function (n) { return String(Math.round(n * 100) / 100); });
  return MH.MathGen._choice(prompt, String(ans), distract, "dec");
};

MH.MathGen.order = function (diff) {
  const a = MH.randi(2, diff <= 6 ? 6 : 9);
  const b = MH.randi(2, diff <= 6 ? 6 : 9);
  const c = MH.randi(1, diff <= 6 ? 8 : 12);
  const kind = MH.pick(["muladd", "addmul", "paren", "divadd"]);
  if (kind === "muladd") {
    const ans = a + b * c;
    return MH.MathGen._choice(a + " + " + b + " × " + c + " = ?", ans, [(a + b) * c, a + b + c, a * b + c, a + b * c + 1, a * b * c], "order");
  }
  if (kind === "addmul") {
    const ans = a * b + c;
    return MH.MathGen._choice(a + " × " + b + " + " + c + " = ?", ans, [a * (b + c), a + b + c, a * b * c, ans + 1, a * c + b], "order");
  }
  if (kind === "paren") {
    const ans = (a + b) * c;
    return MH.MathGen._choice("(" + a + " + " + b + ") × " + c + " = ?", ans, [a + b * c, a + b + c, a * b * c, ans + c, a * b + c], "order");
  }
  const d = MH.pick([2, 3, 4, 5]);
  const q = MH.randi(2, 6);
  const n = d * q;
  const ans = n / d + c;
  return MH.MathGen._choice(n + " ÷ " + d + " + " + c + " = ?", ans, [q + c - 1, n / d * c, n / d - c, ans + 1, q + c + d], "order");
};

MH.MathGen.neg = function (diff) {
  const a = MH.randi(1, diff <= 8 ? 10 : 16);
  const b = MH.randi(1, diff <= 8 ? 10 : 16);
  const kind = MH.pick(["add", "sub", "mul", "subneg"]);
  if (kind === "add") {
    const ans = -a + b;
    return MH.MathGen._choice("(−" + a + ") + " + b + " = ?", ans, [-(a + b), a + b, a - b, ans + 1, ans - 1], "neg");
  }
  if (kind === "sub") {
    const ans = a - (-b);
    return MH.MathGen._choice(a + " − (−" + b + ") = ?", ans, [a - b, -(a + b), a + b - 1, -a - b, ans + 2], "neg");
  }
  if (kind === "mul") {
    const ans = -a * b;
    return MH.MathGen._choice("(−" + a + ") × " + b + " = ?", ans, [a * b, -(a + b), a * b * -1 + 1, -a - b, a - b], "neg");
  }
  const ans = -a - b;
  return MH.MathGen._choice("(−" + a + ") − " + b + " = ?", ans, [-(a - b), a + b, -a + b, a - b, ans + 1], "neg");
};

MH.MathGen.alg = function (diff) {
  const x = MH.randi(2, diff <= 8 ? 9 : 12);
  const a = MH.randi(2, diff <= 8 ? 6 : 9);
  const b = MH.randi(1, 12);
  const kind = MH.pick(["axb", "xa", "twostep"]);
  if (kind === "axb") {
    const rhs = a * x + b;
    return MH.MathGen._choice(a + "x + " + b + " = " + rhs + ".  x = ?", x, [x + 1, x - 1, rhs - b, a + b, Math.floor(rhs / a), x + 2], "alg");
  }
  if (kind === "xa") {
    const rhs = x + a;
    return MH.MathGen._choice("x + " + a + " = " + rhs + ".  x = ?", x, [rhs, a, x + 1, rhs + a, x - 1], "alg");
  }
  const rhs = a * (x + b);
  return MH.MathGen._choice(a + "(x + " + b + ") = " + rhs + ".  x = ?", x, [x + b, rhs / a, x + 1, b, x - 1, a + b], "alg");
};

MH.MathGen.word = function(diff){
  const kind=MH.pick(diff<=3?["add","sub"]:diff<=6?["add","sub","mul","div"]:["mul","div","twostep","frac"]);
  function story(intro,ask,calculation,answer,others){
    return MH.MathGen._choice(intro+" "+ask,answer,others,"word",{story:[intro,ask],calculation});
  }
  const small=diff<=3?9:20;
  if(kind==="add"){
    const a=MH.randi(2,small),b=MH.randi(2,small);
    return story("You have "+a+" coins and find "+b+".","How many coins now?",a+" + "+b,a+b,[a+b+1,a+b-1,a*b,Math.abs(a-b),a+b+10]);
  }
  if(kind==="sub"){
    const a=MH.randi(6,small+4),b=MH.randi(1,a-1);
    return story("You have "+a+" coins and spend "+b+".","How many coins are left?",a+" − "+b,a-b,[a-b+1,a+b,b,a-b-1,a]);
  }
  const a=MH.randi(2,diff>=7?12:6),b=MH.randi(2,diff>=7?10:6),total=a*b;
  if(kind==="mul")return story(a+" carts hold "+b+" gems each.","How many gems in all?",a+" × "+b,total,[a+b,total+a,total-b,total+1]);
  if(kind==="div")return story(a+" heroes share "+total+" coins equally.","How many coins does each get?",total+" ÷ "+a,b,[b+1,a,total-a,b*2,b-1]);
  if(kind==="twostep"){
    const c=MH.randi(2,9);
    return story(a+" bags hold "+b+" coins each.","You find "+c+" more. How many now?",a+" × "+b+" + "+c,total+c,[total,a+b+c,a*(b+c),total+c+1,total-c]);
  }
  const d=MH.pick([2,4,5]),part=MH.randi(3,8),whole=d*part;
  return story("A rope is "+whole+" m long.","How many metres is 1/"+d+" of it?","1/"+d+" of "+whole,part,[whole-part,d,whole/2,part+1,whole]);
};

  MH.MathGen.compare = function (diff) {
  if (diff >= 5 && Math.random() < 0.4) {
    const d1 = MH.pick([2, 3, 4, 5, 6]);
    const d2 = MH.pick([2, 3, 4, 5, 8]);
    const a = MH.randi(1, d1);
    const b = MH.randi(1, d2);
    const L = a / d1, R = b / d2;
    const ans = Math.abs(L - R) < 1e-9 ? "=" : L > R ? ">" : "<";
    return MH.MathGen._choice(a + "/" + d1 + "   ?   " + b + "/" + d2, ans, ["<", ">", "="], "compare", { typedOk: false, choiceCount: 3 });
  }
  const max = MH.MathGen._nums(diff, 12, 40, 99);
  let left, right, prompt;
  if (diff <= 3 || Math.random() < 0.45) {
    left = MH.randi(1, max);
    right = MH.randi(1, max);
    prompt = left + "   ?   " + right;
  } else if (Math.random() < 0.5) {
    const a = MH.randi(2, 12), b = MH.randi(2, 12);
    left = a + b;
    right = left + MH.pick([-3, -2, -1, 0, 1, 2, 3]);
    prompt = a + "+" + b + "   ?   " + right;
  } else {
    const x = MH.randi(2, 9), y = MH.randi(2, 9);
    left = x * y;
    right = left + MH.pick([-y, -2, -1, 0, 1, 2, y]);
    prompt = x + "×" + y + "   ?   " + right;
  }
  const ans = left === right ? "=" : left > right ? ">" : "<";
  return MH.MathGen._choice(prompt, ans, ["<", ">", "="], "compare", { typedOk: false, choiceCount: 3 });
};

MH.MathGen.pattern = function (diff) {
  const kind = MH.pick(diff <= 3 ? ["arith", "arith"] : ["arith", "geo", "skip", "fib"]);
  if (kind === "arith") {
    const start = MH.randi(1, diff <= 3 ? 8 : 20);
    const step = MH.randi(diff <= 3 ? 1 : 2, diff <= 3 ? 3 : 9);
    const seq = [start, start + step, start + 2 * step, start + 3 * step];
    const ans = start + 4 * step;
    return MH.MathGen._choice(seq.join(", ") + ", ?", ans, [ans + step, ans - step, seq[3] + 1, ans + 1, start + 5 * step], "pattern");
  }
  if (kind === "geo") {
    const start = MH.randi(1, 4);
    const r = MH.pick([2, 3]);
    const seq = [start, start * r, start * r * r, start * r * r * r];
    const ans = start * Math.pow(r, 4);
    return MH.MathGen._choice(seq.join(", ") + ", ?", ans, [seq[3] + r, seq[3] * r + r, ans + start, seq[3] + seq[2], ans / r], "pattern");
  }
  if (kind === "skip") {
    const start = MH.randi(0, 5) * 5;
    const seq = [start, start + 5, start + 10, start + 15];
    const ans = start + 20;
    return MH.MathGen._choice(seq.join(", ") + ", ?", ans, [ans + 5, ans - 5, start + 15, ans + 1, start + 25], "pattern");
  }
  const a = MH.randi(1, 5), b = MH.randi(2, 6);
  const seq = [a, b, a + b, a + 2 * b];
  const ans = seq[2] + seq[3];
  return MH.MathGen._choice(seq.join(", ") + ", ?", ans, [seq[3] + seq[2] + 1, seq[3] * 2, seq[3] + 1, ans - 1, a + b], "pattern");
};

MH.MathGen.GENERATORS = {
  add: MH.MathGen.add,
  sub: MH.MathGen.sub,
  mul: MH.MathGen.mul,
  div: MH.MathGen.div,
  missing: MH.MathGen.missing,
  frac: MH.MathGen.frac,
  dec: MH.MathGen.dec,
  order: MH.MathGen.order,
  neg: MH.MathGen.neg,
  alg: MH.MathGen.alg,
  word: MH.MathGen.word,
  compare: MH.MathGen.compare,
  pattern: MH.MathGen.pattern
};

// A short direction plus the actual question, shared by every play surface.
// Keep the original equation for checking, scoring and targeted hints.
MH.MathGen.lines=function(q){
  if(q.story)return q.story;
  if(q.lines)return q.lines;
  const p=String(q.prompt||q.banner||"").trim().replace(/\s+/g," ").replace(/^Which sign\?\s*/,"");
  if(!q.topic)return ["",p];
  if(["<",">","="].includes(q.answer))return ["Which sign goes between them?",p.replace(/([+×])/g," $1 ")];
  const [a,b]=p.match(/\d+/g)||[];
  if(q.topic==="mul")return ["How many in "+a+" groups of "+b+"?",p];
  if(q.topic==="div")return ["How many groups of "+b+" make "+a+"?",p];
  if(q.topic==="alg")return ["What is the value of x?",p.replace(/\.\s*x = \?$/,"")];
  if(q.topic==="missing")return [p.includes("×")?a+" times what number makes "+b+"?":
    p.includes("÷")?a+" divided by what number is "+b+"?":"What number is missing?",p];
  if(q.topic==="pattern")return ["What number comes next?",p];
  if(q.topic==="frac"&&p.startsWith("Simplify"))return ["Write this fraction in simplest form.",p.slice(9)+" = ?"];
  if(q.topic==="frac")return [p.includes("×")?"Multiply the fractions.":p.includes(" of ")?"Find this part of the whole.":"Add the fractions.",p];
  if(q.topic==="order")return [p.includes("(")?"Do the part in brackets first.":p.includes("÷")?"Divide before adding.":"Multiply before adding.",p];
  if(q.topic==="neg")return [p.includes("×")?"Multiply. Check the sign.":p.includes("− (−")?"Subtract a negative number.":"Which number do you get?",p];
  if(q.topic==="dec")return [p.includes("×")?"Multiply the decimal.":p.includes("+")?"Add the decimals.":"Subtract the decimals.",p];
  return [q.topic==="add"?"How many altogether?":q.topic==="sub"?"What is the difference?":"Find the answer.",p];
};

MH.MathGen.bannerOf = function (problem) {
  if (problem.banner) return problem.banner;
  let p = String(problem.prompt || "").replace(/\s+/g, " ").trim();
  if (problem.topic === "compare" || problem.answer === "<" || problem.answer === ">" || problem.answer === "=") {
    return "Which sign?  " + p;
  }
  p = p.replace(/\.  x = \?$/, ",  x = ?");
  return p;
};

MH.MathGen.forGroup = function (topics, diff, count) {
  count = Math.max(2, count | 0);
  let problem = MH.MathGen.generate(topics, diff);
  let guard = 0;
  while (problem.choices.length < count && guard++ < 10) problem = MH.MathGen.generate(topics, diff);
  const correct = String(problem.answer);
  const wrong = [];
  problem.choices.forEach(function (c) {
    const s = String(c);
    if (s !== correct && wrong.indexOf(s) < 0) wrong.push(s);
  });
  let pad = 1;
  while (wrong.length < count - 1 && pad < 30) {
    const n = Number(correct);
    let fake;
    if (correct === "<" || correct === ">" || correct === "=") fake = MH.pick(["<", ">", "="]);
    else if (!isNaN(n) && /^-?\d+(\.\d+)?$/.test(correct)) fake = String(n + (pad % 2 ? pad : -pad));
    else if (correct.indexOf("/") >= 0) fake = MH.fracStr(pad, pad + 1);
    else fake = String(pad);
    if (fake !== correct && wrong.indexOf(fake) < 0) wrong.push(fake);
    pad++;
  }
  problem.groupChoices = MH.shuffle([correct].concat(wrong.slice(0, count - 1)));
  problem.banner = MH.MathGen.bannerOf(problem);
  return problem;
};

// Keep the question and its hint. Draw only from its original distractors
// so fractions, comparisons and word problems keep their intended format.
MH.MathGen.retryChoices = function (q, previous) {
  const answer = String(q.answer);
  const others = MH.shuffle(previous.filter(s => s !== answer));
  const spare = q.choices.map(String).filter(s => !previous.includes(s) && s !== answer);
  if (spare.length && others.length) others[0] = MH.pick(spare);
  const choices = MH.shuffle([answer, ...others]);
  // Even a comparison with just three signs should visibly change. Swapping
  // the two distractors keeps every position equally likely to be correct.
  if (choices.every((s,i) => s === previous[i]) && choices.length > 1) {
    const i = choices.indexOf(others[0]);
    const j = choices.indexOf(others[1] ?? answer);
    [choices[i], choices[j]] = [choices[j], choices[i]];
  }
  return choices;
};

MH.MathGen.generate = function (topics, diff) {
  const pool = (topics && topics.length ? topics : ["add", "sub"]).filter(function (t) {
    return MH.MathGen.GENERATORS[t];
  });
  const topic = MH.pick(pool.length ? pool : ["add"]);
  const d = MH.clamp(diff | 0, 1, 10);
  try {
    return MH.MathGen.GENERATORS[topic](d);
  } catch (e) {
    return MH.MathGen.add(d);
  }
};

MH.MathGen.normalizeTyped = function (raw) {
  return String(raw || "").trim().replace(/\s+/g, "").replace("−", "-").replace("÷", "/");
};

MH.MathGen.check = function (problem, given) {
  const g = MH.MathGen.normalizeTyped(given);
  const a = MH.MathGen.normalizeTyped(problem.answer);
  if (g === a) return true;
  if (problem.topic === "compare" || problem.answer === "<" || problem.answer === ">" || problem.answer === "=") {
    return g === a;
  }
  const gn = Number(g), an = Number(a);
  if (!isNaN(gn) && !isNaN(an) && Math.abs(gn - an) < 1e-6) return true;
  if (g.indexOf("/") >= 0 && a.indexOf("/") >= 0) {
    const gp = g.split("/"), ap = a.split("/");
    if (gp.length === 2 && ap.length === 2) {
      return MH.fracStr(+gp[0], +gp[1]) === MH.fracStr(+ap[0], +ap[1]);
    }
  }
  if (g.indexOf("/") >= 0 && !isNaN(an)) {
    const gp = g.split("/");
    if (gp.length === 2 && +gp[1]) return Math.abs(+gp[0] / +gp[1] - an) < 1e-6;
  }
  return false;
};

// Only called after a committed miss. The retry still needs a fresh landing.
MH.feedback=function(q,guess){
  const p=q.calculation||q.prompt||"",v=Number(guess);
  if(q.kind==="gear"){
    const rise=q.target-q.start;
    return q.product?q.turns+" × "+q.rate+" m = "+rise+" m":
      (q.start?q.target+" − "+q.start+" = "+rise+".  ":"")+rise+" ÷ "+q.rate+" = "+q.turns+" turns";
  }
  if(q.kind==="scale")return q.offset+" + "+guess+" = "+(q.offset+v)+".  Target "+q.total+" needs +"+q.answer+".";
  if(q.kind==="dock")return q.from+" m "+(q.down?"+":"−")+" "+q.distance+" m = "+q.target+" m depth";
  if(q.kind==="rail"){
    if(q.compare){
      const i=q.taken.length-1,k=q.taken[i],pair=q.pairs[i];
      const value=str=>{const [a,op,b]=str.split(" ");return op==="+"?+a + +b:a-b};
      return pair[k]+" = "+value(pair[k])+"   <   "+value(pair[1-k])+" = "+pair[1-k];
    }
    const steps=q.taken.map((d,i)=>q.pairs[i][d]);
    return steps.join(" + ").replace(" + -"," − ")+" = "+v+".  Target "+q.target+".";
  }
  const [a,b]=Array.from(p.matchAll(/\d+/g),m=>Number(m[0]));
  if(Number.isFinite(v)&&b!=null){
    if(q.topic==="div"||q.topic==="word"&&p.includes("÷")){
      const gap=a-v*b;
      const tip=Math.abs(gap)===b?(gap>0?"Add":"Remove")+" one "+b+".":"Aim for "+a+".";
      return v+" × "+b+" = "+v*b+". "+tip;
    }
    if(q.topic==="missing")return p.replace("?",q.answer)+"   •   "+MH.hint({...q,misses:2});
    if(q.topic==="mul")return MH.hint({...q,misses:2});
    if(["add","sub"].includes(q.topic)&&b>1)return MH.hint({...q,misses:2});
  }
  return MH.hint(q)||"Check the new choices and jump again.";
};

MH.hint = function(q) {
  const p = q.topic==="word" ? q.calculation||q.banner||q.prompt : q.prompt;
  const stuck = q.misses>=2;
  if (["<",">","="].includes(q.answer))
    return p.includes("/") ? "Use a common denominator, then compare the tops." : "The open end faces the larger number.";
  if (q.topic === "word") {
    if (p.includes(" of ")) return "Split the rope into equal pieces using the bottom number.";
    if (p.includes("×") && p.includes("+")) return "Multiply bags by coins per bag, then add the extra coins.";
    const topic=p.includes("×")?"mul":p.includes("÷")?"div":p.includes("−")?"sub":"add";
    if(topic==="div")return "Divide the coins equally among the heroes.";
    if(topic==="mul")return "Multiply the number of carts by the gems in each.";
    return MH.hint({prompt:p,topic,misses:q.misses});
  }
  if (q.topic === "frac") {
    if (p.startsWith("Simplify")) return "Divide top and bottom by the same factor.";
    if (p.includes("×")) return "Multiply the tops, then multiply the bottoms.";
    if (p.includes(" of ")) return "Divide by the bottom, then multiply by the top.";
    return "Match the denominators, then add the tops.";
  }
  if (q.topic === "add" || q.topic === "sub") {
    let [a,b] = p.match(/\d+/g).map(Number);
    if(q.topic==="add" && b>a)[a,b]=[b,a];
    const ones = b % 10, tens = b - ones;
    const op = q.topic === "add" ? "+" : "−";
    if(stuck && b>1){
      const adding=q.topic==="add";
      const toTen=adding?10-a%10:a%10;
      const step=tens&&ones?tens:toTen>0&&toTen<b?toTen:Math.floor(b/2);
      return a+" "+op+" "+step+" = "+(adding?a+step:a-step)+". Now "+(adding?"add ":"subtract ")+(b-step)+".";
    }
    if (tens && ones) return "Try " + a + " " + op + " " + tens + " first, then " + op + " " + ones + ".";
    if (q.topic === "add") return "Start at " + a + " and count up " + b + ".";
    return "Count back " + b + " from " + a + ".";
  }
  if(!stuck&&q.topic==="mul"){
    const [a,b]=p.match(/\d+/g);
    return "Count "+a+" equal groups of "+b+".";
  }
  if(!stuck&&q.topic==="div"){
    const [a,b]=p.match(/\d+/g);
    return "What number times "+b+" makes "+a+"?";
  }
  if (stuck && ["mul","div","missing"].includes(q.topic)) {
    const [a,b]=p.match(/\d+/g).map(Number);
    if(q.topic==="mul")return (a-1)+" × "+b+" = "+((a-1)*b)+". Add one more "+b+".";
    if(q.topic==="div")return "Count by "+b+"s until you reach "+a+".";
    if(p.includes("+"))return "Work backwards. Try "+b+" − "+a+".";
    if(p.includes("−"))return "Try "+(p.startsWith("?")?a+" + "+b:a+" − "+b)+".";
    if(p.includes("×"))return "Divide "+b+" by "+a+".";
    return "What number times "+b+" makes "+a+"?";
  }
  if (q.topic === "neg" && p.includes("− (−")) return "Subtracting a negative means adding.";
  if (q.topic === "neg" && p.includes("×")) return "Negative times positive gives a negative.";
  if (q.topic === "dec" && p.includes("×")) return "Multiply, then put the decimal places back.";
  if (q.topic === "pattern") {
    const [a,b,c,d] = p.split(",").map(Number);
    if (b-a===c-b && c-b===d-c) return "Add " + (b-a) + " to the last number.";
    if (a+b===c && b+c===d) return "Add the last two numbers.";
    if (a && b/a===c/b && c/b===d/c) return "Multiply the last number by " + b/a + ".";
    return "Check how the gaps change.";
  }
  return {
    mul:"Count equal groups of the second number.",
    div:"Which number times the divisor gives the total?",
    missing:"Undo the operation to find the missing number.",
    dec:"Line up the decimal points first.",
    order:"Do brackets first, then × or ÷ before + or −.",
    neg:"Move right to add and left to subtract.",
    alg:"Undo one operation at a time on both sides."
  }[q.topic];
};


