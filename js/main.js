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

  modulo.addEventListener("submit", function (evento) {
    evento.preventDefault();

    // Campo trappola per lo spam: se è compilato, il messaggio non parte
    if (modulo.querySelector("#sito").value) return;

    var indirizzo = modulo.getAttribute("action");
    if (!indirizzo) {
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
