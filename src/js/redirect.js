// Root page: send the visitor to the saved language, else the browser language, else English.
(function () {
  var supported = ['kk', 'ru', 'en'];
  var lang = null;
  try {
    var saved = localStorage.getItem('lang');
    if (supported.indexOf(saved) !== -1) lang = saved;
  } catch (e) {}
  if (!lang) {
    var prefs = navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || ''];
    for (var i = 0; i < prefs.length && !lang; i++) {
      var code = String(prefs[i]).slice(0, 2).toLowerCase();
      if (supported.indexOf(code) !== -1) lang = code;
    }
  }
  location.replace('/' + (lang || 'en') + '/');
})();
