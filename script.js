const FACTS = {
  revenue: 118,
  grossMargin: 54,
  ebitdaMargin: 10,
  marketingPct: 24,
  dtcMix: 58,
  wholesaleMix: 42,
  aov: 120,
  cac: [32, 37, 44],
  retention: [42, 38, 31],
  historicalRevenue: [62, 85, 103, 118],
  years: [2022, 2023, 2024, 2025],
  tam: 25000,
  entry: 118,
};

const PRESETS = {
  base: { growth: 16, ebitda: 10, dtc: 58, cac: 44 },
  upside: { growth: 20.5, ebitda: 12, dtc: 62, cac: 38 },
  downside: { growth: 11, ebitda: 8, dtc: 50, cac: 50 },
  mgmt: { growth: 20.5, ebitda: 8, dtc: 42, cac: 50 },
  bcdi: { growth: 16, ebitda: 11, dtc: 62, cac: 38 },
};

const BCDI_GROWTH = [12, 16, 20, 22, 22];
const MGMT_GROWTH = [20.5, 20.5, 20.5, 20.5, 20.5];

const AUDIT_ROWS = [
  { label: "Revenue", value: "$118M", source: "fact", status: "correct", note: "Directly stated in the case." },
  { label: "EBITDA margin", value: "10%", source: "fact", status: "correct", note: "Directly stated in the case." },
  { label: "Marketing spend", value: "$28.3M", source: "derived", status: "correct", note: "24% of $118M." },
  { label: "Required CAGR to $300M", value: "20.5%", source: "derived", status: "correct", note: "Computed from $118M to $300M over five years." },
  { label: "Implied DTC gross margin", value: "~60%", source: "derived", status: "correct but labeled", note: "Derived from wholesale being 10-12 points lower." },
  { label: "Implied wholesale gross margin", value: "~49-50%", source: "derived", status: "correct but labeled", note: "Kept consistent across the tool." },
  { label: "Leaky bucket replacement burden", value: "~$17.3M", source: "derived", status: "correct", note: "Uses current DTC mix, AOV, 31% repeat, and $44 CAC." },
  { label: "Mgmt scenario margin", value: "8%", source: "judgment", status: "modeled", note: "Not in the case; explicitly treated as an assumption." },
  { label: "BCDI scenario margin", value: "11%", source: "judgment", status: "modeled", note: "Not in the case; explicitly treated as an assumption." },
  { label: "BCDI phased growth path", value: "12,16,20,22,22", source: "judgment", status: "modeled", note: "Illustrative growth cadence for the preferred thesis." },
  { label: "Tradeoff explorer outputs", value: "Sensitivity only", source: "illustrative", status: "modeled", note: "Useful for discussion, not case facts." },
  { label: "TAM share explorer", value: "Scale check", source: "illustrative", status: "correct but labeled", note: "Uses the case TAM only; not part of return math." },
];

const el = (id) => document.getElementById(id);
const fmtM = (v) => `$${v.toFixed(1)}M`;
const fmtPct = (v) => `${v.toFixed(1).replace(".0", "")}%`;
const fmtMult = (v) => `${v.toFixed(2).replace(/\.?0+$/, "")}x`;

function requiredCagr(start, target, years) {
  return (Math.pow(target / start, 1 / years) - 1) * 100;
}

function projectGrowth(start, rates, margin, startYear = 2025) {
  const out = [];
  let revenue = start;
  rates.forEach((rate, index) => {
    revenue *= 1 + rate / 100;
    out.push({
      year: startYear + index + 1,
      revenue,
      growth: rate,
      ebitda: revenue * margin / 100,
    });
  });
  return out;
}

function getState() {
  return {
    growth: +el("sGrowth").value,
    ebitda: +el("sEbitda").value,
    dtc: +el("sDtc").value,
    cac: +el("sCac").value,
  };
}

