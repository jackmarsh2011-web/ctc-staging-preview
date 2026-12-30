/* Card Time Capsule: sourced product details and community pull odds. */
(function () {
  "use strict";
  var T = {
    en: {
      title:"Community estimates — English boxes",
      intro:"Bandai does not publish official pull rates. These are community estimates for English boxes, not guarantees. Averages per case are not guaranteed either.",
      cat:"Card type", estimate:"Community estimate",
      sr:"Super Rare (SR)", sec:"Secret Rare (SEC)", alt:"Alternate art (excluding Leaders)", leader:"Alternate-art Leader", sp:"Special card (SP)", manga:"Manga or super alternate art", gold:"Gold DON!!",
      details:"See all estimated pulls", sources:"Sources", definition:"Alternate art excludes alternate-art Leaders, SP cards, manga cards and gold DON!!.",
      calc:"The odds field uses the midpoint of the community range for {card}.",
      none:"No specific estimate is available for {card}. Enter your own odds to calculate opening value, or use an alternative card below if one is offered.",
      altbtn:"Calculate with {card}", reset:"Return to the original chase card",
      active:"Calculating with {card}.",
      format:"Format:", pack:"{packs} packs × {cards} cards per pack."
    },
    ja:{
      title:"コミュニティ推定値 — 英語版ボックス",
      intro:"バンダイは公式の封入率を公表していません。以下は英語版ボックスに関するコミュニティの推定値であり、保証ではありません。カートンあたりの平均値も保証されたものではありません。",
      cat:"カードの種類",estimate:"コミュニティ推定値",
      sr:"スーパーレア（SR）",sec:"シークレットレア（SEC）",alt:"パラレル（リーダーを除く）",leader:"パラレルリーダー",sp:"スペシャルカード（SP）",manga:"漫画柄・スーパーパラレル",gold:"ゴールドDON!!",
      details:"封入推定値をすべて見る",sources:"出典",definition:"パラレルには、パラレルリーダー、SP、漫画柄カード、ゴールドDON!!を含みません。",
      calc:"封入率の入力欄には、{card}のコミュニティ推定範囲の中央値を使用しています。",
      none:"{card}に固有の推定値はありません。開封時の価値を計算するには封入率を入力してください。別のカードが選べる場合は、下のボタンも使えます。",
      altbtn:"{card}で計算する",reset:"元のチェイスカードに戻す",
      active:"{card}で計算しています。",
      format:"内容：",pack:"{packs}パック × 1パック{cards}枚。"
    },
    es:{
      title:"Estimaciones de la comunidad — cajas en inglés",
      intro:"Bandai no publica probabilidades oficiales. Estas son estimaciones de la comunidad para cajas en inglés, sin garantía. Los promedios por case tampoco están garantizados.",
      cat:"Tipo de carta",estimate:"Estimación de la comunidad",
      sr:"Super Rare (SR)",sec:"Secret Rare (SEC)",alt:"Arte alternativo (sin líderes)",leader:"Líder de arte alternativo",sp:"Carta especial (SP)",manga:"Manga o arte superalternativo",gold:"DON!! dorado",
      details:"Ver todas las estimaciones",sources:"Fuentes",definition:"El arte alternativo excluye los líderes de arte alternativo, las cartas SP, las cartas de manga y los DON!! dorados.",
      calc:"El campo de probabilidades usa el punto medio del intervalo estimado por la comunidad para {card}.",
      none:"No hay una estimación específica para {card}. Introduce tus propias probabilidades para calcular el valor de abrirla o, si aparece abajo, usa otra carta.",
      altbtn:"Calcular con {card}",reset:"Volver a la carta chase original",
      active:"Calculando con {card}.",
      format:"Formato:",pack:"{packs} sobres × {cards} cartas por sobre."
    },
    fr:{
      title:"Estimations de la communauté — boîtes anglaises",
      intro:"Bandai ne publie pas de taux de tirage officiels. Il s’agit d’estimations de la communauté pour les boîtes anglaises, sans garantie. Les moyennes par carton ne sont pas garanties non plus.",
      cat:"Type de carte",estimate:"Estimation de la communauté",
      sr:"Super Rare (SR)",sec:"Secret Rare (SEC)",alt:"Illustrations alternatives (hors leaders)",leader:"Leader en illustration alternative",sp:"Carte spéciale (SP)",manga:"Manga ou illustration super alternative",gold:"DON!! doré",
      details:"Voir toutes les estimations",sources:"Sources",definition:"Les illustrations alternatives excluent les leaders alternatifs, les cartes SP, les cartes manga et les DON!! dorés.",
      calc:"Le champ des probabilités utilise le milieu de la fourchette estimée par la communauté pour {card}.",
      none:"Aucune estimation précise n’est disponible pour {card}. Saisissez vos propres probabilités pour calculer la valeur à l’ouverture ou utilisez une autre carte si le choix est proposé ci-dessous.",
      altbtn:"Calculer avec {card}",reset:"Revenir à la carte recherchée initiale",
      active:"Calcul avec {card}.",
      format:"Format :",pack:"{packs} boosters × {cards} cartes par booster."
    }
  };
  function lang() {
    var r=document.querySelector(".calc-wrap");
    var l=(r && r.dataset.lang) || (document.documentElement.lang || "en").slice(0,2);
    return T[l] ? l : "en";
  }
  function el(tag,text,cls) {
    var e=document.createElement(tag);
    if(text!=null)e.textContent=text;
    if(cls)e.className=cls;
    return e;
  }
  function fmt(s,p){return s.replace(/\{(\w+)\}/g,function(_,k){return p[k]!=null?p[k]:"";});}
  function clean(s){return String(s||"").replace(/, raw$/,"");}
  function addSources(parent,list,t){
    if(!list||!list.length)return;
    var p=el("p",null,"ctc-detail-sources");
    p.appendChild(el("span",t.sources+": "));
    list.forEach(function(s,i){
      if(i)p.appendChild(document.createTextNode(" · "));
      var a=el("a",s.name);a.href=s.url;a.target="_blank";a.rel="noopener noreferrer";p.appendChild(a);
    });
    parent.appendChild(p);
  }
  function css(){
    if(document.getElementById("ctc-detail-style"))return;
    var s=document.createElement("style");s.id="ctc-detail-style";
    s.textContent=".ctc-details{color:var(--ink,#eef2f8);margin:12px 0;padding:14px;border:1px solid rgba(128,128,128,.35);border-radius:12px;font-size:.86rem;line-height:1.5;min-width:0;overflow-wrap:anywhere}.ctc-details h3{color:inherit;font-size:1rem;margin:0 0 8px}.ctc-details p{margin:0 0 8px}.ctc-details summary{cursor:pointer;font-weight:600;margin:8px 0}.ctc-details table{width:100%;border-collapse:collapse;margin:8px 0}.ctc-details th,.ctc-details td{text-align:start;vertical-align:top;padding:6px 5px;border-bottom:1px solid rgba(128,128,128,.25)}.ctc-details a{color:#8ed8ff;text-decoration:underline;text-underline-offset:2px}.ctc-details button{margin:4px 8px 8px 0;padding:8px 12px;border:1px solid currentColor;border-radius:8px;background:transparent;color:inherit;font:inherit;cursor:pointer}.ctc-details+.ctc-details{margin-top:8px}";
    document.head.appendChild(s);
  }
  function render(kind,p,opts){
    opts=opts||{};
    var l=lang(),t=T[l],prefix=kind==="grade"?"g":"s";
    var id=prefix+"-ctc-details",old=document.getElementById(id);
    if(old)old.remove();
    var box=document.getElementById(prefix+"-loaded");
    if(!p||!box)return;
    var note=p.product_note,co=p.community_odds;
    if(!note&&!co)return;
    css();
    if(note&&note.name){
      var name=document.getElementById(prefix+"-name");
      if(name)name.textContent=note.name[l];
    }
    var wrap=el("div");wrap.id=id;wrap.setAttribute("data-ctc-localized","");wrap.setAttribute("translate","no");
    if(note){
      var n=el("section",null,"ctc-details");
      n.appendChild(el("h3",note.title[l]));
      n.appendChild(el("p",note.text[l]));
      addSources(n,note.sources,t);wrap.appendChild(n);
    }
    if(co){
      var c=el("section",null,"ctc-details");c.id="s-community-odds";
      c.appendChild(el("h3",t.title));
      c.appendChild(el("p",t.intro));
      c.appendChild(el("p",t.format+" "+fmt(t.pack,{packs:co.packs,cards:co.cards})));
      if(co.official)c.appendChild(el("p",co.official[l]));
      var current=opts.alternate && p.alternate_chase ? p.alternate_chase : p.top_chase;
      var odds=opts.alternate && p.alternate_chase ? p.alternate_chase.pull_odds : p.pull_odds;
      var card=clean(current&&current.name);
      if(odds&&odds.odds_basis==="community"){
        var m=co.rows.manga;
        c.appendChild(el("p",card+": "+value(m,l)+". "+fmt(t.calc,{card:card}),"ctc-calc-note"));
      }else{
        c.appendChild(el("p",fmt(t.none,{card:card}),"ctc-calc-note"));
      }
      if(p.alternate_chase&&opts.choose){
        var a=p.alternate_chase;
        if(!opts.alternate && typeof a.value_usd==="number"){
          var b=el("button",fmt(t.altbtn,{card:clean(a.name)}));b.type="button";b.id="s-use-alternate";
          b.addEventListener("click",function(){opts.choose(true);});c.appendChild(b);
          c.appendChild(el("p",clean(a.name)+": "+value(co.rows.manga,l)+". "+fmt(t.calc,{card:clean(a.name)})));
        }else if(opts.alternate){
          c.appendChild(el("p",fmt(t.active,{card:clean(a.name)})));
          var r=el("button",t.reset);r.type="button";r.id="s-reset-alternate";
          r.addEventListener("click",function(){opts.choose(false);});c.appendChild(r);
        }
      }
      var d=el("details");d.appendChild(el("summary",t.details));
      var table=el("table"),head=el("tr");
      head.appendChild(el("th",t.cat));head.appendChild(el("th",t.estimate));
      var thead=el("thead");thead.appendChild(head);table.appendChild(thead);
      var body=el("tbody");
      Object.keys(co.rows).forEach(function(k){
        var tr=el("tr");var th=el("th",t[k]);th.scope="row";
        tr.appendChild(th);tr.appendChild(el("td",value(co.rows[k],l)));body.appendChild(tr);
      });
      table.appendChild(body);d.appendChild(table);
      d.appendChild(el("p",t.definition));
      if(co.note)d.appendChild(el("p",co.note[l]));
      d.appendChild(el("p",co.confidence[l]));
      c.appendChild(d);
      addSources(c,co.sources,t);
      wrap.appendChild(c);
    }
    if(kind==="grade"){
      var anchor=document.getElementById("g-caveat");
      if(anchor&&anchor.parentNode)anchor.parentNode.insertBefore(wrap,anchor.nextSibling);
      else box.appendChild(wrap);
    }else{
      var oddsNote=document.getElementById("s-odds-note");
      if(co&&oddsNote)oddsNote.textContent="";
      if(oddsNote&&oddsNote.parentNode)oddsNote.parentNode.insertBefore(wrap,oddsNote.nextSibling);
      else box.appendChild(wrap);
    }
  }
  function value(v,l){
    if(v.kind==="text")return v.text[l];
    var x=v.value;
    if(l==="es"||l==="fr")x=x.replace(/(\d)\.(\d)/g,"$1,$2");
    if(v.kind==="box")return {en:"about "+x+" per box",ja:"1ボックスあたり約"+x+"枚",es:"aproximadamente "+x+" por caja",fr:"environ "+x+" par boîte"}[l];
    return {en:"about 1 in "+x+" boxes",ja:"約"+x+"ボックスに1枚",es:"aproximadamente 1 cada "+x+" cajas",fr:"environ 1 sur "+x+" boîtes"}[l];
  }
  window.CTCCalcDetails={render:render};
})();
