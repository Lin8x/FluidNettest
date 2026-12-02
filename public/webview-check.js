// Plain ES5 on purpose: runs on old browsers that can't load the app itself. If the app hasn't
// started after a few seconds and this browser lacks features the app needs, explain why
// instead of leaving a blank page (most often an outdated Android System WebView).
(function () {
  var modern = false;
  try {
    modern = typeof Promise !== "undefined" && typeof Object.hasOwn === "function" && typeof Array.prototype.at === "function";
  } catch (e) {}
  if (modern) return;
  setTimeout(function () {
    var app = document.getElementById("app");
    if (!app || app.childNodes.length) return;
    var android = /Android/.test(navigator.userAgent);
    app.innerHTML =
      '<div style="font:16px/1.5 sans-serif;max-width:32em;margin:15vh auto;padding:0 20px">' +
      "<h1 style=\"font-size:22px\">FluidNettest can't start</h1>" +
      (android
        ? "<p>Your phone's Android System WebView is too old. Update <b>Android System WebView</b> (or Google Chrome) in the Play Store, then open FluidNettest again.</p>"
        : "<p>This browser is too old. Update it, or use a current version of Chrome, Edge, Firefox or Safari.</p>") +
      "</div>";
  }, 4000);
})();