function makeLineChart(targetId, series) {
  const width = 560;
  const height = 240;
  const pad = { l: 52, r: 16, t: 16, b: 32 };
  const xs = series[0].points.map((point) => point.x);
  const allY = series.flatMap((s) => s.points.map((point) => point.y));
  const maxY = Math.max(...allY, 300) * 1.08;
  const xPos = (i) => pad.l + i * ((width - pad.l - pad.r) / Math.max(xs.length - 1, 1));
  const yPos = (value) => height - pad.b - (value / maxY) * (height - pad.t - pad.b);
  let svg = `<svg viewBox="0 0 ${width} ${height}">`;

  for (let i = 0; i < 5; i += 1) {
    const y = pad.t + i * (height - pad.t - pad.b) / 4;
    const value = maxY - i * maxY / 4;
    svg += `<line x1="${pad.l}" y1="${y}" x2="${width - pad.r}" y2="${y}" stroke="#f3f4f6"/>`;
    svg += `<text x="4" y="${y + 4}" font-size="11" fill="#9ca3af">$${Math.round(value)}</text>`;
  }

  const y300 = yPos(300);
  svg += `<line x1="${pad.l}" y1="${y300}" x2="${width - pad.r}" y2="${y300}" stroke="#d1d5db" stroke-dasharray="4,3"/>`;
  svg += `<text x="${width - pad.r - 4}" y="${y300 - 5}" font-size="10" fill="#9ca3af" text-anchor="end">$300M</text>`;

  xs.forEach((label, i) => {
    svg += `<text x="${xPos(i)}" y="${height - 10}" text-anchor="middle" font-size="11" fill="#9ca3af">${label}</text>`;
  });

  series.forEach((s) => {
    const path = s.points.map((point, i) => `${i === 0 ? "M" : "L"} ${xPos(i)} ${yPos(point.y)}`).join(" ");
    svg += `<path d="${path}" fill="none" stroke="${s.color}" stroke-width="${s.width || 2.5}" ${s.dash ? `stroke-dasharray="${s.dash}"` : ""}/>`;
    if (!s.noDots) {
      s.points.forEach((point, i) => {
        svg += `<circle cx="${xPos(i)}" cy="${yPos(point.y)}" r="4" fill="${s.color}"/>`;
      });
    }
  });

  svg += `</svg>`;
  el(targetId).innerHTML = svg;
}

function renderMixBar(targetId, dtc) {
  const width = 560;
  const dtcWidth = width * dtc / 100;
  const wholesale = 100 - dtc;
  el(targetId).innerHTML = `<svg viewBox="0 0 ${width} 60">
    <rect x="0" y="10" width="${dtcWidth}" height="36" rx="6" fill="#16324f"/>
    <rect x="${dtcWidth}" y="10" width="${width - dtcWidth}" height="36" rx="6" fill="#9ca3af"/>
    <text x="${Math.max(40, dtcWidth / 2)}" y="34" text-anchor="middle" font-size="13" font-weight="600" fill="#fff">DTC ${fmtPct(dtc)}</text>
    <text x="${dtcWidth + Math.max(40, (width - dtcWidth) / 2)}" y="34" text-anchor="middle" font-size="13" font-weight="600" fill="#fff">Wholesale ${fmtPct(wholesale)}</text>
  </svg>`;
}

function renderPage1() {
  const req = requiredCagr(FACTS.revenue, 300, 5);
  const reqPoints = [{ x: 2025, y: 118 }];
  let revenue = 118;
  for (let i = 0; i < 5; i += 1) {
    revenue *= 1 + req / 100;
    reqPoints.push({ x: 2026 + i, y: revenue });
  }
  makeLineChart("p1RevChart", [
    { color: "#16324f", points: FACTS.years.map((year, i) => ({ x: year, y: FACTS.historicalRevenue[i] })) },
    { color: "#d1d5db", points: reqPoints, dash: "5,4", noDots: true, width: 2 },
  ]);
  renderMixBar("p1MixChart", FACTS.dtcMix);
}

