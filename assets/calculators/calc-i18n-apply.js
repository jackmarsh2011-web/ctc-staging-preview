(function () {
  var root = document.querySelector(".calc-wrap");
  if (!root) return;
  var lang = root.dataset.lang || "en";
  var dict = (window.CTC_CALC_I18N && window.CTC_CALC_I18N[lang]) || null;
  if (!dict) return;
  var keys = Object.keys(dict).sort(function (a, b) { return b.length - a.length; });
  function translateText(text) {
    if (!text) return text;
    var out = text;
    for (var i = 0; i < keys.length; i++) {
      var en = keys[i];
      if (en.length < 4) continue;
      if (out.indexOf(en) !== -1) out = out.split(en).join(dict[en]);
    }
    return out;
  }
  function walk(node) {
    if (!node) return;
    if (node.nodeType === 3) {
      var next = translateText(node.nodeValue);
      if (next !== node.nodeValue) node.nodeValue = next;
      return;
    }
    if (node.nodeType !== 1) return;
    if (node.tagName === "SCRIPT" || node.tagName === "STYLE") return;
    ["placeholder", "aria-label", "title"].forEach(function (attr) {
      if (node.hasAttribute && node.hasAttribute(attr)) {
        var v = node.getAttribute(attr);
        var nv = translateText(v);
        if (nv !== v) node.setAttribute(attr, nv);
      }
    });
    var kids = node.childNodes;
    for (var i = 0; i < kids.length; i++) walk(kids[i]);
  }
  var scheduled = false;
  function run() {
    scheduled = false;
    walk(root);
  }
  var obs = new MutationObserver(function () {
    if (scheduled) return;
    scheduled = true;
    setTimeout(run, 0);
  });
  obs.observe(root, { childList: true, subtree: true, characterData: true });
  run();
})();
