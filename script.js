// ── FIXED CASE DATA ──────────────────────────────────────────────────────────
const HISTORICAL = [
  {year:2022, rev:62},
  {year:2023, rev:85},
  {year:2024, rev:103},
  {year:2025, rev:118}
];

// ── SCENARIO PRESETS ─────────────────────────────────────────────────────────
const PRESETS = {
  base:     {growth:16,   ebitda:10,  dtc:58, cac:44},
  upside:   {growth:20.5, ebitda:12,  dtc:62, cac:38},
  downside: {growth:11,   ebitda:8,   dtc:50, cac:50},
  mgmt:     {growth:20.5, ebitda:8,   dtc:42, cac:50},
  bcdi:     {growth:16,   ebitda:11,  dtc:62, cac:38}
};

// ── BCDI PHASED GROWTH (verified: 12,16,20,22,22 from $118M → $273.8M at 11%) ──
const BCDI_GROWTH = [12, 16, 20, 22, 22];
const BCDI_MARGIN = 11;
const MGMT_GROWTH = [20.5, 20.5, 20.5, 20.5, 20.5];
const MGMT_MARGIN = 8;
const ENTRY = 118;
const DTC_GROSS_MARGIN = 59;
const WHOLESALE_GROSS_MARGIN = 48;
const CURRENT_MARKETING_SPEND = ENTRY * 0.24;

// ── HELPERS ──────────────────────────────────────────────────────────────────
const el = id => document.getElementById(id);
const fmt1 = v => v.toFixed(1);
const fmtM = v => '$' + v.toFixed(1) + 'M';
const fmtPct = v => v.toFixed(1).replace('.0','') + '%';
const fmtMult = v => v.toFixed(2).replace(/\.?0+$/, '') + 'x';

function getState() {
  return {
    growth: +el('sGrowth').value,
    ebitda: +el('sEbitda').value,
    dtc:    +el('sDtc').value,
    cac:    +el('sCac').value
  };
}

// Project flat growth
function projectFlat(start, growthRates, ebitdaMargin, startYear) {
  const out = [];
  let rev = start;
  growthRates.forEach((g,i) => {
    rev *= (1 + g/100);
    out.push({year: startYear+i+1, rev, ebitda: rev*ebitdaMargin/100, growth: g});
  });
  return out;
}

// Required CAGR path
function reqPath(start, target, years, startYear) {
  const cagr = (Math.pow(target/start, 1/years)-1)*100;
  const out = [];
  let rev = start;
  for(let i=1;i<=years;i++) { rev*=(1+cagr/100); out.push({year:startYear+i, rev}); }
  return {cagr, out};
}

// ── SVG CHARTS ───────────────────────────────────────────────────────────────
function lineChart(containerId, series, opts={}) {
  const W=560, H=240, p={l:52,r:16,t:16,b:32};
  const allY = series.flatMap(s=>s.pts.map(p=>p.y));
  const xValues = [...new Set(series.flatMap(s => s.pts.map(pt => pt.x)))].sort((a,b) => a-b);
  const minY = 0;
  const maxY = Math.max(...allY)*1.12||1;
  const xMin = xValues[0];
  const xMax = xValues[xValues.length-1];
  const xS = x => p.l + ((x - xMin) / (xMax - xMin || 1)) * (W - p.l - p.r);
  const yS = y => H-p.b - ((y-minY)/(maxY-minY||1))*(H-p.t-p.b);
  let s = `<svg viewBox="0 0 ${W} ${H}">`;
  // grid
  for(let i=0;i<5;i++){
    const y=p.t+i*(H-p.t-p.b)/4;
    const v=maxY-i*(maxY/4);
    s+=`<line x1="${p.l}" y1="${y}" x2="${W-p.r}" y2="${y}" stroke="#f3f4f6"/>`;
    s+=`<text x="4" y="${y+4}" font-size="11" fill="#9ca3af">$${Math.round(v)}</text>`;
  }
  // $300M dashed
  if(maxY>200){
    const ry=yS(300);
    s+=`<line x1="${p.l}" y1="${ry}" x2="${W-p.r}" y2="${ry}" stroke="#d1d5db" stroke-dasharray="4,3"/>`;
    s+=`<text x="${W-p.r-4}" y="${ry-5}" font-size="10" fill="#9ca3af" text-anchor="end">$300M</text>`;
  }
  // x labels
  xValues.forEach((x, i) => {
    const show = xValues.length <= 6 || i === 0 || i === xValues.length - 1 || i % 2 === 0;
    if (show) {
      s+=`<text x="${xS(x)}" y="${H-10}" text-anchor="middle" font-size="11" fill="#9ca3af">${x}</text>`;
    }
  });
  // lines
  series.forEach(ser=>{
    const d=ser.pts.map((pt,i)=>(i===0?'M':'L')+` ${xS(pt.x)} ${yS(pt.y)}`).join(' ');
    const dash = ser.dash ? `stroke-dasharray="${ser.dash}"` : '';
    s+=`<path d="${d}" fill="none" stroke="${ser.color}" stroke-width="${ser.width||2.5}" ${dash}/>`;
    if(!ser.nodots) ser.pts.forEach((pt,i)=>{
      s+=`<circle cx="${xS(pt.x)}" cy="${yS(pt.y)}" r="4" fill="${ser.color}"/>`;
    });
  });
  s+='</svg>';
  el(containerId).innerHTML=s;
}