function renderModel() {
  const state = getState();
  const forecast = projectGrowth(FACTS.revenue, Array(5).fill(state.growth), state.ebitda);
  const finalYear = forecast[forecast.length - 1];
  const exitValue = finalYear.ebitda * 10;
  const returnMultiple = exitValue / FACTS.entry;
  const nearTarget = finalYear.revenue >= 299.5;

  el("vGrowth").textContent = fmtPct(state.growth);
  el("vEbitda").textContent = fmtPct(state.ebitda);
  el("vDtc").textContent = fmtPct(state.dtc);
  el("vCac").textContent = `$${state.cac}`;

  el("oRev5").textContent = fmtM(finalYear.revenue);
  el("oRev5sub").textContent = nearTarget ? "Near the $300M target" : `${fmtM(300 - finalYear.revenue)} short of $300M`;
  el("oEbitda5").textContent = fmtM(finalYear.ebitda);
  el("oEbitda5sub").textContent = `At ${fmtPct(state.ebitda)} margin`;
  el("oExit").textContent = fmtM(exitValue);
  el("oReturn").textContent = fmtMult(returnMultiple);
  el("oReturnSub").textContent = returnMultiple >= 2.5 ? "Stronger return" : "Needs margin or growth help";

  renderMixBar("mixBar", state.dtc);
  el("mixLabel").textContent = `${fmtPct(state.dtc)} DTC / ${fmtPct(100 - state.dtc)} Wholesale`;

  const calcBucket = (dtc, cac, repeatRate) => {
    const customers = FACTS.revenue * dtc / 100 * 1e6 / FACTS.aov;
    const lost = customers * (1 - repeatRate / 100);
    return { customers, lost, cost: lost * cac / 1e6 };
  };
  const user = calcBucket(state.dtc, state.cac, 31);
  const mgmt = calcBucket(42, 50, 27);
  const bcdi = calcBucket(62, 38, 40);
  const row = (label, a, b, c) => `<div style="display:grid;grid-template-columns:140px 1fr 1fr 1fr;gap:8px;margin-bottom:6px;align-items:center">
    <div style="font-size:11px;color:var(--muted);font-weight:600">${label}</div>
    <div style="text-align:center;padding:8px;background:#eff6ff;border-radius:6px;font-size:14px;font-weight:700">${a}</div>
    <div style="text-align:center;padding:8px;background:#fef2f2;border-radius:6px;font-size:14px;font-weight:700;color:var(--red)">${b}</div>
    <div style="text-align:center;padding:8px;background:#f0fdf4;border-radius:6px;font-size:14px;font-weight:700;color:var(--green)">${c}</div>
  </div>`;
  el("bucketRows").innerHTML =
    row("DTC mix", fmtPct(state.dtc), "42%", "62%") +
    row("CAC", `$${state.cac}`, "$50", "$38") +
    row("Repeat rate", "31%", "27%", "40%") +
    row("DTC customers", Math.round(user.customers).toLocaleString(), Math.round(mgmt.customers).toLocaleString(), Math.round(bcdi.customers).toLocaleString()) +
    row("Lost / year", Math.round(user.lost).toLocaleString(), Math.round(mgmt.lost).toLocaleString(), Math.round(bcdi.lost).toLocaleString()) +
    row("Replacement cost", fmtM(user.cost), fmtM(mgmt.cost), fmtM(bcdi.cost));
  el("oBucketNote").innerHTML = `Your current scenario implies about <b>${fmtM(user.cost)}</b> of annual replacement CAC. The BCDI modeled case lowers this mainly by combining better repeat behavior with lower CAC.`;

  el("forecastTable").innerHTML = `<thead><tr><th>Year</th><th>Revenue</th><th>Growth</th><th>EBITDA</th><th>Exit @ 10x</th></tr></thead><tbody>${forecast.map((rowData) => `<tr><td>${rowData.year}</td><td>${fmtM(rowData.revenue)}</td><td>${fmtPct(rowData.growth)}</td><td>${fmtM(rowData.ebitda)}</td><td>${fmtM(rowData.ebitda * 10)}</td></tr>`).join("")}</tbody>`;
}

