(function () {
  "use strict";
  var C = window.CTCCalc;
  var root = document.getElementById("grade-calc-app");
  if (!root || !C) return;
  var BASE = root.dataset.base || "../../";
  var LANG = root.dataset.lang || "en";
  var DEF_CUR = root.dataset.cur || "GBP";
  var PAGE_SIZE = 24;
  var el = function (id) { return document.getElementById(id); };

  function isNum(v) { return typeof v === "number" && isFinite(v); }
  function numOrNull(v) { return isNum(v) ? v : null; }
  function belowRawNote(p) {
    if (!p || !p.prices_usd) return "";
    var raw = p.prices_usd.raw;
    if (!isNum(raw)) return "";
    var labels = [];
    [["grade8", "Grade 8"], ["grade9", "Grade 9"], ["psa10", "PSA 10"], ["cgc10", "CGC 10"], ["bgs10", "BGS 10"]].forEach(function (pair) {
      var v = p.prices_usd[pair[0]];
      if (isNum(v) && v < raw) labels.push(pair[1]);
    });
    if (!labels.length) return "";
    return "A graded guide is below the raw price: " + labels.join(", ") + ".";
  }
  var DATA = null;
  var CUR_META = null;
  var GRADER_TIERS = { PSA: [], CGC: [], BGS: [] };

  var state = {
    cat: "pokemon",
    era: "all",
    ptype: "all",
    q: "",
    limit: PAGE_SIZE,
    presetId: "pkm-base-charizard-4-unlimited",
    grader: "PSA",
    tierIdx: 1,
    cur: DEF_CUR,
    feePlat: "ebay_uk_private",
    customFee: 10,
    mode: "prob",
    singleGrade: 9,
    p8: 25, p9: 55, p10: 20,
    rawUsd: null, g8Usd: null, g9Usd: null, g10Usd: null,
    feeUsd: 39.99, shipUsd: 0,
    manualFeeOverride: false
  };

  function renderTabs() {
    var seen = {}, cats = ["all"];
    DATA.presets.forEach(function (p) { if (p.category && !seen[p.category]) { seen[p.category] = true; cats.push(p.category); } });
    cats.push("custom");
    var wrap = el("g-tabs");
    wrap.innerHTML = cats.map(function (c) {
      var on = state.cat === c;
      return "<button type=\"button\" class=\"tab" + (on ? " is-on" : "") + "\" role=\"tab\" aria-selected=\"" + (on ? "true" : "false") + "\" data-cat=\"" + C.escapeHtml(c) + "\">" + C.escapeHtml(C.formatCatLabel(c)) + "</button>";
    }).join("");
    wrap.querySelectorAll("button").forEach(function (b) {
      b.addEventListener("click", function () {
        state.cat = b.dataset.cat;
        state.era = "all"; state.ptype = "all"; state.q = ""; state.limit = PAGE_SIZE;
        el("g-search").value = "";
        renderTabs(); renderEras(); renderTypes();
        if (state.cat === "custom") { renderPresets(); renderLoadedCard(null); recalc(); }
        else {
          var first = filteredPresets()[0];
          if (first) loadPreset(first.id); else renderPresets();
        }
      });
    });
  }

  function renderEras() {
    var wrap = el("g-eras");
    if (state.cat === "custom") { wrap.classList.add("is-hidden"); return; }
    wrap.classList.remove("is-hidden");
    var eras = ["all", "vintage", "mid", "modern"];
    wrap.innerHTML = eras.map(function (e) {
      return "<button type=\"button\" class=\"chip" + (state.era === e ? " is-on" : "") + "\" data-era=\"" + e + "\">" + C.escapeHtml(C.eraLabel(e, state.cat)) + "</button>";
    }).join("");
    wrap.querySelectorAll("button").forEach(function (b) {
      b.addEventListener("click", function () {
        state.era = b.dataset.era; state.limit = PAGE_SIZE;
        renderEras(); renderPresets();
      });
    });
  }

  function renderTypes() {
    var wrap = el("g-types");
    if (!wrap || state.cat === "custom") { if (wrap) wrap.classList.add("is-hidden"); return; }
    var subset = DATA.presets.filter(function (p) { return state.cat === "all" || p.category === state.cat; });
    var seen = {}, keys = [];
    subset.forEach(function (p) {
      var k = p.sport || p.product_type || "single_card";
      if (!seen[k]) { seen[k] = true; keys.push(k); }
    });
    if (keys.length <= 1) { wrap.classList.add("is-hidden"); state.ptype = "all"; return; }
    wrap.classList.remove("is-hidden");
    if (state.ptype !== "all" && !seen[state.ptype]) state.ptype = "all";
    var list = ["all"].concat(keys);
    wrap.innerHTML = list.map(function (k) {
      return "<button type=\"button\" class=\"chip" + (state.ptype === k ? " is-on" : "") + "\" data-pt=\"" + C.escapeHtml(k) + "\">" + C.escapeHtml(C.formatTypeLabel(k)) + "</button>";
    }).join("");
    wrap.querySelectorAll("button").forEach(function (b) {
      b.addEventListener("click", function () {
        state.ptype = b.dataset.pt; state.limit = PAGE_SIZE;
        renderTypes(); renderPresets();
      });
    });
  }

  function gradeCompleteness(p) {
    return (p && p.prices_usd && typeof p.prices_usd.raw === "number" && isFinite(p.prices_usd.raw)) ? 1 : 0;
  }

  function filteredPresets() {
    var q = state.q.trim().toLowerCase();
    var terms = q ? q.split(/\s+/) : [];
    var out = DATA.presets.filter(function (p) {
      if (state.cat !== "all" && state.cat !== "custom" && p.category !== state.cat) return false;
      if (state.era !== "all" && p.era !== state.era) return false;
      if (state.ptype !== "all") {
        var pk = p.sport || p.product_type || "single_card";
        if (pk !== state.ptype) return false;
      }
      for (var i = 0; i < terms.length; i++) { if (p._q.indexOf(terms[i]) === -1) return false; }
      return true;
    });
    return out.sort(function (a, b) {
      return gradeCompleteness(b) - gradeCompleteness(a);
    });
  }

  function renderPresets() {
    var wrap = el("g-presets"), sWrap = el("g-search-wrap");
    if (state.cat === "custom") {
      wrap.classList.add("is-hidden"); sWrap.classList.add("is-hidden");
      el("g-count").textContent = "Custom entry"; return;
    }
    wrap.classList.remove("is-hidden"); sWrap.classList.remove("is-hidden");
    var list = filteredPresets();
    el("g-count").textContent = list.length + " of " + DATA.presets.length + " cards";
    if (!list.length) {
      wrap.innerHTML = "<div class=\"preset-empty\">No cards match \"" + C.escapeHtml(state.q) + "\". Try another search or switch to Custom.</div>";
      return;
    }
    var shown = list.slice(0, state.limit);
    var htmlStr = shown.map(function (p) {
      var on = p.id === state.presetId ? " is-on" : "";
      var pts = (p.history_usd && (p.history_usd.psa10 || p.history_usd.raw)) || null;
      var sub = C.eraLabel(p.era, p.category) + (p.sport ? " \u00b7 " + p.sport : "");
      return "<button type=\"button\" class=\"preset" + on + "\" data-id=\"" + C.escapeHtml(p.id) + "\">" +
        "<span class=\"pn\">" + C.escapeHtml(p.name) + "</span>" +
        "<span class=\"pe\">" + C.escapeHtml(sub) + "</span>" +
        "<span class=\"pp\"><span><small>Raw</small>" + priceOrPrompt(p.prices_usd && p.prices_usd.raw) + "</span>" +
        "</span></span>" +
        C.sparkSvg(pts) + "</button>";
    }).join("");
    if (list.length > shown.length) {
      var rem = list.length - shown.length;
      htmlStr += "<button type=\"button\" class=\"preset-more\" id=\"g-more\">Show " + Math.min(PAGE_SIZE, rem) + " more<small>(" + rem + " left)</small></button>";
    }
    wrap.innerHTML = htmlStr;
    wrap.querySelectorAll("button.preset").forEach(function (b) {
      b.addEventListener("click", function () { loadPreset(b.dataset.id); });
    });
    var moreBtn = el("g-more");
    if (moreBtn) moreBtn.addEventListener("click", function () { state.limit += PAGE_SIZE; renderPresets(); });
  }

  function tierCapUsd(t) { return t ? (t.max_insured_usd || t.max_declared_usd || t.max_value_usd || null) : null; }

  function populateTiers() {
    var tiers = GRADER_TIERS[state.grader] || [];
    var sel = el("g-tier");
    sel.innerHTML = tiers.map(function (t, i) {
      var soldOut = t.status === "sold out";
      var cap = tierCapUsd(t) ? " (up to $" + tierCapUsd(t).toLocaleString() + ")" : "";
      var lbl = state.grader + " " + t.tier + ", $" + t.fee_usd + cap + (soldOut ? " - Sold out" : "");
      return "<option value=\"" + i + "\"" + (soldOut ? " disabled" : "") + ">" + C.escapeHtml(lbl) + "</option>";
    }).join("");
    var defIdx = -1;
    if (state.grader === "PSA") defIdx = tiers.findIndex(function (t) { return t.tier === "Value"; });
    if (state.grader === "CGC") defIdx = tiers.findIndex(function (t) { return t.tier === "Economy"; });
    if (state.grader === "BGS") defIdx = tiers.findIndex(function (t) { return t.status === "open"; });
    if (defIdx < 0) defIdx = Math.max(0, tiers.findIndex(function (t) { return t.status !== "sold out"; }));
    state.tierIdx = defIdx; sel.value = String(defIdx); state.manualFeeOverride = false;
    syncTierFee();
    var g10Name = state.grader + " 10";
    el("lbl-g10").textContent = g10Name + " value";
    el("lbl-p10").textContent = g10Name;
    el("btn-single-10").textContent = g10Name;
  }

  function syncTierFee() {
    var tiers = GRADER_TIERS[state.grader] || [];
    var t = tiers[state.tierIdx] || tiers[0];
    if (!t) return;
    if (!state.manualFeeOverride) {
      state.feeUsd = Number(t.fee_usd) || 0;
      el("in-gfee").value = C.toDisplayNum(state.feeUsd, state.cur, CUR_META);
    }
    el("lbl-tier-name").textContent = "(" + t.tier + ")";
  }


  function isEstimate(p, field) {
    return !!(p && p.estimate_fields && p.estimate_fields.indexOf(field) !== -1);
  }

  function ensureEstimateUi() {
    [["in-raw", "est-raw"], ["in-g8", "est-g8"], ["in-g9", "est-g9"], ["in-g10", "est-g10"]].forEach(function (pair) {
      var input = el(pair[0]);
      if (!input || el(pair[1])) return;
      var label = input.parentNode.querySelector("label");
      if (!label) return;
      var mark = document.createElement("span");
      mark.id = pair[1];
      mark.className = "est-mark is-hidden";
      mark.textContent = "Estimate";
      label.appendChild(document.createTextNode(" "));
      label.appendChild(mark);
    });
    var row = el("in-raw") && el("in-raw").closest(".row2");
    if (row && !el("g-estimate-note")) {
      var note = document.createElement("p");
      note.id = "g-estimate-note";
      note.className = "hint is-hidden";
      note.textContent = "Estimate: this is the source's estimate, with no recorded sales at that grade.";
      row.parentNode.insertBefore(note, row.nextSibling);
    }
    var summary = el("r-summary");
    if (summary && !el("r-estimate-note")) {
      var near = document.createElement("p");
      near.id = "r-estimate-note";
      near.className = "hint is-hidden";
      near.textContent = "This result uses an estimated guide price.";
      summary.parentNode.insertBefore(near, summary.nextSibling);
    }
  }

  function fieldStillPreset(current, presetValue) {
    if (current === null || presetValue === null || presetValue === undefined) return false;
    return Math.abs(Number(current) - Number(presetValue)) < 0.011;
  }

  function updateEstimateMarks() {
    ensureEstimateUi();
    var p = state.cat === "custom" ? null : currentPreset();
    var g10Key = state.grader === "CGC" ? "cgc10" : (state.grader === "BGS" ? "bgs10" : "psa10");
    var checks = [
      ["est-raw", "raw", state.rawUsd, p && p.prices_usd ? p.prices_usd.raw : null],
      ["est-g8", "grade8", state.g8Usd, p && p.prices_usd ? p.prices_usd.grade8 : null],
      ["est-g9", "grade9", state.g9Usd, p && p.prices_usd ? p.prices_usd.grade9 : null],
      ["est-g10", g10Key, state.g10Usd, p && p.prices_usd ? p.prices_usd[g10Key] : null]
    ];
    var any = false;
    var used = false;
    checks.forEach(function (c) {
      var on = !!(p && isEstimate(p, c[1]) && fieldStillPreset(c[2], c[3]));
      var node = el(c[0]);
      if (node) node.classList.toggle("is-hidden", !on);
      if (on) {
        any = true;
        if (c[1] === "raw") used = true;
        else if (state.mode === "prob") used = true;
        else if (c[1] === "grade8" && state.singleGrade === 8) used = true;
        else if (c[1] === "grade9" && state.singleGrade === 9) used = true;
        else if ((c[1] === "psa10" || c[1] === "cgc10" || c[1] === "bgs10") && state.singleGrade !== 8 && state.singleGrade !== 9) used = true;
      }
    });
    var note = el("g-estimate-note");
    if (note) note.classList.toggle("is-hidden", !any);
    var near = el("r-estimate-note");
    if (near) near.classList.toggle("is-hidden", !used);
  }

  function priceOrPrompt(v) {
    return (typeof v === "number" && isFinite(v)) ? C.fmtMoney(v, state.cur, CUR_META) : "Enter price";
  }

  function priceFileDate() {
    return (DATA && DATA.meta && DATA.meta.price_file_date) || "29 Dec 2026";
  }

  function currentPreset() {
    return DATA.presets.find(function (p) { return p.id === state.presetId; }) || null;
  }

  function loadPreset(id) {
    state.presetId = id;
    var p = currentPreset();
    if (!p) return;
    state.rawUsd = numOrNull(p.prices_usd.raw);
    state.g8Usd = numOrNull(p.prices_usd.grade8);
    state.g9Usd = numOrNull(p.prices_usd.grade9);
    var g10Key = state.grader === "CGC" ? "cgc10" : (state.grader === "BGS" ? "bgs10" : "psa10");
    state.g10Usd = numOrNull(p.prices_usd[g10Key]);
    syncInputsFromState(); renderLoadedCard(p); renderPresets(); recalc();
  }

  function renderLoadedCard(p) {
    var box = el("g-loaded"), thumb = el("g-thumb");
    if (!p || state.cat === "custom") {
      box.classList.add("no-sticker"); thumb.innerHTML = "";
      el("g-tags").innerHTML = "<span class=\"mini-tag\">Custom</span>";
      el("g-name").textContent = "Custom card calculation";
      el("g-source").textContent = "Enter your own raw, Grade 8, Grade 9 and Grade 10 values below.";
      el("g-caveat").classList.add("is-hidden"); if (window.CTCCalcDetails) window.CTCCalcDetails.render("grade", null); return;
    }
    if (p.sticker) {
      box.classList.remove("no-sticker");
      thumb.innerHTML = "<img src=\"" + C.escapeHtml(p.sticker) + "\" alt=\"" + C.escapeHtml(p.name) + "\" loading=\"lazy\" decoding=\"async\">";
    } else { box.classList.add("no-sticker"); thumb.innerHTML = ""; }
    el("g-tags").innerHTML = "<span class=\"mini-tag\">" + C.escapeHtml(C.formatCatLabel(p.category)) + "</span>" +
      "<span class=\"mini-tag cy\">" + C.escapeHtml(C.eraLabel(p.era, p.category)) + "</span>" +
      (p.sport ? "<span class=\"mini-tag\">" + C.escapeHtml(p.sport) + "</span>" : "");
    el("g-name").textContent = p.name;
    if (p.price_source === "cardmarket" && p.prices_usd && typeof p.prices_usd.raw === "number") {
      el("g-source").innerHTML = "Raw price from <a href=\"https://www.cardmarket.com/\" target=\"_blank\" rel=\"noopener noreferrer\">Cardmarket</a>, price file " + C.escapeHtml(priceFileDate()) + ". Cardmarket prices cover all languages and conditions. Enter Grade 8, Grade 9 and the 10 price yourself.";
    } else {
      el("g-source").textContent = "No price is filled in for this card. Enter the raw price and the graded prices yourself.";
    }
    var cav = p.review_flag || p.caveat || "";
    var below = belowRawNote(p);
    if (below) cav = cav ? (cav + " " + below) : below;
    if (cav) { el("g-caveat").classList.remove("is-hidden"); el("g-caveat-text").innerHTML = "<b>Data note:</b> " + C.escapeHtml(cav); }
    else { el("g-caveat").classList.add("is-hidden"); }
    if (window.CTCCalcDetails) window.CTCCalcDetails.render("grade", p); /* jack-pack-grade */
  }

  function syncInputsFromState() {
    el("in-raw").value = state.rawUsd === null ? "" : C.toDisplayNum(state.rawUsd, state.cur, CUR_META);
    el("in-g8").value = state.g8Usd === null ? "" : C.toDisplayNum(state.g8Usd, state.cur, CUR_META);
    el("in-g9").value = state.g9Usd === null ? "" : C.toDisplayNum(state.g9Usd, state.cur, CUR_META);
    el("in-g10").value = state.g10Usd === null ? "" : C.toDisplayNum(state.g10Usd, state.cur, CUR_META);
    el("in-gfee").value = C.toDisplayNum(state.feeUsd, state.cur, CUR_META);
    el("in-ship").value = state.shipUsd ? C.toDisplayNum(state.shipUsd, state.cur, CUR_META) : "";
  }

  function resolveUpchargeTier(expectedGrossUsd) {
    var tiers = GRADER_TIERS[state.grader] || [];
    var chosen = tiers[state.tierIdx] || tiers[0];
    if (!chosen || !tierCapUsd(chosen)) return { chosen: chosen, active: chosen, upgraded: false, exceedsAll: false };
    if (expectedGrossUsd <= tierCapUsd(chosen)) return { chosen: chosen, active: chosen, upgraded: false, exceedsAll: false };
    var openTiers = tiers.filter(function (t) { return t.status !== "sold out" && tierCapUsd(t); });
    var covering = openTiers.find(function (t) { return tierCapUsd(t) >= expectedGrossUsd; });
    if (covering) return { chosen: chosen, active: covering, upgraded: covering.tier !== chosen.tier, exceedsAll: false };
    var highest = openTiers[openTiers.length - 1] || chosen;
    return { chosen: chosen, active: highest, upgraded: highest.tier !== chosen.tier, exceedsAll: true };
  }

  function recalc() {
    var p = state.cat === "custom" ? null : currentPreset();
    var missingRaw = state.rawUsd === null;
    var missingGrade = missingRaw || (state.mode === "prob" && (state.g8Usd === null || state.g9Usd === null || state.g10Usd === null)) || (state.mode !== "prob" && ((state.singleGrade === 8 && state.g8Usd === null) || (state.singleGrade === 9 && state.g9Usd === null) || (state.singleGrade !== 8 && state.singleGrade !== 9 && state.g10Usd === null)));
    var rawNet = C.sellingNetUsd(state.rawUsd || 0, state.feePlat, state.customFee, CUR_META);
    var w8 = state.p8 / 100, w9 = state.p9 / 100, w10 = state.p10 / 100;
    var expectedGross = state.mode === "prob"
      ? (w8 * (state.g8Usd || 0) + w9 * (state.g9Usd || 0) + w10 * (state.g10Usd || 0))
      : (state.singleGrade === 8 ? (state.g8Usd || 0) : (state.singleGrade === 9 ? (state.g9Usd || 0) : (state.g10Usd || 0)));
    var up = resolveUpchargeTier(expectedGross);
    var effFee = state.manualFeeOverride ? (state.feeUsd || 0) : (up.active ? Number(up.active.fee_usd) : (state.feeUsd || 0));
    var spend = effFee + (state.shipUsd || 0);
    function netFor(v) { return C.sellingNetUsd(v || 0, state.feePlat, state.customFee, CUR_META) - spend; }
    var n8 = netFor(state.g8Usd), n9 = netFor(state.g9Usd), n10 = netFor(state.g10Usd);
    var gradedNet = state.mode === "prob" ? (w8 * n8 + w9 * n9 + w10 * n10) : (state.singleGrade === 8 ? n8 : (state.singleGrade === 9 ? n9 : n10));
    var diff = gradedNet - rawNet;
    var pctDiff = rawNet > 0 ? (diff / rawNet) * 100 : (diff > 0 ? 100 : -100);
    var roi = spend > 0 ? (diff / spend) * 100 : 0;

    var vText = "BORDERLINE: CHECK CENTERING", vClass = "verdict is-gold", headline = "Close call: inspect surface and centering first";
    if (pctDiff > 15) { vText = "GRADE IT"; vClass = "verdict"; headline = "Grading beats selling raw on these numbers"; }
    else if (pctDiff < -15) { vText = "SELL RAW"; vClass = "verdict is-red"; headline = "Selling raw beats grading on these numbers"; }

    if (missingGrade) {
      vText = "Enter your prices"; vClass = "verdict is-gold";
      if (!missingRaw) headline = "Enter the graded prices to compare.";
      else {
        var gradesPresent = state.mode === "prob"
          ? (state.g8Usd !== null && state.g9Usd !== null && state.g10Usd !== null)
          : (state.singleGrade === 8 ? state.g8Usd !== null : (state.singleGrade === 9 ? state.g9Usd !== null : state.g10Usd !== null));
        headline = gradesPresent ? "Enter the raw price to compare." : "Enter the raw price and the graded prices to compare.";
      }
    }
    el("r-verdict").className = vClass; el("r-verdict").textContent = vText;
    el("r-headline").textContent = headline;
    var mDesc = state.mode === "prob" ? "Weighted across your grade chances, grading" : "At Grade " + state.singleGrade + ", grading";
    el("r-summary").innerHTML = mDesc + " nets about <b>" + C.fmtMoney(gradedNet, state.cur, CUR_META) + "</b> after fees, compared with <b>" + C.fmtMoney(rawNet, state.cur, CUR_META) + "</b> sold raw.";
    el("r-summary").classList.toggle("is-hidden", missingGrade);
    if (missingGrade) el("r-summary").textContent = "";
    updateEstimateMarks();

    el("k-raw").textContent = C.fmtMoney(rawNet, state.cur, CUR_META);
    el("k-ev-lbl").textContent = state.mode === "prob" ? "Expected net if graded" : "Net at Grade " + state.singleGrade;
    el("k-ev").textContent = missingGrade ? "—" : C.fmtMoney(gradedNet, state.cur, CUR_META);
    el("k-ev").className = gradedNet >= rawNet ? "cy" : "rd";

    var beText = "No grade up to 10 beats raw", beGrade = null;
    if (n8 > rawNet) { beText = "Even a grade 8"; beGrade = 8; }
    else if (n9 > rawNet) { beText = "Grade 9 or higher"; beGrade = 9; }
    else if (n10 > rawNet) { beText = state.grader + " 10 only"; beGrade = 10; }
    el("k-be").textContent = missingGrade ? "—" : beText;
    el("k-roi").textContent = missingGrade ? "—" : (spend > 0 ? (roi >= 0 ? "+" : "") + Math.round(roi).toLocaleString() + "%" : "N/A");
    el("k-roi").className = roi >= 0 ? "cy" : "rd";

    el("c-raw").textContent = C.fmtMoney(rawNet, state.cur, CUR_META);
    el("c-ev-lbl").textContent = state.mode === "prob" ? "Grade, probability-weighted" : "Grade " + state.singleGrade + " net";
    el("c-ev").textContent = missingGrade ? "—" : C.fmtMoney(gradedNet, state.cur, CUR_META);
    var maxB = Math.max(1, Math.abs(rawNet), Math.abs(gradedNet));
    el("c-raw-bar").style.width = Math.min(100, Math.max(4, (Math.abs(rawNet) / maxB) * 100)).toFixed(1) + "%";
    el("c-raw-bar").className = rawNet < 0 ? "neg" : (rawNet > gradedNet ? "hi" : "");
    el("c-ev-bar").style.width = Math.min(100, Math.max(4, (Math.abs(gradedNet) / maxB) * 100)).toFixed(1) + "%";
    el("c-ev-bar").className = gradedNet < 0 ? "neg" : (gradedNet >= rawNet ? "hi" : "");

    var rows = [
      ["Grade 8 or lower", state.mode === "prob" ? state.p8 + "%" : (state.singleGrade === 8 ? "100%" : "0%"), n8, 8],
      ["Grade 9", state.mode === "prob" ? state.p9 + "%" : (state.singleGrade === 9 ? "100%" : "0%"), n9, 9],
      [state.grader + " 10", state.mode === "prob" ? state.p10 + "%" : (state.singleGrade === 10 ? "100%" : "0%"), n10, 10]
    ];
    el("g-table").innerHTML = rows.map(function (r) {
      var d = r[2] - rawNet;
      if (missingGrade) return "<tr><td>" + C.escapeHtml(r[0]) + "</td><td>" + r[1] + "</td><td>—</td><td>—</td></tr>";
      return "<tr" + (r[3] === beGrade ? " class=\"be\"" : "") + "><td>" + C.escapeHtml(r[0]) + "</td><td>" + r[1] + "</td><td>" + C.fmtMoney(r[2], state.cur, CUR_META) + "</td><td class=\"" + (d >= 0 ? "pos" : "neg") + "\">" + (d >= 0 ? "+" : "") + C.fmtMoney(d, state.cur, CUR_META) + "</td></tr>";
    }).join("");

    var upBox = el("r-upcharge");
    if ((up.upgraded || up.exceedsAll) && !state.manualFeeOverride) {
      upBox.classList.remove("is-hidden");
      var extra = up.exceedsAll
        ? " This value exceeds " + state.grader + "'s standard tier cap ($" + tierCapUsd(up.active).toLocaleString() + "), so contact " + state.grader + " for Walkthrough pricing. The maths above uses <b>" + up.active.tier + " ($" + up.active.fee_usd + ")</b> as a floor."
        : " " + state.grader + " would move it to <b>" + up.active.tier + " ($" + up.active.fee_usd + ", covers up to $" + tierCapUsd(up.active).toLocaleString() + ")</b>. The maths above already uses the " + up.active.tier + " fee.";
      el("r-upcharge-text").innerHTML = "<b>" + state.grader + " tier upcharge:</b> " + state.grader + " " + up.chosen.tier + " covers cards up to $" + tierCapUsd(up.chosen).toLocaleString() + ". Your expected graded value is about <b>" + C.fmtMoney(expectedGross, state.cur, CUR_META) + "</b>." + extra;
    } else { upBox.classList.add("is-hidden"); }

    var turn = (up.active && up.active.turnaround) ? up.active.turnaround : "varies by tier";
    el("r-turnaround").textContent = "Estimated turnaround for " + state.grader + " " + (up.active ? up.active.tier : "") + ": " + turn + " (grader estimate, not guaranteed). Prices can move while the card is away.";

    var stickyVerdict = {
      ja: { "Enter your prices": "価格を入力してください" },
      es: { "Enter your prices": "Introduce tus precios" },
      fr: { "Enter your prices": "Saisissez vos prix" }
    };
    el("sb-verdict").textContent = (stickyVerdict[LANG] && stickyVerdict[LANG][vText]) || vText;
    el("sb-net").textContent = missingGrade ? "" : (C.fmtMoney(gradedNet, state.cur, CUR_META) + " graded vs " + C.fmtMoney(rawNet, state.cur, CUR_META) + " raw");

    var histSec = el("g-hist");
    if (p && p.history_usd) {
      var ok = C.drawHistoryChart(el("g-chart"), [
        { pts: p.history_usd.raw, color: "#f6cb7e" },
        { pts: p.history_usd.grade9, color: "#29b6e8" },
        { pts: p.history_usd.psa10, color: "#ff6b7c" }
      ], state.cur, CUR_META);
      if (ok) {
        histSec.classList.remove("is-hidden");
        el("g-hist-sub").textContent = "Cardmarket monthly snapshots, shown in " + CUR_META[state.cur].sym;
        el("g-hist-ctx").textContent = p.context || "";
      } else histSec.classList.add("is-hidden");
    } else histSec.classList.add("is-hidden");

    var qName = p ? (p.ebay_query || p.name) : "trading card graded";
    el("lnk-ebay").href = C.ebaySearchUrl(qName, true, LANG);
    el("lnk-ebay-txt").textContent = "Check recent eBay sales";
    el("lnk-amz").href = C.amazonSearchUrl("penny sleeves Card Saver 1 semi rigid trading card holders", LANG);
    el("lnk-amz-txt").textContent = LANG === "ja" ? "Amazon.co.jp: \u30b9\u30ea\u30fc\u30d6\u30fb\u30ab\u30fc\u30c9\u30bb\u30fc\u30d0\u30fc" : "Amazon: penny sleeves and Card Saver I holders";
  }

  function balanceProbs(changedKey, newVal) {
    var v = Math.max(0, Math.min(100, Math.round(Number(newVal) || 0)));
    var others = ["p8", "p9", "p10"].filter(function (k) { return k !== changedKey; });
    state[changedKey] = v;
    var rem = 100 - v, curSum = state[others[0]] + state[others[1]];
    if (curSum === 0) { state[others[0]] = Math.floor(rem / 2); state[others[1]] = rem - state[others[0]]; }
    else { state[others[0]] = Math.round((state[others[0]] / curSum) * rem); state[others[1]] = rem - state[others[0]]; }
    el("sl-p8").value = state.p8; el("v-p8").textContent = state.p8 + "%";
    el("sl-p9").value = state.p9; el("v-p9").textContent = state.p9 + "%";
    el("sl-p10").value = state.p10; el("v-p10").textContent = state.p10 + "%";
    recalc();
  }

  function bindEvents() {
    el("g-search").addEventListener("input", C.debounce(function (e) {
      state.q = e.target.value;
      state.limit = PAGE_SIZE;
      if (state.q.trim() && state.cat !== "all" && state.cat !== "custom") {
        state.cat = "all";
        state.era = "all";
        state.ptype = "all";
        renderTabs(); renderEras(); renderTypes();
      }
      renderPresets();
    }, 50));
    el("g-grader").querySelectorAll("button").forEach(function (b) {
      b.addEventListener("click", function () {
        el("g-grader").querySelectorAll("button").forEach(function (x) { x.classList.remove("is-on"); });
        b.classList.add("is-on"); state.grader = b.dataset.grader; populateTiers();
        var p = currentPreset();
        recalc();
      });
    });
    el("g-tier").addEventListener("change", function (e) { state.tierIdx = Number(e.target.value) || 0; state.manualFeeOverride = false; syncTierFee(); recalc(); });
    el("g-cur").querySelectorAll("button").forEach(function (b) {
      b.addEventListener("click", function () {
        el("g-cur").querySelectorAll("button").forEach(function (x) { x.classList.remove("is-on"); });
        b.classList.add("is-on"); state.cur = b.dataset.cur; syncInputsFromState(); renderPresets(); recalc();
      });
    });
    el("g-fee-plat").addEventListener("change", function (e) { state.feePlat = e.target.value; el("g-custom-fee-wrap").classList.toggle("is-hidden", state.feePlat !== "custom"); recalc(); });
    el("g-custom-fee").addEventListener("input", function (e) { state.customFee = Number(e.target.value) || 0; recalc(); });
    [["in-raw","rawUsd"],["in-g8","g8Usd"],["in-g9","g9Usd"],["in-g10","g10Usd"],["in-ship","shipUsd"]].forEach(function (pair) {
      el(pair[0]).addEventListener("input", function (e) { var parsed = C.fromDisplayNum(e.target.value, state.cur, CUR_META);
        if (pair[1] === "shipUsd") state.shipUsd = parsed || 0;
        else state[pair[1]] = parsed;
        recalc(); });
    });
    el("in-gfee").addEventListener("input", function (e) { state.feeUsd = C.fromDisplayNum(e.target.value, state.cur, CUR_META) || 0; state.manualFeeOverride = true; recalc(); });
    el("g-mode").querySelectorAll("button").forEach(function (b) {
      b.addEventListener("click", function () {
        el("g-mode").querySelectorAll("button").forEach(function (x) { x.classList.remove("is-on"); });
        b.classList.add("is-on"); state.mode = b.dataset.mode;
        el("g-single-wrap").classList.toggle("is-hidden", state.mode !== "single");
        el("g-prob-wrap").classList.toggle("is-hidden", state.mode !== "prob");
        recalc();
      });
    });
    el("g-single-grade").querySelectorAll("button").forEach(function (b) {
      b.addEventListener("click", function () {
        el("g-single-grade").querySelectorAll("button").forEach(function (x) { x.classList.remove("is-on"); });
        b.classList.add("is-on"); state.singleGrade = Number(b.dataset.grade) || 9; recalc();
      });
    });
    el("sl-p8").addEventListener("input", function (e) { balanceProbs("p8", e.target.value); });
    el("sl-p9").addEventListener("input", function (e) { balanceProbs("p9", e.target.value); });
    el("sl-p10").addEventListener("input", function (e) { balanceProbs("p10", e.target.value); });
    el("g-share").addEventListener("click", function () {
      var params = new URLSearchParams({ preset: state.cat === "custom" ? "custom" : state.presetId, cur: state.cur, grader: state.grader, fee: state.feePlat, mode: state.mode });
      var url = location.origin + location.pathname + "?" + params.toString();
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(url).then(function () {
          el("g-share").textContent = "Link copied to clipboard";
          setTimeout(function () { el("g-share").textContent = "Share this result"; }, 2200);
        }).catch(function () { history.replaceState(null, "", "?" + params.toString()); });
      } else { history.replaceState(null, "", "?" + params.toString()); el("g-share").textContent = "URL updated in address bar"; }
    });
    el("g-sticky").addEventListener("click", function () { el("g-result").scrollIntoView({ behavior: "smooth", block: "start" }); });
  }

  C.loadCalcData(BASE, "grade-or-raw.json").then(function (data) {
    DATA = data;
    CUR_META = C.makeCurMeta(DATA.meta && DATA.meta.fx_from_usd);
    GRADER_TIERS.PSA = (DATA.fees.grading && DATA.fees.grading.psa_us && DATA.fees.grading.psa_us.tiers) || [];
    GRADER_TIERS.CGC = (DATA.fees.grading && DATA.fees.grading.cgc_us && DATA.fees.grading.cgc_us.tiers) || [];
    GRADER_TIERS.BGS = (DATA.fees.grading && DATA.fees.grading.bgs_us && DATA.fees.grading.bgs_us.tiers) || [];
    bindEvents();
    var qp = new URLSearchParams(location.search);
    if (qp.get("cur") && CUR_META[qp.get("cur")]) state.cur = qp.get("cur");
    if (qp.get("grader") && GRADER_TIERS[qp.get("grader")]) state.grader = qp.get("grader");
    if (qp.get("fee")) { state.feePlat = qp.get("fee"); el("g-fee-plat").value = state.feePlat; }
    if (qp.get("mode") === "single") state.mode = "single";
    el("g-cur").querySelectorAll("button").forEach(function (b) { b.classList.toggle("is-on", b.dataset.cur === state.cur); });
    el("g-grader").querySelectorAll("button").forEach(function (b) { b.classList.toggle("is-on", b.dataset.grader === state.grader); });
    populateTiers();
    var req = qp.get("preset");
    var found = req ? DATA.presets.find(function (p) { return p.id === req; }) : null;
    if (found) { state.cat = found.category; renderTabs(); renderEras(); renderTypes(); loadPreset(found.id); }
    else { renderTabs(); renderEras(); renderTypes(); loadPreset(DATA.presets[0].id); }
  }).catch(function (err) {
    el("g-presets").innerHTML = "<div class=\"preset-empty\">Could not load preset library (" + C.escapeHtml(err.message) + "). You can still use Custom mode below.</div>";
  });
})();
