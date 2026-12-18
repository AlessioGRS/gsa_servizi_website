// GSA Servizi - script della pagina.
// La pagina funziona anche senza JavaScript: qui ci sono solo menu mobile,
// testata compatta, comparse allo scroll, conteggio dei numeri e invio del modulo.

(function () {
  "use strict";

  var riduciMovimento = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Testata: trasparente sopra la foto iniziale, compatta dopo lo scroll
  var testata = document.querySelector("[data-testata]");
  var hero = document.querySelector(".hero");
  function aggiornaTestata() {
    var y = window.scrollY;
    var limite = hero ? hero.offsetHeight - testata.offsetHeight : 0;
    testata.classList.toggle("sopra", y < limite);
    testata.classList.toggle("compatta", y > 40);
  }
  aggiornaTestata();
  window.addEventListener("scroll", aggiornaTestata, { passive: true });
  window.addEventListener("resize", aggiornaTestata);

  // Menu mobile
  var pulsanteMenu = document.querySelector("[data-menu-pulsante]");
  var menu = document.getElementById("menu");
  function chiudiMenu() {
    menu.classList.remove("aperto");
    testata.classList.remove("menu-aperto");
    pulsanteMenu.setAttribute("aria-expanded", "false");
    pulsanteMenu.textContent = "Menu";
  }
  pulsanteMenu.addEventListener("click", function () {
    var aperto = menu.classList.toggle("aperto");
    testata.classList.toggle("menu-aperto", aperto);
    pulsanteMenu.setAttribute("aria-expanded", String(aperto));
    pulsanteMenu.textContent = aperto ? "Chiudi" : "Menu";
  });
  menu.addEventListener("click", function (evento) {
    if (evento.target.closest("a")) chiudiMenu();
  });
  document.addEventListener("keydown", function (evento) {
    if (evento.key === "Escape" && menu.classList.contains("aperto")) {
      chiudiMenu();
      pulsanteMenu.focus();
    }
  });

  // Conteggio animato dei numeri chiave (solo per le cifre scritte in data-conta)
  function conta(elemento) {
    var fine = parseFloat(elemento.getAttribute("data-conta"));
    if (isNaN(fine) || riduciMovimento) return;
    var durata = 1600;
    var inizio = null;
    var formato = new Intl.NumberFormat("it-IT");
    function passo(tempo) {
      if (inizio === null) inizio = tempo;
      var t = Math.min((tempo - inizio) / durata, 1);
      var valore = Math.round(fine * (1 - Math.pow(1 - t, 3)));
      elemento.textContent = formato.format(valore);
      if (t < 1) requestAnimationFrame(passo);
    }
    requestAnimationFrame(passo);
  }

  // Comparsa morbida degli elementi quando entrano in vista, uno dopo l'altro
  var daMostrare = document.querySelectorAll("[data-entra]");
  var numeri = document.querySelectorAll("[data-conta]");

  if (!("IntersectionObserver" in window)) {
    daMostrare.forEach(function (el) { el.classList.add("visibile"); });
    return;
  }

  var osservatore = new IntersectionObserver(function (voci) {
    var ritardo = 0;
    voci.forEach(function (voce) {
      if (!voce.isIntersecting) return;
      var el = voce.target;
      el.style.transitionDelay = ritardo + "ms";
      ritardo += 80;
      el.classList.add("visibile");
      el.querySelectorAll("[data-conta]").forEach(conta);
      osservatore.unobserve(el);
    });
  }, { rootMargin: "0px 0px -10% 0px", threshold: 0.12 });

  daMostrare.forEach(function (el) { osservatore.observe(el); });
  numeri.forEach(function (n) {
    if (!n.closest("[data-entra]")) conta(n);
  });
})();

// Modulo di contatto: invio senza ricaricare la pagina
(function () {
  "use strict";
  var modulo = document.querySelector("[data-modulo]");
  if (!modulo) return;
  var esito = modulo.querySelector("[data-esito]");

  // Email senza punto dopo la @ (es. mario@gmail): messaggio chiaro in italiano invece di quello generico del browser
  var campoEmail = modulo.querySelector("#email");
  campoEmail.addEventListener("input", function () { campoEmail.setCustomValidity(""); });
  campoEmail.addEventListener("invalid", function () {
    if (campoEmail.validity.patternMismatch) {
      campoEmail.setCustomValidity("Controlla l'indirizzo email: sembra incompleto, es. nome@azienda.it");
    }
  });

  modulo.addEventListener("submit", function (evento) {
    evento.preventDefault();

    // Campo trappola per lo spam: se è compilato, il messaggio non parte
    if (modulo.querySelector("#sito").value) return;

    // La chiave del servizio arriva da js/chiave-modulo.js (escluso da git): senza chiave il modulo non è attivo
    var indirizzo = modulo.getAttribute("action");
    var chiave = modulo.querySelector("[name=access_key]");
    chiave.value = window.CHIAVE_MODULO || "";
    if (!indirizzo || !chiave.value) {
      esito.textContent = "Il modulo non è ancora attivo. Nel frattempo scriveteci a info@gsa-servizi.com.";
      return;
    }

    var pulsante = modulo.querySelector("button[type=submit]");
    pulsante.disabled = true;
    esito.textContent = "Invio in corso...";

    fetch(indirizzo, {
      method: "POST",
      body: new FormData(modulo),
      headers: { Accept: "application/json" }
    })
      .then(function (risposta) {
        if (!risposta.ok) throw new Error(String(risposta.status));
        modulo.reset();
        esito.textContent = "Grazie, il messaggio è stato inviato. Vi risponderemo al più presto.";
      })
      .catch(function () {
        esito.textContent = "Il messaggio non è partito. Riprovate, oppure scriveteci a info@gsa-servizi.com.";
      })
      .then(function () {
        pulsante.disabled = false;
      });
  });
})();