function mixBar(containerId, dtc) {
  const W=560, H=60, wh=100-dtc;
  const dtcW=W*dtc/100;
  const whW=W-dtcW;
  el(containerId).innerHTML=`<svg viewBox="0 0 ${W} ${H}">
    <rect x="0" y="10" width="${dtcW}" height="36" rx="6" fill="#16324f"/>
    <rect x="${dtcW}" y="10" width="${whW}" height="36" rx="6" fill="#9ca3af"/>
    <text x="${Math.max(40,dtcW/2)}" y="34" text-anchor="middle" font-size="13" font-weight="600" fill="#fff">DTC ${fmtPct(dtc)}</text>
    <text x="${dtcW+Math.max(40,whW/2)}" y="34" text-anchor="middle" font-size="13" font-weight="600" fill="#fff">Wholesale ${fmtPct(wh)}</text>
  </svg>`;
}

// ── PAGE 1 STATIC CHARTS ─────────────────────────────────────────────────────
function drawPage1() {
  // Historical revenue line
  const histPts = HISTORICAL.map(d=>({x:d.year,y:d.rev}));
  // Required path forward from 2025 at $118M to $300M in 5 years
  const req = reqPath(118, 300, 5, 2025);
  const reqPts = [{x:2025,y:118}].concat(req.out.map(d=>({x:d.year,y:d.rev})));
  lineChart('p1RevChart', [
    {color:'#16324f', pts:histPts},
    {color:'#d1d5db', pts:reqPts, dash:'5,4', nodots:true, width:2}
  ]);

  // Channel mix static
  mixBar('p1MixChart', 58);
}

// ── PAGE 2 RENDER ─────────────────────────────────────────────────────────────
function render() {
  const s = getState();
  const start = 118;
  const startYear = 2025;
  const rates = Array(5).fill(s.growth);
  const fc = projectFlat(start, rates, s.ebitda, startYear);
  const final = fc[fc.length-1];

  // Live outputs
  const exitVal = final.ebitda * 10;
  const retMult = exitVal / ENTRY;
  const hits300 = final.rev >= 300;

  el('oRev5').textContent = fmtM(final.rev);
  el('oRev5').className = 'stat-value ' + (hits300 ? 't-green' : 't-amber');
  el('oRev5sub').textContent = hits300 ? 'Hits $300M target ✓' : `$${(300-final.rev).toFixed(1)}M short of $300M`;

  el('oEbitda5').textContent = fmtM(final.ebitda);
  el('oEbitda5sub').textContent = `At ${fmtPct(s.ebitda)} margin`;

  el('oExit').textContent = fmtM(exitVal);
  el('oExit').className = 'stat-value ' + (exitVal>=300?'t-green':exitVal>=200?'t-amber':'t-red');

  el('oReturn').textContent = fmtMult(retMult);
  el('oReturn').className = 'stat-value ' + (retMult>=2.5?'t-green':retMult>=1.8?'t-amber':'t-red');
  el('oReturnSub').textContent = retMult>=2.5?'Strong return':'Needs improvement';

  // Channel mix bar
  mixBar('mixBar', s.dtc);
  el('mixLabel').textContent = `${fmtPct(s.dtc)} DTC / ${fmtPct(100-s.dtc)} Wholesale`;

  // Leaky bucket — 3 column comparison
  // Helper: calculate bucket metrics for a given scenario
  function bucketCalc(dtcPct, cac, retentionPct) {
    const dtcRevM = 118 * dtcPct / 100;
    const customers = Math.round((dtcRevM * 1e6) / 120);
    const churnRate = 1 - retentionPct / 100;
    const lost = Math.round(customers * churnRate);
    const cost = lost * cac / 1e6;
    return { customers, lost, cost, churnRate };
  }

  const yours = bucketCalc(s.dtc, s.cac, 31);   // your sliders, 31% retention = case fact
  const mgmt  = bucketCalc(42,    50,    27);    // mgmt plan fixed
  const bcdi  = bucketCalc(62,    38,    40);    // bcdi plan fixed

  function bucketRow(label, yourVal, mgmtVal, bcdiVal, fmt, highlight) {
    const fmtV = v => typeof v === 'number' ? fmt(v) : v;
    const yourColor = highlight === 'low'
      ? (yourVal <= bcdiVal ? 'color:var(--green)' : yourVal <= mgmt[highlight] ? '' : 'color:var(--red)')
      : '';
    return `<div style="display:grid;grid-template-columns:140px 1fr 1fr 1fr;gap:8px;margin-bottom:6px;align-items:center">
      <div style="font-size:11px;color:var(--muted);font-weight:600">${label}</div>
      <div style="text-align:center;padding:8px;background:#eff6ff;border-radius:6px;font-size:14px;font-weight:700;${yourColor}">${fmtV(yourVal)}</div>
      <div style="text-align:center;padding:8px;background:#fef2f2;border-radius:6px;font-size:14px;font-weight:700;color:var(--red)">${fmtV(mgmtVal)}</div>
      <div style="text-align:center;padding:8px;background:#f0fdf4;border-radius:6px;font-size:14px;font-weight:700;color:var(--green)">${fmtV(bcdiVal)}</div>
    </div>`;
  }

  el('bucketRows').innerHTML =
    bucketRow('DTC %', fmtPct(s.dtc), '42%', '62%', v => v) +
    bucketRow('CAC', '$'+s.cac, '$50', '$38', v => v) +
    bucketRow('Retention', '31% (fact)', '27%', '40%', v => v) +
    bucketRow('DTC customers', yours.customers.toLocaleString(), mgmt.customers.toLocaleString(), bcdi.customers.toLocaleString(), v => v) +
    bucketRow('Lost / year', yours.lost.toLocaleString(), mgmt.lost.toLocaleString(), bcdi.lost.toLocaleString(), v => v) +
    bucketRow('Replacement cost', '$'+yours.cost.toFixed(1)+'M/yr', '$'+mgmt.cost.toFixed(1)+'M/yr', '$'+bcdi.cost.toFixed(1)+'M/yr', v => v);

  // Insight note
  el('oBucketNote').innerHTML = `<b>Your scenario</b> spends <b>$${yours.cost.toFixed(1)}M/year</b> on replacement vs mgmt plan's <b>$${mgmt.cost.toFixed(1)}M</b> and BCDI plan's <b>$${bcdi.cost.toFixed(1)}M</b>. `
    + (yours.cost > mgmt.cost
      ? `Mgmt's lower cost is because they have fewer DTC customers (${mgmt.customers.toLocaleString()} vs your ${yours.customers.toLocaleString()}) — a smaller pie, not a win.`
      : `Your scenario has more DTC customers than mgmt plan — more relationships to build loyalty with. The key is reducing the 31% churn rate, which BCDI targets fixing to 40%.`);

  // Forecast table
  el('forecastTable').innerHTML = `
    <thead><tr><th>Year</th><th>Revenue</th><th>Growth</th><th>EBITDA</th><th>Exit @ 10x</th><th>DTC Rev.</th><th>Wholesale Rev.</th></tr></thead>
    <tbody>${fc.map(r=>`<tr>
      <td>${r.year}</td>
      <td>${fmtM(r.rev)}</td>
      <td>${fmtPct(r.growth)}</td>
      <td>${fmtM(r.ebitda)}</td>
      <td>${fmtM(r.ebitda*10)}</td>
      <td>${fmtM(r.rev*s.dtc/100)}</td>
      <td>${fmtM(r.rev*(100-s.dtc)/100)}</td>
    </tr>`).join('')}</tbody>`;
}