function applyScenario(name) {
  const preset = PRESETS[name];
  el("sGrowth").value = preset.growth;
  el("sEbitda").value = preset.ebitda;
  el("sDtc").value = preset.dtc;
  el("sCac").value = preset.cac;
  document.querySelectorAll(".scen-tab").forEach((tab) => {
    tab.style.background = "#fff";
    tab.style.color = "var(--muted)";
    tab.style.border = "1.5px solid var(--line)";
  });
  const active = el(`tab-${name}`);
  if (active) {
    active.style.background = name === "mgmt" ? "#fef2f2" : name === "bcdi" ? "#f0fdf4" : "var(--accent)";
    active.style.color = name === "mgmt" ? "var(--red)" : name === "bcdi" ? "var(--green)" : "#fff";
    active.style.border = name === "mgmt" ? "1.5px solid #fca5a5" : name === "bcdi" ? "1.5px solid #86efac" : "1.5px solid var(--accent)";
  }
  renderModel();
}

function renderVerdict() {
  const mgmt = projectGrowth(FACTS.revenue, MGMT_GROWTH, 8);
  const bcdi = projectGrowth(FACTS.revenue, BCDI_GROWTH, 11);
  const mgmtFinal = mgmt[mgmt.length - 1];
  const bcdiFinal = bcdi[bcdi.length - 1];
  const req = requiredCagr(FACTS.revenue, 300, 5);
  const reqPoints = [{ x: 2025, y: 118 }];
  let reqRevenue = 118;
  for (let i = 0; i < 5; i += 1) {
    reqRevenue *= 1 + req / 100;
    reqPoints.push({ x: 2026 + i, y: reqRevenue });
  }

  el("v3MgmtRev").textContent = fmtM(mgmtFinal.revenue);
  el("v3BcdiRev").textContent = fmtM(bcdiFinal.revenue);
  el("v3MgmtEbitda").textContent = fmtM(mgmtFinal.ebitda);
  el("v3BcdiEbitda").textContent = fmtM(bcdiFinal.ebitda);
  el("v3MgmtExit").textContent = fmtM(mgmtFinal.ebitda * 10);
  el("v3BcdiExit").textContent = fmtM(bcdiFinal.ebitda * 10);
  el("v3MgmtRetTd").textContent = fmtMult(mgmtFinal.ebitda * 10 / FACTS.entry);
  el("v3BcdiRetTd").textContent = fmtMult(bcdiFinal.ebitda * 10 / FACTS.entry);
  el("v3Exit").textContent = fmtM(bcdiFinal.ebitda * 10);
  el("v3Return").textContent = fmtMult(bcdiFinal.ebitda * 10 / FACTS.entry);
  el("v3MgmtReturn").textContent = fmtMult(mgmtFinal.ebitda * 10 / FACTS.entry);

  const dtcRevenue = FACTS.revenue * FACTS.dtcMix / 100;
  const customers = dtcRevenue * 1e6 / FACTS.aov;
  const savings = customers * (0.40 - 0.31) * FACTS.cac[2] / 1e6;
  el("retSavings").textContent = `Moving from 31% to 40% repeat saves about ${fmtM(savings)} of annual CAC burden at current volume.`;

  makeLineChart("p3Chart", [
    { color: "#b91c1c", points: mgmt.map((row) => ({ x: row.year, y: row.revenue })) },
    { color: "#0f766e", points: bcdi.map((row) => ({ x: row.year, y: row.revenue })) },
    { color: "#d1d5db", points: reqPoints, dash: "5,4", noDots: true, width: 2 },
  ]);
}