// Galleria dei progetti: foto corrente al centro, con la precedente e la successiva ai lati.
// Si scorre con il dito, le frecce, la tastiera o un clic sulle foto ai lati, e gira in tondo.
// Senza JavaScript la galleria resta una fila di foto da scorrere di lato.
(function () {
  "use strict";
  var carosello = document.querySelector("[data-carosello]");
  if (!carosello) return;
  var binario = carosello.querySelector("[data-binario]");
  var conto = carosello.querySelector("[data-conto]");
  var originali = Array.prototype.slice.call(binario.children);
  var totale = originali.length;
  var COPIE = 2; // foto ripetute a ogni estremo: così anche la prima e l'ultima hanno una vicina per lato

  if (totale < 2) return;
  carosello.querySelector("[data-comandi]").hidden = false;

  function copia(diapositiva) {
    var c = diapositiva.cloneNode(true);
    c.setAttribute("aria-hidden", "true");
    return c;
  }
  originali.slice(-COPIE).forEach(function (d) { binario.insertBefore(copia(d), originali[0]); });
  originali.slice(0, COPIE).forEach(function (d) { binario.appendChild(copia(d)); });

  // Da qui in poi "posto" è la posizione nella fila, copie comprese
  var fila = Array.prototype.slice.call(binario.children);
  var posto = COPIE;

  function progetto(p) { return (p - COPIE + totale) % totale; }

  // Scorrimento che porta al centro la foto nel posto p
  function centro(p) {
    var foto = fila[p].getBoundingClientRect(); // misure con i decimali: ai lati restano gli stessi pixel
    var vista = binario.getBoundingClientRect();
    var x = binario.scrollLeft + foto.left + foto.width / 2 - vista.left - vista.width / 2;
    return Math.max(0, Math.min(x, binario.scrollWidth - binario.clientWidth));
  }

  function mostra(p) {
    posto = p;
    var testo = progetto(p) + 1 + " di " + totale;
    if (conto.textContent !== testo) conto.textContent = testo;
    fila.forEach(function (d, n) { d.classList.toggle("fuori", progetto(n) !== progetto(p)); });
  }

  function saltaA(p) {
    mostra(p);
    binario.scrollTo({ left: centro(p), behavior: "instant" });
  }

  // Se la foto al centro è una copia, passa all'originale: sono identiche e il salto non si vede
  function tornaAgliOriginali() {
    var originale = progetto(posto) + COPIE;
    if (originale !== posto) saltaA(originale);
  }

  function vaiA(p) {
    mostra(p);
    binario.scrollTo({ left: centro(p) });
  }
  function sposta(passo) {
    tornaAgliOriginali();
    vaiA(posto + passo);
  }

  carosello.querySelector("[data-precedente]").addEventListener("click", function () { sposta(-1); });
  carosello.querySelector("[data-successivo]").addEventListener("click", function () { sposta(1); });
  fila.forEach(function (d, p) {
    d.querySelector("picture").addEventListener("click", function () {
      if (p !== posto) vaiA(p);
    });
  });
  binario.addEventListener("keydown", function (evento) {
    if (evento.key === "ArrowLeft") { evento.preventDefault(); sposta(-1); }
    if (evento.key === "ArrowRight") { evento.preventDefault(); sposta(1); }
  });

  // A scorrimento finito (e dito alzato): la foto corrente è la più vicina al centro.
  // "Finito" = fermo da 120 ms e da 10 fotogrammi, così un rallentamento del browser non sembra un arrivo
  var controllo = 0;
  var dito = false;
  function aspettaFine() {
    cancelAnimationFrame(controllo);
    if (dito) return;
    var ultima = binario.scrollLeft;
    var inizio = performance.now();
    var fotogrammi = 0;
    controllo = requestAnimationFrame(function controlla() {
      if (binario.scrollLeft !== ultima) {
        ultima = binario.scrollLeft;
        inizio = performance.now();
        fotogrammi = 0;
      }
      fotogrammi += 1;
      if (fotogrammi < 10 || performance.now() - inizio < 120) {
        controllo = requestAnimationFrame(controlla);
        return;
      }
      var distanze = fila.map(function (_, p) { return Math.abs(centro(p) - ultima); });
      mostra(distanze.indexOf(Math.min.apply(null, distanze)));
      if (distanze[posto] > 0.75) saltaA(posto); // l'animazione a volte si ferma un pixel prima
      tornaAgliOriginali();
    });
  }
  binario.addEventListener("scroll", aspettaFine, { passive: true });
  binario.addEventListener("touchstart", function () { dito = true; cancelAnimationFrame(controllo); }, { passive: true });
  ["touchend", "touchcancel"].forEach(function (nome) {
    binario.addEventListener(nome, function (evento) { dito = evento.touches.length > 0; aspettaFine(); }, { passive: true });
  });

  // Solo se cambia la larghezza: sui telefoni l'altezza cambia anche quando sparisce la barra del browser
  var larghezza = binario.clientWidth;
  window.addEventListener("resize", function () {
    if (binario.clientWidth === larghezza) return;
    larghezza = binario.clientWidth;
    saltaA(posto);
  });

  // Quando la galleria arriva in vista carica tutte le foto, così nel giro non si vedono vuoti
  if ("IntersectionObserver" in window) {
    var vista = new IntersectionObserver(function (voci) {
      if (!voci.some(function (v) { return v.isIntersecting; })) return;
      binario.querySelectorAll("img").forEach(function (img) { img.loading = "eager"; });
      vista.disconnect();
    });
    vista.observe(binario);
  }

  saltaA(COPIE);
})();