// ── PAGE 3 RENDER ─────────────────────────────────────────────────────────────
function renderPage3() {
  const mgmtFc = projectFlat(118, MGMT_GROWTH, MGMT_MARGIN, 2025);
  const bcdiFc = projectFlat(118, BCDI_GROWTH, BCDI_MARGIN, 2025);
  const req = reqPath(118, 300, 5, 2025);

  const mgmtF = mgmtFc[mgmtFc.length-1];
  const bcdiF = bcdiFc[bcdiFc.length-1];
  const mgmtExit = mgmtF.ebitda*10;
  const bcdiExit = bcdiF.ebitda*10;
  const mgmtRet = mgmtExit/ENTRY;
  const bcdiRet = bcdiExit/ENTRY;

  // Chart
  const allYears = mgmtFc.map(d=>d.year);
  lineChart('p3Chart', [
    {color:'#b91c1c', pts: mgmtFc.map(d=>({x:d.year,y:d.rev})), width:2.5},
    {color:'#0f766e', pts: bcdiFc.map(d=>({x:d.year,y:d.rev})), width:2.5},
    {color:'#d1d5db', pts: req.out.map(d=>({x:d.year,y:d.rev})), dash:'5,4', nodots:true, width:1.5}
  ]);

  // Table values
  el('v3MgmtRev').textContent = fmtM(mgmtF.rev);
  el('v3BcdiRev').textContent = fmtM(bcdiF.rev);
  el('v3MgmtEbitda').textContent = fmtM(mgmtF.ebitda);
  el('v3BcdiEbitda').textContent = fmtM(bcdiF.ebitda);
  el('v3MgmtExit').textContent = fmtM(mgmtExit);
  el('v3BcdiExit').textContent = fmtM(bcdiExit);
  el('v3MgmtRetTd').textContent = fmtMult(mgmtRet);
  el('v3BcdiRetTd').textContent = fmtMult(bcdiRet);

  // Verdict banner
  el('v3Exit').textContent = fmtM(bcdiExit);
  el('v3Return').textContent = fmtMult(bcdiRet);
  el('v3MgmtReturn').textContent = fmtMult(mgmtRet);

  // Retention savings
  const dtcRev = 118 * 0.58;
  const customers = (dtcRev * 1e6) / 120;
  const lostNow = customers * (1-0.31);
  const lostTarget = customers * (1-0.40);
  const savings = (lostNow-lostTarget)*44/1e6;
  el('retSavings').textContent = `At current numbers: fixing retention from 31% to 40% saves about $${savings.toFixed(1)}M/year in CAC spend.`;
}

// ── SCENARIO TABS ─────────────────────────────────────────────────────────────
function applyScenario(name) {
  const p = PRESETS[name];
  el('sGrowth').value = p.growth;
  el('sEbitda').value = p.ebitda;
  el('sDtc').value    = p.dtc;
  el('sCac').value    = p.cac;

  // Update value labels
  el('vGrowth').textContent = fmtPct(p.growth);
  el('vEbitda').textContent = fmtPct(p.ebitda);
  el('vDtc').textContent    = fmtPct(p.dtc);
  el('vCac').textContent    = '$'+p.cac;

  // Update tab styles
  document.querySelectorAll('.scen-tab').forEach(t => {
    t.style.background = '#fff';
    t.style.color = 'var(--muted)';
    t.style.border = '1.5px solid var(--line)';
  });
  const active = el('tab-'+name);
  if(name==='mgmt'){active.style.background='#fef2f2';active.style.color='var(--red)';active.style.border='1.5px solid #fca5a5';}
  else if(name==='bcdi'){active.style.background='#f0fdf4';active.style.color='var(--green)';active.style.border='1.5px solid #86efac';}
  else{active.style.background='var(--accent)';active.style.color='#fff';active.style.border='1.5px solid var(--accent)';}

  render();
}