function renderTradeoff() {
  const dtc = +el("st4Dtc").value;
  const margin = +el("st4Margin").value;
  el("t4Dtc").textContent = fmtPct(dtc);
  el("t4Margin").textContent = fmtPct(margin);
  const blended = (dtc * 60 + (100 - dtc) * 49.5) / 100;
  const revenue = projectGrowth(FACTS.revenue, BCDI_GROWTH, margin)[4].revenue;
  const exitValue = revenue * margin / 100 * 10;
  const baseExit = projectGrowth(FACTS.revenue, BCDI_GROWTH, 11)[4].ebitda * 10;
  renderMixBar("t4MixBar", dtc);
  el("t4BlendedMargin").textContent = fmtPct(blended);
  el("t4Exit").textContent = fmtM(exitValue);
  el("t4Return").textContent = fmtMult(exitValue / FACTS.entry);
  el("t4Delta").textContent = `${exitValue >= baseExit ? "+" : ""}${fmtM(exitValue - baseExit)}`;
  el("t4Insight").innerHTML = `This sensitivity tool keeps the modeled BCDI growth path fixed and changes only channel mix and EBITDA margin. At <b>${fmtPct(dtc)}</b> DTC and <b>${fmtPct(margin)}</b> EBITDA margin, the implied exit is <b>${fmtM(exitValue)}</b>.`;
}

function renderTam() {
  const share = +el("sTamShare").value;
  const revenue = FACTS.tam * share / 100;
  el("tamShare").textContent = fmtPct(share);
  el("tamRevenue").textContent = fmtM(revenue);
  el("tamVsPat").textContent = fmtPct((revenue / 300) * 100);
  el("tamNote").textContent = `At ${fmtPct(share)} share of a $25B TAM, Cotopaxi would be about ${fmtM(revenue)} of revenue. Reaching $300M would require about 1.2% share.`;
  const currentShare = FACTS.revenue / FACTS.tam * 100;
  const baseShare = 250 / FACTS.tam * 100;
  const targetShare = 300 / FACTS.tam * 100;
  el("tamBubble").innerHTML = `<svg viewBox="0 0 420 150">
    <line x1="30" y1="100" x2="390" y2="100" stroke="#e5e7eb"/>
    <circle cx="80" cy="80" r="18" fill="#b91c1c"/>
    <circle cx="210" cy="68" r="24" fill="#1d4ed8"/>
    <circle cx="330" cy="58" r="28" fill="#0f766e"/>
    <text x="80" y="120" text-anchor="middle" font-size="11" fill="#6b7280">Today ${fmtPct(currentShare)}</text>
    <text x="210" y="120" text-anchor="middle" font-size="11" fill="#6b7280">Base ${fmtPct(baseShare)}</text>
    <text x="330" y="120" text-anchor="middle" font-size="11" fill="#6b7280">Target ${fmtPct(targetShare)}</text>
    <text x="80" y="84" text-anchor="middle" font-size="10" fill="#fff">$118M</text>
    <text x="210" y="72" text-anchor="middle" font-size="10" fill="#fff">$250M</text>
    <text x="330" y="62" text-anchor="middle" font-size="10" fill="#fff">$300M</text>
  </svg>`;
}

function renderMkt() {
  const targetCac = +el("sMktCac").value;
  const targetPct = +el("sMktPct").value;
  const spend = FACTS.revenue * targetPct / 100;
  const delta = FACTS.revenue * FACTS.marketingPct / 100 - spend;
  const customers = FACTS.revenue * FACTS.dtcMix / 100 * 1e6 / FACTS.aov;
  const replacementSavings = (FACTS.cac[2] - targetCac) * customers * (1 - 0.31) / 1e6;
  el("mktCac").textContent = `$${targetCac}`;
  el("mktPct").textContent = fmtPct(targetPct);
  el("mktSavings").textContent = fmtM(spend);
  el("mktSavingsSub").textContent = delta >= 0 ? `${fmtM(delta)} below current spend` : `${fmtM(Math.abs(delta))} above current spend`;
  el("mktInsight").innerHTML = `If CAC falls from $44 to <b>$${targetCac}</b>, the replacement burden changes by about <b>${fmtM(replacementSavings)}</b> on current DTC volume.`;
}

