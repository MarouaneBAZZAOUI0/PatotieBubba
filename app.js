// Shared code that every component can use:
//   App.config        settings from config.js
//   App.api(...)      read and write the shared database
//   App.hasDb         true once the database address is set in config.js
//   App.local(...)    save on this phone only (used until the database is set up)
//   App.copy(...)     copy text and show a message
//   App.toast(...)    show a short message at the bottom
//
// A component is a file that does:  App.components.NAME = function(root){ ... }
// and it appears wherever index.html has <section data-component="NAME">.

window.App = (function(){
  var C = window.LIST_CONFIG || {};
  var DB = String(C.firebaseUrl || '').trim().replace(/\/+$/, '');
  var LIST = String(C.listName || 'ours').replace(/[^a-z0-9_-]/gi, '') || 'ours';
  var pending = 0, toastTimer;

  function toast(text){
    var t = document.getElementById('toast'); if(!t) return;
    t.textContent = text; t.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(function(){ t.classList.remove('show'); }, 2200);
  }

  // path is inside this list, e.g. '/items' or '/items/abc'
  function api(method, path, body){
    if(!DB) return Promise.reject(new Error('No database set in config.js'));
    var saving = method !== 'GET'; // only saves count as busy, so reads never block each other
    if(saving) pending++;
    return fetch(DB + '/lists/' + LIST + path + '.json', {
      method: method, headers: {'Content-Type': 'application/json'},
      body: body === undefined ? undefined : JSON.stringify(body)
    }).then(function(r){ if(!r.ok) throw new Error(r.status); return r.json(); })
      .then(function(j){ if(saving) pending--; return j; },
            function(e){ if(saving) pending--; if(saving) toast('Couldn’t save. Check your connection.'); throw e; });
  }

  function local(key, value){
    key = 'ourlist_' + LIST + '_' + key;
    try{
      if(value === undefined) return JSON.parse(localStorage.getItem(key) || 'null');
      localStorage.setItem(key, JSON.stringify(value));
    }catch(e){ return null; }
  }

  function copy(text, okMessage){
    function fallback(){
      var ta = document.createElement('textarea'); ta.value = text;
      ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      try{ document.execCommand('copy'); toast(okMessage); }catch(e){ toast('Couldn’t copy on this browser.'); }
      ta.remove();
    }
    if(navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(function(){ toast(okMessage); }, fallback);
    else fallback();
  }

  return {
    config: C, hasDb: !!DB, api: api, local: local, copy: copy, toast: toast,
    busy: function(){ return pending > 0; }, // true while a save is on its way
    components: {}
  };
})();

// Start every component placed in index.html
document.addEventListener('DOMContentLoaded', function(){
  var title = App.config.title || 'Our list';
  document.title = title;
  var h = document.getElementById('title'); if(h) h.textContent = title;

  document.querySelectorAll('[data-component]').forEach(function(root){
    var start = App.components[root.dataset.component];
    if(!start){ root.textContent = 'Missing component "' + root.dataset.component + '". Check its script line in index.html.'; return; }
    try{ start(root); }
    catch(e){ root.textContent = 'The ' + root.dataset.component + ' couldn\u2019t start: ' + e.message; console.error(e); }
  });
});