// Update slider value labels on input
['sGrowth','sEbitda','sDtc','sCac'].forEach(id => {
  el(id).addEventListener('input', () => {
    const v = +el(id).value;
    if(id==='sGrowth') el('vGrowth').textContent = fmtPct(v);
    if(id==='sEbitda') el('vEbitda').textContent = fmtPct(v);
    if(id==='sDtc')    el('vDtc').textContent    = fmtPct(v);
    if(id==='sCac')    el('vCac').textContent    = '$'+v;
  });
});

// ── PAGE 4: TRADEOFF EXPLORER ─────────────────────────────────────────────────
function renderTradeoff() {
  const dtc = +el('st4Dtc').value;
  const margin = +el('st4Margin').value;
  el('t4Dtc').textContent = dtc + '%';
  el('t4Margin').textContent = margin + '%';

  // Illustrative blended gross margin based on case-derived channel economics.
  const blended = (dtc * DTC_GROSS_MARGIN + (100-dtc) * WHOLESALE_GROSS_MARGIN) / 100;
  el('t4BlendedMargin').textContent = blended.toFixed(1) + '%';
  el('t4BlendedMargin').style.color = blended >= 56 ? 'var(--green)' : blended >= 54 ? 'var(--amber)' : 'var(--red)';

  // Year-5 exit using BCDI phased growth + chosen margin
  let rev = 118;
  BCDI_GROWTH.forEach(g => rev *= (1+g/100));
  const ebitda = rev * margin/100;
  const exit = ebitda * 10;
  const ret = exit / 118;
  const bcdiBase = projectFlat(118, BCDI_GROWTH, BCDI_MARGIN, 2025).at(-1);
  const bcdiExit = bcdiBase.ebitda * 10;

  el('t4Exit').textContent = '$' + exit.toFixed(0) + 'M';
  el('t4Exit').style.color = exit >= 300 ? 'var(--green)' : exit >= 200 ? 'var(--amber)' : 'var(--red)';
  el('t4Return').textContent = ret.toFixed(2) + 'x';
  el('t4Return').style.color = ret >= 2.5 ? 'var(--green)' : ret >= 1.8 ? 'var(--amber)' : 'var(--red)';

  const delta = exit - bcdiExit;
  el('t4Delta').textContent = (delta >= 0 ? '+' : '') + '$' + delta.toFixed(0) + 'M';
  el('t4Delta').style.color = delta >= 0 ? 'var(--green)' : 'var(--red)';

  // Mix bar
  const W = 500, H = 48;
  const dtcW = W * dtc/100;
  el('t4MixBar').innerHTML = `<svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto">
    <rect x="0" y="4" width="${dtcW}" height="36" rx="6" fill="#16324f"/>
    <rect x="${dtcW}" y="4" width="${W-dtcW}" height="36" rx="6" fill="#9ca3af"/>
    <text x="${Math.max(30,dtcW/2)}" y="28" text-anchor="middle" font-size="13" font-weight="700" fill="#fff">DTC ${dtc}%</text>
    <text x="${dtcW + Math.max(30,(W-dtcW)/2)}" y="28" text-anchor="middle" font-size="13" font-weight="700" fill="#fff">Wholesale ${100-dtc}%</text>
  </svg>`;

  // Insight
  const insights = {
    high: `At ${dtc}% DTC you're in strong territory. Blended margin of ${blended.toFixed(1)}% gives EBITDA leverage. This is the BCDI thesis.`,
    mid: `At ${dtc}% DTC the channel mix is balanced but margin is under pressure. Any wholesale push from here compresses exit value meaningfully.`,
    low: `At ${dtc}% DTC you've crossed into management's plan territory. Blended margin drops to ${blended.toFixed(1)}%. This is how you get a 2.0x instead of 2.6x.`
  };
  el('t4Insight').innerHTML = `<strong>Reading:</strong> ${dtc >= 60 ? insights.high : dtc >= 50 ? insights.mid : insights.low}`;
}

