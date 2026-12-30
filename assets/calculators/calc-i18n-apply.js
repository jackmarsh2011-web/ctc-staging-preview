(function () {
  var root = document.querySelector(".calc-wrap");
  if (!root) return;
  var lang = root.dataset.lang || "en";
  var dict = (window.CTC_CALC_I18N && window.CTC_CALC_I18N[lang]) || null;
  if (!dict) return;
  var idx = { ja: 0, es: 1, fr: 2 }[lang];
  function has(k) { return Object.prototype.hasOwnProperty.call(dict, k); }
  function pick(a) { return a[idx]; }

  var months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  var monthNames = {
    es: ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sept", "oct", "nov", "dic"],
    fr: ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."]
  };
  function dates(s) {
    return s.replace(/\b(\d{1,2}) (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) (\d{4})\b/g, function (_, d, m, y) {
      var i = months.indexOf(m);
      if (lang === "ja") return y + "年" + (i + 1) + "月" + Number(d) + "日";
      return Number(d) + " " + monthNames[lang][i] + " " + y;
    });
  }

  var rules = [];
  function rule(pattern, ja, es, fr) {
    var p = pattern.split("@M").join("(-?[£$€¥][\\d.,]+)");
    rules.push({ re: new RegExp("^" + p + "$"), out: [ja, es, fr] });
  }

  rule("(\\d+) of (\\d+) cards", "$2枚中$1枚", "$1 de $2 cartas", "$1 sur $2 cartes");
  rule("(\\d+) of (\\d+) products", "$2商品中$1商品", "$1 de $2 productos", "$1 sur $2 produits");
  rule("1 packs?", "1パック", "1 sobre", "1 booster");
  rule("(\\d+) packs", "$1パック", "$1 sobres", "$1 boosters");
  rule("Show (\\d+) more", "さらに$1件表示", "Mostrar $1 más", "Afficher $1 de plus");
  rule("\\((\\d+) left\\)", "（残り$1件）", "($1 restantes)", "($1 restants)");
  rule('No cards match (".*")\\. Try another search or switch to Custom\\.',
    "$1に一致するカードはありません。別の言葉で検索するか、「自分で入力」に切り替えてください。",
    "Ninguna carta coincide con $1. Prueba otra búsqueda o cambia a Personalizado.",
    "Aucune carte ne correspond à $1. Essayez une autre recherche ou passez en mode Personnalisé.");
  rule('No sealed products match (".*")\\. Try another search or switch to Custom\\.',
    "$1に一致する未開封商品はありません。別の言葉で検索するか、「自分で入力」に切り替えてください。",
    "Ningún producto sellado coincide con $1. Prueba otra búsqueda o cambia a Personalizado.",
    "Aucun produit scellé ne correspond à $1. Essayez une autre recherche ou passez en mode Personnalisé.");
  rule("Could not load preset library \\((.*)\\)\\. You can still use Custom mode below\\.",
    "候補リストを読み込めませんでした（$1）。下のカスタム入力は使えます。",
    "No se pudo cargar la lista de opciones ($1). Aún puedes usar el modo Personalizado.",
    "Impossible de charger les présélections ($1). Vous pouvez toujours utiliser le mode Personnalisé ci-dessous.");

  rule("(PSA|CGC|BGS) (.+), (\\$[\\d.,]+) \\(up to (\\$[\\d,]+)\\)( - Sold out)?",
    "$1 $2、$3（上限$4）$5", "$1 $2, $3 (hasta $4)$5", "$1 $2, $3 (jusqu’à $4)$5");
  rule("(PSA|CGC|BGS) (.+), (\\$[\\d.,]+)( - Sold out)?",
    "$1 $2、$3$4", "$1 $2, $3$4", "$1 $2, $3$4");

  rule("Weighted across your grade chances, grading nets about (\\{0\\}) after fees, compared with (\\{1\\}) sold raw\\.",
    "各グレードの確率で加重すると、鑑定後の手取りは手数料を引いて約$1、未鑑定で売ると約$2です。",
    "Según tus probabilidades por grado, gradear deja unos $1 netos tras comisiones, frente a $2 si la vendes sin gradear.",
    "Selon vos probabilités par note, la gradation rapporte environ $1 net après frais, contre $2 en vendant la carte brute.");
  rule("At Grade (\\d+), grading nets about (\\{0\\}) after fees, compared with (\\{1\\}) sold raw\\.",
    "グレード$1の場合、鑑定後の手取りは手数料を引いて約$2、未鑑定で売ると約$3です。",
    "Con un grado $1, gradear deja unos $2 netos tras comisiones, frente a $3 si la vendes sin gradear.",
    "Avec une note de $1, la gradation rapporte environ $2 net après frais, contre $3 en vendant la carte brute.");
  rule("Net at Grade (\\d+)", "グレード$1の手取り", "Neto con grado $1", "Net avec une note de $1");
  rule("Grade (\\d+) net", "グレード$1の手取り", "Neto con grado $1", "Net avec une note de $1");
  rule("(PSA|CGC|BGS) 10 only", "$1 10のみ", "Solo $1 10", "$1 10 uniquement");
  rule("@M graded vs @M raw", "鑑定済み：$1 ／ 未鑑定：$2", "$1 gradeada frente a $2 sin gradear", "$1 gradée contre $2 brute");
  rule("A graded guide is below the raw price: (.+)\\.",
    "鑑定済みのガイド価格が未鑑定価格を下回っています：$1。",
    "Un precio guía gradeado es inferior al precio sin gradear: $1.",
    "Un prix guide gradé est inférieur au prix brut : $1.");

  rule("(PSA|CGC|BGS) tier upcharge:", "$1の上位サービス料金：", "Cambio a un nivel superior de $1:", "Passage à un niveau supérieur chez $1 :");
  rule("(.+), covers up to (\\$[\\d,]+)", "$1（上限$2）", "$1 (hasta $2)", "$1 (jusqu’à $2)");
  rule("(?:\\{0\\}) (PSA|CGC|BGS) (.+?) covers cards up to (\\$[\\d,]+)\\. Your expected graded value is about (\\{1\\})\\. (PSA|CGC|BGS) would move it to (\\{2\\})\\. The maths above already uses the (.+) fee\\.",
    "{0} $1 $2は上限$3までのカードが対象です。予想される鑑定後の価値は約$4です。$5では$6に変更されます。上の計算にはすでに$7の料金を使用しています。",
    "{0} $1 $2 cubre cartas de hasta $3. El valor gradeado esperado es de unos $4. $5 la pasaría a $6. El cálculo anterior ya utiliza la tarifa de $7.",
    "{0} $1 $2 couvre les cartes jusqu’à $3. La valeur gradée attendue est d’environ $4. $5 la passerait en $6. Le calcul ci-dessus utilise déjà les frais $7.");
  rule("(?:\\{0\\}) (PSA|CGC|BGS) (.+?) covers cards up to (\\$[\\d,]+)\\. Your expected graded value is about (\\{1\\})\\. This value exceeds (PSA|CGC|BGS)'s standard tier cap \\((\\$[\\d,]+)\\), so contact (PSA|CGC|BGS) for Walkthrough pricing\\. The maths above uses (\\{2\\}) as a floor\\.",
    "{0} $1 $2は上限$3までのカードが対象です。予想される鑑定後の価値は約$4です。この価値は$5の通常サービスの上限（$6）を超えるため、Walkthroughの料金を$7にお問い合わせください。上の計算では$8を最低料金として使用しています。",
    "{0} $1 $2 cubre cartas de hasta $3. El valor gradeado esperado es de unos $4. Este valor supera el límite habitual de $5 ($6), así que contacta con $7 para conocer la tarifa Walkthrough. El cálculo anterior utiliza $8 como mínimo.",
    "{0} $1 $2 couvre les cartes jusqu’à $3. La valeur gradée attendue est d’environ $4. Cette valeur dépasse le plafond habituel de $5 ($6) ; contactez $7 pour connaître le tarif Walkthrough. Le calcul ci-dessus utilise $8 comme minimum.");
  rule("Estimated turnaround for (PSA|CGC|BGS) ?([^:]*): (.+) \\(grader estimate, not guaranteed\\)\\. Prices can move while the card is away\\.",
    "$1 $2の所要期間の目安：$3（鑑定会社による目安で、保証ではありません）。鑑定中に価格が変動することがあります。",
    "Plazo estimado de $1 $2: $3 (estimación de la empresa de gradeo, no garantizada). Los precios pueden cambiar mientras la carta está fuera.",
    "Délai estimé pour $1 $2 : $3 (estimation de la société de gradation, non garantie). Les prix peuvent évoluer pendant la gradation.");

  rule("Selling sealed nets about (\\{0\\})\\. The minimum estimate from the chase card alone is about (\\{1\\})\\.",
    "未開封で売ると手取りは約$1です。チェイスカードのみで計算した最低見積額は約$2です。",
    "Venderlo sellado deja unos $1 netos. La estimación mínima solo con la carta chase es de unos $2.",
    "La vente scellée rapporte environ $1 net. L’estimation minimale avec la seule carte chase est d’environ $2.");
  rule("Selling sealed nets about (\\{0\\})\\. The expected opening value is about (\\{1\\})\\.",
    "未開封で売ると手取りは約$1です。開封した場合の期待値は約$2です。",
    "Venderlo sellado deja unos $1 netos. El valor esperado de abrirlo es de unos $2.",
    "La vente scellée rapporte environ $1 net. La valeur attendue de l’ouverture est d’environ $2.");
  rule("Selling sealed nets about (\\{0\\}) after selling fees\\. Fill in pack count, top chase value and pull odds above to compare opening it\\.",
    "未開封で売ると、販売手数料を引いた手取りは約$1です。開封した場合と比較するには、上にパック数、トップチェイスの価値、封入率を入力してください。",
    "Venderlo sellado deja unos $1 tras las comisiones de venta. Introduce arriba el número de sobres, el valor de la carta chase principal y las probabilidades para compararlo con abrirlo.",
    "La vente scellée rapporte environ $1 après déduction des frais de vente. Indiquez ci-dessus le nombre de boosters, la valeur de la carte chase principale et les chances de tirage pour comparer avec l’ouverture.");
  rule("To match selling it sealed at @M net, your pulls need to clear that amount\\. One (.+) \\(@M\\) covers it on its own\\.",
    "未開封での売却額（手取り$1）に見合うには、引いたカードがその金額に達する必要があります。$2（$3）1枚でその金額に届きます。",
    "Para igualar la venta sellada de $1 netos, tus cartas deben alcanzar ese importe. Una sola carta $2 ($3) basta para cubrirlo.",
    "Pour égaler la vente scellée à $1 net, vos tirages doivent atteindre ce montant. Une seule carte $2 ($3) suffit.");
  rule("To match selling it sealed at @M net, your pulls need to be worth about @M net\\. One (.+) is worth @M, so it would take about ([\\d.]+) top chases to break even\\.",
    "未開封での売却額（手取り$1）に見合うには、引いたカードの手取りが約$2必要です。$3は1枚$4なので、元を取るにはトップチェイスが約$5枚必要です。",
    "Para igualar la venta sellada de $1 netos, tus cartas deben valer unos $2 netos. Una carta $3 vale $4, por lo que necesitarías unas $5 cartas chase principales para no perder dinero.",
    "Pour égaler la vente scellée à $1 net, vos tirages doivent rapporter environ $2 net. Une carte $3 vaut $4 ; il faudrait donc environ $5 cartes chase principales pour atteindre l’équilibre.");
  rule("To match selling it sealed, your pulls need to net at least @M after fees\\.",
    "未開封での売却に見合うには、引いたカードで手数料を引いて少なくとも$1を得る必要があります。",
    "Para igualar la venta sellada, tus cartas deben dejarte al menos $1 tras comisiones.",
    "Pour égaler la vente scellée, vos tirages doivent rapporter au moins $1 après frais.");
  rule("([\\d.]+)% \\(1 in ([\\d,.]+)\\)", "$1%（$2回に1回）", "$1% (1 de cada $2)", "$1 % (1 sur $2)");
  rule("1 yr", "1年", "1 año", "1 an");
  rule("1 year", "1年間", "1 año", "1 an");
  rule("(\\d+) yr", "$1年", "$1 años", "$1 ans");
  rule("(\\d+) years", "$1年間", "$1 años", "$1 ans");
  rule("Projected sealed net in 1 yr at ([+-]?[\\d.]+)%/yr \\(assumption, not a forecast\\)",
    "1年後の未開封での見込み手取り（年$1%、仮定であり予測ではありません）",
    "Neto sellado proyectado en 1 año con $1% anual (supuesto, no es una previsión)",
    "Net scellé projeté dans 1 an à $1 % par an (hypothèse, pas une prévision)");
  rule("Projected sealed net in (\\d+) yr at ([+-]?[\\d.]+)%/yr \\(assumption, not a forecast\\)",
    "$1年後の未開封での見込み手取り（年$2%、仮定であり予測ではありません）",
    "Neto sellado proyectado en $1 años con $2% anual (supuesto, no es una previsión)",
    "Net scellé projeté dans $1 ans à $2 % par an (hypothèse, pas une prévision)");
  rule("Use past trend \\(([+-]?[\\d.]+)%/yr\\)", "過去の傾向を使う（年$1%）", "Usar la tendencia pasada ($1% anual)", "Utiliser la tendance passée ($1 % par an)");
  rule("Filled from monthly Cardmarket snapshots \\((.+) to (.+), ([\\d.]+) yr\\): ([+-]?[\\d.]+)%/yr\\. Past trend only, not a forecast\\.",
    "Cardmarketの月次データ（$1〜$2、$3年）から入力：年$4%。過去の傾向であり、予測ではありません。",
    "Rellenado con datos mensuales de Cardmarket ($1 a $2, $3 años): $4% anual. Solo tendencia pasada, no es una previsión.",
    "Rempli à partir des données mensuelles Cardmarket ($1 à $2, $3 ans) : $4 % par an. Tendance passée uniquement, pas une prévision.");
  rule("@M sealed vs @M EV", "未開封：$1 ／ 期待値：$2", "$1 sellado frente a VE de $2", "$1 scellé contre EV de $2");
  rule("@M sealed", "未開封：$1", "$1 sellado", "$1 scellé");
  rule("MSRP @M", "希望小売価格 $1", "PVPR $1", "Prix conseillé $1");
  rule("Launch MSRP: @M\\. ?(.*)", "発売時の希望小売価格：$1。$2", "PVPR de lanzamiento: $1. $2", "Prix conseillé au lancement : $1. $2");

  var groups = ["cards", "products", "left", "sold out", "Chance"];
  var keys = Object.keys(dict).filter(function (k) {
    return k.trim().length >= 4 && groups.indexOf(k) === -1;
  }).sort(function (a, b) { return b.length - a.length; });
  function escapeRe(s) { return s.replace(/[.*+?^$()|[\]\\]/g, "\\$&").replace(/[{}]/g, "\\$&"); }
  var combined = new RegExp(keys.map(function (k) {
    var before = /^[A-Za-z0-9]/.test(k) ? "(?<![A-Za-z0-9])" : "";
    var after = /[A-Za-z0-9]$/.test(k) ? "(?![A-Za-z0-9])" : "";
    return before + escapeRe(k) + after;
  }).join("|"), "g");

  var trimmed = Object.create(null);
  Object.keys(dict).forEach(function (k) {
    if (k !== k.trim()) trimmed[k.trim()] = dict[k].trim();
  });

  function translateCore(s) {
    var result = translateCoreInner(s);
    if (lang === "ja") result = result.replace(/(\d年\d+月\d+日|封入率の出典：調査|封入率の出典：公式)\. /g, "$1。");
    return result;
  }
  function translateCoreInner(s) {
    if (has(s)) return dates(dict[s]);
    if (Object.prototype.hasOwnProperty.call(trimmed, s)) return dates(trimmed[s]);
    var sport = /^(.*) · (F1|Football\/Soccer|MLB|NBA|NFL|NHL)$/.exec(s);
    if (sport) return translateCore(sport[1]) + " · " + (has(sport[2]) ? dict[sport[2]] : sport[2]);
    for (var i = 0; i < rules.length; i++) {
      var m = rules[i].re.exec(s);
      if (!m) continue;
      return rules[i].out[idx].replace(/\$(\d)/g, function (_, n) {
        var v = m[Number(n)] || "";
        if (v.indexOf(", ") !== -1 && /, raw$/.test(v)) {
          v = v.replace(/, raw$/, pick(["（未鑑定）", " (sin gradear)", " (brute)"]));
        }
        if (/^Bulk \(Collectors Club, 15\+ cards\)$/.test(v)) {
          v = pick(["Bulk（Collectors Club、15枚以上）", "Bulk (Collectors Club, 15+ cartas)", "Bulk (Collectors Club, 15 cartes ou plus)"]);
        }
        v = v.replace("Base without subgrades", pick(["Base（サブグレードなし）", "Base sin subgrados", "Base sans sous-notes"]))
             .replace("Base with subgrades", pick(["Base（サブグレードあり）", "Base con subgrados", "Base avec sous-notes"]));
        if (v === " - Sold out") return pick([" - 受付終了", " - Agotado", " - Complet"]);
        if (v === "Top chase card" || v === "the top chase") return pick(["トップチェイス", "la carta chase principal", "la carte chase principale"]);
        if (s.indexOf("Estimated turnaround") === 0 && n === "3") {
          v = v.replace(/business days/g, pick(["営業日", "días laborables", "jours ouvrés"]))
               .replace(/working days/g, pick(["営業日", "días laborables", "jours ouvrés"]))
               .replace(/varies by tier/g, pick(["サービス区分により異なる", "varía según el nivel", "variable selon le niveau"]));
        }
        return v;
      });
    }
    return dates(s.replace(combined, function (k) { return dict[k]; }));
  }

  function translateText(text) {
    if (!text || !text.trim()) return text;
    var lead = text.match(/^\s*/)[0];
    var tail = text.match(/\s*$/)[0];
    return lead + translateCore(text.trim()) + tail;
  }

  var textState = new WeakMap();
  var attrState = new WeakMap();
  var compositeState = new WeakMap();
  var compositeIds = ["r-summary", "r-upcharge-text", "sr-summary"];

  function markStable(node) {
    if (node.nodeType === 3) {
      textState.set(node, { original: node.nodeValue, translated: node.nodeValue, stable: true });
      return;
    }
    for (var i = 0; i < node.childNodes.length; i++) markStable(node.childNodes[i]);
  }

  function translateComposite(node) {
    var previous = compositeState.get(node);
    if (previous && previous.translated === node.innerHTML) return true;
    var parts = [], template = "";
    for (var i = 0; i < node.childNodes.length; i++) {
      var c = node.childNodes[i];
      if (c.nodeType === 3) template += c.nodeValue;
      else if (c.nodeType === 1 && c.tagName === "B") {
        template += "{" + parts.length + "}";
        parts.push(c);
      } else return false;
    }
    if (!parts.length) return false;
    var out = translateText(template);
    if (out === template) return false;
    var frag = document.createDocumentFragment();
    out.split(/(\{\d+\})/).forEach(function (bit) {
      var m = /^\{(\d+)\}$/.exec(bit);
      if (m && parts[Number(m[1])]) {
        var b = parts[Number(m[1])];
        b.textContent = translateText(b.textContent);
        frag.appendChild(b);
      } else if (bit) frag.appendChild(document.createTextNode(bit));
    });
    node.textContent = "";
    node.appendChild(frag);
    compositeState.set(node, { translated: node.innerHTML });
    markStable(node);
    return true;
  }

  function walk(node) {
    if (!node) return;
    if (node.nodeType === 1 && node.hasAttribute("data-ctc-localized")) return; /* jack-pack-i18n */
    if (node.nodeType === 3) {
      var cur = node.nodeValue;
      var rec = textState.get(node);
      if (rec && rec.translated === cur) return;
      var next = translateText(cur);
      textState.set(node, { original: cur, translated: next });
      if (next !== cur) node.nodeValue = next;
      return;
    }
    if (node.nodeType !== 1) return;
    if (node.tagName === "SCRIPT" || node.tagName === "STYLE") return;
    ["placeholder", "aria-label", "title"].forEach(function (attr) {
      if (!node.hasAttribute(attr)) return;
      var v = node.getAttribute(attr);
      var state = attrState.get(node);
      if (!state) { state = {}; attrState.set(node, state); }
      if (state[attr] === v) return;
      var nv = translateText(v);
      state[attr] = nv;
      if (nv !== v) node.setAttribute(attr, nv);
    });
    if (node.classList && node.classList.contains("pn")) return;
    if ((node.id === "g-name" || node.id === "s-name") &&
        !has(node.textContent.trim()) &&
        ["Custom card calculation", "Custom sealed product", "Loading card...", "Loading product..."].indexOf(node.textContent.trim()) === -1) return;
    if (compositeIds.indexOf(node.id) !== -1 && translateComposite(node)) return;
    for (var i = 0; i < node.childNodes.length; i++) walk(node.childNodes[i]);
  }

  var roots = [root];
  document.querySelectorAll("#g-sticky, #s-sticky").forEach(function (bar) {
    if (!root.contains(bar)) roots.push(bar);
  });
  var scheduled = false;
  function run() {
    scheduled = false;
    roots.forEach(walk);
  }
  var obs = new MutationObserver(function () {
    if (scheduled) return;
    scheduled = true;
    setTimeout(run, 0);
  });
  roots.forEach(function (r) {
    obs.observe(r, { childList: true, subtree: true, characterData: true });
  });
  run();
})();
