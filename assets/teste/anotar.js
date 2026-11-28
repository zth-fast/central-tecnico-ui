/* Camada de anotação visual (v2) — usada pela bancada de testes.
   Desenha pinos, áreas, círculos e traços sobre o app; mantém a lista de tarefas. */
(function(){
  "use strict";
  var app = document.querySelector(".app");
  if (!app) return;
  var KEY = "appftth.tarefas.v2:" + location.pathname;
  var TIPOS = { corrigir:["Corrigir","#EF4444"], melhorar:["Melhorar","#F59E0B"], elogio:["Elogiar","#22C55E"] };
  var STATUS = {
    aberto:   { rot:"Aberta",      cor:"#EF4444" },
    corrigido:{ rot:"Corrigida",   cor:"#F59E0B" },
    aprovado: { rot:"Aprovada",    cor:"#22C55E" },
    refazer:  { rot:"Refazer",     cor:"#FB923C" }
  };
  var S = { on:false, mode:"elemento", notas:[], pending:null };
  try { S.notas = JSON.parse(localStorage.getItem(KEY) || "[]") || []; } catch(e){ S.notas = []; }
  S.notas.forEach(function(n){ n.status = n.status || "aberto"; });
  var CHANGE = null;
  function changed(){ if (typeof CHANGE === "function") { try { CHANGE(); } catch(e){} } }
  function save(){ try { localStorage.setItem(KEY, JSON.stringify(S.notas)); } catch(e){} changed(); }
  function uid(){ return "n" + Date.now().toString(36) + Math.random().toString(36).slice(2,6); }
  function pct(v, total){ return Math.round(v / total * 1000) / 10; }

  var css = document.createElement("style");
  css.textContent = [
    ".ann-layer{position:absolute;inset:0;z-index:850;pointer-events:none;overflow:hidden}",
    ".ann-layer.on{pointer-events:auto;cursor:crosshair;background:rgba(5,8,13,.16)}",
    ".ann-mark{position:absolute;pointer-events:auto;cursor:pointer}",
    ".ann-pin{display:grid;place-items:center;width:24px;height:24px;border-radius:50%;background:#F97316;color:#08111c;font:700 11px 'Segoe UI',sans-serif;box-shadow:0 2px 10px rgba(0,0,0,.55);transform:translate(-50%,-50%);border:2px solid rgba(255,255,255,.85)}",
    ".ann-box{border:2px dashed #F97316;border-radius:8px;background:rgba(249,115,22,.10)}",
    ".ann-ellipse{border:2px dashed #F97316;border-radius:50%;background:rgba(249,115,22,.08)}",
    ".ann-composer{position:absolute;left:10px;right:10px;bottom:10px;z-index:902;background:#0d1622;border:1px solid rgba(255,255,255,.14);border-radius:14px;padding:12px;box-shadow:0 18px 40px rgba(0,0,0,.55);font:400 12px 'Segoe UI',Roboto,sans-serif;color:#e2e8f0}",
    ".ann-composer .ann-t{font:600 10px 'Cascadia Mono',Consolas,monospace;letter-spacing:.08em;color:#7d8b9c;margin-bottom:8px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
    ".ann-composer textarea{width:100%;box-sizing:border-box;min-height:62px;resize:none;border-radius:9px;border:1px solid rgba(255,255,255,.14);background:#0a121b;color:#e2e8f0;padding:9px;font:400 12px 'Segoe UI',Roboto,sans-serif}",
    ".ann-composer .ann-tipos{display:flex;gap:6px;margin:9px 0 0}",
    ".ann-composer .ann-tipos button{flex:1;height:28px;border-radius:7px;border:1px solid rgba(255,255,255,.12);background:rgba(255,255,255,.04);color:#94a3b8;font:600 10.5px 'Segoe UI',Roboto,sans-serif;cursor:pointer}",
    ".ann-composer .ann-tipos button.on{background:rgba(249,115,22,.2);border-color:rgba(249,115,22,.55);color:#FFB27A}",
    ".ann-composer .ann-row{display:flex;gap:7px;margin-top:9px}",
    ".ann-composer .ann-row button{flex:1;height:34px;border-radius:8px;border:0;font:700 11.5px 'Segoe UI',Roboto,sans-serif;cursor:pointer}",
    ".ann-cancel{background:rgba(255,255,255,.06);color:#94a3b8}",
    ".ann-save{background:#F97316;color:#08111c}",
    ".ann-toast{position:absolute;left:50%;bottom:78px;transform:translateX(-50%);z-index:950;background:#111c29;border:1px solid rgba(255,255,255,.14);color:#e2e8f0;font:600 11px 'Segoe UI',sans-serif;padding:8px 13px;border-radius:999px;white-space:nowrap;box-shadow:0 8px 20px rgba(0,0,0,.4)}"
  ].join("\n");
  document.head.appendChild(css);

  var layer = document.createElement("div");
  layer.className = "ann-layer";
  app.appendChild(layer);

  function appRect(){ return app.getBoundingClientRect(); }
  function label(el){
    if (!el) return "";
    var t = (el.getAttribute("aria-label") || el.getAttribute("title") || el.textContent || "").trim().replace(/\s+/g," ").slice(0,60);
    return el.tagName.toLowerCase() + (t ? ' "' + t + '"' : "") + (el.id ? " #" + el.id : "");
  }
  function target(el){
    return (el.closest && el.closest('button,[data-go],[data-act],[data-os],[data-back],[data-ostab],a,input,select,textarea')) || el;
  }
  function selector(el){
    var parts = [];
    while (el && el !== app && el.nodeType === 1 && parts.length < 4){
      var i = 1, s = el;
      while ((s = s.previousElementSibling)) if (s.tagName === el.tagName) i++;
      parts.unshift(el.tagName.toLowerCase() + (el.id ? "#" + el.id : ":nth-of-type(" + i + ")"));
      el = el.parentElement;
    }
    return parts.join(" > ");
  }
  function screenName(){ var sc = app.querySelector(".screen.on"); return sc ? sc.dataset.screen : "?"; }

  function eligible(n){ return !n.tela || n.tela === screenName(); }

  function draw(n){
    if (!eligible(n)) return;
    var w = app.clientWidth, h = app.clientHeight, st = STATUS[n.status] || STATUS.aberto;
    if (n.mode === "caneta"){
      var wrap = document.createElementNS("http://www.w3.org/2000/svg","svg");
      wrap.setAttribute("viewBox", "0 0 " + w + " " + h);
      wrap.setAttribute("preserveAspectRatio", "none");
      wrap.style.cssText = "position:absolute;inset:0;width:100%;height:100%;pointer-events:none";
      var poly = document.createElementNS("http://www.w3.org/2000/svg","polyline");
      poly.setAttribute("points", n.pts.map(function(p){ return (p[0]/100*w).toFixed(1) + "," + (p[1]/100*h).toFixed(1); }).join(" "));
      poly.setAttribute("fill", "rgba(249,115,22,.08)");
      poly.setAttribute("stroke", st.cor);
      poly.setAttribute("stroke-width", "2.4");
      poly.setAttribute("stroke-linecap", "round");
      poly.setAttribute("stroke-linejoin", "round");
      wrap.appendChild(poly);
      layer.appendChild(wrap);
      return;
    }
    var el = document.createElement("div");
    el.className = "ann-mark " + (n.mode === "area" ? "ann-box" : n.mode === "circulo" ? "ann-ellipse" : "");
    el.style.left = n.x + "%"; el.style.top = n.y + "%";
    if (n.mode === "area" || n.mode === "circulo"){
      el.style.width = n.w + "%"; el.style.height = n.h + "%";
      el.style.borderColor = st.cor;
      el.innerHTML = '<div class="ann-pin" style="position:absolute;left:0;top:0;background:' + st.cor + '">' + n.num + '</div>';
    } else {
      el.innerHTML = '<div class="ann-pin" style="background:' + st.cor + '">' + n.num + '</div>';
    }
    el.title = n.texto;
    el.addEventListener("click", function(ev){ ev.stopPropagation(); });
    layer.appendChild(el);
  }
  function redraw(){
    Array.prototype.slice.call(layer.querySelectorAll(".ann-mark")).forEach(function(e){ e.remove(); });
    Array.prototype.slice.call(layer.querySelectorAll("svg")).forEach(function(s){ s.remove(); });
    S.notas.forEach(draw);
  }

  function setMode(m){
    S.mode = m;
    if (m === "select"){ S.on = false; layer.classList.remove("on"); cancelComposer(); return; }
    S.on = true; layer.classList.add("on");
  }

  var drag = null;
  layer.addEventListener("pointerdown", function(e){
    if (!S.on || composer) return;
    if (e.target.closest(".ann-mark")) return;
    e.preventDefault();
    var r = appRect();
    drag = { x:e.clientX, y:e.clientY, pts:[[pct(e.clientX-r.left,r.width), pct(e.clientY-r.top,r.height)]], move:false };
    if (S.mode === "area" || S.mode === "circulo" || S.mode === "caneta"){
      var prev = document.getElementById("ann-temp"); if (prev) prev.remove();
      if (S.mode === "caneta"){
        var sv = document.createElementNS("http://www.w3.org/2000/svg","svg");
        sv.id = "ann-temp"; sv.style.cssText = "position:absolute;inset:0;width:100%;height:100%;pointer-events:none";
        var pl = document.createElementNS("http://www.w3.org/2000/svg","polyline");
        pl.setAttribute("fill","none"); pl.setAttribute("stroke","#F97316"); pl.setAttribute("stroke-width","2.4");
        pl.setAttribute("stroke-linecap","round"); pl.setAttribute("stroke-linejoin","round");
        sv.appendChild(pl); layer.appendChild(sv); drag.pl = pl;
      } else {
        var box = document.createElement("div");
        box.id = "ann-temp"; box.className = "ann-mark " + (S.mode === "circulo" ? "ann-ellipse" : "ann-box");
        layer.appendChild(box); drag.el = box;
      }
    }
  });
  layer.addEventListener("pointermove", function(e){
    if (!drag) return;
    var r = appRect(), w = r.width, h = r.height;
    drag.move = drag.move || Math.abs(e.clientX - drag.x) > 4 || Math.abs(e.clientY - drag.y) > 4;
    if ((S.mode === "area" || S.mode === "circulo") && drag.el){
      var x = Math.min(drag.x, e.clientX), y = Math.min(drag.y, e.clientY);
      drag.el.style.left = pct(x - r.left, w) + "%"; drag.el.style.top = pct(y - r.top, h) + "%";
      drag.el.style.width = pct(Math.abs(e.clientX - drag.x), w) + "%";
      drag.el.style.height = pct(Math.abs(e.clientY - drag.y), h) + "%";
    } else if (S.mode === "caneta" && drag.pl){
      drag.pts.push([pct(e.clientX - r.left, w), pct(e.clientY - r.top, h)]);
      drag.pl.setAttribute("points", drag.pts.map(function(p){ return (p[0]/100*w).toFixed(1) + "," + (p[1]/100*h).toFixed(1); }).join(" "));
    }
  });
  function finish(e){
    if (!drag) return;
    var d = drag; drag = null;
    var r = appRect();
    var temp = document.getElementById("ann-temp"); if (temp) temp.remove();
    if (S.mode === "elemento" || ((S.mode === "area" || S.mode === "circulo") && !d.move) || (S.mode === "caneta" && d.pts.length < 4)){
      var x = e.clientX, y = e.clientY;
      layer.style.visibility = "hidden";
      var el = document.elementFromPoint(x, y);
      layer.style.visibility = "";
      if (!el || el === app || !app.contains(el)) return;
      el = target(el);
      var b = el.getBoundingClientRect();
      ask({ id:uid(), mode:"elemento", x:pct(b.left + Math.min(b.width, 30)/2 - r.left, r.width), y:pct(b.top + Math.min(b.height, 24)/2 - r.top, r.height), alvo: label(el), sel: selector(el), tela: screenName(), ts: Date.now(), status:"aberto" });
      return;
    }
    if (S.mode === "area" || S.mode === "circulo"){
      var x1 = Math.min(d.x, e.clientX), y1 = Math.min(d.y, e.clientY);
      ask({ id:uid(), mode:S.mode, x:pct(x1 - r.left, r.width), y:pct(y1 - r.top, r.height), w:pct(Math.abs(e.clientX-d.x), r.width), h:pct(Math.abs(e.clientY-d.y), r.height), alvo:"Área marcada", tela:screenName(), ts:Date.now(), status:"aberto" });
      return;
    }
    if (S.mode === "caneta"){
      ask({ id:uid(), mode:"caneta", pts:d.pts, alvo:"Traço desenhado", tela:screenName(), ts:Date.now(), status:"aberto" });
    }
  }
  layer.addEventListener("pointerup", finish);
  layer.addEventListener("pointercancel", function(){ drag = null; var t = document.getElementById("ann-temp"); if (t) t.remove(); });

  function cancelComposer(){
    if (composer){ composer.remove(); composer = null; }
    S.pending = null;
  }
  var composer = null;
  function ask(base){
    cancelComposer();
    S.pending = base;
    composer = document.createElement("div");
    composer.className = "ann-composer";
    composer.innerHTML = '<div class="ann-t">' + (base.alvo || "Anotação") + '</div>' +
      '<textarea maxlength="280" placeholder="O que está errado, o que melhorar ou o que deve ser feito?"></textarea>' +
      '<div class="ann-tipos"><button data-t="corrigir" class="on">Corrigir</button><button data-t="melhorar">Melhorar</button><button data-t="elogio">Elogiar</button></div>' +
      '<div class="ann-row"><button class="ann-cancel">Cancelar</button><button class="ann-save">Criar tarefa</button></div>';
    app.appendChild(composer);
    var ta = composer.querySelector("textarea");
    setTimeout(function(){ ta.focus(); }, 60);
    composer.querySelector(".ann-tipos").addEventListener("click", function(e){
      var b = e.target.closest("[data-t]"); if (!b) return;
      base.tipo = b.dataset.t;
      Array.prototype.slice.call(composer.querySelectorAll(".ann-tipos button")).forEach(function(x){ x.classList.toggle("on", x === b); });
    });
    composer.querySelector(".ann-cancel").addEventListener("click", function(){ cancelComposer(); setMode("select"); });
    composer.querySelector(".ann-save").addEventListener("click", function(){
      var txt = ta.value.trim();
      if (!txt){ ta.focus(); return; }
      base.tipo = base.tipo || "corrigir";
      base.texto = txt;
      base.num = S.notas.length + 1;
      base.status = "aberto";
      S.notas.push(base); cancelComposer(); setMode("select"); save(); redraw();
      toast("Tarefa " + base.num + " criada");
    });
  }
  function toast(msg){
    var t = document.createElement("div");
    t.className = "ann-toast"; t.textContent = msg;
    app.appendChild(t);
    setTimeout(function(){ t.remove(); }, 2200);
  }

  function esc(s){ return String(s || "").replace(/[&<>"]/g, function(c){ return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]; }); }
  function renumber(){ S.notas.forEach(function(n,i){ n.num = i + 1; }); }
  function report(){
    var l = ["### Tarefas de revisão · " + (document.title || location.pathname), "", "Página: " + location.href, "Tela: " + screenName() + " · " + innerWidth + "×" + innerHeight, ""];
    S.notas.forEach(function(n){
      var t = TIPOS[n.tipo] || TIPOS.corrigir, st = STATUS[n.status] || STATUS.aberto;
      l.push("- [" + (n.status === "aprovado" ? "x" : " ") + "] **#" + n.num + " · " + st.rot + "** — " + (n.alvo || n.mode));
      if (n.sel) l.push("  " + BT + n.sel + BT);
      l.push("  " + n.texto.trim());
    });
    return l.join("\n");
  }

  window.__anotar = {
    ferramenta: setMode,
    notas: function(){ return S.notas.slice(); },
    remover: function(id){ S.notas = S.notas.filter(function(n){ return n.id !== id; }); renumber(); save(); redraw(); },
    status: function(id, st){ S.notas.forEach(function(n){ if (n.id === id) n.status = st; }); save(); redraw(); },
    limpar: function(){ S.notas = []; save(); redraw(); },
    relatorio: report,
    onChange: function(fn){ CHANGE = fn; },
    modo: function(){ return S.mode; },
    tela: screenName
  };

  var mo = new MutationObserver(function(){ clearTimeout(mo._t); mo._t = setTimeout(redraw, 90); });
  Array.prototype.slice.call(app.querySelectorAll(".screen")).forEach(function(s){ mo.observe(s, { attributes:true, attributeFilter:["class"] }); });
  redraw();
})();
