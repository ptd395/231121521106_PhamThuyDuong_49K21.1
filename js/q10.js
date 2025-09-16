// js/q10.js
(function () {
  /* ========== Aliases & helpers ========== */
  const COLS = {
    date: ["Thời gian tạo đơn", "Ngày", "Order Date", "Invoice Date", "Date"],
    orderId: ["Mã đơn hàng", "Ma don hang", "Số HĐ", "So HD", "Invoice", "Số chứng từ", "So chung tu", "Số", "So"],
    groupCode: ["Mã nhóm", "Ma nhom", "Mã nhóm hàng", "Ma nhom hang", "Mã nhóm h", "Ma nhom h"],
    groupName: ["Tên nhóm hàng", "Ten nhom hang", "Tên nhóm", "Ten nhom", "Group", "Nhóm", "Nhom"],
    itemCode: ["Mã mặt hàng", "Ma mat hang", "Code", "SKU", "Mã hàng", "Ma hang"],
    itemName: ["Tên mặt hàng", "Ten mat hang", "Item", "Tên hàng", "Ten hang"]
  };

  function pick(row, keys) {
    for (const k of keys) if (row[k] != null && String(row[k]).trim() !== "") return row[k];
    return "";
  }

  function toMonth(s) {
    if (!s) return null;
    const t = String(s).trim();
    let d = new Date(t);
    if (!isFinite(d)) {
      const m = t.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
      if (m) d = new Date(+m[3], (+m[1]) - 1, +m[2]);
    }
    return isFinite(d) ? d.getMonth() + 1 : null;
  }

  // Trục Y (min..max) và ticks mong muốn cho từng panel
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
    TTC: [0.35, 0.40,0.45, 0.50,0.55, 0.60,0.65,0.70, 0.75]
  };

  // Vị trí 3×2
  const POSITIONS = [
    { code: "ALL", col: 1, row: 1 },
    { code: "SET", col: 2, row: 1 },
    { code: "THO", col: 3, row: 1 },
    { code: "TMX", col: 1, row: 2 },
    { code: "TTC", col: 2, row: 2 }
  ];
  const MONTHS = ["T07", "T08", "T09", "T10", "T11", "T12"];

  /* ====== Palette cố định theo nhóm ====== */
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

  /* ====== Bố cục legend (ngang, số hàng cố định theo yêu cầu) ====== */
  const LEGEND_ROWS = {
    ALL: [[ "[BOT01]" ]],
    SET: [[ "[SET01]", "[SET02]", "[SET03]", "[SET04]", "[SET05]", "[SET06]", "[SET07]" ]], // 1 hàng
    THO: [[ "[THO01]", "[THO03]", "[THO05]" ], [ "[THO02]", "[THO04]", "[THO06]" ]],        // 2 hàng
    TMX: [[ "[TMX01]", "[TMX03]" ], [ "[TMX02]" ]],                                          // 2 hàng
    TTC: [[ "[TTC01]" ], [ "[TTC02]" ]]                                                      // 2 hàng
  };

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

    const legendOffset = 22; // đẩy legend xuống nhẹ
    const fontSize = 11;
    const maxLen = (code === "SET") ? 16 : 18; // SET giữ 1 hàng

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

  /* ========== Boot ========== */
  function bootQ10(containerSel = "#view") {
    const view = d3.select(containerSel).html("");

    d3.csv("./data/data_ggsheet.csv").then(rows => {
      if (!rows || !rows.length) {
        view.append("div").attr("class", "message").text("Không có dữ liệu.");
        return;
      }

      const groupItemMonth = new Map();
      const groupMonthTotals = new Map();

      rows.forEach(r => {
        const gCode = String(pick(r, COLS.groupCode) || "").trim();
        const gName = String(pick(r, COLS.groupName) || "").trim();
        const iCode  = String(pick(r, COLS.itemCode)  || "").trim();
        const iName  = String(pick(r, COLS.itemName)  || "").trim();
        const orderId = String(pick(r, COLS.orderId) || "").trim();
        const mNum = toMonth(pick(r, COLS.date));
        if (!gCode || !gName || !iCode || !iName || !orderId || !mNum) return;
        if (mNum < 7 || mNum > 12) return;

        const groupKey = `[${gCode}] ${gName}`;
        const itemKey  = `[${iCode}] ${iName}`;
        const monthKey = "T" + String(mNum).padStart(2, "0");

        if (!groupItemMonth.has(groupKey)) groupItemMonth.set(groupKey, new Map());
        const itemMap = groupItemMonth.get(groupKey);
        if (!itemMap.has(itemKey)) itemMap.set(itemKey, new Map());
        const monthMap = itemMap.get(itemKey);
        if (!monthMap.has(monthKey)) monthMap.set(monthKey, new Set());
        monthMap.get(monthKey).add(orderId);

        if (!groupMonthTotals.has(groupKey)) groupMonthTotals.set(groupKey, new Map());
        const gt = groupMonthTotals.get(groupKey);
        if (!gt.has(monthKey)) gt.set(monthKey, new Set());
        gt.get(monthKey).add(orderId);
      });

      // Title
      view.append("div")
        .style("background", "#546d8d")
        .style("color", "#fff")
        .style("padding", "10px 14px")
        .style("border-radius", "8px")
        .style("margin-bottom", "14px")
        .style("text-align", "center")
        .style("font-weight", "700")
        .text("Xác suất bán hàng của Mặt hàng theo Nhóm hàng trong từng Tháng");

      // Grid 3 cột
      const grid = view.append("div")
        .style("display", "grid")
        .style("grid-template-columns", "1fr 1fr 1fr")
        .style("gap", "16px");

      function makeCard(host, title) {
        const card = host.append("div")
          .style("padding", "8px")
          .style("background", "#fff")
          .style("border-radius", "10px")
          .style("box-shadow", "0 2px 6px rgba(0,0,0,0.08)");
        card.append("div")
          .style("margin", "2px 0 8px 0")
          .style("text-align", "center")
          .style("color", "#008080")
          .style("font-weight", "700")
          .style("font-size", "16px")
          .text(title);
        const id = "q10_" + title.replace(/[^a-zA-Z0-9]/g, "_");
        card.append("div").attr("id", id);
        return "#" + id;
      }

      // >>> seriesFor: thêm num & den để dùng cho tooltip
      function seriesFor(groupKey) {
        const itemMap = groupItemMonth.get(groupKey);
        const totals = groupMonthTotals.get(groupKey) || new Map();
        return Array.from(itemMap, ([itemName, monthMap]) => ({
          name: itemName,
          values: MONTHS.map(m => {
            const num = (monthMap.get(m) || new Set()).size;
            const den = (totals.get(m) || new Set()).size || 1;
            return { month: m, probability: num / den, num, den };
          })
        }));
      }

      function panelFor(code, host) {
        const groupKey = Array.from(groupItemMonth.keys()).find(k => k.startsWith(`[${code}]`));
        if (!groupKey) return;
        const chartId = makeCard(host, groupKey);
        drawLineChart(seriesFor(groupKey), chartId, code, groupKey);
      }

      function panelAll(host) {
        const groupKey = Array.from(groupItemMonth.keys()).find(k => k.startsWith("[BOT]"));
        if (!groupKey) return;
        const chartId = makeCard(host, "All");
        drawLineChart(seriesFor(groupKey), chartId, "ALL", groupKey); // vẫn dùng group BOT cho tooltip
      }

      POSITIONS.forEach(pos => {
        const cell = grid.append("div")
          .style("grid-column", String(pos.col))
          .style("grid-row", String(pos.row));
        if (pos.code === "ALL") panelAll(cell);
        else panelFor(pos.code, cell);
      });

      // chừa trống ô (3,2)
      grid.append("div").style("grid-column", "3").style("grid-row", "2");
    });
  }

  /* ========== Draw line (đường thẳng, clamp Y) + legend ngang + vertical grid + TOOLTIP ========= */
  function drawLineChart(data, chartSel, code, groupTitle) {
    d3.select(chartSel).selectAll("*").remove();

    const host = d3.select(chartSel).node();
    const hostW = Math.max(320, Math.floor(host.getBoundingClientRect().width));

    // khoảng cách đáy đủ cho legend (phụ thuộc số hàng legend)
    const rows = (LEGEND_ROWS[code]?.length || 1);
    const rowGap = 18;
    const baseBottom = 30; // khoảng cho trục X
    const legendSpace = rows * rowGap + 26; // buffer + offset legend
    const margin = { top: 12, right: 10, bottom: baseBottom + legendSpace, left: 56 };

    const W = hostW - 2;
    const H = 240;

    const svg = d3.select(chartSel).append("svg")
      .attr("width", W).attr("height", H);

    const cap = Y_CAP[code];
    const yMin = cap ? cap[0] : 0;
    const yMax = cap ? cap[1] : 1;

    const x = d3.scalePoint()
      .domain(MONTHS)
      .range([margin.left, W - margin.right]);

    // Y scale: clamp để KHÔNG vẽ ra ngoài [yMin, yMax]
    const y = d3.scaleLinear()
      .domain([yMin, yMax])
      .range([H - margin.bottom, margin.top])
      .clamp(true);

    // ===== Vertical gridlines =====
    const plotHeight = H - margin.top - margin.bottom;
    svg.append("g")
      .attr("class", "x-grid")
      .attr("transform", `translate(0,${H - margin.bottom})`)
      .call(d3.axisBottom(x).tickSize(-plotHeight).tickFormat(""))
      .selectAll("line").attr("stroke", "#e6e6e6");
    svg.select(".x-grid .domain").remove();

    // Axes
    svg.append("g")
      .attr("transform", `translate(0,${H - margin.bottom})`)
      .call(d3.axisBottom(x));

    let axisLeft = d3.axisLeft(y).tickFormat(d => `${(d * 100).toFixed(0)}%`);
    const want = TICKS[code];
    if (want) axisLeft = axisLeft.tickValues(want);
    svg.append("g").attr("transform", `translate(${margin.left},0)`).call(axisLeft);

    const names = data.map(d => d.name);
    const color = colorFnForGroup(code, names);

    // Line generator (clamp giá trị)
    const line = d3.line()
      .x(d => x(d.month))
      .y(d => y(Math.max(yMin, Math.min(yMax, d.probability))))
      .curve(d3.curveLinear);

    // Lines
    svg.selectAll(".series")
      .data(data)
      .enter().append("path")
      .attr("fill", "none")
      .attr("stroke-width", 2)
      .attr("stroke", d => color(d.name))
      .attr("d", d => line(d.values));

    // Tooltip (singleton)
    let tip = d3.select("body").select("#q10-tooltip");
    if (tip.empty()) {
      tip = d3.select("body").append("div").attr("id", "q10-tooltip")
        .style("position", "absolute")
        .style("pointer-events", "none")
        .style("background", "#fff")
        .style("border", "1px solid #ddd")
        .style("border-radius", "6px")
        .style("box-shadow", "0 2px 8px rgba(0,0,0,0.15)")
        .style("padding", "8px 10px")
        .style("font-size", "12px")
        .style("color", "#333")
        .style("opacity", 0);
    }
    const fmtPct = d3.format(".1%");
    const fmtInt = d3.format(",");

    // Dots + events
    const pts = data.flatMap(d => d.values.map(v => ({ name: d.name, ...v })));
    svg.selectAll(".dot")
      .data(pts)
      .enter().append("circle")
      .attr("r", 3.5)
      .attr("fill", d => color(d.name))
      .attr("cx", d => x(d.month))
      .attr("cy", d => y(Math.max(yMin, Math.min(yMax, d.probability))))
      .on("mouseenter", function (event, d) {
        tip.style("opacity", 1);
      })
      .on("mousemove", function (event, d) {
        const html =
          `<div><strong>${d.month} | Mặt hàng ${d.name}</strong></div>` +
          `<div>Nhóm hàng: ${groupTitle || ""}</div>` +
          `<div>SL Đơn Bán: ${fmtInt(d.num || 0)}</div>` +
          `<div>Xác suất Bán / Nhóm hàng: ${fmtPct(d.probability || 0)}</div>`;
        tip.html(html)
          .style("left", (event.pageX + 12) + "px")
          .style("top", (event.pageY + 12) + "px");
      })
      .on("mouseleave", function () {
        tip.style("opacity", 0);
      });

    // Legend
    drawLegendRows(svg, names, code, W, margin, color, rowGap);
  }

  // expose
  window.bootQ10 = bootQ10;
})();
