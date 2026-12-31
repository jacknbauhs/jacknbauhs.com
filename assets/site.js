/* jacknbauhs.com · reads the board's JSON (the same files board.jacknbauhs.com renders) and fills the live parts.
   Nothing here is typed in by hand: the tiles, the ticker, the verdicts and the hero all come from Mission Control's feed.
   Every section fails on its own: a file that doesn't load leaves its own slot in its no-JS state. */
(function () {
  "use strict";
  var SITE = window.SITE || {};
  var BOARD = (SITE.board || "https://board.jacknbauhs.com").replace(/\/$/, "");
  var BASE = SITE.base || "";
  var MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  var MONTHS_LONG = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  var reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function fmtDate(iso) { if (!iso) return ""; var d = String(iso).slice(0, 10).split("-"); return MONTHS[+d[1] - 1] + " " + (+d[2]); }
  function today() { var n = new Date(); return n.getFullYear() + "-" + ("0" + (n.getMonth() + 1)).slice(-2) + "-" + ("0" + n.getDate()).slice(-2); }
  function monthName(iso) { return MONTHS_LONG[+String(iso).slice(5, 7) - 1]; }
  function pct(n, digits) { if (n == null || isNaN(n)) return "—"; var s = n > 0 ? "+" : (n < 0 ? "−" : ""); return s + Math.abs(n).toFixed(digits || 0) + "%"; }
  function money(c) { if (c == null) return "—"; var n = c / 100; return "$" + (Math.abs(n - Math.round(n)) < 0.005 ? Math.round(n).toLocaleString("en-US") : n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })); }
  function sentence(t) { t = String(t || "").trim(); if (!t) return ""; t = t.charAt(0).toUpperCase() + t.slice(1); return /[.!?]$/.test(t) ? t : t + "."; }
  function load(name) {
    return fetch(BOARD + "/data/" + name + ".json", { cache: "no-cache" })
      .then(function (r) { return r.ok ? r.json() : null; })
      .catch(function () { return null; });
  }

  /* ---------- the four tiles ---------- */
  function tileHtml(href, k, v, vClass, small, l1, l2, src) {
    return '<a class="tile" href="' + esc(href) + '"><span class="k">' + esc(k) + '</span>' +
      '<span class="v ' + esc(vClass || "") + '">' + esc(v) + (small ? '<small>' + esc(small) + '</small>' : '') + '</span>' +
      '<span class="l1">' + esc(l1) + '</span>' + (l2 ? '<span class="l2">' + esc(l2) + '</span>' : '') +
      '<span class="src">' + esc(src) + '</span></a>';
  }
  function buildTiles(d) {
    var f = d.file || {}, asOf = f.as_of || f.pulled, out = [];
    var rows = f.rows || [], row = null;
    for (var i = 0; i < rows.length; i++) if (rows[i].id === f.featured) row = rows[i];
    if (!row && rows.length) row = rows[0];
    if (row && asOf) {
      out.push(tileHtml(BOARD + "/#moving", "This week's file", pct(row.change_pct), (row.change_pct || 0) >= 0 ? "up" : "down", "",
        row.name + " " + row.tier, sentence(row.window_label) + (row.sales != null ? " " + row.sales + " sold records" + (row.flagged != null ? ", " + row.flagged + " kept out." : ".") : ""), "Mission Control · " + fmtDate(asOf)));
    } else {
      out.push(tileHtml(BOARD + "/#moving", "This week's file", "—", "", "", "Every sale checked before it counts.", "", "board.jacknbauhs.com"));
    }
    var head = (f.flags && f.flags.headline) || {}, feed = d.flags || {}, fh = feed.headline || {};
    if (head.value != null && asOf) {
      out.push(tileHtml(BOARD + "/#flags", "What got caught", String(head.value), "flag", "of " + head.of, sentence(head.label), "Each one is labeled on the board with the reason.", "Mission Control · " + fmtDate(asOf)));
    } else if (fh.value != null && !feed.pending) {
      out.push(tileHtml(BOARD + "/#flags", "What got caught", pct(fh.value).replace("+", ""), "flag", "", sentence(fh.label || "of sold dollar volume flagged"), "Suspect pumps, washes and data errors, out before the math.", "Mission Control · " + fmtDate(feed.as_of)));
    } else {
      out.push(tileHtml(BOARD + "/#flags", "What got caught", "—", "flag", "", "Flags start with the first checked sales.", "", "board.jacknbauhs.com"));
    }
    var calls = ((d.calls || {}).items || []).filter(function (c) { return c.on_record !== false && c.status !== "withdrawn"; });
    if (calls.length) {
      var open = calls.filter(function (c) { return (c.status || "open") === "open"; });
      var hits = calls.filter(function (c) { return c.status === "hit"; }).length, misses = calls.filter(function (c) { return c.status === "miss"; }).length;
      var l1;
      if (open.length) { var nxt = open.map(function (c) { return c.check_date; }).sort()[0]; l1 = open.length === calls.length ? "Check me " + fmtDate(nxt) + "." : open.length + " open, check " + fmtDate(nxt) + "."; }
      else l1 = "All checked.";
      var dated = calls.map(function (c) { return c.dated; }).sort().pop();
      out.push(tileHtml(BOARD + "/#calls", "Calls on the record", String(calls.length), "", calls.length === 1 ? "call" : "calls", l1, (hits || misses ? hits + " hit, " + misses + " missed so far. " : "") + "Misses stay up.", "Dated " + fmtDate(dated)));
    } else {
      out.push(tileHtml(BOARD + "/#calls", "Calls on the record", "0", "", "calls", "The first call goes up the day it goes public.", "Misses stay up.", "board.jacknbauhs.com"));
    }
    var dr = d.drops || {}, dAs = today();
    var up = (dr.items || []).filter(function (i) { return String(i.date || "").slice(0, 10) >= dAs; }).sort(function (a, b) { return a.date < b.date ? -1 : 1; });
    if (up.length) {
      var nd = up[0], when = nd.date_precision === "month" ? monthName(nd.date) : fmtDate(nd.date);
      out.push(tileHtml(BOARD + "/#drops", "Next drop", when, "accent", "", nd.name, (nd.game ? nd.game + ". " : "") + (nd.detail || ""), "Checked " + fmtDate(dr.as_of || dAs)));
    } else {
      out.push(tileHtml(BOARD + "/#drops", "Next drop", "—", "accent", "", "Nothing dated on the calendar right now.", "", "board.jacknbauhs.com"));
    }
    return out.join("");
  }

  /* ---------- the ticker ---------- */
  function buildTicker(d) {
    var items = [];
    var mv = (d.movers || {}).items || [];
    if (mv.length) {
      mv.slice(0, 10).forEach(function (m) {
        var c = m.clean_change_pct != null ? m.clean_change_pct : m.change_pct;
        items.push(esc(m.name + (m.tier ? " " + m.tier : "")) + ' <span class="' + (c >= 0 ? "up" : "down") + '">' + (c >= 0 ? "▲" : "▼") + " " + esc(pct(c, 1).replace(/^[+−]/, "")) + "</span>" + (m.window_label ? ' <span class="muted">' + esc(m.window_label) + "</span>" : ""));
      });
    }
    var f = d.file || {};
    (f.rows || []).forEach(function (r) {
      var c = r.change_pct || 0;
      items.push(esc(r.name + " " + r.tier) + ' <span class="' + (c >= 0 ? "up" : "down") + '">' + (c >= 0 ? "▲" : "▼") + " " + esc(pct(c).replace(/^[+−]/, "")) + '</span> <span class="muted">' + esc(r.window_label || "clean median") + "</span>");
    });
    var head = (f.flags && f.flags.headline) || {};
    if (head.value != null) items.push('<span class="flag">' + esc(head.value + " of " + head.of) + "</span> " + esc(head.label || "sold records kept out of the math"));
    var calls = ((d.calls || {}).items || []).filter(function (c) { return c.on_record !== false && c.status !== "withdrawn"; });
    if (calls.length) {
      var open = calls.filter(function (c) { return (c.status || "open") === "open"; });
      var nxt = open.length ? open.map(function (c) { return c.check_date; }).sort()[0] : null;
      items.push('<span class="warn">' + calls.length + (calls.length === 1 ? " call" : " calls") + "</span> on the record" + (nxt ? " · check " + esc(fmtDate(nxt)) : ""));
    }
    var dr = d.drops || {}, dAs = today();
    (dr.items || []).filter(function (i) { return String(i.date || "").slice(0, 10) >= dAs; }).sort(function (a, b) { return a.date < b.date ? -1 : 1; }).slice(0, 4).forEach(function (i) {
      items.push('<span class="accent">' + esc(i.date_precision === "month" ? monthName(i.date) : fmtDate(i.date)) + "</span> " + esc(i.name));
    });
    var gen = (d.meta || {}).generated_at;
    items.push('<span class="muted">Mission Control · updated ' + esc(gen ? fmtDate(gen) : "nightly") + " · board.jacknbauhs.com</span>");
    return items;
  }

  /* ---------- verdicts (Tear or Keep) ---------- */
  function buildVerdicts(v, ripEv) {
    var items = ((v || {}).items || []).filter(function (i) { return i.status !== "withdrawn"; }).sort(function (a, b) { return a.published < b.published ? 1 : -1; }).slice(0, 2);
    if (!items.length) return "";
    var byId = {}; ((ripEv || {}).products || []).forEach(function (p) { byId[p.id] = p; });
    return items.map(function (i) {
      var live = byId[i.product_id];
      return '<article class="verdict"><div class="top"><span class="kicker" style="margin:0">Tear or Keep · #' + esc(String(i.id).replace(/^v/, "")) + '</span><span class="stamp ' + esc(i.verdict) + '">' + esc(i.verdict) + "</span></div>" +
        "<h4>" + esc(i.product) + "</h4><p class=\"line\">" + esc(i.deciding_line) + "</p>" +
        '<div class="nums"><div>EV<b>' + esc(money(i.ev_cents)) + "</b></div><div>Sealed<b>" + esc(money(i.sealed_cents)) + "</b></div><div>P(hit $50+)<b>" + esc(Math.round((i.p_hit_50 || 0) * 100) + "%") + "</b></div></div>" +
        '<p class="src mono">Published ' + esc(fmtDate(i.published)) + " · check due " + esc(fmtDate(i.check_date)) + (live && live.ratio_market != null ? " · live EV ratio " + esc(Number(live.ratio_market).toFixed(2)) : "") + (i.video_url ? ' · <a href="' + esc(i.video_url) + '">watch</a>' : "") + "</p></article>";
    }).join("");
  }

  /* ---------- videos ---------- */
  function buildVideos(v) {
    var items = ((v || {}).items || []).slice().sort(function (a, b) { return a.date < b.date ? 1 : -1; }).slice(0, 3);
    if (!items.length) return "";
    return items.map(function (i) {
      var poster = i.poster ? '<img src="' + esc(/^https?:/.test(i.poster) ? i.poster : BOARD + "/assets/posters/" + i.poster) + '" alt="" loading="lazy">' : '<div class="poster-placeholder"></div>';
      return '<a class="poster-card" href="' + esc(i.url) + '"><div class="poster-frame">' + poster + "</div><h3>" + esc(i.title) + '</h3><p class="meta">' + esc((i.show || "").replace(/-/g, " ")) + " · " + esc(fmtDate(i.date)) + "</p></a>";
    }).join("");
  }

  /* ---------- the hero constellation: the file's cards, the calls and the drops as a slow-moving network ---------- */
  function constellation(canvas, d) {
    var nodes = [];
    var f = d.file || {};
    (f.rows || []).forEach(function (r) { nodes.push({ a: r.name + " " + r.tier, b: pct(r.change_pct), c: (r.change_pct || 0) >= 0 ? "#34D399" : "#F87171", w: 1.4 }); });
    ((d.calls || {}).items || []).filter(function (c) { return c.on_record !== false && c.status !== "withdrawn"; }).forEach(function (c) { nodes.push({ a: "Call #" + c.id, b: "check " + fmtDate(c.check_date), c: "#FCD34D", w: 1 }); });
    ((d.drops || {}).items || []).slice(0, 4).forEach(function (i) { nodes.push({ a: i.name, b: i.date_precision === "month" ? monthName(i.date) : fmtDate(i.date), c: "#C4B5FD", w: 1 }); });
    var head = (f.flags && f.flags.headline) || {};
    if (head.value != null) nodes.push({ a: "Kept out of the math", b: head.value + " of " + head.of, c: "#F472B6", w: 1.2 });
    ((d.movers || {}).items || []).slice(0, 6).forEach(function (m) { var c = m.clean_change_pct != null ? m.clean_change_pct : m.change_pct; nodes.push({ a: m.name, b: pct(c, 1), c: c >= 0 ? "#34D399" : "#F87171", w: 1 }); });
    if (!nodes.length) return;
    var ctx = canvas.getContext("2d"), W, Hh, dpr = Math.min(window.devicePixelRatio || 1, 2);
    var seed = 7; function rnd() { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; }
    var wide = window.innerWidth > 820;
    var pts = nodes.map(function (n, i) { return { n: n, x: wide ? 0.5 + rnd() * 0.44 : 0.06 + rnd() * 0.8, y: 0.08 + rnd() * 0.8, dx: (rnd() - 0.5) * 0.00012, dy: (rnd() - 0.5) * 0.00012, ph: rnd() * 6.28 }; });
    var stars = []; for (var s = 0; s < 70; s++) stars.push({ x: rnd(), y: rnd(), r: 0.6 + rnd() * 1.2, o: 0.15 + rnd() * 0.5 });
    function size() { var r = canvas.getBoundingClientRect(); W = r.width; Hh = r.height; canvas.width = W * dpr; canvas.height = Hh * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); }
    var running = true, t0 = performance.now();
    function frame(now) {
      var t = (now - t0) / 1000;
      ctx.clearRect(0, 0, W, Hh);
      stars.forEach(function (s) { ctx.globalAlpha = s.o; ctx.fillStyle = "#ECEAF6"; ctx.beginPath(); ctx.arc(s.x * W, s.y * Hh, s.r, 0, 6.28); ctx.fill(); });
      ctx.globalAlpha = 1;
      var P = pts.map(function (p) { return { x: (p.x + Math.sin(t * 0.11 + p.ph) * 0.012) * W, y: (p.y + Math.cos(t * 0.09 + p.ph) * 0.014) * Hh, p: p }; });
      ctx.lineWidth = 1;
      for (var i = 0; i < P.length; i++) for (var j = i + 1; j < P.length; j++) {
        var dx = P[i].x - P[j].x, dy = P[i].y - P[j].y, dist = Math.sqrt(dx * dx + dy * dy), max = Math.min(W, 900) * 0.34;
        if (dist < max) { ctx.globalAlpha = (1 - dist / max) * 0.35; ctx.strokeStyle = "#8B5CF6"; ctx.beginPath(); ctx.moveTo(P[i].x, P[i].y); ctx.lineTo(P[j].x, P[j].y); ctx.stroke(); }
      }
      ctx.globalAlpha = 1;
      P.forEach(function (q) {
        var n = q.p.n;
        ctx.fillStyle = n.c; ctx.globalAlpha = 0.9; ctx.beginPath(); ctx.arc(q.x, q.y, 3 * n.w, 0, 6.28); ctx.fill();
        ctx.globalAlpha = 0.25; ctx.beginPath(); ctx.arc(q.x, q.y, 9 * n.w, 0, 6.28); ctx.fill();
        ctx.globalAlpha = 0.85; ctx.font = "500 12px 'Geist Mono', ui-monospace, monospace";
        var tw = Math.max(ctx.measureText(n.a).width, ctx.measureText(n.b).width), left = q.x + 12 + tw > W - 12;
        ctx.textAlign = left ? "right" : "left"; var tx = left ? q.x - 12 : q.x + 12;
        ctx.fillStyle = "#CFCBE6"; ctx.fillText(n.a, tx, q.y - 2);
        ctx.fillStyle = n.c; ctx.fillText(n.b, tx, q.y + 13); ctx.textAlign = "left";
      });
      ctx.globalAlpha = 1;
      if (running && !reduced) requestAnimationFrame(frame);
    }
    size(); window.addEventListener("resize", size);
    if ("IntersectionObserver" in window) new IntersectionObserver(function (e) { var was = running; running = e[0].isIntersecting; if (running && !was && !reduced) requestAnimationFrame(frame); }).observe(canvas);
    requestAnimationFrame(frame);
  }

  /* ---------- silent loops: play only on screen, never under reduced motion, one button stops them all ---------- */
  (function () {
    var vids = [].slice.call(document.querySelectorAll("video[data-loop]")), btn = document.querySelector("[data-motion-toggle]");
    if (!vids.length) return;
    var stopped = reduced, seen = [];
    function sync(v) { if (!stopped && seen.indexOf(v) > -1) { var p = v.play(); if (p && p.catch) p.catch(function () {}); } else v.pause(); }
    function label() { if (btn) { btn.textContent = stopped ? "Play motion" : "Pause motion"; btn.setAttribute("aria-pressed", String(stopped)); } }
    if ("IntersectionObserver" in window) {
      var io = new IntersectionObserver(function (es) { es.forEach(function (e) { var i = seen.indexOf(e.target); if (e.isIntersecting && i < 0) seen.push(e.target); if (!e.isIntersecting && i > -1) seen.splice(i, 1); sync(e.target); }); }, { threshold: 0.2 });
      vids.forEach(function (v) { io.observe(v); });
    }
    if (btn) btn.addEventListener("click", function () { stopped = !stopped; label(); vids.forEach(sync); });
    label();
  })();

  /* ---------- the weekly movers carousel: the board's slides, animated from its own nightly numbers ----------
     Same picks and same math as the board's share/render.py (top 5 rises, top 5 falls, 3-day medians at each end).
     If the data doesn't load, the board's still slides show instead. Reduced motion shows every slide finished. */
  (function () {
    var box = document.querySelector("[data-movers]"); if (!box) return;
    var track = box.querySelector("[data-track]"), playBtn = box.querySelector("[data-play]"), out = BOARD + "/share/out/";
    var EACH = 5, DAY = 864e5, HOLD = 6500;
    var MEANING = { ORGANIC: "The checked sales hold up.", UNCONFIRMED: "No checked sales behind it yet." };

    /* --- the still slides, for when the data can't be read --- */
    function weekName(back) {
      var n = new Date(), d = new Date(Date.UTC(n.getFullYear(), n.getMonth(), n.getDate() - 7 * back));
      d.setUTCDate(d.getUTCDate() + 4 - (d.getUTCDay() || 7));
      var w = Math.ceil(((d - Date.UTC(d.getUTCFullYear(), 0, 1)) / 864e5 + 1) / 7);
      return "movers-" + d.getUTCFullYear() + "-W" + ("0" + w).slice(-2) + "-";
    }
    function addStill(src, alt) {
      var li = document.createElement("li"), a = document.createElement("a"), im = document.createElement("img");
      a.href = BOARD; im.alt = alt; im.loading = "lazy"; im.width = 1080; im.height = 1350; im.src = src;
      im.onerror = function () { li.remove(); }; a.appendChild(im); li.appendChild(a); track.appendChild(li);
    }
    function stills(back) {
      if (back > 2) { addStill(out + "site/latest-movers.png", "Biggest movers of the week, cover"); box.hidden = false; return; }
      var name = weekName(back), probe = new Image();
      probe.onload = function () { for (var i = 1; i <= 12; i++) addStill(out + name + ("0" + i).slice(-2) + ".png", i === 1 ? "Biggest movers of the week, cover" : "Weekly movers, slide " + i); box.hidden = false; };
      probe.onerror = function () { stills(back + 1); };
      probe.src = out + name + "01.png";
    }

    /* --- the numbers --- */
    function ms(iso) { return Date.parse(String(iso).slice(0, 10) + "T00:00:00Z"); }
    function dayName(t) { return fmtDate(new Date(t).toISOString()); }
    function usd(n) { return money(n * 100); }
    function usdShort(n) { return n >= 1000 ? "$" + (Math.round(n / 100) / 10) + "k" : usd(n); }
    function priceOn(ser, t) { var p = null; ser.forEach(function (x) { if (ms(x[0]) <= t) p = x[1]; }); return p; }
    function weekEnds(ser, end) {
      var r = [7, 0].map(function (back) {
        var v = [0, 1, 2].map(function (i) { return priceOn(ser, end - (back + i) * DAY); });
        return v.indexOf(null) > -1 ? null : v.sort(function (a, b) { return a - b; })[1];
      });
      return r[0] == null || r[1] == null ? null : r;
    }
    function names(m, num) {
      var name = String(m.name), extra = "", p = /^(.+?)\s*\(([^()]+)\)$/.exec(name);
      if (name.length > 24 && p) { name = p[1]; extra = p[2]; }
      return { name: name.replace(/\s*\(([^()]+)\)/g, " · $1"), line: [extra, m.set, num ? "#" + num : "", m.variant].filter(Boolean).join(" · ") };
    }

    /* --- the chart: a step line, since a price holds until it changes --- */
    function chartData(ser, end, last) {
      var first = end - 30 * DAY, p0 = priceOn(ser, first), path = p0 == null ? [] : [[first, p0]];
      ser.forEach(function (x) { var t = ms(x[0]); if (t > first && t <= end) path.push([t, x[1]]); });
      if (!path.length) return null;
      path.push([end, path[path.length - 1][1]]);
      if (last && last.price != null) path.push([end, last.price]);
      var ps = path.map(function (x) { return x[1]; }), lo = Math.min.apply(0, ps), hi = Math.max.apply(0, ps);
      if (hi - lo < Math.max(hi * 0.04, 0.5)) { var g = Math.max(hi * 0.02, 0.25); lo -= g; hi += g; }
      var pad = (hi - lo) * 0.14; lo = Math.max(lo - pad, 0); hi += pad;
      var W = 200, H = 262, L = 42, R = 14, T = 38, B = 28, t0 = path[0][0], span = Math.max(end - t0, DAY);
      function x(t) { return L + (W - L - R) * (t - t0) / span; }
      function y(p) { return T + (H - T - B) * (1 - (p - lo) / (hi - lo)); }
      return { path: path, lo: lo, hi: hi, W: W, H: H, L: L, R: R, T: T, B: B, t0: t0, end: end, x: x, y: y };
    }
    function chartSvg(c, up, id) {
      var n1 = function (v) { return v.toFixed(1); }, right = c.W - c.R, wx = c.x(c.end - 7 * DAY), d = "M" + n1(c.x(c.path[0][0])) + " " + n1(c.y(c.path[0][1])), ticks = "";
      c.path.slice(1).forEach(function (p) { d += " H" + n1(c.x(p[0])) + " V" + n1(c.y(p[1])); });
      var raw = (c.hi - c.lo) / 4, mag = Math.pow(10, Math.floor(Math.log(raw) / Math.LN10)), step = [1, 2, 2.5, 5, 10].filter(function (m) { return m * mag >= raw * 0.9999; })[0] * mag;
      for (var k = Math.ceil(c.lo / step); k * step <= c.hi; k++) ticks += '<path class="grid" d="M' + c.L + " " + n1(c.y(k * step)) + "H" + right + '"/><text class="ax" text-anchor="end" x="' + (c.L - 5) + '" y="' + n1(c.y(k * step) + 3.5) + '">' + esc(usdShort(k * step)) + "</text>";
      return '<svg viewBox="0 0 ' + c.W + " " + c.H + '" class="' + (up ? "up" : "down") + '"><defs><linearGradient id="' + id + 'g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="currentColor" stop-opacity=".36"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/></linearGradient>' +
        '<clipPath id="' + id + 'c"><rect data-clip x="0" y="0" width="' + c.W + '" height="' + c.H + '"/></clipPath></defs>' +
        '<rect class="week" x="' + n1(wx) + '" y="' + (c.T - 10) + '" width="' + n1(right - wx) + '" height="' + (c.H - c.B - c.T + 10) + '"/><text class="wk" text-anchor="end" x="' + right + '" y="' + (c.T - 16) + '">7 DAYS</text>' + ticks +
        '<g clip-path="url(#' + id + 'c)"><path d="' + d + " V" + (c.H - c.B) + " H" + n1(c.x(c.path[0][0])) + ' Z" fill="url(#' + id + 'g)"/><path class="ln" d="' + d + '"/></g>' +
        '<g data-dot><rect class="halo" x="-9" y="-9" width="18" height="18"/><rect class="dot" x="-4" y="-4" width="8" height="8"/></g><text class="pr" data-price text-anchor="end"></text>' +
        '<text class="ax" x="' + c.L + '" y="' + (c.H - 9) + '">' + esc(dayName(c.t0)) + '</text><text class="ax" text-anchor="end" x="' + right + '" y="' + (c.H - 9) + '">' + esc(dayName(c.end)) + "</text></svg>";
    }

    /* --- the slides --- */
    var slides = [];
    function slide(cls, kicker, href, label, body) {
      var li = document.createElement("li");
      li.innerHTML = '<a class="mv ' + cls + '" href="' + esc(href) + '" aria-label="' + esc(label) + '"><span class="mv-in" aria-hidden="true"><i class="tw t1"></i><i class="tw t2"></i><i class="tw t3"></i>' +
        '<span class="mv-top"><img src="' + BASE + '/assets/img/logo-helmet.png" alt=""><b>Astronaut Time</b><span>' + esc(kicker) + "</span></span>" + body + "</span></a>";
      track.appendChild(li);
      var s = { li: li, el: li.firstChild, raf: 0, on: false }; slides.push(s); return s;
    }
    function image(id) { return "https://tcgplayer-cdn.tcgplayer.com/product/" + encodeURIComponent(id) + "_400w.jpg"; }

    function build(mv, index, sets) {
      var items = mv.items.filter(function (m) { return m && m.name && typeof m.change_pct === "number"; }), end = ms(mv.as_of);
      var ups = items.filter(function (m) { return m.change_pct > 0; }).sort(function (a, b) { return b.change_pct - a.change_pct; }).slice(0, EACH);
      var downs = items.filter(function (m) { return m.change_pct < 0; }).sort(function (a, b) { return a.change_pct - b.change_pct; }).slice(0, EACH);
      var all = ups.concat(downs), n = all.length + 2, span = dayName(end - 7 * DAY) + " to " + dayName(end), foot = '<span class="mv-bot"><span>board.jacknbauhs.com</span><span>TCGplayer · ' + esc(dayName(end)) + "</span></span>";
      slide("mv-cover", "1/" + n, BOARD, "Biggest movers of the week on TCGplayer, " + span + ". " + all.map(function (m) { return m.name + " " + pct(m.change_pct, 1); }).join("; "),
        '<span class="eye">Pokémon cards · ' + esc(span) + '</span><strong class="ttl">Biggest movers<br>of the week.</strong><span class="sub">The ' + ups.length + " biggest rises and " + downs.length + " biggest falls, by TCGplayer market price.</span>" +
        '<span class="deal">' + all.map(function (m, i) { return '<span style="--i:' + i + '"><img src="' + image(m.id) + '" alt=""><em class="' + (m.change_pct > 0 ? "up" : "down") + '">' + esc(pct(m.change_pct, 1)) + "</em></span>"; }).join("") + "</span>" +
        '<span class="swipe">Swipe <img src="' + BOARD + '/assets/hourglass.svg" alt=""> <i>→</i></span>' + foot);
      all.forEach(function (m, i) {
        var c = index[m.id], set = c && sets[c.set_slug], ser = (((set || {}).cards || {})[(c || {}).slug] || {}).series || [];
        var up = m.change_pct > 0, last = m.last || {}, ends = weekEnds(ser, end), nm = names(m, (c || {}).number || m.number), lab = String(m.label || "");
        if (ends && Math.abs((ends[1] / ends[0] - 1) * 100 - m.change_pct) > 0.15) ends = null; // never a figure the board doesn't back
        var cd = chartData(ser, end, last), shown = lab === "ORGANIC" ? "Clean" : lab.replace(/_/g, " ").toLowerCase();
        var s = slide(up ? "is-up" : "is-down", (i + 2) + "/" + n, c ? BOARD + "/pokemon/" + c.slug + ".html" : BOARD,
          m.name + ", " + (m.set || "") + ": TCGplayer market price " + pct(m.change_pct, 1) + " over 7 days" + (ends ? ", from a " + usd(ends[0]) + " median to " + usd(ends[1]) : "") + (last.price != null ? ". Latest " + usd(last.price) : "") + ". " + sentence(shown),
          '<span class="eye">' + (up ? "Rise" : "Fall") + " no. " + (up ? i + 1 : i + 1 - ups.length) + ' · last 7 days</span><strong class="ttl nm' + (nm.name.length > 26 ? " xl" : nm.name.length > 17 ? " l" : "") + '">' + esc(nm.name) + '</strong><span class="sub one">' + esc(nm.line) + "</span>" +
          '<span class="mid"><span class="pic"><img src="' + image(m.id) + '" alt=""><i class="shine"></i></span><span class="plot">' + (cd ? chartSvg(cd, up, "mv" + i) : "") + "</span></span>" +
          '<span class="stats"><span><small>Week start</small><b>' + (ends ? esc(usd(ends[0])) : "—") + '</b></span><span class="chg ' + (up ? "up" : "down") + '"><small>7-day change</small><b><i>' + (up ? "▲" : "▼") + "</i> <span data-pct></span></b></span><span><small>Week end</small><b>" + (ends ? esc(usd(ends[1])) : "—") + "</b></span></span>" +
          '<span class="lab"><em>' + esc(shown) + "</em>" + esc(MEANING[lab] || "") + "</span>" + foot);
        s.pct = Math.abs(m.change_pct); s.pctEl = s.el.querySelector("[data-pct]"); s.c = cd; s.last = last;
        s.clip = s.el.querySelector("[data-clip]"); s.dot = s.el.querySelector("[data-dot]"); s.price = s.el.querySelector("[data-price]");
      });
      slide("mv-end", n + "/" + n, BOARD, "How to read these. Every number is TCGplayer's market price for that exact printing. Open the board.",
        '<span class="eye">How to read these</span><strong class="ttl">Every move,<br>labeled.</strong><span class="rules"><span>Every number is TCGplayer’s market price for that exact printing, stored each night.</span><span>Week start and week end are the median of 3 days, so a one-day spike can’t make the list.</span><span>Unconfirmed means no checked sale is behind the move yet. It’s a price move, not a sale.</span></span>' +
        '<span class="cta"><img src="' + BASE + '/assets/img/logo-helmet.png" alt=""><span><small>Every card, every night</small><b>Open the board</b></span></span>' + foot);
      box.hidden = false;
      slides.forEach(function (s) { draw(s, reduced ? 1 : 0); });
      run();
    }

    /* p goes 0 to 1: the line draws left to right, the marker rides it reading out each real stored price */
    function draw(s, p) {
      if (s.pctEl) s.pctEl.textContent = (s.pct * (1 - Math.pow(1 - p, 3))).toFixed(1) + "%";
      var c = s.c; if (!c) return;
      var t = c.t0 + (c.end - c.t0) * p, v = c.path[0][1];
      c.path.forEach(function (q) { if (q[0] <= t && (q[0] < c.end || p >= 1)) v = q[1]; });
      var x = c.x(t), y = c.y(v); if (p > 0 && p < 1 && s.y != null) y = s.y + (y - s.y) * 0.35; s.y = y;
      s.clip.setAttribute("width", p >= 1 ? c.W : x);
      s.dot.setAttribute("transform", "translate(" + x.toFixed(1) + " " + y.toFixed(1) + ")");
      s.price.setAttribute("x", Math.max(x + 3, c.L + 44).toFixed(1)); s.price.setAttribute("y", (y > c.T + 14 ? y - 12 : y + 21).toFixed(1));
      s.price.textContent = usd(v);
    }
    function start(s) {
      if (s.on) return; s.on = true; s.el.classList.add("go"); if (reduced || !s.c) { draw(s, 1); return; }
      var t0 = 0; s.y = null;
      function f(now) { if (!s.on) return; if (!t0) t0 = now + 450; var p = Math.min(1, Math.max(0, (now - t0) / 2200)); p = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2; draw(s, p); if (p < 1) s.raf = requestAnimationFrame(f); else s.el.classList.add("done"); }
      s.raf = requestAnimationFrame(f);
    }
    function reset(s) { if (!s.on || reduced) return; s.on = false; cancelAnimationFrame(s.raf); s.el.classList.remove("go", "done"); draw(s, 0); }

    var auto = !reduced, inView = false, hover = false;
    function label() { playBtn.textContent = auto ? "\u275A\u275A" : "\u25B6\uFE0E"; playBtn.setAttribute("aria-label", auto ? "Pause the movers slideshow" : "Play the movers slideshow"); box.classList.toggle("paused", !auto); }
    function stop() { if (auto) { auto = false; label(); } }
    function run() {
      if (!("IntersectionObserver" in window)) { slides.forEach(function (s) { s.on = true; s.el.classList.add("go", "done"); draw(s, 1); }); return; }
      var io = new IntersectionObserver(function (es) { es.forEach(function (e) { var s = slides.filter(function (q) { return q.li === e.target; })[0]; if (e.intersectionRatio >= 0.55) start(s); else if (!e.isIntersecting) reset(s); }); }, { threshold: [0, 0.55] });
      slides.forEach(function (s) { io.observe(s.li); });
      new IntersectionObserver(function (e) { inView = e[0].isIntersecting; }, { threshold: 0.5 }).observe(track);
      playBtn.hidden = false; label();
      playBtn.addEventListener("click", function () { auto = !auto; label(); if (auto) move(1); });
      var all = document.querySelector("[data-motion-toggle]"); if (all) all.addEventListener("click", function () { if (all.getAttribute("aria-pressed") === "true") stop(); });
      ["pointerdown", "wheel", "keydown"].forEach(function (k) { track.addEventListener(k, function (e) { if (k !== "wheel" || Math.abs(e.deltaX) > Math.abs(e.deltaY)) stop(); }, { passive: true }); });
      track.addEventListener("mouseenter", function () { hover = true; }); track.addEventListener("mouseleave", function () { hover = false; });
      setInterval(function () { if (auto && inView && !hover && !document.hidden && !track.contains(document.activeElement)) move(1, true); }, HOLD);
    }
    function move(dir, wrap) {
      var li = track.querySelector("li"); if (!li) return;
      if (wrap && track.scrollLeft + track.clientWidth >= track.scrollWidth - 4) { track.scrollTo({ left: 0, behavior: "smooth" }); return; }
      track.scrollBy({ left: dir * (li.offsetWidth + 14), behavior: reduced ? "auto" : "smooth" });
    }
    track.addEventListener("error", function (e) { var t = e.target; if (t && t.tagName === "IMG" && !t.classList.contains("noart") && t.closest(".mv")) { t.classList.add("noart"); t.src = "data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw=="; } }, true); /* a card picture TCGplayer won't serve */
    box.querySelector("[data-prev]").addEventListener("click", function () { stop(); move(-1); });
    box.querySelector("[data-next]").addEventListener("click", function () { stop(); move(1); });

    function begin() {
      Promise.all([load("movers"), load("market/index")]).then(function (r) {
        var mv = r[0] || {}, index = {}, slugs = {};
        if (!mv.as_of || !(mv.items || []).length || !r[1]) { stills(0); return; }
        (r[1].cards || []).forEach(function (c) { index[c.id] = c; });
        mv.items.forEach(function (m) { if (m && index[m.id]) slugs[index[m.id].set_slug] = 1; });
        var list = Object.keys(slugs);
        return Promise.all(list.map(function (s) { return load("market/sets/" + s); })).then(function (d) {
          var sets = {}; list.forEach(function (s, i) { sets[s] = d[i]; }); build(mv, index, sets);
        });
      }).catch(function () { track.innerHTML = ""; slides = []; stills(0); });
    }
    /* the box is hidden until it has slides, so watch the band around it and load a screen early */
    if ("IntersectionObserver" in window) { var near = new IntersectionObserver(function (e) { if (e[0].isIntersecting) { near.disconnect(); begin(); } }, { rootMargin: "900px 0px" }); near.observe(box.parentNode); }
    else begin();
  })();

  /* ---------- go ---------- */
  /* ---------- the lineup: which show is next, and what's moving for Market Radar ---------- */
  (function () {
    var slots = [].slice.call(document.querySelectorAll("[data-slot-day]")); if (!slots.length) return;
    var now = new Date().getDay(), best = null, gap = 8;
    slots.forEach(function (s) { var g = (+s.getAttribute("data-slot-day") - now + 7) % 7; if (g < gap) { gap = g; best = s; } });
    if (best) {
      best.classList.add("is-next");
      var b = best.querySelector("[data-slot-badge]");
      if (b) { b.textContent = gap === 0 ? "Today" : gap === 1 ? "Tomorrow" : "Next up"; b.hidden = false; }
    }
    var radar = document.querySelector("[data-radar]"); if (!radar) return;
    radar.addEventListener("error", function (e) { var t = e.target; if (t && t.tagName === "IMG" && !t.classList.contains("noart")) { t.classList.add("noart"); t.src = "data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw=="; } }, true); /* a card picture TCGplayer won't serve */
    load("movers").then(function (m) {
      var items = ((m || {}).items || []).filter(function (i) { return i.id && i.change_pct != null; })
        .sort(function (a, c) { return Math.abs(c.change_pct) - Math.abs(a.change_pct); }).slice(0, 3);
      if (!items.length) return;
      radar.innerHTML = '<span class="k">On the board now</span><ul>' + items.map(function (i) {
        return '<li><img src="https://tcgplayer-cdn.tcgplayer.com/product/' + encodeURIComponent(i.id) + '_in_200x200.jpg" alt="" loading="lazy" width="30" height="42">' +
          '<span class="n">' + esc(i.name) + '</span><span class="p ' + (i.change_pct >= 0 ? "up" : "down") + '">' + pct(i.change_pct, 1) + "</span></li>";
      }).join("") + '</ul><p class="src">' + esc(items[0].window_label || "7d") + " change in TCGplayer market price, via tcgcsv.com · " + esc(fmtDate(m.as_of)) + "</p>";
      radar.hidden = false;
    });
  })();

  /* ---------- sets & releases: the source's headlines (set_news.json) and the release calendar (drops.json) ---------- */
  (function () {
    var newsEl = document.querySelector("[data-setnews]"), calEl = document.querySelector("[data-cal]");
    var ndEl = document.querySelector("[data-next-drop]");
    if (!newsEl && !calEl && !ndEl) return;
    function empty(t) { return '<li class="empty">' + esc(t) + "</li>"; }
    Promise.all([load("set_news"), load("drops")]).then(function (r) {
      var sn = r[0] || {}, dr = r[1] || {}, src = sn.source || {}, name = src.name || "the source";
      if (newsEl) {
        var items = (sn.items || []).filter(function (i) { return i.title && /^https:\/\//.test(i.url || ""); });
        newsEl.innerHTML = items.map(function (i) {
          return '<li><a href="' + esc(i.url) + '" rel="noopener"><span class="news-date mono">' + esc(fmtDate(i.published) || "New") + '</span><span class="news-title">' + esc(i.title) + '</span><span class="news-go mono">' + esc(name) + " ↗</span></a></li>";
        }).join("") || empty("No set news in the last few weeks.");
        var ns = document.querySelector("[data-setnews-src]");
        if (ns) ns.textContent = items.length ? "Headlines by " + name + ", each linked to its article. Checked " + fmtDate(sn.as_of) + "." : "";
      }
      var t = today(), up = (dr.items || []).filter(function (i) { return /^pok/i.test(i.game || "") && String(i.date || "").slice(0, 10) >= t; })
        .sort(function (a, b) { return a.date < b.date ? -1 : 1; });
      if (ndEl && up.length) {
        var nd = up[0];
        ndEl.innerHTML = '<span class="nd-k mono">Next drop</span><span class="nd-when">' + esc(nd.date_precision === "month" ? monthName(nd.date) : fmtDate(nd.date)) + '</span><span class="nd-what"><strong>' + esc(nd.name) + "</strong>" + (nd.detail ? "<span>" + esc(nd.detail) + "</span>" : "") + '</span><span class="nd-go mono">Checked ' + esc(fmtDate(dr.as_of)) + " · all releases →</span>";
        ndEl.hidden = false;
      }
      if (calEl) {
        calEl.innerHTML = up.map(function (i) {
          var month = i.date_precision === "month";
          return '<li><span class="cal-when">' + esc(month ? monthName(i.date).slice(0, 3) : fmtDate(i.date)) + (month ? '<i class="mono">day not set</i>' : "") + '</span><span class="cal-what"><strong>' + esc(i.name) + "</strong>" + (i.detail ? "<span>" + esc(i.detail) + "</span>" : "") + "</span></li>";
        }).join("") || empty("Nothing dated on the calendar right now.");
        var cs = document.querySelector("[data-cal-src]");
        if (cs) cs.textContent = dr.as_of ? "Calendar kept by hand. Checked " + fmtDate(dr.as_of) + "." : "";
      }
    });
  })();

  var tilesEls = document.querySelectorAll("[data-board-tiles]");
  var tickerEl = document.querySelector("[data-ticker]");
  var verdictEls = document.querySelectorAll("[data-verdicts]");
  var videosEls = document.querySelectorAll("[data-videos]");
  var canvas = document.querySelector("[data-constellation]");
  var updatedEls = document.querySelectorAll("[data-board-updated]");
  if (!tilesEls.length && !tickerEl && !verdictEls.length && !videosEls.length && !canvas) return;

  Promise.all(["meta", "file", "calls", "drops", "flags", "movers", "verdicts", "videos", "rip_ev"].map(load)).then(function (r) {
    var d = { meta: r[0], file: r[1], calls: r[2], drops: r[3], flags: r[4], movers: r[5], verdicts: r[6], videos: r[7], rip_ev: r[8] };
    var any = d.file || d.calls || d.drops || d.meta;
    if (any) {
      var tiles = buildTiles(d);
      tilesEls.forEach(function (el) { el.innerHTML = tiles; });
      if (d.meta && d.meta.generated_at) updatedEls.forEach(function (el) { el.textContent = "Mission Control published this at " + fmtDate(d.meta.generated_at) + ". It publishes every morning at 8:15 AM Central; every number carries its source and its date."; });
      if (tickerEl) {
        var items = buildTicker(d), html = items.map(function (i) { return '<span class="ticker-item">' + i + "</span>"; }).join("");
        tickerEl.innerHTML = '<div class="ticker-track">' + html + (reduced ? "" : html) + "</div>";
      }
      if (canvas) constellation(canvas, d);
    } else if (tickerEl) {
      tickerEl.innerHTML = '<div class="ticker-track"><span class="ticker-item muted">The board is at board.jacknbauhs.com · Mission Control publishes every morning at 8:15 AM Central</span></div>';
    }
    var vh = buildVerdicts(d.verdicts, d.rip_ev);
    verdictEls.forEach(function (el) { el.innerHTML = vh || (el.getAttribute("data-verdicts-empty") ? '<div class="empty">' + esc(el.getAttribute("data-verdicts-empty")) + "</div>" : ""); var sec = el.closest("[data-verdicts-section]"); if (sec) sec.hidden = !vh; });
    var vids = buildVideos(d.videos);
    videosEls.forEach(function (el) { el.innerHTML = vids; var sec = el.closest("[data-videos-section]"); if (sec) sec.hidden = !vids; });
  });
})();
