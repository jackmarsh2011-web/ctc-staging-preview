(function () {
  "use strict";
  var C = window.CTCCalc;
  var root = document.getElementById("sealed-calc-app");
  if (!root || !C) return;
  var BASE = root.dataset.base || "../../";
  var LANG = root.dataset.lang || "en";
  var DEF_CUR = root.dataset.cur || "GBP";
  var PAGE_SIZE = 24;
  var el = function (id) { return document.getElementById(id); };

  var DATA = null;
  var CUR_META = null;

  var state = {
    cat: "pokemon",
    era: "all",
    fmt: "all",
    q: "",
    limit: PAGE_SIZE,
    presetId: "pkm-evolving-skies-booster-box",
    cur: DEF_CUR,
    feePlat: "ebay_uk_private",
    customFee: 10,
    sealedUsd: null,
    costUsd: null,
    packs: 36,
    chaseName: "Umbreon VMAX #215",
    chaseUsd: 1800,
    oddsIn: 2000,
    otherUsd: null,
    forFun: false,
    holdYears: 3,
    cagrPct: null
  };

  function renderTabs() {
    var seen = {}, cats = ["all"];
    DATA.presets.forEach(function (p) { if (p.category && !seen[p.category]) { seen[p.category] = true; cats.push(p.category); } });
    cats.push("custom");
    var wrap = el("s-tabs");
    wrap.innerHTML = cats.map(function (c) {
      var on = state.cat === c;
      return "<button type=\"button\" class=\"tab" + (on ? " is-on" : "") + "\" role=\"tab\" aria-selected=\"" + (on ? "true" : "false") + "\" data-cat=\"" + C.escapeHtml(c) + "\">" + C.escapeHtml(C.formatCatLabel(c)) + "</button>";
    }).join("");
    wrap.querySelectorAll("button").forEach(function (b) {
      b.addEventListener("click", function () {
        state.cat = b.dataset.cat;
        state.era = "all"; state.fmt = "all"; state.q = ""; state.limit = PAGE_SIZE;
        el("s-search").value = "";
        renderTabs(); renderEras(); renderFormats();
        if (state.cat === "custom") { renderPresets(); renderLoadedCard(null); recalc(); }
        else {
          var first = filteredPresets()[0];
          if (first) loadPreset(first.id); else renderPresets();
        }
      });
    });
  }

  function renderEras() {
    var wrap = el("s-eras");
    if (state.cat === "custom") { wrap.classList.add("is-hidden"); return; }
    wrap.classList.remove("is-hidden");
    wrap.innerHTML = ["all", "vintage", "mid", "modern"].map(function (e) {
      return "<button type=\"button\" class=\"chip" + (state.era === e ? " is-on" : "") + "\" data-era=\"" + e + "\">" + C.escapeHtml(C.eraLabel(e, state.cat)) + "</button>";
    }).join("");
    wrap.querySelectorAll("button").forEach(function (b) {
      b.addEventListener("click", function () { state.era = b.dataset.era; state.limit = PAGE_SIZE; renderEras(); renderPresets(); });
    });
  }

  function renderFormats() {
    var wrap = el("s-formats");
    if (state.cat === "custom") { wrap.classList.add("is-hidden"); return; }
    var seen = {}, keys = [];
    DATA.presets.forEach(function (p) {
      if (state.cat !== "all" && p.category !== state.cat) return;
      var f = p.format || p.product_type;
      if (f && !seen[f]) { seen[f] = true; keys.push(f); }
    });
    if (keys.length <= 1) { wrap.classList.add("is-hidden"); state.fmt = "all"; return; }
    wrap.classList.remove("is-hidden");
    if (state.fmt !== "all" && !seen[state.fmt]) state.fmt = "all";
    var list = ["all"].concat(keys);
    wrap.innerHTML = list.map(function (k) {
      return "<button type=\"button\" class=\"chip" + (state.fmt === k ? " is-on" : "") + "\" data-fmt=\"" + C.escapeHtml(k) + "\">" + C.escapeHtml(C.formatTypeLabel(k)) + "</button>";
    }).join("");
    wrap.querySelectorAll("button").forEach(function (b) {
      b.addEventListener("click", function () { state.fmt = b.dataset.fmt; state.limit = PAGE_SIZE; renderFormats(); renderPresets(); });
    });
  }

  function presetCompleteness(p) {
    var hasS = typeof p.sealed_price_usd === "number" && isFinite(p.sealed_price_usd);
    var hasC = Boolean(p.top_chase && typeof p.top_chase.value_usd === "number" && isFinite(p.top_chase.value_usd));
    var hasO = Boolean(p.pull_odds && ((p.pull_odds.per_pack_denominator > 0) || (p.pull_odds.per_pack_specific > 0) || (p.pull_odds.per_pack > 0)));
    var hasP = typeof p.packs === "number" && p.packs > 0;
    if (hasS && hasC && hasO && hasP) return 4;
    if (hasS && hasC && hasO) return 3;
    if (hasS && (hasC || hasO)) return 2;
    if (hasS || hasO) return 1;
    return 0;
  }

  function filteredPresets() {
    var q = state.q.trim().toLowerCase();
    var terms = q ? q.split(/\s+/) : [];
    var out = DATA.presets.filter(function (p) {
      if (state.cat !== "all" && state.cat !== "custom" && p.category !== state.cat) return false;
      if (state.era !== "all" && p.era !== state.era) return false;
      var f = p.format || p.product_type;
      if (state.fmt !== "all" && f !== state.fmt) return false;
      for (var i = 0; i < terms.length; i++) { if (p._q.indexOf(terms[i]) === -1) return false; }
      return true;
    });
    return out.sort(function (a, b) {
      return presetCompleteness(b) - presetCompleteness(a);
    });
  }

  function renderPresets() {
    var wrap = el("s-presets"), sWrap = el("s-search-wrap");
    if (state.cat === "custom") {
      wrap.classList.add("is-hidden"); sWrap.classList.add("is-hidden");
      el("s-count").textContent = "Custom entry"; return;
    }
    wrap.classList.remove("is-hidden"); sWrap.classList.remove("is-hidden");
    var list = filteredPresets();
    el("s-count").textContent = list.length + " of " + DATA.presets.length + " products";
    if (!list.length) {
      wrap.innerHTML = "<div class=\"preset-empty\">No sealed products match \"" + C.escapeHtml(state.q) + "\". Try another search or switch to Custom.</div>";
      return;
    }
    var shown = list.slice(0, state.limit);
    var htmlStr = shown.map(function (p) {
      var on = p.id === state.presetId ? " is-on" : "";
      var pts = getSealedHistory(p);
      var pk = p.packs ? p.packs + (p.packs === 1 ? " pack" : " packs") : "Packs: edit";
      return "<button type=\"button\" class=\"preset" + on + "\" data-id=\"" + C.escapeHtml(p.id) + "\">" +
        "<span class=\"pn\">" + C.escapeHtml(p.name) + "</span>" +
        "<span class=\"pe\">" + C.escapeHtml(C.formatTypeLabel(p.format || p.product_type)) + "</span>" +
        "<span class=\"pp\"><span><small>Sealed</small>" + priceOrPrompt(p.sealed_price_usd) + "</span>" +
        "<span><small>" + pk + "</small></span></span>" +
        C.sparkSvg(pts) + "</button>";
    }).join("");
    if (list.length > shown.length) {
      var rem = list.length - shown.length;
      htmlStr += "<button type=\"button\" class=\"preset-more\" id=\"s-more\">Show " + Math.min(PAGE_SIZE, rem) + " more<small>(" + rem + " left)</small></button>";
    }
    wrap.innerHTML = htmlStr;
    wrap.querySelectorAll("button.preset").forEach(function (b) {
      b.addEventListener("click", function () { loadPreset(b.dataset.id); });
    });
    var moreBtn = el("s-more");
    if (moreBtn) moreBtn.addEventListener("click", function () { state.limit += PAGE_SIZE; renderPresets(); });
  }

  function getSealedHistory(p) {
    if (!p || !p.history_usd) return null;
    if (Array.isArray(p.history_usd)) return p.history_usd;
    if (Array.isArray(p.history_usd.sealed)) return p.history_usd.sealed;
    if (Array.isArray(p.history_usd.raw)) return p.history_usd.raw;
    return null;
  }


  function ensureSealedEstimateUi() {
    var input = el("in-sealed");
    if (input && !el("est-sealed")) {
      var label = input.parentNode.querySelector("label");
      if (label) {
        var mark = document.createElement("span");
        mark.id = "est-sealed";
        mark.className = "est-mark is-hidden";
        mark.textContent = "Estimate";
        label.appendChild(document.createTextNode(" "));
        label.appendChild(mark);
      }
    }
    var row = input && input.closest(".row2");
    if (row && !el("s-estimate-note")) {
      var note = document.createElement("p");
      note.id = "s-estimate-note";
      note.className = "hint is-hidden";
      note.textContent = "Estimate: this is the source's estimate, with no recorded sales.";
      row.parentNode.insertBefore(note, row.nextSibling);
    }
    var summary = el("sr-summary");
    if (summary && !el("sr-estimate-note")) {
      var near = document.createElement("p");
      near.id = "sr-estimate-note";
      near.className = "hint is-hidden";
      near.textContent = "This result uses an estimated guide price.";
      summary.parentNode.insertBefore(near, summary.nextSibling);
    }
  }

  function updateSealedEstimateMarks() {
    ensureSealedEstimateUi();
    var p = state.cat === "custom" ? null : currentPreset();
    var estimated = !!(p && p.estimate_fields && p.estimate_fields.indexOf("sealed") !== -1);
    var same = estimated && state.sealedUsd != null && p.sealed_price_usd != null && Math.abs(Number(state.sealedUsd) - Number(p.sealed_price_usd)) < 0.011;
    var mark = el("est-sealed");
    if (mark) mark.classList.toggle("is-hidden", !same);
    var note = el("s-estimate-note");
    if (note) note.classList.toggle("is-hidden", !same);
    var near = el("sr-estimate-note");
    if (near) near.classList.toggle("is-hidden", !same);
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

  function computePastCagr(p) {
    var rawPts = getSealedHistory(p);
    if (!rawPts || rawPts.length < 2) return null;
    var pts = rawPts.filter(function (pt) { return Number(pt[1]) > 0; });
    if (pts.length < 2) return null;
    var first = pts[0], last = pts[pts.length - 1];
    var d0 = new Date(first[0] + "-01T00:00:00Z"), d1 = new Date(last[0] + "-01T00:00:00Z");
    var yrs = (d1 - d0) / (365.25 * 86400 * 1000);
    if (yrs < 0.25) return null;
    var cagr = (Math.pow(Number(last[1]) / Number(first[1]), 1 / yrs) - 1) * 100;
    return { pct: Math.round(cagr * 10) / 10, from: first[0], to: last[0], yrs: Math.round(yrs * 10) / 10 };
  }

  function loadPreset(id) {
    state.presetId = id;
    var p = currentPreset();
    if (!p) return;
    state.sealedUsd = (typeof p.sealed_price_usd === "number" && isFinite(p.sealed_price_usd)) ? p.sealed_price_usd : null;
    state.costUsd = null;
    state.packs = p.packs !== undefined ? p.packs : null;
    state.chaseName = (p.top_chase && p.top_chase.name) || "Top chase card";
    state.chaseUsd = (p.top_chase && p.top_chase.value_usd !== undefined) ? p.top_chase.value_usd : null;
    state.oddsIn = (p.pull_odds && p.pull_odds.per_pack_denominator) ? p.pull_odds.per_pack_denominator : ((p.pull_odds && (p.pull_odds.per_pack_specific || p.pull_odds.per_pack) > 0) ? Math.round(1 / (p.pull_odds.per_pack_specific || p.pull_odds.per_pack)) : null);
    state.otherUsd = null;
    state.cagrPct = null;
    state.alternateChase = false; /* jack-pack-reset */
    syncInputsFromState(); renderLoadedCard(p); renderPresets(); recalc();
  }

  function renderJackDetails(p) { /* jack-pack-render */
    if (!window.CTCCalcDetails) return;
    window.CTCCalcDetails.render("sealed", state.cat === "custom" ? null : p, {
      alternate: !!state.alternateChase,
      choose: function (useAlternate) {
        var current = currentPreset();
        if (!current || !current.alternate_chase) return;
        state.alternateChase = useAlternate;
        var chase = useAlternate ? current.alternate_chase : (current.top_chase || {});
        var odds = useAlternate ? current.alternate_chase.pull_odds : current.pull_odds;
        state.chaseName = chase.name || "Top chase card";
        state.chaseUsd = typeof chase.value_usd === "number" ? chase.value_usd : null;
        state.oddsIn = odds && odds.per_pack_denominator ? odds.per_pack_denominator : null;
        syncInputsFromState(); renderLoadedCard(current); recalc();
      }
    });
  }

  function renderLoadedCard(p) {
    var box = el("s-loaded"), thumb = el("s-thumb");
    if (!p || state.cat === "custom") {
      box.classList.add("no-sticker"); thumb.innerHTML = "";
      el("s-tags").innerHTML = "<span class=\"mini-tag\">Custom</span>";
      el("s-name").textContent = "Custom sealed product";
      el("s-source").textContent = "Enter sealed price, pack count, chase value and pull odds below.";
      el("s-caveat").classList.add("is-hidden"); el("s-odds-note").textContent = "";
      renderJackDetails(null); el("btn-past-trend").disabled = true; el("btn-past-trend").classList.add("is-hidden"); if (el("s-trend-note")) el("s-trend-note").classList.add("is-hidden"); return;
    }
    if (p.sticker) {
      box.classList.remove("no-sticker");
      thumb.innerHTML = "<img src=\"" + C.escapeHtml(p.sticker) + "\" alt=\"" + C.escapeHtml(p.name) + "\" loading=\"lazy\" decoding=\"async\">";
    } else { box.classList.add("no-sticker"); thumb.innerHTML = ""; }
    var msrpTag = (p.msrp && p.msrp.amount) ? "<span class=\"mini-tag\">MSRP " + C.fmtMoney(p.msrp.amount, state.cur, CUR_META) + "</span>" : "";
    el("s-tags").innerHTML = "<span class=\"mini-tag\">" + C.escapeHtml(C.formatCatLabel(p.category)) + "</span>" +
      "<span class=\"mini-tag cy\">" + C.escapeHtml(C.formatTypeLabel(p.format || p.product_type)) + "</span>" + msrpTag;
    el("s-name").textContent = p.name;
    if (p.price_source === "cardmarket" && typeof p.sealed_price_usd === "number") {
      el("s-source").innerHTML = "Sealed price from <a href=\"https://www.cardmarket.com/\" target=\"_blank\" rel=\"noopener noreferrer\">Cardmarket</a>, price file " + C.escapeHtml(priceFileDate()) + ". Cardmarket prices cover all languages and conditions.";
    } else {
      el("s-source").textContent = "No sealed price is filled in for this product. Enter the sealed price yourself.";
    }
    var cav = p.review_flag || p.caveat || "";
    if (cav) { el("s-caveat").classList.remove("is-hidden"); el("s-caveat-text").innerHTML = "<b>Data note:</b> " + C.escapeHtml(cav); }
    else { el("s-caveat").classList.add("is-hidden"); }
    var shownOdds = (state.alternateChase && p.alternate_chase) ? p.alternate_chase.pull_odds : p.pull_odds; /* jack-pack-odds */
    var oddsNote = (shownOdds && (shownOdds.description || shownOdds.note)) ? (shownOdds.description || shownOdds.note) : ((p.top_chase && p.top_chase.note) || p.top_chase_note || "Pull odds and chase values can be edited to match your set.");
    var basis = p.pull_odds && p.pull_odds.odds_basis;
    if (basis === "study") oddsNote = "Odds source: study. " + oddsNote;
    else if (basis === "official") oddsNote = "Odds source: official. " + oddsNote;
    el("s-odds-note").textContent = oddsNote;
    renderJackDetails(p);
    var past = computePastCagr(p);
    el("btn-past-trend").disabled = !past;
    el("btn-past-trend").classList.toggle("is-hidden", !past);
    if (el("s-trend-note")) el("s-trend-note").classList.toggle("is-hidden", !past);
    el("btn-past-trend").textContent = past ? "Use past trend (" + (past.pct >= 0 ? "+" : "") + past.pct + "%/yr)" : "No multi-point trend yet";
  }

  function syncInputsFromState() {
    el("in-sealed").value = C.toDisplayNum(state.sealedUsd, state.cur, CUR_META);
    el("in-cost").value = state.costUsd !== null ? C.toDisplayNum(state.costUsd, state.cur, CUR_META) : "";
    el("in-packs").value = state.packs !== null ? String(state.packs) : "";
    el("in-chase-val").value = state.chaseUsd !== null ? C.toDisplayNum(state.chaseUsd, state.cur, CUR_META) : "";
    el("in-odds").value = state.oddsIn !== null ? String(state.oddsIn) : "";
    el("in-other").value = state.otherUsd !== null ? C.toDisplayNum(state.otherUsd, state.cur, CUR_META) : "";
    el("in-cagr").value = state.cagrPct !== null ? String(state.cagrPct) : "";
  }

  function recalc() {
    updateSealedEstimateMarks();
    var p = state.cat === "custom" ? null : currentPreset();
    var sealedMissing = state.sealedUsd === null;
    var sealedNet = C.sellingNetUsd(state.sealedUsd || 0, state.feePlat, state.customFee, CUR_META);
    var packs = Math.max(0, Number(state.packs) || 0);
    var chaseUsd = state.chaseUsd !== null ? Number(state.chaseUsd) : null;
    var oddsIn = (state.oddsIn !== null && Number(state.oddsIn) > 0) ? Number(state.oddsIn) : null;
    var otherUsd = state.otherUsd !== null ? Number(state.otherUsd) : null;
    var probHit = null, probMiss = null, evNet = null, chaseOnly = (otherUsd === null);
    if (packs > 0 && oddsIn) {
      var pPack = Math.min(1, 1 / oddsIn);
      probMiss = Math.pow(1 - pPack, packs);
      probHit = 1 - probMiss;
      if (chaseUsd !== null) {
        var grossEv = packs * (pPack * chaseUsd + (1 - pPack) * (otherUsd || 0));
        evNet = C.sellingNetUsd(grossEv, state.feePlat, state.customFee, CUR_META);
      }
    }
    var vText = "KEEP SEALED", vCls = "verdict", head = "Keeping it sealed beats expected rip value";
    if (evNet !== null) {
      if (evNet > sealedNet) { vText = "RARE +EV RIP"; vCls = "verdict is-green"; head = "Expected rip value beats selling sealed"; }
      else if (state.forFun) { vText = "RIP FOR FUN: EXPECT A LOSS"; vCls = "verdict is-gold"; head = "Expected value is below sealed, so treat the difference as entertainment cost"; }
    } else { head = "Enter chase value and pack odds to calculate rip EV"; }

    if (sealedMissing) { vText = "Enter the sealed price"; vCls = "verdict is-gold"; head = "Enter the sealed price to compare."; }
    el("sr-verdict").className = vCls; el("sr-verdict").textContent = vText;
    el("sr-headline").textContent = head;
    if (evNet !== null) {
      el("sr-summary").innerHTML = "Selling sealed nets about <b>" + C.fmtMoney(sealedNet, state.cur, CUR_META) + "</b>. " + (chaseOnly ? "The minimum estimate from the chase card alone is about <b>" : "The expected opening value is about <b>") + C.fmtMoney(evNet, state.cur, CUR_META) + "</b>.";
    } else {
      el("sr-summary").innerHTML = sealedMissing ? "Enter the sealed price to compare." : "Selling sealed nets about <b>" + C.fmtMoney(sealedNet, state.cur, CUR_META) + "</b> after selling fees. Fill in pack count, top chase value and pull odds above to compare opening it.";
    }

    el("sr-summary").classList.toggle("is-hidden", sealedMissing);
    if (sealedMissing) el("sr-summary").textContent = "";

    var chaseLabel = state.chaseName || "the top chase";
    if (sealedMissing) {
      el("sr-breakeven").textContent = "";
    } else if (chaseUsd && chaseUsd > 0) {
      var ratio = sealedNet / chaseUsd;
      el("sr-breakeven").textContent = ratio <= 1
        ? "To match selling it sealed at " + C.fmtMoney(sealedNet, state.cur, CUR_META) + " net, your pulls need to clear that amount. One " + chaseLabel + " (" + C.fmtMoney(chaseUsd, state.cur, CUR_META) + ") covers it on its own."
        : "To match selling it sealed at " + C.fmtMoney(sealedNet, state.cur, CUR_META) + " net, your pulls need to be worth about " + C.fmtMoney(sealedNet, state.cur, CUR_META) + " net. One " + chaseLabel + " is worth " + C.fmtMoney(chaseUsd, state.cur, CUR_META) + ", so it would take about " + ratio.toFixed(1) + " top chases to break even.";
    } else {
      el("sr-breakeven").textContent = "To match selling it sealed, your pulls need to net at least " + C.fmtMoney(sealedNet, state.cur, CUR_META) + " after fees.";
    }

    el("sk-sealed").textContent = sealedMissing ? "—" : C.fmtMoney(sealedNet, state.cur, CUR_META);
    el("sk-ev-lbl").textContent = chaseOnly ? "Chase-only EV (floor)" : "Expected rip value (EV)";
    el("sk-ev").textContent = evNet !== null ? C.fmtMoney(evNet, state.cur, CUR_META) : "Enter odds + chase";
    el("sk-ev").className = (evNet !== null && evNet > sealedNet) ? "cy" : (evNet !== null ? "rd" : "");
    if (probHit !== null) {
      var oneIn = probHit > 0 ? Math.max(1, Math.round(1 / probHit)) : 0;
      el("sk-hit").textContent = (probHit * 100).toFixed(probHit < 0.1 ? 1 : 0) + "% (1 in " + oneIn.toLocaleString() + ")";
      el("sk-miss").textContent = (probMiss * 100).toFixed(1) + "%";
    } else { el("sk-hit").textContent = "Enter packs + odds"; el("sk-miss").textContent = "Enter packs + odds"; }

    if (state.costUsd !== null && state.costUsd > 0) {
      var gain = sealedNet - state.costUsd, gPct = (gain / state.costUsd) * 100;
      el("sk-gain-wrap").classList.remove("is-hidden");
      el("sk-gain").textContent = (gain >= 0 ? "+" : "") + C.fmtMoney(gain, state.cur, CUR_META) + " (" + (gPct >= 0 ? "+" : "") + Math.round(gPct) + "%)";
      el("sk-gain").className = gain >= 0 ? "cy" : "rd";
    } else { el("sk-gain-wrap").classList.add("is-hidden"); }

    if (state.cagrPct !== null && Number.isFinite(state.cagrPct)) {
      var projGross = (state.sealedUsd || 0) * Math.pow(1 + state.cagrPct / 100, state.holdYears);
      var projNet = C.sellingNetUsd(projGross, state.feePlat, state.customFee, CUR_META);
      el("sk-hold-wrap").classList.remove("is-hidden");
      el("sk-hold-lbl").textContent = "Projected sealed net in " + state.holdYears + " yr at " + (state.cagrPct >= 0 ? "+" : "") + state.cagrPct + "%/yr (assumption, not a forecast)";
      el("sk-hold").textContent = C.fmtMoney(projNet, state.cur, CUR_META);
    } else { el("sk-hold-wrap").classList.add("is-hidden"); }

    el("sc-sealed").textContent = sealedMissing ? "—" : C.fmtMoney(sealedNet, state.cur, CUR_META);
    el("sc-ev-lbl").textContent = chaseOnly ? "Open packs (chase-only estimate is a minimum)" : "Open packs (expected value)";
    el("sc-ev").textContent = evNet !== null ? C.fmtMoney(evNet, state.cur, CUR_META) : "N/A";
    var maxB = Math.max(1, sealedNet, evNet || 0);
    el("sc-sealed-bar").style.width = Math.max(4, (sealedNet / maxB) * 100).toFixed(1) + "%";
    el("sc-sealed-bar").className = (evNet === null || sealedNet >= evNet) ? "hi" : "";
    el("sc-ev-bar").style.width = evNet !== null ? Math.max(4, (Math.max(0, evNet) / maxB) * 100).toFixed(1) + "%" : "0%";
    el("sc-ev-bar").className = (evNet !== null && evNet > sealedNet) ? "hi" : "";

    el("sr-note").textContent = chaseOnly
      ? "Chase-only EV ignores bulk and smaller hits, so treat it as a floor. Enter an average value per pack for other cards to model the full box."
      : "Chance of no top chase is exact from the odds entered. A full probability of losing money requires a complete per-pack value distribution, which is not published.";

    var stickyVerdict = {
      ja: { "Enter the sealed price": "未開封価格を入力" },
      es: { "Enter the sealed price": "Introduce el precio sellado" },
      fr: { "Enter the sealed price": "Saisissez le prix scellé" }
    };
    el("ssb-verdict").textContent = (stickyVerdict[LANG] && stickyVerdict[LANG][vText]) || vText;
    el("ssb-net").textContent = sealedMissing ? "" : (C.fmtMoney(sealedNet, state.cur, CUR_META) + " sealed" + (evNet !== null ? " vs " + C.fmtMoney(evNet, state.cur, CUR_META) + " EV" : ""));

    var histSec = el("s-hist");
    var histPts = getSealedHistory(p);
    if (histPts && histPts.length >= 2) {
      var ok = C.drawHistoryChart(el("s-chart"), [{ pts: histPts, color: "#29b6e8" }], state.cur, CUR_META);
      if (ok) {
        histSec.classList.remove("is-hidden");
        el("s-hist-sub").textContent = "Cardmarket monthly snapshots, shown in " + CUR_META[state.cur].sym;
        var msrpTxt = (p.msrp && p.msrp.amount) ? "Launch MSRP: " + C.fmtMoney(p.msrp.amount, state.cur, CUR_META) + ". " : "";
        el("s-hist-ctx").textContent = msrpTxt + (p.context || "");
      } else histSec.classList.add("is-hidden");
    } else histSec.classList.add("is-hidden");

    var qName = p ? (p.ebay_query || p.name) : "sealed booster box trading cards";
    el("slnk-ebay").href = C.ebaySearchUrl(qName, true, LANG);
    el("slnk-ebay-txt").textContent = "Check recent eBay sales";
    var caseQ = (p && /etb|trainer/i.test((p.format || "") + " " + p.name)) ? "UV acrylic Elite Trainer Box ETB display case" : "UV acrylic booster box display case";
    el("slnk-amz").href = C.amazonSearchUrl(caseQ, LANG);
    el("slnk-amz-txt").textContent = LANG === "ja" ? "Amazon.co.jp: \u30a2\u30af\u30ea\u30eb\u30dc\u30c3\u30af\u30b9\u4fdd\u8b77\u30b1\u30fc\u30b9" : "Amazon: UV acrylic display cases";
  }

  function bindEvents() {
    el("s-search").addEventListener("input", C.debounce(function (e) {
      state.q = e.target.value;
      state.limit = PAGE_SIZE;
      if (state.q.trim() && state.cat !== "all" && state.cat !== "custom") {
        state.cat = "all";
        state.era = "all";
        state.fmt = "all";
        renderTabs(); renderEras(); renderFormats();
      }
      renderPresets();
    }, 50));
    el("s-cur").querySelectorAll("button").forEach(function (b) {
      b.addEventListener("click", function () {
        el("s-cur").querySelectorAll("button").forEach(function (x) { x.classList.remove("is-on"); });
        b.classList.add("is-on"); state.cur = b.dataset.cur;
        syncInputsFromState(); renderLoadedCard(state.cat === "custom" ? null : currentPreset()); renderPresets(); recalc();
      });
    });
    el("s-fee-plat").addEventListener("change", function (e) { state.feePlat = e.target.value; el("s-custom-fee-wrap").classList.toggle("is-hidden", state.feePlat !== "custom"); recalc(); });
    el("s-custom-fee").addEventListener("input", function (e) { state.customFee = Number(e.target.value) || 0; recalc(); });
    el("in-sealed").addEventListener("input", function (e) { state.sealedUsd = C.fromDisplayNum(e.target.value, state.cur, CUR_META); recalc(); });
    el("in-cost").addEventListener("input", function (e) { state.costUsd = C.fromDisplayNum(e.target.value, state.cur, CUR_META); recalc(); });
    el("in-packs").addEventListener("input", function (e) { state.packs = e.target.value === "" ? null : Number(e.target.value); recalc(); });
    el("in-chase-val").addEventListener("input", function (e) { state.chaseUsd = C.fromDisplayNum(e.target.value, state.cur, CUR_META); recalc(); });
    el("in-odds").addEventListener("input", function (e) { state.oddsIn = e.target.value === "" ? null : Number(e.target.value); recalc(); });
    el("in-other").addEventListener("input", function (e) { state.otherUsd = C.fromDisplayNum(e.target.value, state.cur, CUR_META); recalc(); });
    el("in-fun").addEventListener("change", function (e) { state.forFun = e.target.checked; recalc(); });
    el("sl-hold").addEventListener("input", function (e) {
      state.holdYears = Number(e.target.value) || 3;
      el("v-hold").textContent = state.holdYears + " yr";
      el("s-hold-yr-lbl").textContent = state.holdYears + (state.holdYears === 1 ? " year" : " years");
      recalc();
    });
    el("in-cagr").addEventListener("input", function (e) { state.cagrPct = e.target.value === "" ? null : Number(e.target.value); recalc(); });
    el("btn-past-trend").addEventListener("click", function () {
      var past = computePastCagr(currentPreset());
      if (!past) return;
      state.cagrPct = past.pct; el("in-cagr").value = String(past.pct);
      el("s-trend-note").textContent = "Filled from monthly Cardmarket snapshots (" + past.from + " to " + past.to + ", " + past.yrs + " yr): " + (past.pct >= 0 ? "+" : "") + past.pct + "%/yr. Past trend only, not a forecast.";
      recalc();
    });
    el("s-share").addEventListener("click", function () {
      var params = new URLSearchParams({ preset: state.cat === "custom" ? "custom" : state.presetId, cur: state.cur, fee: state.feePlat, hold: String(state.holdYears) });
      var url = location.origin + location.pathname + "?" + params.toString();
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(url).then(function () {
          el("s-share").textContent = "Link copied to clipboard";
          setTimeout(function () { el("s-share").textContent = "Share this result"; }, 2200);
        }).catch(function () { history.replaceState(null, "", "?" + params.toString()); });
      } else { history.replaceState(null, "", "?" + params.toString()); el("s-share").textContent = "URL updated in address bar"; }
    });
    el("s-sticky").addEventListener("click", function () { el("s-result").scrollIntoView({ behavior: "smooth", block: "start" }); });
  }

  C.loadCalcData(BASE, "open-or-sealed.json").then(function (data) {
    DATA = data;
    CUR_META = C.makeCurMeta(DATA.meta && DATA.meta.fx_from_usd);
    bindEvents();
    var qp = new URLSearchParams(location.search);
    if (qp.get("cur") && CUR_META[qp.get("cur")]) state.cur = qp.get("cur");
    if (qp.get("fee")) { state.feePlat = qp.get("fee"); el("s-fee-plat").value = state.feePlat; }
    if (qp.get("hold")) { var h = Math.max(1, Math.min(5, Number(qp.get("hold")) || 3)); state.holdYears = h; el("sl-hold").value = String(h); el("v-hold").textContent = h + " yr"; }
    el("s-cur").querySelectorAll("button").forEach(function (b) { b.classList.toggle("is-on", b.dataset.cur === state.cur); });
    var req = qp.get("preset");
    var found = req ? DATA.presets.find(function (p) { return p.id === req; }) : null;
    if (found) { state.cat = found.category; renderTabs(); renderEras(); renderFormats(); loadPreset(found.id); }
    else {
      renderTabs(); renderEras(); renderFormats();
      var def = DATA.presets.find(function (p) { return p.id === "pkm-evolving-skies-booster-box"; }) || DATA.presets[0];
      loadPreset(def.id);
    }
  }).catch(function (err) {
    el("s-presets").innerHTML = "<div class=\"preset-empty\">Could not load preset library (" + C.escapeHtml(err.message) + "). You can still use Custom mode below.</div>";
  });
})();