// ── PAGE 4: TAM ───────────────────────────────────────────────────────────────
function renderTam() {
  const share = +el('sTamShare').value;
  const tam = 25000; // $25B in $M
  const revenue = tam * share / 100;
  el('tamShare').textContent = share.toFixed(1) + '%';
  el('tamRevenue').textContent = '$' + Math.round(revenue) + 'M';
  el('tamRevenue').style.color = revenue >= 250 ? 'var(--green)' : revenue >= 118 ? 'var(--amber)' : 'var(--muted)';
  const vsPat = Math.round(revenue / 750 * 100);
  el('tamVsPat').textContent = vsPat + '%';
  const notes = share <= 0.7
    ? "Cotopaxi is 10 years old. Patagonia took 40 years to reach about $750M. Reaching 1% of TAM equals $250M, which lines up with the base case."
    : share <= 1.5
    ? `At ${share}% TAM share, Cotopaxi reaches $${revenue.toFixed(0)}M, roughly the base-to-upside scenario range if international expansion starts working.`
    : `At ${share}% TAM share, Cotopaxi reaches $${revenue.toFixed(0)}M, approaching Arc'teryx scale. That looks more like a 10-year horizon than a 5-year one.`;
  el('tamNote').textContent = notes;

  // Bubble chart
  const brands = [
    {name:'North Face', age:60, rev:900, r:38, color:'#16324f'},
    {name:'Patagonia', age:52, rev:750, r:34, color:'#0f766e'},
    {name:"Arc'teryx", age:34, rev:300, r:22, color:'#b45309'},
    {name:'Cotopaxi', age:10, rev:118, r:14, color:'#b91c1c'},
  ];
  const W=400, H=280, pl=50, pr=20, pt=20, pb=40;
  const maxAge=70, maxRev=1000;
  const xS = a => pl + (a/maxAge)*(W-pl-pr);
  const yS = r => H-pb - (r/maxRev)*(H-pt-pb);
  let s = `<svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto">`;
  // grid
  for(let i=0;i<=4;i++){
    const y = pt + i*(H-pt-pb)/4;
    const v = Math.round(maxRev - i*maxRev/4);
    s += `<line x1="${pl}" y1="${y}" x2="${W-pr}" y2="${y}" stroke="#f3f4f6"/>`;
    s += `<text x="4" y="${y+4}" font-size="10" fill="#9ca3af">$${v}M</text>`;
  }
  for(let i=0;i<=5;i++){
    const x = pl + i*(W-pl-pr)/5;
    const v = Math.round(i*maxAge/5);
    s += `<line x1="${x}" y1="${pt}" x2="${x}" y2="${H-pb}" stroke="#f3f4f6"/>`;
    s += `<text x="${x}" y="${H-pb+14}" text-anchor="middle" font-size="10" fill="#9ca3af">${v}yr</text>`;
  }
  // axis labels
  s += `<text x="${W/2}" y="${H-2}" text-anchor="middle" font-size="11" fill="#6b7280">Brand age (years)</text>`;
  brands.forEach(b => {
    const cx = xS(b.age), cy = yS(b.rev);
    s += `<circle cx="${cx}" cy="${cy}" r="${b.r}" fill="${b.color}" opacity="0.85"/>`;
    s += `<text x="${cx}" y="${cy+4}" text-anchor="middle" font-size="10" font-weight="700" fill="#fff">${b.name.split(' ')[0]}</text>`;
    s += `<text x="${cx}" y="${cy+16}" text-anchor="middle" font-size="9" fill="#fff">$${b.rev}M</text>`;
  });
  // trajectory arrow from Cotopaxi toward Patagonia
  const cx1 = xS(10), cy1 = yS(118);
  const cx2 = xS(52), cy2 = yS(750);
  s += `<line x1="${cx1+14}" y1="${cy1-5}" x2="${cx2-34}" y2="${cy2+20}" stroke="#b91c1c" stroke-dasharray="4,3" stroke-width="1.5" marker-end="url(#arr)"/>`;
  s += `<defs><marker id="arr" markerWidth="6" markerHeight="6" refX="3" refY="3" orient="auto"><path d="M0,0 L6,3 L0,6 Z" fill="#b91c1c"/></marker></defs>`;
  s += '</svg>';
  el('tamBubble').innerHTML = s;
}

// ── PAGE 4: MARKETING ─────────────────────────────────────────────────────────
function drawMktChart() {
  const years = ['Year 1','Year 2','Year 3'];
  const cacs = [32, 37, 44];
  const rets = [42, 38, 31];
  const W=380, H=200, pl=44, pr=16, pt=16, pb=36;
  const maxCac=60, minCac=0, maxRet=60, minRet=0;
  const xS = i => pl + i*((W-pl-pr)/2);
  const yCac = v => H-pb - ((v-minCac)/(maxCac-minCac))*(H-pt-pb);
  const yRet = v => H-pb - ((v-minRet)/(maxRet-minRet))*(H-pt-pb);

  let s = `<svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto">`;
  // grid
  for(let i=0;i<=4;i++){
    const y = pt + i*(H-pt-pb)/4;
    s += `<line x1="${pl}" y1="${y}" x2="${W-pr}" y2="${y}" stroke="#f3f4f6"/>`;
  }
  // CAC bars
  cacs.forEach((v,i) => {
    const bw=32, bx=xS(i)-bw/2, by=yCac(v), bh=H-pb-by;
    s += `<rect x="${bx}" y="${by}" width="${bw}" height="${bh}" rx="4" fill="#fecaca"/>`;
    s += `<text x="${xS(i)}" y="${by-4}" text-anchor="middle" font-size="11" font-weight="700" fill="#b91c1c">$${v}</text>`;
  });
  // Retention line
  const retPath = rets.map((v,i)=>(i===0?'M':'L')+` ${xS(i)} ${yRet(v)}`).join(' ');
  s += `<path d="${retPath}" fill="none" stroke="#16324f" stroke-width="2.5"/>`;
  rets.forEach((v,i) => {
    s += `<circle cx="${xS(i)}" cy="${yRet(v)}" r="5" fill="#16324f"/>`;
    s += `<text x="${xS(i)+8}" y="${yRet(v)+4}" font-size="11" font-weight="700" fill="#16324f">${v}%</text>`;
  });
  // x labels
  years.forEach((y,i) => s += `<text x="${xS(i)}" y="${H-6}" text-anchor="middle" font-size="11" fill="#9ca3af">${y}</text>`);
  // y axis labels
  s += `<text x="4" y="${yCac(60)+4}" font-size="9" fill="#9ca3af">$60 CAC</text>`;
  s += `<text x="4" y="${yCac(32)+4}" font-size="9" fill="#9ca3af">$32</text>`;
  s += '</svg>';
  el('mktChart').innerHTML = s;
}

