// Dear Days: runs before the app. (1) Applies the saved theme so there is no flash.
// (2) If the app never starts, tells the person what to check.
(function () {
  var pref = "system";
  try { pref = localStorage.getItem("dd-theme") || "system"; } catch (e) {}
  var dark = pref === "dark" || (pref === "system" && matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.dataset.theme = dark ? "dark" : "light";

  function fail() {
    var boot = document.querySelector(".boot");
    if (boot) {
      boot.textContent = "Dear Days couldn't start. Open the browser console (F12) for details. The usual cause is js/config.js still containing placeholder values.";
    }
  }
  window.addEventListener("error", fail);
  setTimeout(fail, 8000);
})();
