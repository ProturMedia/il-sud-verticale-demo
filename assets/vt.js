/* Tirreno Reggino · portale demo · script unico, nessuna dipendenza esterna, funziona anche da file locale */
(function () {
  "use strict";
  var ROOT = document.body.getAttribute("data-root") || "";
  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };
  // memoria di riserva: se il browser blocca localStorage (navigazione privata, file locali in alcuni browser) il taccuino resta valido nella pagina
  var MEM = {};
  function store(k, v) { try { if (v === undefined) { var x = localStorage.getItem(k); return x === null && k in MEM ? MEM[k] : x; } localStorage.setItem(k, v); } catch (e) { if (v === undefined) return k in MEM ? MEM[k] : null; MEM[k] = v; } }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function fmtMin(m) { var h = Math.floor(m / 60), r = Math.round(m % 60); return (h ? h + "h " : "") + (r < 10 && h ? "0" : "") + r + "min"; }
  function fmtKm(k) { return String(Math.round(k * 10) / 10).replace(".", ","); }
  function euro(n) { return n.toLocaleString("it-IT", { minimumFractionDigits: 0, maximumFractionDigits: 2 }) + " €"; }

  /* ---------- toast */
  var toastEl = $("#toast"), toastT;
  function toast(msg) { if (!toastEl) return; toastEl.textContent = msg; toastEl.hidden = false; clearTimeout(toastT); toastT = setTimeout(function () { toastEl.hidden = true; }, 3200); }

  /* ---------- menu mobile */
  var mb = $(".menu-btn"), nav = $("#nav");
  if (mb && nav) mb.addEventListener("click", function () { var o = nav.classList.toggle("open"); mb.setAttribute("aria-expanded", o); });

  /* ---------- consenso e analytics dimostrativo (i 4 eventi chiave del §8.2.13) */
  window.dataLayer = window.dataLayer || [];
  var log = [], consent = store("tr_consent");
  var cookie = $("#cookie"), panel = $("#panel"), plog = $("#panel-log"), pcons = $("#panel-consent");
  function renderPanel() {
    if (!plog) return;
    pcons.textContent = consent === "granted" ? "Consenso analytics: accettato. Gli eventi vanno nel dataLayer." : consent === "denied" ? "Consenso analytics: rifiutato. Gli eventi sono registrati qui ma non inviati." : "Consenso analytics: non ancora espresso. Nessun invio.";
    plog.innerHTML = log.length ? log.map(function (e) { return "<li>" + esc(e) + "</li>"; }).join("") : "<li>Nessun evento in questa pagina. Prova: apri un itinerario, invia un modulo, tocca WhatsApp.</li>";
  }
  function track(name, params) {
    var t = new Date().toTimeString().slice(0, 8), sent = consent === "granted";
    if (sent) window.dataLayer.push(Object.assign({ event: name }, params || {}));
    log.unshift(t + "  " + name + (params && params.label ? " · " + params.label : "") + (sent ? "  → inviato" : "  → non inviato"));
    renderPanel();
  }
  window.TR = { track: track, toast: toast };
  function setConsent(v) { consent = v; store("tr_consent", v); if (cookie) cookie.hidden = true; renderPanel(); toast(v === "granted" ? "Preferenze salvate: analytics attivo" : "Preferenze salvate: analytics disattivato"); }
  if (cookie && !consent) cookie.hidden = false;
  $$("[data-consent]").forEach(function (b) { b.addEventListener("click", function () { setConsent(b.getAttribute("data-consent")); }); });
  $$("[data-cookie-open]").forEach(function (b) { b.addEventListener("click", function () { if (cookie) cookie.hidden = false; }); });
  $$("[data-panel]").forEach(function (b) { b.addEventListener("click", function () { if (panel) { panel.hidden = !panel.hidden; renderPanel(); } }); });
  var ev = document.body.getAttribute("data-event");
  if (ev) track(ev, { label: document.body.getAttribute("data-event-label") || "" });
  renderPanel();

  /* ---------- modale WhatsApp (handoff dimostrativo) */
  var wa = $("#wa-modal");
  function openWA(text, label) {
    track("click_whatsapp", { label: label || document.title });
    if (!wa) return;
    $("#wa-text").textContent = text;
    wa.hidden = false; $("#wa-close").focus();
  }
  window.TR.openWA = openWA;
  if (wa) {
    $("#wa-close").addEventListener("click", function () { wa.hidden = true; });
    $("#wa-copy").addEventListener("click", function () {
      var t = $("#wa-text").textContent;
      if (navigator.clipboard) navigator.clipboard.writeText(t).then(function () { toast("Messaggio copiato"); }, function () { selectText($("#wa-text")); });
      else selectText($("#wa-text"));
    });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") { wa.hidden = true; } });
  }
  function selectText(el) { var r = document.createRange(); r.selectNodeContents(el); var s = getSelection(); s.removeAllRanges(); s.addRange(r); toast("Testo selezionato: copialo con Ctrl+C"); }
  $$("[data-wa]").forEach(function (b) {
    b.addEventListener("click", function (e) { e.preventDefault(); openWA(b.getAttribute("data-wa"), b.getAttribute("data-wa-label")); });
  });

  /* ---------- moduli a due campi */
  $$("form[data-form]").forEach(function (f) {
    f.addEventListener("submit", function (e) {
      e.preventDefault();
      var ok = true;
      $$(".err", f).forEach(function (x) { x.remove(); });
      $$("[required]", f).forEach(function (inp) {
        var v = inp.value.trim(), bad = !v;
        if (!bad && inp.getAttribute("data-kind") === "contatto") bad = !(/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(v) || /^\+?[\d\s]{8,15}$/.test(v));
        if (bad) {
          ok = false; inp.setAttribute("aria-invalid", "true");
          var m = document.createElement("p"); m.className = "err";
          m.textContent = !v ? "Questo campo serve per risponderti." : "Scrivi un'email valida o un numero di telefono, anche con prefisso.";
          inp.parentNode.appendChild(m);
        } else inp.removeAttribute("aria-invalid");
      });
      if (!ok) { var first = $("[aria-invalid=true]", f); if (first) first.focus(); return; }
      var evn = f.getAttribute("data-form");
      track(evn, { label: f.getAttribute("data-label") || "" });
      var out = document.createElement("p"); out.className = "ok-msg"; out.setAttribute("role", "status");
      out.textContent = evn === "lead_guida" ? "Fatto. Nella demo la guida non viene inviata: l'evento lead_guida è registrato nel pannello eventi." : "Richiesta registrata. Nella demo non parte nessun messaggio: in esercizio risponde un operatore entro un giorno lavorativo.";
      f.replaceWith(out);
    });
  });

  /* ---------- mappa: marcatori, popup, filtro itinerari */
  $$(".map-wrap").forEach(function (mw) {
    var pop = $(".map-pop", mw);
    $$(".mk", mw).forEach(function (mk) {
      function show() {
        $$(".mk.sel", mw).forEach(function (x) { x.classList.remove("sel"); });
        mk.classList.add("sel");
        if (!pop) return;
        var href = mk.getAttribute("data-href");
        pop.innerHTML = "<b>" + esc(mk.getAttribute("data-name")) + "</b>" + esc(mk.getAttribute("data-info") || "") + (href ? ' · <a href="' + href + '">Apri la tappa</a>' : "");
        pop.hidden = false;
        track("click_mappa", { label: mk.getAttribute("data-name") });
      }
      mk.addEventListener("click", show);
      mk.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); show(); } });
    });
    $$(".map-filter .chip", mw).forEach(function (c) {
      c.addEventListener("click", function () {
        var n = c.getAttribute("data-it");
        $$(".map-filter .chip", mw).forEach(function (x) { x.setAttribute("aria-pressed", x === c ? "true" : "false"); });
        $$(".route", mw).forEach(function (r) { r.classList.toggle("dim", n !== "all" && r.getAttribute("data-it") !== n); });
        $$(".mk", mw).forEach(function (m) { var its = (m.getAttribute("data-its") || "").split(","); m.style.opacity = (n === "all" || its.indexOf(n) > -1) ? 1 : .25; });
        if (pop) pop.hidden = true;
      });
    });
  });

  /* ---------- filtri a chip (esperienze, pacchetti, aperture) */
  $$("[data-filter-group]").forEach(function (g) {
    var target = $(g.getAttribute("data-target")), key = g.getAttribute("data-filter-group");
    var count = $(g.getAttribute("data-count") || "#none");
    $$(".chip", g).forEach(function (c) {
      c.addEventListener("click", function () {
        var v = c.getAttribute("data-v");
        $$(".chip", g).forEach(function (x) { x.setAttribute("aria-pressed", x === c ? "true" : "false"); });
        var vis = 0;
        $$("[data-" + key + "]", target).forEach(function (it) {
          var on = v === "all" || (" " + it.getAttribute("data-" + key) + " ").indexOf(" " + v + " ") > -1;
          it.hidden = !on; if (on) vis++;
        });
        if (count) count.textContent = vis;
      });
    });
  });

  /* ---------- stato aperture: simulazione dell'aggiornamento da parte del gestore */
  var simB = $("#sim-update");
  if (simB) simB.addEventListener("click", function () {
    var li = $("#ap-terme");
    if (!li) return;
    var st = $(".stato", li);
    st.className = "stato ok"; st.textContent = "Aperto";
    $(".nt", li).textContent = "Aggiornato dal gestore oggi alle " + new Date().toTimeString().slice(0, 5) + " (simulazione: un clic nell'interfaccia interna).";
    li.setAttribute("data-st", "aperto");
    toast("Stato aggiornato in tempo reale (simulazione)");
    simB.disabled = true;
  });

  /* ---------- calcolatore del pacchetto 1 (§8.1.14.3-4) */
  var calc = $("#calc");
  if (calc) {
    var C = JSON.parse(calc.getAttribute("data-conto"));
    var pax = $("#calc-pax"), can = $("#calc-can");
    function upd() {
      var n = +pax.value, com = +can.value / 100;
      var vari = C.variabili.reduce(function (a, b) { return a + b[1]; }, 0);
      var ind = C.indiretti.reduce(function (a, b) { return a + b[1]; }, 0);
      var fisso = C.fisso_partenza / n, costo = vari + fisso + ind;
      var commis = C.prezzo * com, marg = C.prezzo - costo - commis;
      $("#calc-pax-v").textContent = n;
      $("#o-costo").textContent = euro(Math.round(costo * 100) / 100);
      $("#o-comm").textContent = euro(Math.round(commis * 100) / 100);
      $("#o-marg").textContent = euro(Math.round(marg * 100) / 100);
      $("#o-pct").textContent = (Math.round(marg / C.prezzo * 1000) / 10).toString().replace(".", ",") + "%";
      $("#o-marg").style.color = marg < 0 ? "var(--stop)" : "var(--blu)";
      // pareggio: minimo n con margine >= 0
      var be = "oltre 8";
      for (var k = 1; k <= 8; k++) { if (C.prezzo - (vari + C.fisso_partenza / k + ind) - commis >= 0) { be = k; break; } }
      $("#o-be").textContent = be;
      var tot = C.prezzo, w = function (x) { return Math.max(0, x / tot * 100) + "%"; };
      $("#b-var").style.width = w(vari); $("#b-fix").style.width = w(fisso); $("#b-ind").style.width = w(ind); $("#b-com").style.width = w(commis); $("#b-mar").style.width = w(Math.max(0, marg));
    }
    pax.addEventListener("input", upd); can.addEventListener("change", upd); upd();
  }

  /* ---------- osservatorio: ordinamento tabella e grafico */
  var otab = $("#oss-table");
  if (otab) {
    $$("th button", otab).forEach(function (b, i) {
      b.addEventListener("click", function () {
        var col = +b.getAttribute("data-col"), num = b.hasAttribute("data-num");
        var dir = b.getAttribute("data-dir") === "desc" ? "asc" : "desc";
        $$("th button", otab).forEach(function (x) { x.removeAttribute("data-dir"); x.parentNode.removeAttribute("aria-sort"); });
        b.setAttribute("data-dir", dir); b.parentNode.setAttribute("aria-sort", dir === "asc" ? "ascending" : "descending");
        var tb = $("tbody", otab), rows = $$("tr", tb);
        rows.sort(function (a, c) {
          var x = a.children[col].getAttribute("data-v"), y = c.children[col].getAttribute("data-v");
          if (num) { x = x === "" ? -1 : +x; y = y === "" ? -1 : +y; return dir === "asc" ? x - y : y - x; }
          return dir === "asc" ? x.localeCompare(y) : y.localeCompare(x);
        });
        rows.forEach(function (r) { tb.appendChild(r); });
      });
    });
  }
  var ochart = $("#oss-chart");
  if (ochart) {
    var D = JSON.parse(ochart.getAttribute("data-rows"));
    var MCOL = { CV: "#2E75B6", ASP: "#548235", PIA: "#C55A11" };
    function draw(metric) {
      var lab = { tii: "presenze per abitante (TII)", tai: "posti letto ogni 100 abitanti (TAI)", pl: "posti letto 2024", pres: "presenze 2024" }[metric];
      var rows = D.map(function (r) { return { n: r.nome, m: r.ma, v: r[metric] }; }).sort(function (a, b) { return (b.v == null ? -1 : b.v) - (a.v == null ? -1 : a.v); });
      var W = 760, rh = 17, top = 26, left = 200, H = top + rows.length * rh + 30;
      var max = Math.max.apply(null, rows.map(function (r) { return r.v || 0; })) || 1;
      var s = '<svg viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="Classifica dei 36 comuni: ' + lab + '">';
      s += '<text x="' + left + '" y="14">' + lab + "</text>";
      rows.forEach(function (r, i) {
        var y = top + i * rh, w = r.v ? (r.v / max) * (W - left - 70) : 0;
        var val = r.v == null ? "segreto statistico" : (Math.round(r.v * 100) / 100).toLocaleString("it-IT");
        s += '<text class="nm" x="' + (left - 8) + '" y="' + (y + 12) + '" text-anchor="end">' + esc(r.n) + "</text>";
        s += '<rect x="' + left + '" y="' + (y + 3) + '" width="' + Math.max(w, r.v ? 1.5 : 0) + '" height="' + (rh - 6) + '" rx="2" fill="' + MCOL[r.m] + '"></rect>';
        s += '<text class="' + (r.v == null ? "" : "vl") + '" x="' + (left + w + 6) + '" y="' + (y + 12) + '">' + val + "</text>";
      });
      s += "</svg>";
      ochart.innerHTML = s;
    }
    $$("[data-metric]").forEach(function (b) {
      b.addEventListener("click", function () { $$("[data-metric]").forEach(function (x) { x.setAttribute("aria-pressed", x === b ? "true" : "false"); }); draw(b.getAttribute("data-metric")); });
    });
    draw("tii");
  }

  /* ---------- altimetro della home: lo scroll scende dal monte al mare */
  var alti = $("#alti");
  if (alti) {
    var secs = $$("[data-quota]"), needle = $(".needle", alti), read = $(".read", alti);
    var maxQ = 1310, H = 300;
    function pos(q) { return H - (q / maxQ) * H; }
    function onScroll() {
      var mid = innerHeight * 0.45, cur = secs[0];
      secs.forEach(function (s) { if (s.getBoundingClientRect().top < mid) cur = s; });
      var q = +cur.getAttribute("data-quota");
      needle.style.top = pos(q) + "px";
      read.innerHTML = q.toLocaleString("it-IT") + " m<small>" + esc(cur.getAttribute("data-luogo")) + "</small>";
    }
    addEventListener("scroll", onScroll, { passive: true }); onScroll();
  }


  /* ---------- mega menu */
  $$(".mm > button").forEach(function (b) {
    var m = document.getElementById(b.getAttribute("aria-controls"));
    b.addEventListener("click", function (e) {
      e.stopPropagation();
      var open = b.getAttribute("aria-expanded") === "true";
      $$(".mm > button").forEach(function (x) { x.setAttribute("aria-expanded", "false"); var mm = document.getElementById(x.getAttribute("aria-controls")); if (mm) mm.hidden = true; });
      if (!open) { b.setAttribute("aria-expanded", "true"); m.hidden = false; }
    });
  });
  document.addEventListener("click", function (e) {
    if (e.target.closest(".mega")) return;
    $$(".mm > button").forEach(function (x) { x.setAttribute("aria-expanded", "false"); var mm = document.getElementById(x.getAttribute("aria-controls")); if (mm) mm.hidden = true; });
  });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") $$(".mm > button[aria-expanded=true]").forEach(function (x) { x.click(); x.focus(); }); });

  /* ---------- ricerca nell'header (sui contenuti del sito) */
  var IDX = window.TR_IDX || [];
  $$(".search").forEach(function (sf) {
    var inp = $("input", sf), box = $(".search-res", sf);
    function run() {
      var q = norm(inp.value).trim();
      if (q.length < 2) { box.hidden = true; return; }
      var words = q.split(/\s+/);
      var res = IDX.map(function (d) { var t = norm(d.t + " " + (d.k || "")); var s = 0; words.forEach(function (w) { if (t.indexOf(w) > -1) s += (norm(d.t).indexOf(w) > -1 ? 3 : 1); }); return { d: d, s: s }; })
        .filter(function (x) { return x.s >= words.length; }).sort(function (a, b) { return b.s - a.s; }).slice(0, 7);
      box.innerHTML = res.length ? res.map(function (x) { var d = x.d; return '<a href="' + ROOT + d.u + '">' + (d.img ? '<img src="' + ROOT + 'img/' + d.img + '" alt="">' : '<span class="ph"></span>') + '<span><small>' + esc(d.type) + '</small>' + esc(d.t) + "</span></a>"; }).join("")
        : '<p class="none">Nessun risultato. Prova con un comune, un itinerario o un\'esperienza, oppure chiedi all\'assistente.</p>';
      box.hidden = false;
    }
    inp.addEventListener("input", run);
    inp.addEventListener("focus", run);
    sf.addEventListener("submit", function (e) { e.preventDefault(); var a = $("a", box); if (a) location.href = a.href; });
    document.addEventListener("click", function (e) { if (!sf.contains(e.target)) box.hidden = true; });
  });

  /* ---------- schede (barra hero, toggle segmentati) */
  $$("[role=tablist]").forEach(function (tl) {
    var tabs = $$("[role=tab]", tl);
    tabs.forEach(function (t, i) {
      t.addEventListener("click", function () {
        tabs.forEach(function (x) { x.setAttribute("aria-selected", x === t ? "true" : "false"); x.tabIndex = x === t ? 0 : -1; var p = document.getElementById(x.getAttribute("aria-controls")); if (p) p.hidden = x !== t; });
      });
      t.addEventListener("keydown", function (e) {
        var k = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0; if (!k) return;
        var n = tabs[(i + k + tabs.length) % tabs.length]; n.focus(); n.click();
      });
    });
  });

  /* ---------- caroselli */
  $$(".car").forEach(function (c) {
    var tr = $(".track", c);
    $$(".nav-a", c).forEach(function (b) { b.addEventListener("click", function () { tr.scrollBy({ left: (b.classList.contains("next") ? 1 : -1) * tr.clientWidth * 0.9, behavior: "smooth" }); }); });
  });

  /* ---------- leggi di più */
  $$(".more-btn button").forEach(function (b) {
    b.addEventListener("click", function () { var t = document.getElementById(b.getAttribute("aria-controls")); var o = t.classList.toggle("open"); b.setAttribute("aria-expanded", o); b.firstChild.textContent = o ? "Leggi di meno " : "Leggi di più "; });
  });

  /* ---------- da salvare (preferiti nel browser) */
  function getSaved() { try { return JSON.parse(store("tr_saved") || "[]"); } catch (e) { return []; } }
  function setSaved(a) { store("tr_saved", JSON.stringify(a)); }
  function paintSaves() { var s = getSaved(); $$(".save").forEach(function (b) { var on = s.indexOf(b.getAttribute("data-id")) > -1; b.setAttribute("aria-pressed", on); b.setAttribute("aria-label", (on ? "Rimuovi da Da salvare: " : "Aggiungi a Da salvare: ") + b.getAttribute("data-name")); }); var n = $("#saved-n"); if (n) n.textContent = s.length ? " (" + s.length + ")" : ""; }
  document.addEventListener("click", function (e) {
    var b = e.target.closest(".save"); if (!b) return;
    e.preventDefault(); e.stopPropagation();
    var s = getSaved(), id = b.getAttribute("data-id"), i = s.indexOf(id);
    if (i > -1) { s.splice(i, 1); toast("Rimosso da Da salvare"); } else { s.push(id); toast("Aggiunto a Da salvare"); track("salva", { label: b.getAttribute("data-name") }); }
    setSaved(s); paintSaves(); renderSaved();
  });
  function renderSaved() {
    var box = $("#saved-list"); if (!box) return;
    var s = getSaved(), M = {}; IDX.forEach(function (d) { M[d.id] = d; });
    var items = s.map(function (id) { return M[id]; }).filter(Boolean);
    $("#saved-empty").hidden = items.length > 0;
    box.innerHTML = items.map(function (d) { return '<a class="mcard" href="' + ROOT + d.u + '">' + (d.img ? '<img src="' + ROOT + 'img/' + d.img + '" alt="">' : '<span class="ph"></span>') + '<span><b>' + esc(d.t) + '</b><span class="meta2"><span class="read">' + esc(d.type) + '</span></span></span></a>'; }).join("");
  }
  paintSaves(); renderSaved();

  /* ---------- assistente: conoscenza chiusa sui contenuti del sito (RAG in scala locale, senza modello) */
  var KB = window.TR_KB || [];
  var drawer = $("#assist"), chat = $("#chat"), form = $("#chat-form"), inp = $("#chat-input");
  var STOP = "il lo la i gli le un uno una di a da in con su per tra fra e o ma che chi cosa come dove quando quanto quanti quanta quale quali del dello della dei degli delle al allo alla ai agli alle dal dalla dai nel nella nei sul sulla sono è sei siamo ci si mi ti vi ne non piu più anche molto c c'è ce questo questa quello quella mio mia tuo tua vorrei voglio posso puoi fare fa ho hai ha abbiamo hanno essere avere qui li là the of and to".split(" ");
  function norm(s) { return s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9\s]/g, " "); }
  function stem(w) { return w.length > 5 ? w.slice(0, -2) : w.length > 4 ? w.slice(0, -1) : w; }
  function toks(s) { return norm(s).split(/\s+/).filter(function (w) { return w && w.length > 1 && STOP.indexOf(w) < 0; }).map(stem); }
  var DF = {}, DOCS = KB.map(function (d) { var t = toks(d.t + " " + d.t + " " + (d.k || "") + " " + d.x); var set = {}; t.forEach(function (w) { set[w] = (set[w] || 0) + 1; }); Object.keys(set).forEach(function (w) { DF[w] = (DF[w] || 0) + 1; }); return set; });
  function search(q) {
    var qt = toks(q), N = KB.length, res = [];
    DOCS.forEach(function (set, i) {
      var s = 0, hit = 0; qt.forEach(function (w) { if (set[w]) { hit++; s += Math.log(1 + N / DF[w]) * (1 + Math.log(set[w])); } });
      if (s > 0) res.push({ i: i, s: s, cov: hit / Math.max(qt.length, 1) });
    });
    res.sort(function (a, b) { return b.s - a.s; });
    return { res: res, qn: qt.length };
  }
  var history = [];
  function add(html, who) { var d = document.createElement("div"); d.className = "msg " + (who || "bot"); d.innerHTML = html; chat.appendChild(d); chat.scrollTop = chat.scrollHeight; return d; }
  function boxMini(it) {
    return '<div class="tempi mini t-' + it.c + '"><div class="lab">Tempi dichiarati · ' + esc(it.nome) + '</div><div class="vals"><span class="v">' + fmtKm(it.km) + '<small>km</small></span><span class="dot">·</span><span class="v">' + fmtMin(it.min) + '</span><span class="dot">·</span><span class="v">' + esc(it.giorni) + "</span></div></div>";
  }
  var ITS = window.TR_ITIN || [];
  var INTERESSI = [
    [1, /mare|costa|spiagg|pesce|pescespada|scilla|bagnara|barca|torrone|ferrovi|treno/],
    [2, /archeolog|magna grecia|grec|antic|scuol|classe|studenti|didatt|mella/],
    [3, /cascat|trekking|escursion|sentier|camminat|hiking|natura|parco|outdoor|gps/],
    [4, /montagn|neve|sci|gambarie|garibaldi|risorgiment|memoria|fresco|bambin|famiglia/],
    [5, /borgh|olio|frantoi|vino|cibo|mangiar|gastronom|stocco|castell|lento|enogastr/],
    [6, /terme|termal|benesser|radic|origin|avi|nonno|antenat|dialett|dante|emigra/]
  ];
  var NUM = { un: 1, uno: 1, una: 1, due: 2, tre: 3, quattro: 4, cinque: 5, sei: 6, sette: 7, otto: 8 };
  function designer(q) {
    var n = norm(q), m = n.match(/(\d+|un|uno|una|due|tre|quattro|cinque|sei|sette|otto)\s+(giorn|nott|weekend|fine settiman)/);
    var isTrip = m || /weekend|fine settimana|propon|itinerari[oa]? per|organizz|vacanz|viaggio di|programma/.test(n);
    if (!isTrip) return null;
    var days = m ? (NUM[m[1]] || +m[1]) : (/weekend|fine settimana/.test(n) ? 3 : 2);
    if (/nott/.test(m ? m[2] : "")) days = days + 1;
    var pick = [];
    INTERESSI.forEach(function (p) { if (p[1].test(n)) pick.push(p[0]); });
    var noWalk = /senza camminat|niente trekking|no trekking|camminate dure|non cammin|poco cammin/.test(n);
    if (noWalk) pick = pick.filter(function (x) { return x !== 3; });
    if (!pick.length) pick = [1, 4];
    var chosen = [], used = 0, NEAR = { 1: [4, 2], 2: [1, 3], 3: [5, 4], 4: [1, 3], 5: [6, 3], 6: [5] };
    function take(k) { if (noWalk && k === 3) return; var it = ITS[k - 1]; if (chosen.indexOf(it) > -1) return; if (used + it.gg <= Math.max(days, 1) || !chosen.length) { chosen.push(it); used += it.gg; } }
    pick.forEach(take);
    // riempie i giorni con gli itinerari collegati da un nodo
    for (var g = 0; g < 4 && used < days; g++) { chosen.slice().forEach(function (it) { (NEAR[it.n] || []).forEach(take); }); }
    var km = 0, min = 0; chosen.forEach(function (it) { km += it.km; min += it.min; });
    var html = "<p>Ecco una proposta per <b>" + days + " " + (days === 1 ? "giorno" : "giorni") + "</b>" + (noWalk ? ", senza escursioni impegnative" : "") + ". Prima i tempi, poi il resto:</p>";
    chosen.forEach(function (it) { html += boxMini(it) + '<span class="src"><a href="' + ROOT + it.u + '">' + esc(it.n + ". " + it.nome) + "</a> · " + esc(it.lead) + "</span>"; });
    html += "<p style='margin-top:8px'>Totale: <b class='num'>" + fmtKm(km) + " km · " + fmtMin(min) + "</b> di guida su " + used + " " + (used === 1 ? "giorno" : "giorni") + ". Nessun giorno supera gli 80 minuti di spostamento.</p>";
    var ids = chosen.map(function (x) { return x.n; });
    var ex = (window.TR_EXP || []).filter(function (x) { return ids.indexOf(x.it) > -1 && x.st !== "da-costituire" && !(noWalk && x.tipo === "Outdoor"); }).slice(0, 3);
    if (ex.length) html += "<p>Esperienze lungo la strada: " + ex.map(function (x) { return "<a href='" + ROOT + x.u + "'>" + esc(x.nome) + "</a>"; }).join(" · ") + ".</p>";
    var pk = null;
    if (ids.indexOf(1) > -1 && days >= 3) pk = { n: "Il Sud in verticale · Il weekend", u: "pacchetti-il-sud-in-verticale-il-weekend.html", s: "attivabile, 280-380 € a persona (fascia indicativa)" };
    else if (ids.indexOf(3) > -1 && days >= 5) pk = { n: "Aspromonte dichiarato", u: "pacchetti-aspromonte-dichiarato.html", s: "condizionato, parte nella seconda ondata" };
    else if (ids.indexOf(6) > -1) pk = { n: "Le parole e le radici · Il ritorno", u: "pacchetti-le-parole-e-le-radici-il-ritorno.html", s: "sospeso; la variante solo termale è attivabile" };
    if (pk) html += "<p>Pacchetto collegato: <a href='" + ROOT + pk.u + "'>" + esc(pk.n) + "</a> (" + esc(pk.s) + ").</p>";
    var sum = "Proposta: " + chosen.map(function (x) { return x.nome; }).join(" + ") + ", " + days + " giorni, " + fmtKm(km) + " km.";
    html += '<button class="btn wa" type="button" data-handoff="' + esc(sum) + '">Passa la proposta a un operatore</button>';
    return html;
  }
  function answer(q) {
    var n = norm(q);
    if (/\b(the|how|where|what|waterfall|hiking|trail)\b/.test(n)) {
      return "<p>This demo assistant answers from the Italian content of the site. The English page available today is <a href='" + ROOT + "en-the-waterfalls.html'>Le cascate · The waterfalls journey</a>, with times declared first: 46 km, 1h 04min.</p>" + hand("Richiesta in inglese: " + q);
    }
    if (/\b(donde|como|abuelo|raices|origenes|familia|pueblo)\b/.test(n)) {
      return "<p>La página en español disponible es <a href='" + ROOT + "es-las-palabras-y-las-raices.html'>Le parole e le radici · El viaje de las palabras y las raíces</a>. Para buscar a su familia, un operador le responde por WhatsApp.</p>" + hand("Richiesta in spagnolo: " + q);
    }
    var d = designer(q); if (d) return d;
    if (/apert|chius|orari|domenica|oggi/.test(n)) {
      var r0 = search(q).res.filter(function (x) { return KB[x.i].type === "apertura"; }).slice(0, 3);
      var h = "<p>Lo stato delle aperture è nel pannello <a href='" + ROOT + "stato-aperture.html'>Stato aperture</a>, aggiornato dal soggetto gestore.</p>";
      r0.forEach(function (x) { h += "<p><b>" + esc(KB[x.i].t) + "</b>: " + esc(KB[x.i].x) + "</p>"; });
      if (/domenica/.test(n)) h += "<p>Attenzione: le linee ATAM 127 e 319 per Gambarie non circolano la domenica.</p>";
      return h;
    }
    var r = search(q);
    var best = r.res[0];
    if (!best || best.s < 2.2 || best.cov < 0.5) {
      return "<p>Questa informazione non è ancora nel nostro sistema. Non provo a indovinarla: te la faccio avere da un operatore.</p>" + hand("Domanda senza risposta nel sito: " + q);
    }
    var doc = KB[best.i], out = "<p>" + esc(doc.x) + "</p><span class='src'>Fonte: <a href='" + ROOT + doc.u + "'>" + esc(doc.t) + "</a></span>";
    var more = r.res.slice(1, 3).filter(function (x) { return x.s > best.s * 0.6 && KB[x.i].u !== doc.u; });
    if (more.length) out += "<span class='src'>Vedi anche: " + more.map(function (x) { return "<a href='" + ROOT + KB[x.i].u + "'>" + esc(KB[x.i].t) + "</a>"; }).join(" · ") + "</span>";
    return out;
  }
  function hand(sum) { return '<button class="btn wa" type="button" data-handoff="' + esc(sum) + '">Scrivi a un operatore su WhatsApp</button>'; }
  function ask(q) {
    if (!q.trim()) return;
    add(esc(q), "me"); history.push(q);
    var a = answer(q);
    setTimeout(function () { add(a, "bot"); }, 180);
  }
  if (drawer) {
    add("<p>Ciao, sono l'assistente AI del Tirreno Reggino. Questa è la versione dimostrativa e funziona senza connessione.</p><p>Rispondo solo con i contenuti di questo sito, sempre con la pagina di riferimento. Se un'informazione non c'è, te lo dico e ti passo a un operatore.</p>");
    var opened = false;
    $$("[data-assist]").forEach(function (b) { b.addEventListener("click", function () { drawer.hidden = false; if (!opened) { track("apri_assistente", { label: document.title }); opened = true; } inp.focus(); }); });
    $("#assist-close").addEventListener("click", function () { drawer.hidden = true; });
    form.addEventListener("submit", function (e) { e.preventDefault(); var v = inp.value; inp.value = ""; ask(v); });
    $$(".sugg button").forEach(function (b) { b.addEventListener("click", function () { ask(b.textContent); }); });
    chat.addEventListener("click", function (e) {
      var b = e.target.closest("[data-handoff]"); if (!b) return;
      var txt = "Ciao, scrivo dall'assistente del sito Tirreno Reggino.\n" + b.getAttribute("data-handoff") + "\nDomande fatte: " + history.slice(-3).join(" | ") + "\nPagina: " + document.title;
      openWA(txt, "handoff assistente");
    });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !drawer.hidden) drawer.hidden = true; });
  }
})();
