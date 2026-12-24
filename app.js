const modeEl = document.getElementById("mode");
const funcSectionEl = document.getElementById("func-section");
const paramInputsEl = document.getElementById("param-inputs");

const funcEl1 = document.getElementById("func-input");
const funcEl2 = document.getElementById("func-input-2");
const xminEl = document.getElementById("xmin");
const xmaxEl = document.getElementById("xmax");
const showAsymptotesEl = document.getElementById("show-asymptotes");

const xtEl = document.getElementById("xt");
const ytEl = document.getElementById("yt");
const tminEl = document.getElementById("tmin");
const tmaxEl = document.getElementById("tmax");
const optArcEl = document.getElementById("opt-arc-length");
const optRadiusEl = document.getElementById("opt-radius");
const optEvoluteEl = document.getElementById("opt-evolute");

const samplesEl = document.getElementById("samples");
const plotBtn = document.getElementById("plot-btn");
const dfSummaryEl = document.getElementById("df-summary");
const dfDetailsEl = document.getElementById("df-details");
const chartEl = document.getElementById("chart");

let activeInput = funcEl1;
[funcEl1, funcEl2, xtEl, ytEl].forEach((el) => {
  if (el) {
    el.addEventListener("focus", () => { activeInput = el; });
  }
});

document.querySelectorAll(".keypad-grid button").forEach((btn) => {
  btn.addEventListener("click", () => {
    const token = btn.getAttribute("data-insert");
    if (!activeInput || !token) return;
    const start = activeInput.selectionStart ?? activeInput.value.length;
    const end = activeInput.selectionEnd ?? activeInput.value.length;
    const val = activeInput.value;
    activeInput.value = val.slice(0, start) + token + val.slice(end);
    activeInput.focus();
    const pos = start + token.length;
    activeInput.setSelectionRange(pos, pos);
  });
});

function normalizeExpr(raw) {
  return raw
    .trim()
    .replace(/\bln\s*\(/gi, "log(")
    .replace(/\blog_([a-zA-Z0-9.]+)\s*\(([^)]+)\)/g, "log($2, $1)")
    .replace(/²/g, "^2");
}

function linspace(min, max, n) {
  const arr = [];
  const step = (max - min) / (n - 1);
  for (let i = 0; i < n; i++) arr.push(min + i * step);
  return arr;
}

function getMillimeterLayout(title, xTitle, yTitle, equalScale = false) {
  const layout = {
    title: { text: title, font: { color: "#1e3a8a", size: 16 } },
    paper_bgcolor: "#ffffff",
    plot_bgcolor: "#ffffff",
    dragmode: "pan",
    xaxis: {
      title: xTitle,
      color: "#374151",
      showgrid: true,
      gridcolor: "#d4c9b4",
      gridwidth: 1,
      zeroline: true,
      zerolinecolor: "#1f2937",
      zerolinewidth: 1.5,
      minor: {
        showgrid: true,
        gridcolor: "#efe9dc",
        gridwidth: 0.7,
        nticks: 5
      }
    },
    yaxis: {
      title: yTitle,
      color: "#374151",
      showgrid: true,
      gridcolor: "#d4c9b4",
      gridwidth: 1,
      zeroline: true,
      zerolinecolor: "#1f2937",
      zerolinewidth: 1.5,
      minor: {
        showgrid: true,
        gridcolor: "#efe9dc",
        gridwidth: 0.7,
        nticks: 5
      }
    },
    legend: { orientation: "h", y: -0.15 }
  };
  if (equalScale) {
    layout.yaxis.scaleanchor = "x";
    layout.yaxis.scaleratio = 1;
  }
  return layout;
}

