
(function () {
/* ===================== Aliases & helpers ===================== */
const COLS = {
  date:      ["Thời gian tạo đơn","Ngày","Order Date","Invoice Date","Date"],
  orderId:   ["Mã đơn hàng","Ma don hang","Số HĐ","So HD","Invoice","Số chứng từ","So chung tu","Số","So"],
  groupCode: ["Mã nhóm","Ma nhom","Mã nhóm hàng","Ma nhom hang","Mã nhóm h","Ma nhom h"],
  groupName: ["Tên nhóm hàng","Ten nhom hang","Tên nhóm","Ten nhom","Group","Nhóm","Nhom"],
  itemCode:  ["Mã mặt hàng","Ma mat hang","Code","SKU","Mã hàng","Ma hang"],
  itemName:  ["Tên mặt hàng","Ten mat hang","Item","Tên hàng","Ten hang"]
};
function pick(row, keys) {
  for (const k of keys) if (row[k] != null && String(row[k]).trim() !== "") return row[k];
  return "";
}
function parseDateToParts(s) {
  if (!s) return null;
  const t = String(s).trim();
  let d = new Date(t);
  if (!isFinite(d)) {
    const m = t.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/); // mm/dd/yyyy
    if (m) d = new Date(+m[3], (+m[1]) - 1, +m[2]);
  }
  if (!isFinite(d)) return null;
  const mNum  = d.getMonth() + 1;     // 1..12
  const monthKey = "T" + String(mNum).padStart(2,"0");
  const dom   = d.getDate();          // 1..31
  const dowIdx = d.getDay();          // 0..6 (Sun..Sat)
  const DOW   = ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"];
  return { monthKey, dom, dow: DOW[dowIdx] };
}

/* ===================== Trục Y (line) & X (bar) ===================== */
const Y_CAP = {
  ALL: [0.90, 1.10],
  SET: [0.05, 0.25],
  THO: [0.10, 0.35],
  TMX: [0.30, 0.50],
  TTC: [0.35, 0.75]
};
const TICKS = {
  ALL: [0.90, 1.00, 1.10],
  SET: [0.10, 0.15, 0.20, 0.25],
  THO: [0.15, 0.20, 0.25, 0.30],
  TMX: [0.30, 0.35, 0.40, 0.45, 0.50],
  TTC: [0.35, 0.40,,0.45, 0.50, 0.55,0.60,0.65,0.70, 0.75]
};
const X_CAP = { BOT: 1.00, SET: 0.15, THO: 0.20, TMX: 0.30, TTC: 0.50 };

/* ===================== Legend rows ===================== */
const LEGEND_ROWS = {
  ALL: [[ "[BOT01]" ]],
  SET: [[ "[SET01]", "[SET02]", "[SET03]", "[SET04]", "[SET05]", "[SET06]", "[SET07]" ]],
  THO: [[ "[THO01]", "[THO03]", "[THO05]" ], [ "[THO02]", "[THO04]", "[THO06]" ]],
  TMX: [[ "[TMX01]", "[TMX03]" ], [ "[TMX02]" ]],
  TTC: [[ "[TTC01]" ], [ "[TTC02]" ]]
};

/* ===================== Màu theo nhóm ===================== */
function colorFnForGroup(code, names) {
  if (code === "SET") {
    const map = {
      "[SET04] Set 10 gói trà gừng": "#4CAF50",
      "[SET03] Set 10 gói trà hoa cúc trắng": "#FFCC80",
      "[SET05] Set 10 gói trà dưỡng nhan": "#AED581",
      "[SET02] Set 10 gói trà hoa đậu biếc": "#FFD180",
      "[SET01] Set 10 gói trà nụ hoa nhài trắng": "#90CAF9",
      "[SET06] Set 10 gói trà gạo lứt 8 vị": "#A1887F",
      "[SET07] Set 10 gói trà cam sả quế": "#FBC02D"
    };
    return n => map[n] || d3.schemeTableau10[(names.indexOf(n)) % 10];
  }
  if (code === "THO") {
    const map = {
      "[THO03] Trà hoa cúc trắng": "#D32F2F",
      "[THO01] Trà nụ hoa nhài trắng": "#F9A825",
      "[THO02] Trà hoa đậu biếc": "#80CBC4",
      "[THO06] Trà nhụy hoa nghệ tây": "#BDBDBD",
      "[THO05] Trà hoa Atiso": "#8D6E63",
      "[THO04] Trà nụ hoa hồng Tây Tạng": "#F48FB1"
    };
    return n => map[n] || d3.schemeTableau10[(names.indexOf(n)) % 10];
  }
  if (code === "TMX") {
    const map = {
      "[TMX01] Trà dưỡng nhan": "#C2185B",
      "[TMX03] Trà gạo lứt 8 vị": "#9C27B0",
      "[TMX02] Trà cam sả quế": "#F06292"
    };
    return n => map[n] || d3.schemeTableau10[(names.indexOf(n)) % 10];
  }
  if (code === "TTC") {
    const map = {
      "[TTC01] Trà gừng": "#CE93D8",
      "[TTC02] Cam lát": "#BF8F5F"
    };
    return n => map[n] || d3.schemeTableau10[(names.indexOf(n)) % 10];
  }
  if (code === "ALL") {
    const map = { "[BOT01] Bột cần tây": "#4f6f98" };
    return n => map[n] || "#607D8B";
  }
  const scale = d3.scaleOrdinal(d3.schemeTableau10).domain(names);
  return n => scale(n);
}

/* ===================== Legend helper ===================== */
function shortLabel(str, maxLen) {
  if (!str) return "";
  const s = String(str);
  return s.length > maxLen ? (s.slice(0, maxLen - 1) + "…") : s;
}
function pickByPrefix(names, prefix) {
  return names.find(n => n.startsWith(prefix));
}
function drawLegendRows(svg, allNames, code, W, margin, color, rowGap) {
  const rowsSpec = LEGEND_ROWS[code];
  if (!rowsSpec) return;

  const legendOffset = 22;
  const fontSize = 11;
  const maxLen = (code === "SET") ? 16 : 18;
  const startY = +svg.attr("height") - margin.bottom + legendOffset;

  rowsSpec.forEach((row, rIdx) => {
    let x = margin.left;
    const y = startY + rIdx * rowGap;

    row.forEach(prefix => {
      const fullName = pickByPrefix(allNames, prefix);
      if (!fullName) return;
      const label = shortLabel(fullName, maxLen);

      const tmp = svg.append("text").attr("font-size", fontSize).attr("opacity", 0).text(label);
      const w = tmp.node().getBBox().width + 30;
      tmp.remove();

      const g = svg.append("g").attr("transform", `translate(${x}, ${y})`);
      g.append("rect").attr("width", 12).attr("height", 12).attr("fill", color(fullName));
      g.append("text").attr("x", 16).attr("y", 10).attr("font-size", fontSize).text(label);
      x += w;
    });
  });
}

/* ===================== Draw LINE (Q10) ===================== */
function drawLineChart(data, chartSel, code, monthsDomain) {
  d3.select(chartSel).selectAll("*").remove();

  const host  = d3.select(chartSel).node();
  const hostW = Math.max(320, Math.floor(host.getBoundingClientRect().width));

  const rows    = (LEGEND_ROWS[code]?.length || 1);
  const rowGap  = 18;
  const baseBottom  = 30;
  const legendSpace = rows * rowGap + 26;
  const margin = { top: 12, right: 10, bottom: baseBottom + legendSpace, left: 56 };

  const W = hostW - 2;
  const H = 240;

  const svg = d3.select(chartSel).append("svg")
    .attr("width", W).attr("height", H);

  const cap  = Y_CAP[code];
  const yMin = cap ? cap[0] : 0;
  const yMax = cap ? cap[1] : 1;

  const x = d3.scalePoint()
    .domain(monthsDomain)
    .range([margin.left, W - margin.right]);

  const y = d3.scaleLinear()
    .domain([yMin, yMax])
    .range([H - margin.bottom, margin.top])
    .clamp(true);

  svg.append("g")
    .attr("transform", `translate(0,${H - margin.bottom})`)
    .call(d3.axisBottom(x));

  let axisLeft = d3.axisLeft(y).tickFormat(d => `${(d*100).toFixed(0)}%`);
  const want = TICKS[code];
  if (want) axisLeft = axisLeft.tickValues(want);
  svg.append("g")
    .attr("transform", `translate(${margin.left},0)`)
    .call(axisLeft);

  const names = data.map(d => d.name);
  const color = colorFnForGroup(code, names);

  const line = d3.line()
      .x(d => x(d.month))
      .y(d => y(Math.max(yMin, Math.min(yMax, d.probability))))
      .curve(d3.curveLinear);

  svg.selectAll(".series")
    .data(data)
    .enter().append("path")
    .attr("fill", "none")
    .attr("stroke-width", 2)
    .attr("stroke", d => color(d.name))
    .attr("d", d => line(d.values));

  const pts = data.flatMap(d => d.values.map(v => ({ name: d.name, ...v })));
  svg.selectAll(".dot")
    .data(pts)
    .enter().append("circle")
    .attr("r", 3.5)
    .attr("fill", d => color(d.name))
    .attr("cx", d => x(d.month))
    .attr("cy", d => y(Math.max(yMin, Math.min(yMax, d.probability))));

  drawLegendRows(svg, names, code, W, margin, color, rowGap);
}

/* ===================== Draw BAR (Q9) ===================== */
function drawBarChart(chartSel, data, groupCode) {
  d3.select(chartSel).selectAll("*").remove();

  const host = d3.select(chartSel).node();
  const W = Math.max(320, Math.floor(host.getBoundingClientRect().width));
  const H = 220;

  // đo nhãn Y
  const tmp = d3.select(chartSel).append("svg").attr("width", 10).attr("height", 10)
      .style("position","absolute").style("left","-9999px").style("top","-9999px");
  let maxLabelW = 0;
  tmp.selectAll("text._m")
    .data((data || []).map(d => d.name))
    .enter().append("text").attr("class","_m")
    .style("font-size","12px").style("font-family","sans-serif")
    .text(d => d)
    .each(function () { maxLabelW = Math.max(maxLabelW, this.getBBox().width); });
  tmp.remove();

  const mCode = (groupCode.match(/^\[([A-Z]{3})]/) || [])[1] || (groupCode==="ALL"?"BOT":"");
  const xMax = X_CAP[mCode] ?? Math.min(1, Math.ceil((d3.max(data, d => d.p) || 0.1) * 20) / 20);

  const M = {
    t: 18,
    r: (mCode==="TMX" || mCode==="TTC") ? 32 : 10,
    b: 42,
    l: Math.min(230, Math.max(90, Math.round(maxLabelW + 16)))
  };

  const svg = d3.select(chartSel).append("svg")
    .attr("width", W).attr("height", H);

  const x = d3.scaleLinear().domain([0, xMax]).range([M.l, W - M.r]);
  const y = d3.scaleBand().domain((data || []).map(d => d.name))
      .range([M.t, H - M.b]).padding(0.18);

  // ticks cố định theo nhóm
  let tickVals;
  if (mCode === "BOT") tickVals = d3.range(0, 1.001, 0.20);
  else if (mCode === "SET") tickVals = [0, 0.05, 0.10, 0.15];
  else if (mCode === "THO") tickVals = [0, 0.05, 0.10, 0.15, 0.20];
  else if (mCode === "TMX") tickVals = [0, 0.10, 0.20, 0.30];
  else if (mCode === "TTC") tickVals = [0, 0.10, 0.20, 0.30, 0.40, 0.50];

  // grid
  svg.append("g").attr("class", "gridline")
    .attr("transform", `translate(0,${H - M.b})`)
    .call(d3.axisBottom(x).tickValues(tickVals).tickSize(-(H - M.t - M.b)).tickFormat(""))
    .select(".domain").remove();

  // trục X
  svg.append("g").attr("class", "axis")
    .attr("transform", `translate(0,${H - M.b})`)
    .call(d3.axisBottom(x).tickValues(tickVals).tickFormat(v => `${Math.round(v * 100)}%`))
    .select(".domain").remove();

  // trục Y
  svg.append("g").attr("class", "axis")
    .attr("transform", `translate(${M.l},0)`)
    .call(d3.axisLeft(y).tickSize(0))
    .select(".domain").remove();

  const color = colorFnForGroup(mCode==="BOT"?"ALL":mCode, data.map(d => d.name));

  svg.selectAll("rect.bar").data(data).enter().append("rect")
    .attr("class","bar")
    .attr("x", x(0))
    .attr("y", d => y(d.name))
    .attr("width", d => Math.max(1, x(Math.min(d.p, xMax)) - x(0)))
    .attr("height", y.bandwidth())
    .attr("fill", d => color(d.name));

  svg.selectAll("text.label").data(data).enter().append("text")
    .attr("class","label")
    .attr("x", d => x(Math.min(d.p, xMax)) + 6)
    .attr("y", d => y(d.name) + y.bandwidth()/2 + 1)
    .attr("text-anchor","start")
    .attr("font-size","12px")
    .attr("fill","#333")
    .text(d => `${(d.p * 100).toFixed(1)}%`);
}

/* ===================== CSS ===================== */
const D1_CSS = `
  .d1-wrap{max-width:1400px;margin:0 auto;}
  .d1-title{
    background:#546d8d;color:#fff;padding:10px 14px;border-radius:8px;
    margin-bottom:14px;text-align:center;font-weight:700;letter-spacing:.2px
  }
  /* Lưới 3 cột × 2 hàng. 5 chart + 1 ô controls */
  .d1-grid{display:grid;grid-template-columns:1fr 1fr 1fr;grid-template-rows:auto auto;gap:16px}
  .d1-cell{padding:8px;background:#fff;border-radius:10px;box-shadow:0 2px 6px rgba(0,0,0,.08)}
  .d1-cell .d1-hdr{margin:2px 0 8px 0;text-align:center;color:#008080;font-weight:700;font-size:16px}
  /* Ô controls nằm ô (col3,row2) */
  .d1-controls{padding:10px;border:1px solid #e0d2d6;border-radius:10px;background:#fff;box-shadow:0 2px 6px rgba(0,0,0,.05)}
  .d1-controls .d1-panel-title{color:#008080;font-weight:700;margin:2px 0 8px 0;font-size:16px}
  .d1-controls .radio-row{display:flex;flex-direction:column;gap:6px;margin-bottom:10px}
  .d1-controls .blk{display:flex;flex-direction:column;gap:6px;margin-top:6px}
  .d1-controls select{padding:6px 8px;border:1px solid #ccc;border-radius:6px;background:#fff;font-size:13px}
  .d1-controls .inline{display:grid;grid-template-columns:1fr 1fr;gap:10px}
`;

/* ===================== Boot ===================== */
function bootD1(containerSel="#view") {
  const root = d3.select(containerSel).html("");

  if (!document.getElementById("d1_css")) {
    const st = document.createElement("style");
    st.id = "d1_css";
    st.innerHTML = D1_CSS;
    document.head.appendChild(st);
  }

  const wrap = root.append("div").attr("class","d1-wrap");
  // giữ tham chiếu tiêu đề lớn
  const titleEl = wrap.append("div").attr("class","d1-title")
    .text("Xác suất bán hàng của Mặt hàng theo Nhóm hàng");

  const grid = wrap.append("div").attr("class","d1-grid");

  // Hàng 1
  const cellAll = grid.append("div").attr("class","d1-cell").style("grid-column","1").style("grid-row","1");
  const hdrAll = cellAll.append("div").attr("class","d1-hdr").text("All");
  const idAll = "d1_ALL"; cellAll.append("div").attr("id", idAll);

  const cellSET = grid.append("div").attr("class","d1-cell").style("grid-column","2").style("grid-row","1");
  const hdrSET = cellSET.append("div").attr("class","d1-hdr").text("[SET] Set trà");
  const idSET = "d1_SET"; cellSET.append("div").attr("id", idSET);

  const cellTHO = grid.append("div").attr("class","d1-cell").style("grid-column","3").style("grid-row","1");
  const hdrTHO = cellTHO.append("div").attr("class","d1-hdr").text("[THO] Trà hoa");
  const idTHO = "d1_THO"; cellTHO.append("div").attr("id", idTHO);

  // Hàng 2
  const cellTMX = grid.append("div").attr("class","d1-cell").style("grid-column","1").style("grid-row","2");
  const hdrTMX = cellTMX.append("div").attr("class","d1-hdr").text("[TMX] Trà mix");
  const idTMX = "d1_TMX"; cellTMX.append("div").attr("id", idTMX);

  const cellTTC = grid.append("div").attr("class","d1-cell").style("grid-column","2").style("grid-row","2");
  const hdrTTC = cellTTC.append("div").attr("class","d1-hdr").text("[TTC] Trà củ, quả sấy");
  const idTTC = "d1_TTC"; cellTTC.append("div").attr("id", idTTC);

  // Ô controls ở (3,2)
  const controls = grid.append("div").attr("class","d1-controls")
    .style("grid-column","3").style("grid-row","2");
  controls.append("div").attr("class","d1-panel-title").text("Biểu đồ");

  // radios (tách input & span để tham chiếu label text)
  const rr = controls.append("div").attr("class","radio-row");
  const r1 = rr.append("label");
  r1.append("input").attr("type","radio").attr("name","mode").attr("value","m1").property("checked", true);
  const lblM1 = r1.append("span").text("Xác suất bán hàng của Mặt hàng theo Nhóm hàng");

  const r2 = rr.append("label");
  r2.append("input").attr("type","radio").attr("name","mode").attr("value","m2");
  const lblM2 = r2.append("span").text("Xác suất bán hàng của Mặt hàng theo Nhóm hàng trong từng Tháng");

  const area = controls.append("div").attr("class","inline");

  // block 1: Tháng
  const blkM = area.append("div").attr("class","blk");
  blkM.append("label").text("Tháng");
  const selM = blkM.append("select").attr("multiple", true).attr("size", 5);

  // block 2: ngày trong tháng / tuần
  const blkOther = area.append("div").attr("class","blk");
  blkOther.append("label").text("Ngày trong Tháng");
  const selDom = blkOther.append("select");
  selDom.append("option").attr("value","__all").text("(All)");
  for (let i=1;i<=31;i++) selDom.append("option").attr("value",String(i)).text(String(i));

  blkOther.append("label").style("margin-top","8px").text("Ngày trong Tuần");
  const selDow = blkOther.append("select");
  selDow.append("option").attr("value","__all").text("(All)");
  ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"].forEach(d => selDow.append("option").attr("value", d).text(d));

  // ===== Helpers đổi tiêu đề (KHÔNG chèn dải tháng)
  function updateTopTitle(mode) {
    const base = (mode === "m2") ? lblM2.text() : lblM1.text();
    titleEl.text(base);
  }
  function updateSubTitles(mode) {
    // Không gắn thêm month/dow/dom
    const suffix = ""; 
    hdrAll.text(`All${suffix}`);
    hdrSET.text(`[SET] Set trà${suffix}`);
    hdrTHO.text(`[THO] Trà hoa${suffix}`);
    hdrTMX.text(`[TMX] Trà mix${suffix}`);
    hdrTTC.text(`[TTC] Trà củ, quả sấy${suffix}`);
  }

  // Data
  d3.csv("./data/data_ggsheet.csv").then(rows => {
    if (!rows || !rows.length) {
      [idAll,idSET,idTHO,idTMX,idTTC].forEach(id => d3.select("#"+id).append("div").style("padding","12px").text("Không có dữ liệu."));
      return;
    }

    const parsed = rows.map(r => {
      const parts = parseDateToParts(pick(r, COLS.date));
      return {
        parts,
        groupCode: String(pick(r, COLS.groupCode)||"").trim(),
        groupName: String(pick(r, COLS.groupName)||"").trim(),
        itemCode:  String(pick(r, COLS.itemCode)||"").trim(),
        itemName:  String(pick(r, COLS.itemName)||"").trim(),
        orderId:   String(pick(r, COLS.orderId)||"").trim()
      };
    }).filter(x => x.parts && x.groupCode && x.groupName && x.itemCode && x.itemName && x.orderId);

    const allMonths = Array.from(new Set(parsed.map(d => d.parts.monthKey))).sort((a,b)=> (+a.slice(1))-(+b.slice(1)));
    allMonths.forEach(m => selM.append("option").attr("value", m).text(m));

    // default T07..T12 (nếu có), nếu không thì tất cả
    const defaultSelect = allMonths.filter(m => +m.slice(1) >= 7 && +m.slice(1) <= 12);
    const chosen = (defaultSelect.length ? defaultSelect : allMonths);
    selM.selectAll("option").property("selected", function(){ return chosen.includes(this.value); });

    render();
    selM.on("change", render);
    selDom.on("change", render);
    selDow.on("change", render);
    controls.selectAll("input[name=mode]").on("change", render);

    function currentMonths() {
      const m = Array.from(selM.node().selectedOptions).map(o => o.value);
      return (m.length ? m : allMonths).slice().sort((a,b)=>(+a.slice(1))- (+b.slice(1)));
    }

    function filterData(monthsPicked) {
      const domPicked = selDom.node().value;
      const dowPicked = selDow.node().value;
      return parsed.filter(d => {
        const okM   = monthsPicked.includes(d.parts.monthKey);
        const okDom = (domPicked==="__all") ? true : (+domPicked === +d.parts.dom);
        const okDow = (dowPicked==="__all") ? true : (dowPicked === d.parts.dow);
        return okM && okDom && okDow;
      });
    }

    function render() {
      const mode = (controls.select("input[name=mode]:checked").node().value); // m1:bar, m2:line
      const monthsDomain = currentMonths();
      const filtered = filterData(monthsDomain);

      // cập nhật tiêu đề (không hiển thị dải tháng)
      updateTopTitle(mode);
      updateSubTitles(mode);

      if (mode === "m2") {
        // ===== Q10: line by month =====
        const groupItemMonth = new Map();
        const groupMonthTotals = new Map();

        filtered.forEach(r => {
          const groupKey = `[${r.groupCode}] ${r.groupName}`;
          const itemKey  = `[${r.itemCode}] ${r.itemName}`;
          const monthKey = r.parts.monthKey;

          if (!groupItemMonth.has(groupKey)) groupItemMonth.set(groupKey, new Map());
          const itemMap = groupItemMonth.get(groupKey);
          if (!itemMap.has(itemKey)) itemMap.set(itemKey, new Map());
          const monthMap = itemMap.get(itemKey);
          if (!monthMap.has(monthKey)) monthMap.set(monthKey, new Set());
          monthMap.get(monthKey).add(r.orderId);

          if (!groupMonthTotals.has(groupKey)) groupMonthTotals.set(groupKey, new Map());
          const gt = groupMonthTotals.get(groupKey);
          if (!gt.has(monthKey)) gt.set(monthKey, new Set());
          gt.get(monthKey).add(r.orderId);
        });

        function drawPanel(code, prefix, chartId) {
          const groupKey = Array.from(groupItemMonth.keys()).find(k => k.startsWith(`[${prefix}]`)) ||
                           (prefix==="BOT" ? Array.from(groupItemMonth.keys()).find(k => k.startsWith("[BOT]")) : null);
          if (!groupKey) { d3.select("#"+chartId).html("<div style='padding:8px'>Không có dữ liệu.</div>"); return; }
          const itemMap    = groupItemMonth.get(groupKey) || new Map();
          const groupTotal = groupMonthTotals.get(groupKey) || new Map();
          const series = Array.from(itemMap, ([itemName, monthMap]) => ({
            name: itemName,
            values: monthsDomain.map(m => {
              const num = (monthMap.get(m) || new Set()).size;
              const den = (groupTotal.get(m) || new Set()).size || 1;
              return { month: m, probability: num/den };
            })
          }));
          drawLineChart(series, "#"+chartId, code, monthsDomain);
        }
        drawPanel("ALL","BOT", idAll);
        drawPanel("SET","SET", idSET);
        drawPanel("THO","THO", idTHO);
        drawPanel("TMX","TMX", idTMX);
        drawPanel("TTC","TTC", idTTC);
      } else {
        // ===== Q9: bar by group (đúng định nghĩa gốc) =====
        const totalOrdersByGroup = new Map();   // groupKey -> Set(orderId) (12 tháng)
        const productOrders_Q3_Q4 = new Map();  // groupKey -> Map(itemName -> Set(orderId)) (T7..T12)

        parsed.forEach(r => {
          const groupKey = `[${r.groupCode}] ${r.groupName}`;
          const itemName = `[${r.itemCode}] ${r.itemName}`;
          const m = +r.parts.monthKey.slice(1); // 1..12

          // denominator: tổng đơn cả năm theo nhóm
          if (!totalOrdersByGroup.has(groupKey)) totalOrdersByGroup.set(groupKey, new Set());
          totalOrdersByGroup.get(groupKey).add(r.orderId);

          // numerator: chỉ lấy T7..T12
          if (m >= 7 && m <= 12) {
            if (!productOrders_Q3_Q4.has(groupKey)) productOrders_Q3_Q4.set(groupKey, new Map());
            const mp = productOrders_Q3_Q4.get(groupKey);
            if (!mp.has(itemName)) mp.set(itemName, new Set());
            mp.get(itemName).add(r.orderId);
          }
        });

        function drawGroup(prefix, targetId) {
          const groupKey = Array.from(totalOrdersByGroup.keys()).find(k => k.startsWith(`[${prefix}]`)) ||
                           (prefix === "BOT" ? Array.from(totalOrdersByGroup.keys()).find(k => k.startsWith("[BOT]")) : null);
          if (!groupKey) { d3.select("#"+targetId).html("<div style='padding:8px'>Không có dữ liệu.</div>"); return; }

          const byItem = productOrders_Q3_Q4.get(groupKey) || new Map();
          const den = (totalOrdersByGroup.get(groupKey) || new Set()).size || 1;

          const data = Array.from(byItem, ([name, set]) => ({
            name,
            p: set.size / den,  // xác suất = T7..T12 / 12 tháng
            num: set.size,
            den: den
          })).sort((a,b) => d3.descending(a.p, b.p));

          drawBarChart("#"+targetId, data, groupKey);
        }

        drawGroup("BOT", idAll);
        drawGroup("SET", idSET);
        drawGroup("THO", idTHO);
        drawGroup("TMX", idTMX);
        drawGroup("TTC", idTTC);
      }
    } // render
  }); // csv
}

/* ===================== Expose & auto boot ===================== */
window.bootD1 = bootD1;
document.addEventListener("DOMContentLoaded", () => {
  if (document.querySelector("#view")) bootD1("#view");
});
})();