function renderMkt() {
  const cac = +el('sMktCac').value;
  const pct = +el('sMktPct').value;
  el('mktCac').textContent = '$' + cac;
  el('mktPct').textContent = pct + '%';
  const spend = 118 * pct / 100;
  el('mktSavings').textContent = '$' + spend.toFixed(1) + 'M';
  const saving = CURRENT_MARKETING_SPEND - spend;
  el('mktSavingsSub').textContent = saving > 0 ? `Saves $${saving.toFixed(1)}M vs today` : `$${Math.abs(saving).toFixed(1)}M more than today`;
  el('mktSavingsSub').style.color = saving > 0 ? 'var(--green)' : 'var(--red)';

  const cacSaving = (44 - cac) * (118*0.58*1e6/120) * 0.69 / 1e6;
  const direction = cacSaving >= 0 ? 'saves' : 'adds';
  el('mktInsight').innerHTML = `<strong>CAC insight:</strong> Moving CAC from $44 to $${cac} ${direction} <strong>$${Math.abs(cacSaving).toFixed(1)}M/year</strong> in replacement cost on the current DTC base. This is why fixing retention is the fastest path to marketing efficiency: you spend less to stand still.`;
}

// ── PAGE 4: RISK RADAR ────────────────────────────────────────────────────────
const RISKS = [
  {id:'r1', label:'Growth reacceleration', likelihood:65, impact:80, color:'#b91c1c',
   desc:'Recent growth decelerated 38%→21%→14%. Reaching $300M requires reacceleration.',
   mitigation:'Underwrite to base case $250M, not $300M. Treat $300M as upside. Set growth milestones at 12 months.'},
  {id:'r2', label:'Wholesale margin compression', likelihood:70, impact:75, color:'#b45309',
   desc:'Management wants to double wholesale in 24 months — compresses blended margin by 2-3pts.',
   mitigation:'Board approval required above agreed wholesale thresholds. Channel guardrails embedded in investment terms.'},
  {id:'r3', label:'Retention deterioration', likelihood:55, impact:85, color:'#7c3aed',
   desc:'Cohort repeat rates falling: 42%→38%→31%. CAC rising simultaneously. Classic death spiral if unchecked.',
   mitigation:'Retention KPI as Year 1 milestone. Loyalty program and post-purchase engagement as first 90-day priorities.'},
  {id:'r4', label:'Execution / leadership', likelihood:45, impact:70, color:'#0369a1',
   desc:'New CEO, CMO, SVP Product all in last 18 months. Turnaround requires experienced execution.',
   mitigation:'BCDI embeds ops support for 18 months. Milestone agreements upfront. Regular board check-ins.'},
];

let activeRisk = null;
let riskPositions = RISKS.map(r => ({id:r.id, x:r.likelihood, y:r.impact}));

function drawRiskRadar() {
  const W=400, H=400, pad=50;
  const xS = v => pad + (v/100)*(W-2*pad);
  const yS = v => (H-pad) - (v/100)*(H-2*pad);

  let s = `<svg viewBox="0 0 ${W} ${H}" style="position:absolute;top:0;left:0;width:100%;height:100%">`;
  // Quadrant fills
  s += `<rect x="${pad}" y="${pad}" width="${(W-2*pad)/2}" height="${(H-2*pad)/2}" fill="#fef9c3" opacity="0.5"/>`;
  s += `<rect x="${pad+(W-2*pad)/2}" y="${pad}" width="${(W-2*pad)/2}" height="${(H-2*pad)/2}" fill="#fee2e2" opacity="0.5"/>`;
  s += `<rect x="${pad}" y="${pad+(H-2*pad)/2}" width="${(W-2*pad)/2}" height="${(H-2*pad)/2}" fill="#f0fdf4" opacity="0.5"/>`;
  s += `<rect x="${pad+(W-2*pad)/2}" y="${pad+(H-2*pad)/2}" width="${(W-2*pad)/2}" height="${(H-2*pad)/2}" fill="#fef2f2" opacity="0.5"/>`;
  // Grid lines
  s += `<line x1="${pad}" y1="${pad}" x2="${pad}" y2="${H-pad}" stroke="#e5e7eb" stroke-width="1"/>`;
  s += `<line x1="${pad}" y1="${H-pad}" x2="${W-pad}" y2="${H-pad}" stroke="#e5e7eb" stroke-width="1"/>`;
  s += `<line x1="${W/2}" y1="${pad}" x2="${W/2}" y2="${H-pad}" stroke="#e5e7eb" stroke-dasharray="4,3"/>`;
  s += `<line x1="${pad}" y1="${H/2}" x2="${W-pad}" y2="${H/2}" stroke="#e5e7eb" stroke-dasharray="4,3"/>`;
  // Axis labels
  s += `<text x="${W/2}" y="${H-12}" text-anchor="middle" font-size="12" fill="#9ca3af">Likelihood →</text>`;
  s += `<text x="14" y="${H/2}" text-anchor="middle" font-size="12" fill="#9ca3af" transform="rotate(-90,14,${H/2})">Impact ↑</text>`;
  s += `<text x="${pad+8}" y="${pad+16}" font-size="10" fill="#9ca3af">Monitor</text>`;
  s += `<text x="${W-pad-50}" y="${pad+16}" font-size="10" fill="#b91c1c" font-weight="600">Prioritize</text>`;
  // Risk dots
  riskPositions.forEach(rp => {
    const risk = RISKS.find(r=>r.id===rp.id);
    const cx = xS(rp.x), cy = yS(rp.y);
    const isActive = activeRisk === rp.id;
    s += `<circle cx="${cx}" cy="${cy}" r="${isActive?18:14}" fill="${risk.color}" opacity="${isActive?1:0.8}" style="cursor:pointer" onclick="selectRisk('${rp.id}')"/>`;
    s += `<text x="${cx}" y="${cy+4}" text-anchor="middle" font-size="9" font-weight="700" fill="#fff" style="pointer-events:none">${rp.id.replace('r','R')}</text>`;
  });
  s += '</svg>';
  el('riskRadar').innerHTML = s;
}