function sampleFunction(rawExpr, xs) {
  const compiled = math.compile(normalizeExpr(rawExpr));
  const xPlot = [];
  const yPlot = [];
  const verticalAsymptotes = [];
  let valides = 0;
  let lastY = null;
  let lastX = null;

  for (let i = 0; i < xs.length; i++) {
    const x = xs[i];
    let y = null;
    try {
      const v = compiled.evaluate({ x });
      if (typeof v === "number" && Number.isFinite(v) && Math.abs(v) < 1e5) {
        y = v;
        valides++;
      }
    } catch {
      y = null;
    }

    if (lastY !== null && y !== null && Math.abs(y - lastY) > 150 && Math.sign(y) !== Math.sign(lastY)) {
      const va = (lastX + x) / 2;
      if (!verticalAsymptotes.some((a) => Math.abs(a - va) < 0.25)) {
        verticalAsymptotes.push(va);
      }
      xPlot.push(x);
      yPlot.push(null);
    }

    xPlot.push(x);
    yPlot.push(y);
    lastY = y;
    lastX = x;
  }

  let horizAsymptote = null;
  const tryLim = (xVal) => {
    try {
      const v = compiled.evaluate({ x: xVal });
      return typeof v === "number" && Number.isFinite(v) ? v : null;
    } catch { return null; }
  };
  const r1 = tryLim(1e4), r2 = tryLim(1e5);
  if (r1 !== null && r2 !== null && Math.abs(r1 - r2) < 1e-2) horizAsymptote = r2;
  else {
    const l1 = tryLim(-1e4), l2 = tryLim(-1e5);
    if (l1 !== null && l2 !== null && Math.abs(l1 - l2) < 1e-2) horizAsymptote = l2;
  }

  return { xPlot, yPlot, valides, verticalAsymptotes, horizAsymptote };
}

function tracerFonctions() {
  const expr1 = funcEl1.value.trim();
  const expr2 = funcEl2.value.trim();
  const xmin = Number(xminEl.value);
  const xmax = Number(xmaxEl.value);
  const samples = Math.max(200, Number(samplesEl.value) || 1200);

  if (!expr1 || Number.isNaN(xmin) || Number.isNaN(xmax) || xmin >= xmax) {
    dfSummaryEl.textContent = "Paramètres invalides.";
    dfDetailsEl.innerHTML = "<li>Vérifie f(x) et x min &lt; x max.</li>";
    return;
  }

  const xs = linspace(xmin, xmax, samples);
  const traces = [];
  const shapes = [];
  const notes = [];

  try {
    const res1 = sampleFunction(expr1, xs);
    traces.push({ x: res1.xPlot, y: res1.yPlot, type: "scatter", mode: "lines", name: `f(x) = ${expr1}`, line: { color: "#2563eb", width: 2.5 } });
    dfSummaryEl.textContent = `f(x) : ${res1.valides} / ${samples} points valides`;

    if (showAsymptotesEl.checked) {
      res1.verticalAsymptotes.forEach((va) => {
        shapes.push({ type: "line", x0: va, x1: va, y0: -1e3, y1: 1e3, line: { color: "#64748b", width: 1.5, dash: "dash" } });
        notes.push(`Asymptote verticale ≈ x = ${va.toFixed(2)}`);
      });
      if (res1.horizAsymptote !== null) {
        shapes.push({ type: "line", x0: xmin, x1: xmax, y0: res1.horizAsymptote, y1: res1.horizAsymptote, line: { color: "#059669", width: 1.5, dash: "dot" } });
        notes.push(`Asymptote horizontale ≈ y = ${res1.horizAsymptote.toFixed(2)}`);
      }
    }
  } catch (err) {
    dfSummaryEl.textContent = `Erreur dans f(x) : ${err.message}`;
    dfDetailsEl.innerHTML = "";
    return;
  }

  if (expr2) {
    try {
      const res2 = sampleFunction(expr2, xs);
      traces.push({ x: res2.xPlot, y: res2.yPlot, type: "scatter", mode: "lines", name: `g(x) = ${expr2}`, line: { color: "#dc2626", width: 2.5 } });
      notes.push(`g(x) : ${res2.valides} / ${samples} points valides`);
    } catch (err) {
      notes.push(`Erreur dans g(x) : ${err.message}`);
    }
  }

  dfDetailsEl.innerHTML = notes.length ? notes.map((n) => `<li>${n}</li>`).join("") : "<li>Aucune asymptote détectée sur cet intervalle.</li>";

  const layout = getMillimeterLayout(`YARDJOUMA courbe`, "x", "y", false);
  layout.shapes = shapes;
  Plotly.newPlot(chartEl, traces, layout, { responsive: true, scrollZoom: true });
}

