{
const $ = id => document.getElementById(id);
const DIRS = [["N",0],["NE",45],["E",90],["SE",135],["S",180],["SW",225],["W",270],["NW",315]];
$("dir").innerHTML = DIRS.map(([n,d]) => `<option value="${d}">${n}</option>`).join("");

const CATS = [[9.0,"Good","--aqi-good"],[35.4,"Moderate","--aqi-moderate"],[55.4,"Unhealthy for sensitive groups","--aqi-usg"],
              [125.4,"Unhealthy","--aqi-unhealthy"],[225.4,"Very unhealthy","--aqi-very-unhealthy"],[1e9,"Hazardous","--aqi-hazardous"]];
const catOf = v => CATS.find(c => v <= c[0]);
const SMAX = 60;
{
  let prev = 0;
  $("scale").insertAdjacentHTML("afterbegin", CATS.slice(0,4).map(([hi,,c]) => {
    const w = (Math.min(hi,SMAX) - prev) / SMAX * 100; prev = Math.min(hi,SMAX);
    return `<span style="width:${w}%;background:var(${c})"></span>`; }).join(""));
  $("ticks").innerHTML = [0,9,35.4,55.4].map(t => `<span style="left:${t/SMAX*100}%">${t}</span>`).join("");
}

const localISO = d => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
const tomorrow = () => { const d = new Date(); d.setDate(d.getDate()+1); return localISO(d); };
const yr = new Date().getFullYear();
const PRESETS = [
  ["Typical winter day", {pm:7, date:`${yr}-12-19`, tmax:44, tmin:29, wind:12, dir:270, rain:0, hum:65, cloud:50, pres:0}],
  ["Hot, hazy July day",   {pm:14, date:`${yr}-07-16`, tmax:95, tmin:74, wind:7, dir:225, rain:0, hum:68, cloud:25, pres:0}],
  ["Cold front blows through", {pm:12, date:`${yr}-10-20`, tmax:58, tmin:40, wind:24, dir:315, rain:0.1, hum:55, cloud:45, pres:8}],
  ["Still, cold winter day", {pm:11, date:`${yr}-01-22`, tmax:36, tmin:20, wind:6, dir:180, rain:0, hum:62, cloud:15, pres:0}],
];
$("presets").innerHTML = PRESETS.map((p,i) => `<button type="button" data-i="${i}">${p[0]}</button>`).join("");
const fill = v => { for (const k in v) $(k).value = v[k]; update(); };
$("presets").addEventListener("click", e => { const b = e.target.closest("button"); if (b) fill(PRESETS[b.dataset.i][1]); });

let model = null, data = null;

function features(v) {
  const d = new Date(v.date + "T12:00:00");
  const start = new Date(d.getFullYear(), 0, 0);
  const doy = Math.round((d - start) / 864e5);
  const rad = v.dir * Math.PI / 180;
  const day = d.getDay();
  return [v.pm, v.tmax, v.tmin, v.rain, v.wind, Math.cos(rad), Math.sin(rad), v.hum, v.cloud, v.pres,
          Math.sin(2*Math.PI*doy/365.25), Math.cos(2*Math.PI*doy/365.25), (day===0||day===6)?1:0];
}
function predict(x) {
  let s = 0;
  for (const t of model.trees) { let i = 0; while (t.f[i] >= 0) i = x[t.f[i]] <= t.t[i] ? t.l[i] : t.r[i]; s += t.v[i]; }
  return Math.max(0, s);
}
function read() {
  const n = id => parseFloat($(id).value);
  return {pm:n("pm"), date:$("date").value || tomorrow(), tmax:n("tmax"), tmin:n("tmin"), wind:n("wind"),
          dir:n("dir"), rain:n("rain")||0, hum:n("hum"), cloud:n("cloud"), pres:n("pres")};
}

function update() {
  if (!model) return;
  const v = read();
  if ([v.pm,v.tmax,v.tmin,v.wind,v.hum,v.cloud].some(Number.isNaN)) return;
  const p = predict(features(v)), c = catOf(p);
  $("val").firstChild.nodeValue = p.toFixed(1);
  $("dot").style.background = `var(${c[2]})`;
  $("catname").textContent = c[1];
  $("pin").style.left = `calc(${Math.min(p,SMAX)/SMAX*100}% - 2px)`;
  const d = new Date(v.date + "T12:00:00");
  $("for").textContent = "Forecast PM2.5 for " + d.toLocaleDateString(undefined,{weekday:"long",month:"long",day:"numeric"});
  const diff = p - v.pm;
  $("delta").textContent = Math.abs(diff) < 0.5 ? "About the same as today." :
    `${diff > 0 ? "Up" : "Down"} ${Math.abs(diff).toFixed(1)} µg/m³ from today's ${v.pm}.`;
  drawSens(v, p);
}

function drawSens(v, p) {
  const svg = $("sens"), W = svg.clientWidth || 300, H = 120, pad = {l:28,r:10,t:10,b:22};
  const winds = Array.from({length:31}, (_,i) => i);
  const ys = winds.map(w => predict(features({...v, wind:w})));
  const ymax = Math.max(10, ...ys) * 1.15;
  const X = w => pad.l + w/30*(W-pad.l-pad.r), Y = y => H-pad.b - y/ymax*(H-pad.t-pad.b);
  const path = ys.map((y,i) => `${i?"L":"M"}${X(i).toFixed(1)},${Y(y).toFixed(1)}`).join("");
  const cur = Math.min(30, Math.max(0, v.wind));
  svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
  svg.innerHTML = `
    ${[0,10,20,30].map(w => `<text x="${X(w)}" y="${H-6}" fill="#C3CEC5" font-size="11" text-anchor="${w===30?"end":w===0?"start":"middle"}">${w} mph</text>`).join("")}
    <text x="0" y="${Y(ymax/1.15)+4}" fill="#C3CEC5" font-size="11">${Math.round(ymax/1.15)}</text>
    <line x1="${pad.l}" x2="${W-pad.r}" y1="${H-pad.b}" y2="${H-pad.b}" stroke="rgba(255,255,255,0.28)"/>
    <path d="${path}" fill="none" stroke="#B9D8BE" stroke-width="2"/>
    <circle cx="${X(cur)}" cy="${Y(predict(features({...v, wind:cur})))}" r="5" fill="#fff" stroke="#1D3A22" stroke-width="2"/>`;
}

const PERIODS = [
  ["Summer 2025", "2025-05-01", "2025-08-31", "On ordinary days the forecast follows the real ups and downs, often catching a stagnant, hot day before it arrives, which 'same as today' can only do a day late."],
  ["June 2023 smoke", "2023-05-25", "2023-07-10", "Canadian wildfire smoke drove two huge spikes. The model barely moved, because nothing in local weather warns of distant fires, and tree models can't predict above the highest values they trained on (about 32)."],
  ["Winter 2024–25", "2024-11-01", "2025-02-28", "Winter is calmer and more predictable. Errors are mostly small misses on the size of short pollution bumps."],
  ["All of 2023–2025", "2023-01-01", "2025-12-31", "Three full years of daily forecasts the model never saw while training."],
];
let period = 0;
$("tabs").innerHTML = PERIODS.map((p,i) => `<button type="button" aria-pressed="${i===0}" data-i="${i}">${p[0]}</button>`).join("");
$("tabs").addEventListener("click", e => {
  const b = e.target.closest("button"); if (!b) return;
  period = +b.dataset.i;
  for (const x of $("tabs").children) x.setAttribute("aria-pressed", x === b);
  drawTS();
});

let tsPts = [];
function drawTS() {
  if (!data) return;
  const [, a, b, cap] = PERIODS[period]; $("cap").textContent = cap;
  const s = data.series, idx = s.date.map((d,i) => i).filter(i => s.date[i] >= a && s.date[i] <= b);
  const svg = $("ts"), W = svg.clientWidth || 600, H = 340, pad = {l:40,r:12,t:12,b:28};
  const t0 = new Date(a).getTime(), t1 = new Date(b).getTime();
  const ymax = Math.max(...idx.map(i => Math.max(s.actual[i], s.model[i], s.persistence[i]))) * 1.08;
  const X = d => pad.l + (new Date(d).getTime()-t0)/(t1-t0)*(W-pad.l-pad.r);
  const Y = y => H-pad.b - y/ymax*(H-pad.t-pad.b);
  const line = key => { let out = "", prev = null;
    for (const i of idx) { const t = new Date(s.date[i]).getTime();
      out += `${prev !== null && t - prev <= 864e5*1.5 ? "L" : "M"}${X(s.date[i]).toFixed(1)},${Y(s[key][i]).toFixed(1)}`; prev = t; }
    return out; };
  const step = ymax > 60 ? 20 : ymax > 25 ? 10 : 5;
  const grid = []; for (let y = 0; y <= ymax; y += step) grid.push(y);
  const months = []; const m = new Date(a); m.setDate(1);
  const span = (t1-t0)/864e5, every = span > 400 ? 6 : span > 150 ? 2 : 1;
  while (m.getTime() <= t1) { if (m.getTime() >= t0) months.push(new Date(m)); m.setMonth(m.getMonth()+every); }
  const ink = getComputedStyle(document.body).color;
  svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
  svg.innerHTML = `
    ${grid.map(y => `<line x1="${pad.l}" x2="${W-pad.r}" y1="${Y(y)}" y2="${Y(y)}" stroke="var(--rule-strong)" stroke-width="${y?0.6:1}"/>
      <text x="${pad.l-8}" y="${Y(y)+4}" font-size="12" fill="var(--ink-soft)" text-anchor="end">${y}</text>`).join("")}
    <line x1="${pad.l}" x2="${W-pad.r}" y1="${Y(9)}" y2="${Y(9)}" stroke="var(--forest)" stroke-dasharray="4 4" stroke-width="1.2"/>
    <text x="${W-pad.r}" y="${Y(9)-5}" font-size="12" fill="var(--ink-soft)" text-anchor="end">"Good" limit, 9.0</text>
    ${months.map(d => `<text x="${X(localISO(d))}" y="${H-8}" font-size="12" fill="var(--ink-soft)" text-anchor="middle">${d.toLocaleDateString(undefined,{month:"short",year: every>1||d.getMonth()===0?"2-digit":undefined})}</text>`).join("")}
    <path d="${line("persistence")}" fill="none" stroke="var(--heat)" stroke-width="1.3" opacity=".85"/>
    <path d="${line("actual")}" fill="none" stroke="${ink}" stroke-width="2"/>
    <path d="${line("model")}" fill="none" stroke="var(--river)" stroke-width="2"/>
    <line id="cross" y1="${pad.t}" y2="${H-pad.b}" stroke="var(--ink-soft)" stroke-width="1" style="display:none"/>`;
  tsPts = idx.map(i => ({x:X(s.date[i]), i}));
}
{
  const svg = $("ts"), tip = $("tip");
  svg.addEventListener("pointermove", e => {
    if (!tsPts.length) return;
    const r = svg.getBoundingClientRect(), x = (e.clientX - r.left) * (svg.viewBox.baseVal.width / r.width);
    let best = tsPts[0]; for (const p of tsPts) if (Math.abs(p.x-x) < Math.abs(best.x-x)) best = p;
    const s = data.series, i = best.i, cross = $("cross");
    cross.setAttribute("x1", best.x); cross.setAttribute("x2", best.x); cross.style.display = "";
    const d = new Date(s.date[i] + "T12:00:00").toLocaleDateString(undefined,{month:"short",day:"numeric",year:"numeric"});
    tip.textContent = "";
    [[d,""],["Actual",s.actual[i]],["Model",s.model[i]],["Same as today",s.persistence[i]]].forEach(([k,v],j) => {
      const row = document.createElement("div"); row.textContent = j ? `${k}: ${v} µg/m³` : k;
      if (!j) row.style.fontWeight = 600; tip.appendChild(row); });
    tip.style.display = "block";
    const px = best.x * r.width / svg.viewBox.baseVal.width + 16;
    tip.style.left = Math.min(px + 12, r.width - tip.offsetWidth + 4) + "px";
    tip.style.top = "56px";
  });
  svg.addEventListener("pointerleave", () => { tip.style.display = "none"; const c = $("cross"); if (c) c.style.display = "none"; });
}

function drawStatic() {
  const sc = data.scores, base = sc["Persistence"].MAE, best = sc["LightGBM"].MAE;
  $("figs").innerHTML = [
    [`${best.toFixed(1)}`, "µg/m³ average error for the full model, vs " + base.toFixed(1) + " for \"same as today\""],
    [`<em>${Math.round(100*(1-best/base))}%</em>`, "less error than the 'same as today' baseline"],
    [`${Math.round(sc["LightGBM"].AQI_category_accuracy*100)}%`, "of days in the correct AQI color category"],
  ].map(([b,t]) => `<div class="stat-strip__item"><span class="stat-strip__num">${b}</span><span class="stat-strip__label">${t}</span></div>`).join("");

  const names = [["Climatology","Monthly average"],["Persistence","Same as today"],["Ridge regression","Ridge regression"],
                 ["Random forest","Random forest"],["LightGBM","LightGBM (full)"],["LightGBM (web version)","LightGBM (this page)"]];
  const mx = Math.max(...names.map(([k]) => sc[k].MAE));
  $("models").innerHTML = names.map(([k,l]) => `<div class="bar${k==="LightGBM"?" hi":""}"><span>${l}</span>
    <div class="track"><div class="fill" style="width:${sc[k].MAE/mx*100}%"></div></div><span class="n">${sc[k].MAE.toFixed(2)}</span></div>`).join("");

  const LBL = {pm25_today:"PM2.5 today", regional_today:"Nearby monitors today", tmrw_wind_max:"Tomorrow's wind speed",
    tmrw_wind_from_north:"Wind direction (N–S)", today_temp_mean:"Today's temperature", pm25_mean7:"7-day average PM2.5",
    today_precip:"Rain today", today_wind_max:"Today's wind speed", pm25_change:"Change since yesterday", tmrw_humidity:"Tomorrow's humidity"};
  const imp = Object.entries(data.importance).slice(0,8), im = imp[0][1];
  $("imp").innerHTML = imp.map(([k,v]) => `<div class="bar"><span>${LBL[k]||k}</span>
    <div class="track"><div class="fill" style="width:${v/im*100}%"></div></div><span class="n">${Math.round(v*100)}%</span></div>`).join("");
}

Promise.all([fetch("../data/air-forecaster/model.json").then(r => r.json()), fetch("../data/air-forecaster/data.json").then(r => r.json())])
  .then(([m, d]) => {
    model = m; data = d;
    if (!$("pm").value) fill({...PRESETS[0][1], date:tomorrow()}); else update();
    drawStatic(); drawTS();
  })
  .catch(() => { $("val").firstChild.nodeValue = "–"; $("catname").textContent = "Model failed to load"; });

$("form").addEventListener("input", update);
$("form").addEventListener("submit", e => e.preventDefault());
const ro = new ResizeObserver(() => { drawTS(); update(); }); ro.observe(document.body);
}
