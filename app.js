/* FastSign.si design tool — runs entirely in the browser (canvas). No uploads, no tracking. */
(function () {
  "use strict";

  var OUT_W = 2400;
  var $ = function (id) { return document.getElementById(id); };
  var canvas = $("sign"), ctx = canvas.getContext("2d");
  var elText = $("text"), elTag = $("tagline"), elBg = $("c-bg"), elFg = $("c-text"), elAc = $("c-accent");
  var statusEl = $("status");

  var PALETTES = [
    { id: "marquee", name: "Marquee teal", bg: "#1f6f7a", text: "#fbf3e3", accent: "#d9594b" },
    { id: "midnight", name: "Midnight", bg: "#14213d", text: "#fff3d6", accent: "#fca311" },
    { id: "coral", name: "Coral", bg: "#d9594b", text: "#fbf3e3", accent: "#124a52" },
    { id: "sunrise", name: "Sunrise", bg: "#ffe3b0", text: "#7a1f1f", accent: "#e4572e" },
    { id: "forest", name: "Forest", bg: "#1e4d3a", text: "#f4ecd8", accent: "#e0a13a" },
    { id: "berry", name: "Berry", bg: "#5b1f4a", text: "#fbf3e3", accent: "#ff8a5b" },
    { id: "mono", name: "Paper & ink", bg: "#faf7f0", text: "#161616", accent: "#d9594b" }
  ];
  var STYLE_DEFAULT = { retro: "marquee", modern: "midnight", bold: "coral", minimal: "mono" };
  var palIndex = 0, customColors = false;

  function radio(name) { return document.querySelector('input[name="' + name + '"]:checked').value; }
  function setRadio(name, v) { var r = document.querySelector('input[name="' + name + '"][value="' + v + '"]'); if (r) r.checked = true; }

  /* ---------- color helpers ---------- */
  function hex2rgb(h) { h = h.replace("#", ""); return [0, 2, 4].map(function (i) { return parseInt(h.substr(i, 2), 16); }); }
  function mix(a, b, t) {
    var A = hex2rgb(a), B = hex2rgb(b);
    return "rgb(" + A.map(function (v, i) { return Math.round(v + (B[i] - v) * t); }).join(",") + ")";
  }
  function lum(h) { var c = hex2rgb(h).map(function (v) { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }); return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]; }

  /* ---------- palettes UI ---------- */
  var palWrap = $("palettes");
  PALETTES.forEach(function (p, i) {
    var b = document.createElement("button");
    b.type = "button"; b.className = "pal"; b.title = p.name; b.setAttribute("aria-label", p.name + " colors");
    b.style.background = "linear-gradient(135deg," + p.bg + " 0 52%," + p.accent + " 52% 78%," + p.text + " 78%)";
    b.addEventListener("click", function () { applyPalette(i, true); });
    palWrap.appendChild(b);
  });
  function markPalette() {
    Array.prototype.forEach.call(palWrap.children, function (b, i) {
      var p = PALETTES[i];
      b.setAttribute("aria-pressed", String(elBg.value === p.bg && elFg.value === p.text && elAc.value === p.accent));
    });
  }
  function applyPalette(i, user) {
    var p = PALETTES[i]; palIndex = i;
    elBg.value = p.bg; elFg.value = p.text; elAc.value = p.accent;
    if (user) customColors = true;
    schedule();
  }

  /* ---------- text fitting ---------- */
  var hasLS = "letterSpacing" in ctx;
  function setFont(family, weight, size, ls) {
    ctx.font = weight + " " + size + "px " + family;
    if (hasLS) ctx.letterSpacing = (ls || 0) * size + "px";
  }
  function measure(str, family, weight, ls) { setFont(family, weight, 100, ls); return ctx.measureText(str).width / 100; }
  /* largest font size so every line fits boxW and the stack fits boxH */
  function fitSize(lines, family, weight, ls, boxW, boxH, lh) {
    var widest = 0;
    lines.forEach(function (l) { widest = Math.max(widest, measure(l, family, weight, ls)); });
    return Math.min(boxW / Math.max(widest, .01), boxH / (lines.length * lh));
  }
  function drawLines(lines, cx, topY, size, lh, align) {
    ctx.textAlign = align; ctx.textBaseline = "alphabetic";
    lines.forEach(function (l, i) { ctx.fillText(l, cx, topY + i * size * lh + size * .82); });
  }
  function rr(x, y, w, h, r) {
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(x, y, w, h, r);
    else { ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
  }

  /* ---------- styles ---------- */
  var RENDER = {};

  RENDER.retro = function (o) {
    var W = o.W, H = o.H, u = Math.min(W, H * 2) / 2400, m = 60 * u;
    var dark = mix(o.bg, "#000000", .45);
    // board
    ctx.fillStyle = dark; rr(m, m + 14 * u, W - 2 * m, H - 2 * m, 70 * u); ctx.fill();
    ctx.fillStyle = o.bg; rr(m, m, W - 2 * m, H - 2 * m, 70 * u); ctx.fill();
    ctx.lineWidth = 8 * u; ctx.strokeStyle = o.text;
    var ins = 48 * u; rr(m + ins, m + ins, W - 2 * (m + ins), H - 2 * (m + ins), 40 * u); ctx.stroke();
    // marquee bulbs on the outer rim
    var bx = m + ins / 2, by = m + ins / 2, bw = W - 2 * bx, bh = H - 2 * by, step = 72 * u;
    var nx = Math.max(4, Math.round(bw / step)), ny = Math.max(2, Math.round(bh / step)), k = 0;
    function bulb(x, y) {
      var on = k++ % 2 === 0;
      ctx.save(); ctx.shadowColor = on ? o.accent : o.text; ctx.shadowBlur = 16 * u;
      ctx.fillStyle = on ? o.accent : o.text; ctx.beginPath(); ctx.arc(x, y, 13 * u, 0, 7); ctx.fill(); ctx.restore();
    }
    var i;
    for (i = 0; i < nx; i++) bulb(bx + bw * i / nx, by);
    for (i = 0; i < ny; i++) bulb(bx + bw, by + bh * i / ny);
    for (i = 0; i < nx; i++) bulb(bx + bw - bw * i / nx, by + bh);
    for (i = 0; i < ny; i++) bulb(bx, by + bh - bh * i / ny);

    var pad = m + ins + 70 * u, boxW = W - 2 * pad, boxH = H - 2 * pad;
    var hasTag = !!o.tag, tagH = hasTag ? boxH * .2 : 0, gap = hasTag ? boxH * .06 : 0;
    var lh = 1.04, fam = '"Abril Fatface", Georgia, serif';
    var size = fitSize(o.lines, fam, 400, 0, boxW, boxH - tagH - gap, lh);
    size = Math.min(size, boxH * .6);
    var blockH = o.lines.length * size * lh, total = blockH + (hasTag ? gap + tagH : 0);
    var top = pad + (boxH - total) / 2;
    setFont(fam, 400, size, 0);
    ctx.fillStyle = dark; drawLines(o.lines, W / 2 + size * .04, top + size * .05, size, lh, "center");
    ctx.fillStyle = o.text; drawLines(o.lines, W / 2, top, size, lh, "center");
    if (hasTag) {
      var tf = '"Jost", sans-serif', ts = Math.min(tagH * .62, fitSize([o.tag], tf, 700, .12, boxW * .8, tagH, 1));
      setFont(tf, 700, ts, .12);
      var tw = ctx.measureText(o.tag).width + ts * 1.6, th = ts * 1.7, ty = top + blockH + gap;
      ctx.fillStyle = o.accent; rr(W / 2 - tw / 2, ty, tw, th, th / 2); ctx.fill();
      ctx.fillStyle = lum(o.accent) > .35 ? "#1b1b1b" : "#fbf3e3";
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(o.tag.toUpperCase(), W / 2 + (hasLS ? ts * .06 : 0), ty + th / 2 + ts * .04);
    }
  };

  RENDER.modern = function (o) {
    var W = o.W, H = o.H, u = Math.min(W, H * 2) / 2400, m = 40 * u;
    ctx.fillStyle = o.bg; rr(m, m, W - 2 * m, H - 2 * m, 56 * u); ctx.fill();
    var barW = 28 * u, pad = 130 * u, x0 = m + pad;
    var boxW = W - 2 * m - 2 * pad - barW - 50 * u, boxH = H - 2 * m - 2 * pad;
    var hasTag = !!o.tag, tagH = hasTag ? boxH * .18 : 0, gap = hasTag ? boxH * .06 : 0;
    var fam = '"Jost", "DM Sans", sans-serif', lh = 1.02;
    var size = Math.min(fitSize(o.lines, fam, 700, -.02, boxW, boxH - tagH - gap, lh), boxH * .55);
    var blockH = o.lines.length * size * lh, total = blockH + (hasTag ? gap + tagH : 0), top = m + (H - 2 * m - total) / 2;
    ctx.fillStyle = o.accent; rr(x0, top, barW, total, barW / 2); ctx.fill();
    var tx = x0 + barW + 50 * u;
    setFont(fam, 700, size, -.02); ctx.fillStyle = o.text; drawLines(o.lines, tx, top, size, lh, "left");
    if (hasTag) {
      var ts = Math.min(tagH * .7, fitSize([o.tag], fam, 400, .04, boxW, tagH, 1));
      setFont(fam, 400, ts, .04); ctx.globalAlpha = .82; ctx.fillStyle = o.text;
      ctx.textAlign = "left"; ctx.textBaseline = "alphabetic"; ctx.fillText(o.tag, tx, top + blockH + gap + ts * .9); ctx.globalAlpha = 1;
    }
  };

  RENDER.bold = function (o) {
    var W = o.W, H = o.H, u = Math.min(W, H * 2) / 2400;
    ctx.fillStyle = o.bg; ctx.fillRect(0, 0, W, H);
    var band = 96 * u, stripe = mix(o.bg, o.accent, .0);
    function stripes(y) {
      ctx.save(); ctx.beginPath(); ctx.rect(0, y, W, band); ctx.clip();
      ctx.fillStyle = o.accent; ctx.fillRect(0, y, W, band);
      ctx.fillStyle = o.text;
      var s = 70 * u;
      for (var x = -band * 2; x < W + band; x += s * 2) { ctx.beginPath(); ctx.moveTo(x, y + band); ctx.lineTo(x + s, y + band); ctx.lineTo(x + s + band, y); ctx.lineTo(x + band, y); ctx.closePath(); ctx.fill(); }
      ctx.restore();
    }
    stripes(0); stripes(H - band);
    var pad = 110 * u, top0 = band + pad * .6, boxW = W - 2 * pad, boxH = H - 2 * band - pad * 1.2;
    var hasTag = !!o.tag, tagH = hasTag ? boxH * .17 : 0, gap = hasTag ? boxH * .05 : 0;
    var fam = '"Anton", Impact, sans-serif', lh = 1.08, lines = o.lines.map(function (l) { return l.toUpperCase(); });
    var size = Math.min(fitSize(lines, fam, 400, .01, boxW, boxH - tagH - gap, lh), boxH * .6);
    var blockH = lines.length * size * lh, total = blockH + (hasTag ? gap + tagH : 0), top = top0 + (boxH - total) / 2;
    setFont(fam, 400, size, .01);
    ctx.fillStyle = o.accent; drawLines(lines, W / 2 + size * .045, top + size * .045, size, lh, "center");
    ctx.fillStyle = o.text; drawLines(lines, W / 2, top, size, lh, "center");
    if (hasTag) {
      var ts = Math.min(tagH * .7, fitSize([o.tag.toUpperCase()], fam, 400, .14, boxW * .8, tagH, 1));
      setFont(fam, 400, ts, .14); ctx.fillStyle = o.text; ctx.globalAlpha = .9;
      ctx.textAlign = "center"; ctx.textBaseline = "alphabetic"; ctx.fillText(o.tag.toUpperCase(), W / 2, top + blockH + gap + ts * .95); ctx.globalAlpha = 1;
    }
  };

  RENDER.minimal = function (o) {
    var W = o.W, H = o.H, u = Math.min(W, H * 2) / 2400;
    ctx.fillStyle = o.bg; ctx.fillRect(0, 0, W, H);
    var f = 70 * u; ctx.strokeStyle = o.text; ctx.lineWidth = 5 * u; ctx.strokeRect(f, f, W - 2 * f, H - 2 * f);
    var pad = f + 150 * u, boxW = W - 2 * pad, boxH = H - 2 * pad;
    var hasTag = !!o.tag, tagH = hasTag ? boxH * .14 : 0, gap = hasTag ? boxH * .12 : 0;
    var fam = '"Jost", "DM Sans", sans-serif', lh = 1.15, lines = o.lines.map(function (l) { return l.toUpperCase(); });
    var size = Math.min(fitSize(lines, fam, 300, .16, boxW, boxH - tagH - gap, lh), boxH * .4);
    var blockH = lines.length * size * lh, total = blockH + (hasTag ? gap + tagH : 0), top = pad + (boxH - total) / 2;
    setFont(fam, 300, size, .16); ctx.fillStyle = o.text;
    drawLines(lines, W / 2 + (hasLS ? size * .08 : 0), top, size, lh, "center");
    if (hasTag) {
      var ry = top + blockH + gap * .45;
      ctx.fillStyle = o.accent; ctx.fillRect(W / 2 - 60 * u, ry - 3 * u, 120 * u, 6 * u);
      var ts = Math.min(tagH * .8, fitSize([o.tag.toUpperCase()], fam, 400, .3, boxW * .8, tagH, 1));
      setFont(fam, 400, ts, .3); ctx.fillStyle = o.text; ctx.textAlign = "center"; ctx.textBaseline = "alphabetic";
      ctx.fillText(o.tag.toUpperCase(), W / 2 + (hasLS ? ts * .15 : 0), top + blockH + gap + ts * .85);
    }
  };

  /* ---------- main draw ---------- */
  function state() {
    var lines = elText.value.split("\n").map(function (s) { return s.trim(); }).filter(Boolean).slice(0, 3);
    if (!lines.length) lines = ["Your Sign"];
    var r = radio("size").split(":"), ratio = (+r[0]) / (+r[1]);
    return { lines: lines, tag: elTag.value.trim(), style: radio("style"), bg: elBg.value, text: elFg.value, accent: elAc.value, W: OUT_W, H: Math.round(OUT_W / ratio) };
  }
  var raf = 0;
  function schedule() { cancelAnimationFrame(raf); raf = requestAnimationFrame(draw); }
  function draw() {
    var o = state();
    if (canvas.width !== o.W || canvas.height !== o.H) { canvas.width = o.W; canvas.height = o.H; }
    ctx.clearRect(0, 0, o.W, o.H);
    ctx.save(); RENDER[o.style](o); ctx.restore();
    canvas.setAttribute("aria-label", "Live preview of your " + o.style + " sign reading: " + o.lines.join(", "));
    markPalette();
  }

  /* ---------- download ---------- */
  $("download").addEventListener("click", function () {
    draw();
    canvas.toBlob(function (blob) {
      if (!blob) { statusEl.textContent = "Sorry, your browser could not create the PNG."; return; }
      var slug = state().lines.join("-").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "sign";
      var a = document.createElement("a"), url = URL.createObjectURL(blob);
      a.href = url; a.download = "fastsign-" + slug + ".png"; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
      statusEl.textContent = "Downloaded " + a.download + " (" + canvas.width + " × " + canvas.height + " px).";
    }, "image/png");
  });

  $("shuffle").addEventListener("click", function () { applyPalette((palIndex + 1) % PALETTES.length, true); });

  /* ---------- SI assist (rules run locally in the browser) ---------- */
  var STYLE_WORDS = {
    retro: "retro vintage diner cafe coffee bar motel neon cozy classic bakery drive pub tavern cinema theater theatre",
    modern: "tech software studio office law clinic dental modern clean startup agency design consult",
    bold: "sale open warning gym fitness auto garage repair loud bold construction towing pizza burger bbq",
    minimal: "minimal boutique spa salon elegant simple wedding florist yoga calm quiet gallery"
  };
  var PAL_WORDS = {
    forest: "forest green garden plant nature organic farm herbal",
    midnight: "night dark club lounge midnight evening",
    sunrise: "sunrise sunset warm bakery sun morning breakfast",
    berry: "berry pink purple plum candy dessert",
    mono: "mono black white paper ink plain",
    coral: "red coral hot spicy",
    marquee: "teal blue ocean sea marquee"
  };
  function score(words, brief) { return words.split(" ").reduce(function (n, w) { return n + (brief.indexOf(w) > -1 ? 1 : 0); }, 0); }
  function best(map, brief) {
    var top = null, topN = 0;
    Object.keys(map).forEach(function (k) { var n = score(map[k], brief); if (n > topN) { topN = n; top = k; } });
    return top;
  }
  $("suggest").addEventListener("click", function () {
    var brief = $("brief").value.toLowerCase().trim(), note = $("suggest-note");
    if (!brief) { note.textContent = "Type a short description first, like “a friendly sign for my bakery”."; $("brief").focus(); return; }
    var hash = 0; for (var i = 0; i < brief.length; i++) hash = (hash * 31 + brief.charCodeAt(i)) >>> 0;
    var style = best(STYLE_WORDS, brief), matched = !!style;
    if (!style) style = ["retro", "modern", "bold", "minimal"][hash % 4];
    var palId = best(PAL_WORDS, brief) || STYLE_DEFAULT[style];
    setRadio("style", style);
    applyPalette(PALETTES.map(function (p) { return p.id; }).indexOf(palId), false);
    customColors = false;
    var pn = PALETTES.filter(function (p) { return p.id === palId; })[0].name;
    note.textContent = "SI suggests: " + style.charAt(0).toUpperCase() + style.slice(1) + " style with " + pn + " colors." + (matched ? "" : " No clear hints in your description, so here is a fresh starting point.") + " Adjust anything you like.";
  });

  /* ---------- wiring ---------- */
  elText.addEventListener("input", function () {
    var parts = elText.value.split("\n");
    if (parts.length > 3) elText.value = parts.slice(0, 3).join("\n");
    schedule();
  });
  elTag.addEventListener("input", schedule);
  [elBg, elFg, elAc].forEach(function (el) { el.addEventListener("input", function () { customColors = true; schedule(); }); });
  document.querySelectorAll('input[name="size"]').forEach(function (r) { r.addEventListener("change", schedule); });
  document.querySelectorAll('input[name="style"]').forEach(function (r) {
    r.addEventListener("change", function () {
      if (!customColors) { var id = STYLE_DEFAULT[r.value]; applyPalette(PALETTES.map(function (p) { return p.id; }).indexOf(id), false); customColors = false; }
      schedule();
    });
  });

  // build hero marquee bulbs are pure CSS; draw once fonts are ready
  draw();
  if (document.fonts && document.fonts.load) {
    Promise.all([
      document.fonts.load('100px "Abril Fatface"'), document.fonts.load('100px "Anton"'),
      document.fonts.load('300 100px "Jost"'), document.fonts.load('400 100px "Jost"'), document.fonts.load('700 100px "Jost"')
    ]).then(draw, draw);
  }
})();