function drawMktChart() {
  const width = 380;
  const height = 200;
  const pad = { l: 44, r: 16, t: 16, b: 36 };
  const x = (i) => pad.l + i * ((width - pad.l - pad.r) / 2);
  const yCac = (v) => height - pad.b - (v / 60) * (height - pad.t - pad.b);
  const yRet = (v) => height - pad.b - (v / 60) * (height - pad.t - pad.b);
  let svg = `<svg viewBox="0 0 ${width} ${height}">`;
  for (let i = 0; i <= 4; i += 1) {
    const y = pad.t + i * (height - pad.t - pad.b) / 4;
    svg += `<line x1="${pad.l}" y1="${y}" x2="${width - pad.r}" y2="${y}" stroke="#f3f4f6"/>`;
  }
  FACTS.cac.forEach((value, i) => {
    const barWidth = 32;
    svg += `<rect x="${x(i) - barWidth / 2}" y="${yCac(value)}" width="${barWidth}" height="${height - pad.b - yCac(value)}" rx="4" fill="#fecaca"/>`;
    svg += `<text x="${x(i)}" y="${yCac(value) - 4}" text-anchor="middle" font-size="11" font-weight="700" fill="#b91c1c">$${value}</text>`;
  });
  const path = FACTS.retention.map((value, i) => `${i === 0 ? "M" : "L"} ${x(i)} ${yRet(value)}`).join(" ");
  svg += `<path d="${path}" fill="none" stroke="#16324f" stroke-width="2.5"/>`;
  FACTS.retention.forEach((value, i) => {
    svg += `<circle cx="${x(i)}" cy="${yRet(value)}" r="5" fill="#16324f"/>`;
    svg += `<text x="${x(i) + 8}" y="${yRet(value) + 4}" font-size="11" font-weight="700" fill="#16324f">${value}%</text>`;
  });
  ["Year 1", "Year 2", "Year 3"].forEach((label, i) => {
    svg += `<text x="${x(i)}" y="${height - 6}" text-anchor="middle" font-size="11" fill="#9ca3af">${label}</text>`;
  });
  svg += `</svg>`;
  el("mktChart").innerHTML = svg;
}

let activeAudit = "all";
function filterAudit(group) {
  activeAudit = group;
  ["all", "fact", "derived", "judgment", "illustrative"].forEach((key) => {
    const button = el(`af-${key}`);
    if (!button) return;
    button.style.background = key === group ? "var(--accent)" : "#fff";
    button.style.color = key === group ? "#fff" : "var(--muted)";
    button.style.borderColor = key === group ? "var(--accent)" : "var(--line)";
  });
  renderAudit();
}

function renderAudit() {
  const rows = AUDIT_ROWS.filter((row) => activeAudit === "all" || row.source === activeAudit);
  const tag = (source) => source === "fact" ? "CASE FACT" : source === "derived" ? "DERIVED" : source === "judgment" ? "MODELED" : "ILLUSTRATIVE";
  el("auditTable").innerHTML = `<table><thead><tr><th>Item</th><th>Value</th><th>Source</th><th>Status</th><th>Note</th></tr></thead><tbody>${rows.map((row) => `<tr><td style="font-weight:600">${row.label}</td><td>${row.value}</td><td>${tag(row.source)}</td><td>${row.status}</td><td>${row.note}</td></tr>`).join("")}</tbody></table>`;
}

function showPage(id, tab) {
  document.querySelectorAll(".page").forEach((page) => page.classList.remove("active"));
  document.querySelectorAll(".nav-tab").forEach((button) => button.classList.remove("active"));
  el(id).classList.add("active");
  if (tab) tab.classList.add("active");
}

renderPage1();
applyScenario("base");
renderVerdict();
renderTradeoff();
renderTam();
drawMktChart();
renderMkt();
renderAudit();
