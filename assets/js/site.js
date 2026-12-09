/* Esfera Investment Group: site behaviour (no frameworks, no build step). */
(function () {
  "use strict";

  /* ------------------------------------------------------------------
     FORM ROUTING
     The site has one form: the Investor Relations inquiry
     (/investor-relations/#inquire, data-form="inquiry").
     With HUBSPOT.portalId and HUBSPOT.formGuid set, it is sent to that
     HubSpot form (Forms v3 API). Field names in the HTML must match the
     HubSpot property names: firstname, lastname, email, phone,
     investment_interest, accredited_investor, message.
     If either value is empty it falls back to Formspree form maqgyzba.
     ------------------------------------------------------------------ */
  var FORMSPREE_URL = "https://formspree.io/f/maqgyzba";
  var HUBSPOT = { portalId: "245778750", formGuid: "9f54190f-cec8-4cb5-b60f-bda2d24ba1cf" }; /* form "Website Investor Inquiry" */

  /* ------------------------------------------------------------------
     SCHEDULING
     Any link with data-schedule opens the Calendly booking page in a new
     tab. Plain link, no embed script, so it works even when browsers
     block third-party scripts or cookies. Empty = links keep their href.
     ------------------------------------------------------------------ */
  var CALENDLY_URL = "https://calendly.com/aaron-esferafund/30min";

  /* 1. Header: solid once scrolled (only matters on pages with a dark hero) */
  var header = document.querySelector(".site-header");
  function onScroll() {
    if (header) header.classList.toggle("is-solid", window.scrollY > 24);
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  /* 2. Mobile menu */
  var toggle = document.getElementById("menu-toggle");
  var menu = document.getElementById("mobile-menu");
  var ICON_MENU = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="M3 7h18M3 12h18M3 17h18"/></svg>';
  var ICON_CLOSE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
  function setMenu(open) {
    menu.hidden = !open;
    toggle.setAttribute("aria-expanded", String(open));
    toggle.innerHTML = open ? ICON_CLOSE : ICON_MENU;
    document.body.classList.toggle("no-scroll", open);
    if (header) header.classList.toggle("menu-open", open);
  }
  if (toggle && menu) {
    toggle.addEventListener("click", function () { setMenu(menu.hidden); });
    menu.querySelectorAll("a").forEach(function (a) { a.addEventListener("click", function () { setMenu(false); }); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !menu.hidden) setMenu(false); });
  }

  /* 2b. Scheduling links -> Calendly in a new tab */
  if (CALENDLY_URL) {
    document.querySelectorAll("[data-schedule]").forEach(function (a) {
      a.setAttribute("href", CALENDLY_URL);
      a.setAttribute("target", "_blank");
      a.setAttribute("rel", "noopener");
    });
  }

  /* 3. Fade-in on scroll for elements with class="reveal" */
  var reveals = document.querySelectorAll(".reveal");
  if ("IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add("visible"); io.unobserve(e.target); }
      });
    }, { threshold: 0.08 });
    reveals.forEach(function (el) { io.observe(el); });
  } else {
    reveals.forEach(function (el) { el.classList.add("visible"); });
  }

  /* 4. Prefill the inquiry dropdown from links such as
        /investor-relations/?interest=horizon#inquire
     interest = fund-ii | horizon | performance | general (matches data-key on the options) */
  var params = new URLSearchParams(window.location.search);
  var interest = params.get("interest");
  var interestSel = document.querySelector('select[name="investment_interest"]');
  if (interest && interestSel) {
    Array.prototype.forEach.call(interestSel.options, function (o) { if (o.dataset.key === interest) interestSel.value = o.value; });
  }

  /* 5. Form submission */
  function hutk() {
    var m = document.cookie.match(/(?:^|; )hubspotutk=([^;]+)/);
    return m ? m[1] : undefined;
  }

  document.querySelectorAll("form[data-form]").forEach(function (form) {
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      if (!form.reportValidity()) return;
      var kind = form.dataset.form;
      var btn = form.querySelector('button[type="submit"]');
      var err = form.querySelector("[data-form-error]");
      var ok = form.parentNode.querySelector("[data-form-success]");
      var label = btn ? btn.innerHTML : "";

      var data = new FormData(form);
      if (data.get("_gotcha")) return; /* honeypot: only bots fill this hidden field */

      var req;
      if (HUBSPOT.portalId && HUBSPOT.formGuid) {
        var fields = [];
        data.forEach(function (value, name) {
          if (name.charAt(0) !== "_" && String(value).trim() !== "") fields.push({ name: name, value: String(value).trim() });
        });
        req = fetch("https://api.hsforms.com/submissions/v3/integration/submit/" + HUBSPOT.portalId + "/" + HUBSPOT.formGuid, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ fields: fields, context: { pageUri: window.location.href, pageName: document.title, hutk: hutk() } })
        });
      } else {
        data.set("form_type", kind);
        data.set("page", window.location.pathname);
        req = fetch(FORMSPREE_URL, { method: "POST", body: data, headers: { Accept: "application/json" } });
      }

      if (btn) { btn.disabled = true; btn.textContent = "Sending"; }
      if (err) err.hidden = true;
      req.then(function (res) {
        if (!res.ok) throw new Error("Form error " + res.status);
        form.hidden = true;
        if (ok) { ok.hidden = false; ok.setAttribute("tabindex", "-1"); ok.focus({ preventScroll: true }); }
        /* analytics hook: used once tracking is installed */
        if (window.dataLayer) window.dataLayer.push({ event: "form_submit", form_type: kind });
      }).catch(function () {
        if (err) err.hidden = false;
        if (btn) { btn.disabled = false; btn.innerHTML = label; }
      });
    });
  });

  /* 6. Footer year */
  document.querySelectorAll("[data-year]").forEach(function (el) { el.textContent = new Date().getFullYear(); });
})();
