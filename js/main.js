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

// Galleria dei progetti: frecce, clic sulle foto, conteggio e tastiera.
// Senza JavaScript la galleria resta una fila di foto da scorrere di lato.
(function () {
  "use strict";
  var carosello = document.querySelector("[data-carosello]");
  if (!carosello) return;
  var binario = carosello.querySelector("[data-binario]");
  var diapositive = Array.prototype.slice.call(binario.children);
  var conto = carosello.querySelector("[data-conto]");
  var precedente = carosello.querySelector("[data-precedente]");
  var successivo = carosello.querySelector("[data-successivo]");
  var corrente = 0;

  if (diapositive.length < 2) return;
  carosello.querySelector("[data-comandi]").hidden = false;

  // Posizione di scorrimento che porta la foto i al margine sinistro
  // (le ultime si fermano dove finisce la fila)
  function posizione(i) {
    var fine = binario.scrollWidth - binario.clientWidth;
    return Math.min(diapositive[i].offsetLeft - diapositive[0].offsetLeft, fine);
  }

  function mostra(i) {
    var freccia = document.activeElement;
    corrente = Math.max(0, Math.min(diapositive.length - 1, i));
    conto.textContent = corrente + 1 + " di " + diapositive.length;
    precedente.disabled = corrente === 0;
    successivo.disabled = corrente === diapositive.length - 1;
    // Alla prima e all'ultima foto la freccia usata sparisce: il focus passa all'altra
    if (freccia === precedente && precedente.disabled) successivo.focus();
    if (freccia === successivo && successivo.disabled) precedente.focus();
    diapositive.forEach(function (d, n) { d.classList.toggle("fuori", n !== corrente); });
  }

  function vaiA(i) {
    mostra(i);
    binario.scrollTo({ left: posizione(corrente) });
  }

  precedente.addEventListener("click", function () { vaiA(corrente - 1); });
  successivo.addEventListener("click", function () { vaiA(corrente + 1); });
  diapositive.forEach(function (d, i) {
    d.querySelector("picture").addEventListener("click", function () {
      if (i !== corrente) vaiA(i);
    });
  });
  binario.addEventListener("keydown", function (evento) {
    if (evento.key === "ArrowLeft") { evento.preventDefault(); vaiA(corrente - 1); }
    if (evento.key === "ArrowRight") { evento.preventDefault(); vaiA(corrente + 1); }
  });

  // Dopo uno scorrimento con il dito o il mouse: la foto corrente è la più vicina al margine
  var attesa;
  binario.addEventListener("scroll", function () {
    clearTimeout(attesa);
    attesa = setTimeout(function () {
      var vicina = 0;
      diapositive.forEach(function (_, i) {
        var scarto = Math.abs(posizione(i) - binario.scrollLeft);
        if (scarto < Math.abs(posizione(vicina) - binario.scrollLeft)) vicina = i;
      });
      mostra(vicina);
    }, 120);
  }, { passive: true });
  window.addEventListener("resize", function () { vaiA(corrente); });
  mostra(0);
})();