function selectRisk(id) {
  activeRisk = activeRisk === id ? null : id;
  drawRiskRadar();
  renderRiskCards();
}

function renderRiskCards() {
  el('riskCards').innerHTML = RISKS.map(r => {
    const isActive = activeRisk === r.id;
    return `<div onclick="selectRisk('${r.id}')" style="margin-bottom:8px;padding:12px 14px;border-radius:8px;border:2px solid ${isActive ? r.color : 'var(--line)'};background:${isActive ? '#fafafa' : '#fff'};cursor:pointer;transition:all 0.15s">
      <div style="display:flex;align-items:center;gap:8px;margin-bottom:${isActive?'8px':'0'}">
        <div style="width:10px;height:10px;border-radius:50%;background:${r.color};flex-shrink:0"></div>
        <div style="font-size:13px;font-weight:600">${r.label}</div>
        <div style="margin-left:auto;font-size:11px;color:var(--muted)">${isActive?'▲':'▼'}</div>
      </div>
      ${isActive ? `
        <div style="font-size:12px;color:var(--muted);margin-bottom:8px;line-height:1.6">${r.desc}</div>
        <div style="font-size:12px;padding:8px 10px;background:var(--lightgreen);border-radius:6px;color:#166534;line-height:1.6"><strong>Mitigation:</strong> ${r.mitigation}</div>
      ` : ''}
    </div>`;
  }).join('');
}

// ── PAGE 4: IMPACT FLYWHEEL ───────────────────────────────────────────────────
function renderImpact() {
  const rev = +el('sImpactRev').value;
  el('impactRev').textContent = '$' + rev + 'M';
  const giving = rev * 0.01;
  const baseline = 1.18;
  const multiple = giving / baseline;
  const people = Math.round(169000 * multiple);
  el('impactGiving').textContent = '$' + giving.toFixed(1) + 'M';
  el('impactMultiple').textContent = multiple.toFixed(1) + 'x';
  el('impactMultiple').style.color = multiple >= 2.5 ? 'var(--green)' : multiple >= 1.5 ? 'var(--amber)' : 'var(--muted)';
  el('impactPeople').textContent = (people/1000).toFixed(0) + 'K';
}

// ── PAGE 4: ASSUMPTIONS LOG ───────────────────────────────────────────────────
const ASSUMPTIONS = [
  {cat:'fact', label:'Revenue', value:'$118M', reasoning:'Stated directly in case brief as current revenue.'},
  {cat:'fact', label:'EBITDA margin', value:'10%', reasoning:'Case brief: "$11.8M EBITDA on $118M revenue."'},
  {cat:'fact', label:'Gross margin', value:'54%', reasoning:'Case brief. Down from 58% two years prior.'},
  {cat:'fact', label:'Entry multiple', value:'10x EBITDA', reasoning:'Fixed by case brief: Bain invests at 10x current EBITDA.'},
  {cat:'fact', label:'Exit multiple', value:'10x EBITDA', reasoning:'Fixed by case brief: exit multiple in 5 years is also 10x EBITDA.'},
  {cat:'fact', label:'DTC / Wholesale mix', value:'58% / 42%', reasoning:'Case brief channel mix as stated.'},
  {cat:'fact', label:'AOV', value:'$120', reasoning:'Case brief. Flat, not growing.'},
  {cat:'fact', label:'CAC (latest)', value:'$44', reasoning:'Case brief Year 3 CAC. Trend is $32 to $37 to $44.'},
  {cat:'fact', label:'DTC gross margin', value:'~59%', reasoning:'Derived from current 54% blended margin plus the case note that wholesale runs roughly 10-12 points below DTC.'},
  {cat:'fact', label:'Wholesale gross margin', value:'~48%', reasoning:'Derived midpoint that keeps the current 54% blended margin consistent with the case note that wholesale is 10-12 points below DTC.'},
  {cat:'fact', label:'Marketing spend', value:'24% / $28.3M', reasoning:'Case brief: "24% of revenue."'},
  {cat:'fact', label:'Cohort retention (Year 3)', value:'31%', reasoning:'Case brief cohort table: most recent year-1 repeat = 31%.'},
  {cat:'research', label:'New CEO', value:'Lindsay Shumlas, late 2024', reasoning:'Cotopaxi 2024 Impact Report. Leadership transition confirmed.'},
  {cat:'research', label:'New CMO + SVP Product', value:'Craig Rowley + Sara Westbrook', reasoning:'2024 Impact Report. All three leaders new within 18 months.'},
  {cat:'research', label:'Circularity programs', value:'Mas Vida, Renovo, repair', reasoning:'2024 Impact Report: programs exist and are operational, not hypothetical.'},
  {cat:'research', label:'Taiwan supply chain', value:'2 mills flagged 2024', reasoning:'2024 Impact Report: predatory recruitment found, disclosed proactively, remediation led by Cotopaxi.'},
  {cat:'research', label:'Foundation giving FY2024', value:'$1M+ / 169K people', reasoning:'2024 Impact Report, third-party verified.'},
  {cat:'research', label:'Product awards', value:'Wirecutter, NatGeo, Outside', reasoning:'All three named Cotopaxi best travel bag in 2024.'},
  {cat:'research', label:'BCDI portfolio relationship', value:'Invested since 2021', reasoning:'BCDI website confirms Cotopaxi as active portfolio company.'},
  {cat:'judgment', label:'BCDI phased growth rates', value:'12, 16, 20, 22, 22%', reasoning:'Slow start while fixing retention foundations, accelerating as levers activate. 12% = modest improvement on 14%. 22% = full momentum once CAC drops and international contributes.'},
  {cat:'judgment', label:'BCDI EBITDA margin', value:'11%', reasoning:'Between current 10% and realistic upside 12%. Achievable with DTC protection + modest marketing efficiency gains. Not a stretch.'},
  {cat:'judgment', label:'Mgmt plan margin', value:'8%', reasoning:'Wholesale doubling compresses blended gross margin by ~2-3pts. EBITDA follows proportionally. Conservative estimate.'},
  {cat:'judgment', label:'BCDI target CAC', value:'$38', reasoning:'Midpoint between current $44 and Year 1 baseline $32. Achievable if retention improves to 40%, reducing replacement spend pressure.'},
  {cat:'judgment', label:'Retention target', value:'40%', reasoning:'Year 1 cohort achieved 42%, so 40% is documented as achievable and represents a recovery toward the historical high.'},
  {cat:'judgment', label:'Mgmt retention', value:'27%', reasoning:'Continuation of the decline trend from 42% to 38% to 31%. If wholesale doubles and DTC is deprioritized, a further decline is a reasonable modeled downside.'},
  {cat:'judgment', label:'Downside revenue', value:'$200M', reasoning:'Assumes growth drops to ~11% as brand weakens from discount exposure. Below current 14% trajectory.'},
  {cat:'judgment', label:'Base case revenue', value:'$250M', reasoning:'~16% average CAGR. Moderate execution, some retention improvement, selective wholesale. Realistic without heroics.'},
  {cat:'judgment', label:'Upside revenue', value:'$300M', reasoning:'Requires full BCDI plan execution plus international contributing meaningfully. Achievable but dependent on multiple things going right.'},
];

