/* jacknbauhs.com · the Contact and Sell Your Collection forms.
   They post to Mission Control (/forms/submit), which sends each entry to Jack's Telegram, photos included,
   and stores nothing. The limits below match Mission Control's config/site_forms.py. */
(function () {
  "use strict";
  var MAX_PHOTOS = 10, MAX_PHOTO = 10 * 1024 * 1024, MAX_TOTAL = 55 * 1024 * 1024;
  var EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  document.querySelectorAll("form[data-site-form]").forEach(function (form) {
    var status = form.querySelector(".form-status"), button = form.querySelector("button[type=submit]");
    var fallback = (window.SITE && window.SITE.email) || "";
    function say(text, cls) { status.textContent = text; status.className = "note form-status " + (cls || ""); }
    // A highlighted field clears as soon as it's filled in.
    ["input", "change"].forEach(function (ev) {
      form.addEventListener(ev, function (e) { if (e.target.getAttribute("aria-invalid") === "true") e.target.setAttribute("aria-invalid", "false"); });
    });

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var bad = null;
      form.querySelectorAll("[required]").forEach(function (f) {
        var v = (f.value || "").trim();
        var ok = f.type === "checkbox" ? f.checked : v !== "" && (f.type !== "email" || EMAIL.test(v));
        f.setAttribute("aria-invalid", ok ? "false" : "true");
        if (!ok && !bad) bad = f;
      });
      if (bad) { say("Please fill in the highlighted fields.", "err"); bad.focus(); return; }

      var files = form.photos && form.photos.files ? Array.prototype.slice.call(form.photos.files) : [];
      var total = files.reduce(function (n, f) { return n + f.size; }, 0);
      if (files.length > MAX_PHOTOS) { say("Up to " + MAX_PHOTOS + " photos, please.", "err"); return; }
      if (files.some(function (f) { return f.size > MAX_PHOTO; }) || total > MAX_TOTAL) {
        say("Those photos are too big. Each must be under 10 MB.", "err"); return;
      }

      button.disabled = true;
      say(files.length ? "Sending your photos…" : "Sending…", "");
      fetch(form.action, { method: "POST", body: new FormData(form) }).then(function (r) {
        return r.json().catch(function () { return {}; }).then(function (j) { return { ok: r.ok, msg: j.message }; });
      }).then(function (res) {
        if (res.ok) { form.reset(); say(res.msg || "Sent. We'll get back to you soon.", "ok"); }
        else say((res.msg || "That didn't go through.") + (fallback ? " You can also email " + fallback + "." : ""), "err");
      }).catch(function () {
        say("That didn't go through." + (fallback ? " Please email " + fallback + "." : " Please try again."), "err");
      }).then(function () { button.disabled = false; });
    });
  });
})();
