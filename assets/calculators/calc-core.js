(function () {
  "use strict";
  var EBAY_CAMPID = "5339289034";
  var AMAZON_TAG_DEFAULT = "cardtimecapsu-21";
  var AMAZON_TAG_JA = "cardtimecapsu-22";

  var CAT_LABELS = {
    all: "All",
    pokemon: "Pokemon",
    one_piece: "One Piece",
    sports: "Sports Cards",
    yugioh: "Yu-Gi-Oh!",
    mtg: "Magic: The Gathering",
    dragon_ball: "Dragon Ball",
    lorcana: "Lorcana",
    custom: "Custom"
  };

  var TYPE_LABELS = {
    all: "All types",
    single_card: "Single Card",
    slab: "Graded Slab",
    booster_box: "Booster Box",
    etb: "ETB",
    pokemon_center_etb: "Pokemon Center ETB",
    upc_collection_box: "UPC / Collection Box",
    booster_bundle: "Booster Bundle",
    vintage_booster_pack: "Vintage Pack",
    single_booster_pack: "Single Pack",
    vintage_wax_box: "Vintage Wax Box",
    hobby_box: "Hobby Box",
    blaster_box: "Blaster",
    mega_box: "Mega Box",
    blister: "Blister",
    tin: "Tin",
    case: "Case"
  };

  function titleize(k) {
    return String(k || "").replace(/_/g, " ").replace(/\b\w/g, function (c) { return c.toUpperCase(); });
  }
  function formatCatLabel(k) { return CAT_LABELS[k] || titleize(k); }
  function formatTypeLabel(k) { return TYPE_LABELS[k] || titleize(k); }

  function eraLabel(era, cat) {
    if (cat === "one_piece") {
      if (era === "vintage") return "Early OP (2022-23)";
      if (era === "mid") return "Mid";
      if (era === "modern") return "Modern";
    }
    if (era === "vintage") return "Vintage";
    if (era === "mid") return "Mid-era";
    if (era === "modern") return "Modern";
    return "All eras";
  }

  function makeCurMeta(fx) {
    var f = fx || {};
    return {
      GBP: { sym: "\u00a3", rate: f.GBP || 0.782006, dec: 2, locale: "en-GB" },
      USD: { sym: "$", rate: 1, dec: 2, locale: "en-US" },
      EUR: { sym: "\u20ac", rate: f.EUR || 0.934731, dec: 2, locale: "de-DE" },
      JPY: { sym: "\u00a5", rate: f.JPY || 161.920312, dec: 0, locale: "ja-JP" }
    };
  }

  function fmtMoney(usdVal, cur, curMeta) {
    if (usdVal === null || usdVal === undefined || Number.isNaN(usdVal)) return "N/A";
    var m = curMeta[cur] || curMeta.GBP;
    var v = usdVal * m.rate;
    var sign = v < 0 ? "-" : "";
    var abs = Math.abs(v);
    var dec = (m.dec === 0 || abs >= 1000) ? 0 : m.dec;
    return sign + m.sym + abs.toLocaleString(m.locale, { minimumFractionDigits: dec, maximumFractionDigits: dec });
  }

  function toDisplayNum(usdVal, cur, curMeta) {
    if (usdVal === null || usdVal === undefined || Number.isNaN(usdVal)) return "";
    var m = curMeta[cur] || curMeta.GBP;
    var v = usdVal * m.rate;
    return m.dec === 0 ? String(Math.round(v)) : (Math.round(v * 100) / 100).toFixed(2);
  }

  function fromDisplayNum(rawStr, cur, curMeta) {
    if (rawStr === "" || rawStr === null || rawStr === undefined) return null;
    var n = Number(rawStr);
    if (!Number.isFinite(n)) return null;
    var m = curMeta[cur] || curMeta.GBP;
    return n / m.rate;
  }

  function sellingNetUsd(grossUsd, feeKey, customPct, curMeta) {
    if (grossUsd <= 0) return 0;
    if (feeKey === "ebay_uk_private") return grossUsd;
    if (feeKey === "ebay_uk_business") {
      var gbpRate = curMeta.GBP.rate;
      var perOrderGbp = (grossUsd * gbpRate) <= 10 ? 0.30 : 0.40;
      return grossUsd * (1 - 0.1125) - (perOrderGbp / gbpRate);
    }
    if (feeKey === "ebay_us") {
      var perOrder = grossUsd <= 10 ? 0.30 : 0.40;
      var pctFee = grossUsd <= 7500 ? grossUsd * 0.1325 : (7500 * 0.1325 + (grossUsd - 7500) * 0.0235);
      return grossUsd - pctFee - perOrder;
    }
    if (feeKey === "goldin") return grossUsd * (1 - 0.083);
    if (feeKey === "whatnot") {
      var whatnotCommission = Math.min(grossUsd * 0.08, 120);
      return grossUsd - whatnotCommission - (grossUsd * 0.029) - 0.30;
    }
    if (feeKey === "stockx") {
      var stockxTx = Math.max(grossUsd * 0.09, 5);
      return grossUsd - stockxTx - (grossUsd * 0.03);
    }
    if (feeKey === "tcgplayer") {
      var tcgCommission = Math.min(grossUsd * 0.1075, 75);
      return grossUsd - tcgCommission - (grossUsd * 0.025) - 0.30;
    }
    if (feeKey === "cardmarket") {
      var eurRate = (curMeta && curMeta.EUR && curMeta.EUR.rate) || 0.934731;
      var cardmarketCapUsd = 100 / eurRate;
      var cardmarketCommission = Math.min(grossUsd * 0.05, cardmarketCapUsd);
      return grossUsd - cardmarketCommission;
    }
    if (feeKey === "fanatics") return grossUsd * (1 - 0.06);
    if (feeKey === "mercari") return grossUsd * (1 - 0.10);
    if (feeKey === "vinted") return grossUsd;
    var pct = Math.max(0, Math.min(50, Number(customPct) || 0)) / 100;
    return grossUsd * (1 - pct);
  }

  function ebaySearchUrl(query, soldOnly, lang) {
    var tz = "";
    try { tz = (Intl.DateTimeFormat().resolvedOptions().timeZone || "").toLowerCase(); } catch (e) {}
    var isUsTz = tz.indexOf("america/") === 0 && tz.indexOf("sao_paulo") === -1 && tz.indexOf("argentina") === -1;
    var host = "www.ebay.co.uk", siteid = "3", mkrid = "710-53481-19255-0";
    if (lang === "es") { host = "www.ebay.es"; siteid = "186"; mkrid = "1185-53479-19255-0"; }
    else if (lang === "fr") { host = "www.ebay.fr"; siteid = "71"; mkrid = "709-53476-19255-0"; }
    else if (lang === "ja" || isUsTz) { host = "www.ebay.com"; siteid = "0"; mkrid = "711-53200-19255-0"; }
    var q = encodeURIComponent(query || "trading cards");
    var sold = soldOnly ? "&LH_Sold=1&LH_Complete=1" : "";
    return "https://" + host + "/sch/i.html?_nkw=" + q + sold + "&mkcid=1&mkevt=1&toolid=80004&mkrid=" + mkrid + "&siteid=" + siteid + "&campid=" + EBAY_CAMPID + "&customid=cardtimecapsule";
  }

  function amazonSearchUrl(query, lang) {
    var host = lang === "ja" ? "www.amazon.co.jp" : "www.amazon.co.uk";
    var tag = lang === "ja" ? AMAZON_TAG_JA : AMAZON_TAG_DEFAULT;
    return "https://" + host + "/s?k=" + encodeURIComponent(query) + "&tag=" + tag;
  }

  function escapeHtml(s) {
    return String(s === null || s === undefined ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;")
      .replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  function sparkSvg(points) {
    if (!points || points.length < 2) return "";
    var vals = [];
    for (var i = 0; i < points.length; i++) {
      var v = Number(points[i][1]);
      if (Number.isFinite(v)) vals.push(v);
    }
    if (vals.length < 2) return "";
    var lo = Math.min.apply(null, vals), hi = Math.max.apply(null, vals);
    var span = (hi - lo) || 1;
    var coords = [];
    for (var j = 0; j < vals.length; j++) {
      var x = 2 + (j / (vals.length - 1)) * 116;
      var y = 20 - ((vals[j] - lo) / span) * 16;
      coords.push(x.toFixed(1) + "," + y.toFixed(1));
    }
    return "<svg class=\"spark\" viewBox=\"0 0 120 22\" aria-hidden=\"true\"><polyline fill=\"none\" stroke=\"#29b6e8\" stroke-width=\"1.8\" points=\"" + coords.join(" ") + "\"/></svg>";
  }

  function drawHistoryChart(svgEl, seriesList, cur, curMeta) {
    svgEl.innerHTML = "";
    var active = seriesList.filter(function (s) { return s.pts && s.pts.length >= 2; });
    if (!active.length) return false;
    var dateMap = {};
    active.forEach(function (s) { s.pts.forEach(function (p) { dateMap[p[0]] = true; }); });
    var allDates = Object.keys(dateMap).sort();
    if (allDates.length < 2) return false;
    var m = curMeta[cur] || curMeta.GBP;
    var allVals = [];
    active.forEach(function (s) {
      s.pts.forEach(function (p) { var v = Number(p[1]) * m.rate; if (v > 0) allVals.push(v); });
    });
    if (!allVals.length) return false;
    var W = 380, H = 190, L = 54, R = 24, T = 14, B = 28;
    var minRaw = Math.min.apply(null, allVals), maxRaw = Math.max.apply(null, allVals);
    var useLog = (maxRaw / Math.max(0.01, minRaw)) > 12;
    function mapV(v) { return useLog ? Math.log10(Math.max(0.01, v)) : v; }
    var mapped = allVals.map(mapV);
    var lo = Math.min.apply(null, mapped), hi = Math.max.apply(null, mapped);
    var span = (hi - lo) || 1;
    function xAt(d) { return L + (allDates.indexOf(d) / (allDates.length - 1)) * (W - L - R); }
    function yAt(v) { return T + (1 - (mapV(v) - lo) / span) * (H - T - B); }
    var out = "";
    for (var i = 0; i <= 3; i++) {
      var frac = i / 3;
      var y = T + frac * (H - T - B);
      var mv = hi - frac * span;
      var rv = useLog ? Math.pow(10, mv) : mv;
      var lbl = m.sym + (rv >= 1000 ? (rv / 1000).toFixed(rv >= 10000 ? 0 : 1) + "k" : Math.round(rv));
      out += "<line x1=\"" + L + "\" y1=\"" + y.toFixed(1) + "\" x2=\"" + (W - R) + "\" y2=\"" + y.toFixed(1) + "\" stroke=\"#242833\" stroke-width=\"1\"/>";
      out += "<text x=\"" + (L - 6) + "\" y=\"" + (y + 3).toFixed(1) + "\" text-anchor=\"end\" fill=\"#9aa2b1\" font-size=\"9\" font-family=\"monospace\">" + lbl + "</text>";
    }
    var step = Math.max(1, Math.floor((allDates.length - 1) / 4));
    for (var k = 0; k < allDates.length; k += step) {
      var d = allDates[k];
      out += "<text x=\"" + xAt(d).toFixed(1) + "\" y=\"" + (H - 8) + "\" text-anchor=\"middle\" fill=\"#9aa2b1\" font-size=\"9\" font-family=\"monospace\">" + d.slice(0, 7) + "</text>";
    }
    var lastD = allDates[allDates.length - 1];
    if ((allDates.length - 1) % step !== 0) {
      out += "<text x=\"" + xAt(lastD).toFixed(1) + "\" y=\"" + (H - 8) + "\" text-anchor=\"end\" fill=\"#9aa2b1\" font-size=\"9\" font-family=\"monospace\">" + lastD.slice(0, 7) + "</text>";
    }
    active.forEach(function (s) {
      var pts = [];
      s.pts.forEach(function (p) {
        var v = Number(p[1]) * m.rate;
        if (v > 0) pts.push(xAt(p[0]).toFixed(1) + "," + yAt(v).toFixed(1));
      });
      if (pts.length >= 2) {
        out += "<polyline fill=\"none\" stroke=\"" + s.color + "\" stroke-width=\"2.2\" stroke-linejoin=\"round\" stroke-linecap=\"round\" points=\"" + pts.join(" ") + "\"/>";
        var last = s.pts[s.pts.length - 1];
        out += "<circle cx=\"" + xAt(last[0]).toFixed(1) + "\" cy=\"" + yAt(Number(last[1]) * m.rate).toFixed(1) + "\" r=\"3.2\" fill=\"" + s.color + "\"/>";
      }
    });
    svgEl.innerHTML = out;
    return true;
  }

  function debounce(fn, ms) {
    var t = null;
    return function () {
      var args = arguments;
      clearTimeout(t);
      t = setTimeout(function () { fn.apply(null, args); }, ms);
    };
  }

  function loadCalcData(basePath, dataFile) {
    var root = (basePath || "../../").replace(/\/+$/, "") + "/" + "assets/calculator-presets/";
    var pData = fetch(root + dataFile).then(function (r) {
      if (!r.ok) throw new Error("Failed to load " + dataFile + " (" + r.status + ")");
      return r.json();
    });
    var pStickers = fetch(root + "sticker-manifest.json").then(function (r) {
      return r.ok ? r.json() : { stickers: {} };
    }).catch(function () { return { stickers: {} }; });
    return Promise.all([pData, pStickers]).then(function (res) {
      var data = res[0];
      var smap = (res[1] && res[1].stickers) || {};
      (data.presets || []).forEach(function (p) {
        var st = smap[p.id];
        if (st && st.url) p.sticker = root + st.url;
        p._q = [p.name, p.id, p.category, p.era, p.format, p.product_type, p.sport, p.product_note && p.product_note.name ? Object.keys(p.product_note.name).map(function (k) { return p.product_note.name[k]; }).join(" ") : ""].filter(Boolean).join(" ").toLowerCase(); /* jack-pack-search */
      });
      return data;
    });
  }

  window.CTCCalc = {
    formatCatLabel: formatCatLabel,
    formatTypeLabel: formatTypeLabel,
    eraLabel: eraLabel,
    makeCurMeta: makeCurMeta,
    fmtMoney: fmtMoney,
    toDisplayNum: toDisplayNum,
    fromDisplayNum: fromDisplayNum,
    sellingNetUsd: sellingNetUsd,
    ebaySearchUrl: ebaySearchUrl,
    amazonSearchUrl: amazonSearchUrl,
    escapeHtml: escapeHtml,
    sparkSvg: sparkSvg,
    drawHistoryChart: drawHistoryChart,
    debounce: debounce,
    loadCalcData: loadCalcData
  };
})();