let activeFilter = 'all';
function filterAssumptions(cat) {
  activeFilter = cat;
  expandedRow = null;
  ['all','fact','research','judgment'].forEach(c => {
    const btn = el('af-'+c);
    if(c === cat) {
      btn.style.background='var(--accent)'; btn.style.color='#fff'; btn.style.borderColor='var(--accent)';
    } else {
      btn.style.background='#fff'; btn.style.color='var(--muted)'; btn.style.borderColor='var(--line)';
    }
  });
  renderAssumptions();
}

let expandedRow = null;
function toggleRow(i) {
  expandedRow = expandedRow === i ? null : i;
  renderAssumptions();
}

function renderAssumptions() {
  const filtered = ASSUMPTIONS.filter(a => activeFilter === 'all' || a.cat === activeFilter);
  const catStyles = {
    fact: {bg:'#f3f4f6', color:'var(--muted)', label:'CASE FACT'},
    research: {bg:'#dcfce7', color:'#166534', label:'VERIFIED RESEARCH'},
    judgment: {bg:'#eff6ff', color:'#1d4ed8', label:'MODELED JUDGMENT'},
  };
  el('assumptionsTable').innerHTML = `<table>
    <thead><tr><th>Assumption</th><th>Value</th><th>Type</th><th></th></tr></thead>
    <tbody>${filtered.map((a,i) => {
      const s = catStyles[a.cat];
      const isExp = expandedRow === i;
      return `<tr onclick="toggleRow(${i})" style="cursor:pointer;background:${isExp?'#fafafa':'#fff'}">
        <td style="font-weight:600;font-size:13px">${a.label}</td>
        <td style="font-size:13px;font-weight:700">${a.value}</td>
        <td><span style="font-size:10px;font-weight:700;background:${s.bg};color:${s.color};padding:2px 7px;border-radius:4px;letter-spacing:0.04em">${s.label}</span></td>
        <td style="color:var(--muted);font-size:12px">${isExp?'-':'+'}</td>
      </tr>
      ${isExp ? `<tr style="background:#f9fafb"><td colspan="4" style="padding:10px 12px;font-size:12px;color:var(--muted);line-height:1.7;border-bottom:2px solid var(--line)">${a.reasoning}</td></tr>` : ''}`;
    }).join('')}</tbody>
  </table>`;
}

// ── PAGE NAVIGATION ──────────────────────────────────────────────────────────
function showPage(id, tab) {
  document.querySelectorAll('.page').forEach(p=>p.classList.remove('active'));
  document.querySelectorAll('.nav-tab').forEach(t=>t.classList.remove('active'));
  el(id).classList.add('active');
  if (tab) tab.classList.add('active');
  if(id==='p3') renderPage3();
  if(id==='p4') initPage4();
}

function initPage4() {
  renderTradeoff();
  renderTam();
  drawMktChart();
  renderMkt();
  drawRiskRadar();
  renderRiskCards();
  renderImpact();
  renderAssumptions();
}

// ── INIT ──────────────────────────────────────────────────────────────────────
drawPage1();
render();
renderPage3();
