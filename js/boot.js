// Dear Days: startup safety net (classic script, runs before the app module).
// If the app never replaces the "Loading" message, tell the person what to check.
(function () {
  function fail() {
    var boot = document.querySelector(".boot");
    if (boot) {
      boot.textContent = "Dear Days couldn't start. Open the browser console (F12) for details. The usual cause is js/config.js still containing placeholder values.";
    }
  }
  window.addEventListener("error", fail);
  setTimeout(fail, 8000);
})();