function tracerParametre() {
  const xExpr = xtEl.value.trim();
  const yExpr = ytEl.value.trim();
  const tmin = Number(tminEl.value);
  const tmax = Number(tmaxEl.value);
  const samples = Math.max(200, Number(samplesEl.value) || 1200);

  if (!xExpr || !yExpr || Number.isNaN(tmin) || Number.isNaN(tmax) || tmin >= tmax) {
    dfSummaryEl.textContent = "Paramètres t invalides.";
    dfDetailsEl.innerHTML = "<li>Vérifie x(t), y(t) et t min &lt; t max.</li>";
    return;
  }

  let compX, compY;
  try {
    compX = math.compile(normalizeExpr(xExpr));
    compY = math.compile(normalizeExpr(yExpr));
  } catch (err) {
    dfSummaryEl.textContent = `Erreur syntaxe : ${err.message}`;
    dfDetailsEl.innerHTML = "";
    return;
  }

  const ts = linspace(tmin, tmax, samples);
  const dt = (tmax - tmin) / (samples - 1);
  const xs = [], ys = [], evX = [], evY = [];
  let arcLength = 0;
  let rMin = Infinity, rMax = -Infinity;
  let valides = 0;

  const evalXY = (t) => {
    try {
      const x = compX.evaluate({ t });
      const y = compY.evaluate({ t });
      return Number.isFinite(x) && Number.isFinite(y) ? { x, y } : null;
    } catch { return null; }
  };

  const h = dt * 0.5;
  for (let i = 0; i < ts.length; i++) {
    const t = ts[i];
    const p = evalXY(t);
    if (!p) {
      xs.push(null); ys.push(null);
      evX.push(null); evY.push(null);
      continue;
    }
    xs.push(p.x); ys.push(p.y);
    valides++;

    if (i > 0 && xs[i - 1] !== null) {
      arcLength += Math.hypot(p.x - xs[i - 1], p.y - ys[i - 1]);
    }

    const p1 = evalXY(t + h), p0 = evalXY(t - h);
    if (p1 && p0) {
      const dx = (p1.x - p0.x) / (2 * h);
      const dy = (p1.y - p0.y) / (2 * h);
      const ddx = (p1.x - 2 * p.x + p0.x) / (h * h);
      const ddy = (p1.y - 2 * p.y + p0.y) / (h * h);
      const v2 = dx * dx + dy * dy;
      const cross = dx * ddy - dy * ddx;
      if (Math.abs(cross) > 1e-6 && v2 > 1e-8) {
        const R = Math.pow(v2, 1.5) / Math.abs(cross);
        if (Number.isFinite(R) && R < 1e4) {
          rMin = Math.min(rMin, R);
          rMax = Math.max(rMax, R);
        }
        const factor = v2 / cross;
        evX.push(p.x - factor * dy);
        evY.push(p.y + factor * dx);
      } else {
        evX.push(null); evY.push(null);
      }
    } else {
      evX.push(null); evY.push(null);
    }
  }

  const traces = [{ x: xs, y: ys, type: "scatter", mode: "lines", name: `Arc (${xExpr}, ${yExpr})`, line: { color: "#2563eb", width: 2.5 } }];
  if (optEvoluteEl.checked) {
    traces.push({ x: evX, y: evY, type: "scatter", mode: "lines", name: "Développée", line: { color: "#ea580c", width: 1.8, dash: "dot" } });
  }

  dfSummaryEl.textContent = `Points valides : ${valides} / ${samples}`;
  const notes = [`t ∈ [${tmin}, ${tmax}]`];
  if (optArcEl.checked) notes.push(`Abscisse curviligne (longueur) s ≈ ${arcLength.toFixed(3)}`);
  if (optRadiusEl.checked && Number.isFinite(rMin)) notes.push(`Rayon de courbure R(t) ∈ [${rMin.toFixed(3)}, ${rMax.toFixed(3)}]`);
  dfDetailsEl.innerHTML = notes.map((n) => `<li>${n}</li>`).join("");

  const layout = getMillimeterLayout(`YARDJOUMA courbe — Arc paramétré`, "x(t)", "y(t)", true);
  Plotly.newPlot(chartEl, traces, layout, { responsive: true, scrollZoom: true });
}

function syncModeUI() {
  const isParam = modeEl.value === "param";
  funcSectionEl.style.display = isParam ? "none" : "block";
  paramInputsEl.style.display = isParam ? "block" : "none";
  activeInput = isParam ? xtEl : funcEl1;
}

modeEl.addEventListener("change", () => {
  syncModeUI();
  if (modeEl.value === "param") tracerParametre();
  else tracerFonctions();
});

plotBtn.addEventListener("click", () => {
  if (modeEl.value === "param") tracerParametre();
  else tracerFonctions();
});

window.addEventListener("DOMContentLoaded", () => {
  syncModeUI();
  tracerFonctions();
});