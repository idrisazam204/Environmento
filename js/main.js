(function () {
  "use strict";

  var reduceMotion = !!(window.matchMedia &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches);

  function initNavToggle() {
    var toggle = document.querySelector(".nav-toggle");
    var nav = document.getElementById("main-nav");
    if (!toggle || !nav) return;

    toggle.addEventListener("click", function () {
      var isOpen = nav.classList.toggle("is-open");
      toggle.setAttribute("aria-expanded", String(isOpen));
    });
    nav.addEventListener("click", function (event) {
      if (event.target.tagName === "A") {
        nav.classList.remove("is-open");
        toggle.setAttribute("aria-expanded", "false");
      }
    });
  }
  function initFooterYear() {
    var el = document.getElementById("current-year");
    if (el) el.textContent = String(new Date().getFullYear());
  }
  function initReveals() {
    var els = document.querySelectorAll(".reveal");
    if (!els.length) return;
    if (!("IntersectionObserver" in window)) {
      els.forEach(function (el) { el.classList.add("is-revealed"); });
      return;
    }
    els.forEach(function (el) {
      var i = 0, sib = el;
      while ((sib = sib.previousElementSibling)) {
        if (sib.classList.contains("reveal")) i++;
      }
      el.style.setProperty("--reveal-delay", i * 100 + "ms");
    });
    var io = new IntersectionObserver(function (entries, obs) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-revealed");
          obs.unobserve(entry.target);
        }
      });
    }, { threshold: 0.15 });
    els.forEach(function (el) { io.observe(el); });
  }
  function initAnimToggles() {
    var els = document.querySelectorAll(".env-anim");
    if (!els.length) return;
    if (!("IntersectionObserver" in window)) {
      els.forEach(function (el) { el.classList.add("is-visible"); });
      return;
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        entry.target.classList.toggle("is-visible", entry.isIntersecting);
      });
    }, { threshold: 0.1 });
    els.forEach(function (el) { io.observe(el); });
  }

  function initScrollHint() {
    if (!document.querySelector(".hero__scroll-hint")) return;
    window.addEventListener("scroll", function () {
      document.body.classList.add("has-scrolled");
    }, { once: true, passive: true });
  }

  function initHeroWords() {
    var h1 = document.querySelector(".hero__title");
    if (!h1 || reduceMotion) return;
    var label = h1.textContent.replace(/\s+/g, " ").trim();
    var n = 0;
    function word(i) {
      var s = document.createElement("span");
      s.className = "w";
      s.setAttribute("aria-hidden", "true");
      s.style.setProperty("--w", String(i));
      return s;
    }
    Array.prototype.slice.call(h1.childNodes).forEach(function (node) {
      if (node.nodeType === 3) {
        var frag = document.createDocumentFragment();
        node.textContent.split(/(\s+)/).forEach(function (part) {
          if (!part) return;
          if (/^\s+$/.test(part)) {
            frag.appendChild(document.createTextNode(part));
          } else {
            var s = word(n++);
            s.textContent = part;
            frag.appendChild(s);
          }
        });
        h1.replaceChild(frag, node);
      } else if (node.nodeType === 1) {
        var w = word(n++);
        h1.replaceChild(w, node);
        w.appendChild(node);
      }
    });
    h1.setAttribute("aria-label", label);
    h1.classList.add("is-split");
  }

  function initCountUps() {
    var els = document.querySelectorAll("[data-count]");
    if (!els.length || reduceMotion || !window.requestAnimationFrame) return;
    els.forEach(function (el) {
      var target = parseFloat(el.getAttribute("data-count"));
      var suffix = el.getAttribute("data-suffix") || "";
      if (isNaN(target)) return;

      var sr = document.createElement("span");
      sr.className = "visually-hidden";
      sr.textContent = el.textContent;
      var shown = document.createElement("span");
      shown.setAttribute("aria-hidden", "true");
      shown.textContent = "0" + suffix;
      el.textContent = "";
      el.appendChild(sr);
      el.appendChild(shown);

      var holder = el.closest(".hero-enter") || el;
      var delay = (parseFloat(getComputedStyle(holder).animationDelay) || 0) * 1000;
      var duration = 1400;
      setTimeout(function () {
        var start = null;
        function tick(now) {
          if (start === null) start = now;
          var t = Math.min((now - start) / duration, 1);
          var eased = 1 - Math.pow(1 - t, 4);
          shown.textContent = Math.round(target * eased) + suffix;
          if (t < 1) requestAnimationFrame(tick);
        }
        requestAnimationFrame(tick);
      }, delay);
    });
  }

  initHeroWords();

  document.addEventListener("DOMContentLoaded", function () {
    initNavToggle();
    initFooterYear();
    initReveals();
    initAnimToggles();
    initScrollHint();
    initCountUps();
  });
})();
