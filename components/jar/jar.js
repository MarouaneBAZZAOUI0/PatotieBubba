// Our jar component: short post-it notes to each other.
// Red notes are from her, blue notes from him. Saved in the database under "notes".

App.components.jar = function(root){

  var MAX = 150;        // longest note, in characters
  var SHOW_FIRST = 6;   // notes shown before "Show all"
  var WHO = { her: { label: 'Her' }, him: { label: 'Him' } };

  // ---------- Layout of the component ----------
  root.classList.add('jar');
  root.innerHTML =
    '<header class="jar-head">' +
      '<h2>Our jar <span class="jar-n">0</span></h2>' +
      '<button class="jar-add" type="button">+ Add a note</button>' +
    '</header>' +
    '<div class="jar-grid"></div>' +
    '<button class="jar-more" type="button" hidden></button>' +
    '<dialog>' +
      '<form novalidate>' +
        '<h3>New note</h3>' +
        '<label id="jar-who-label">From</label>' +
        '<div class="jar-who" role="radiogroup" aria-labelledby="jar-who-label">' +
          '<button type="button" class="who her" role="radio" data-who="her">Her</button>' +
          '<button type="button" class="who him" role="radio" data-who="him">Him</button>' +
        '</div>' +
        '<label for="jar-text">Note</label>' +
        '<textarea id="jar-text" rows="4" maxlength="' + MAX + '" placeholder="The way you laughed at the beach today…"></textarea>' +
        '<div class="jar-foot"><p class="jar-err" role="alert"></p><span class="jar-count">0 / ' + MAX + '</span></div>' +
        '<div class="jar-actions"><button type="button" class="ghost cancel">Cancel</button><button type="submit" class="primary">Stick it</button></div>' +
      '</form>' +
    '</dialog>';
  var q = function(sel){ return root.querySelector(sel); };

  // ---------- State ----------
  var notes = {}, lastSig = '', showAll = false;
  var who = App.local('jar_who') || null; // remembered on this phone

  // ---------- Helpers ----------
  function pad(n){ return (n < 10 ? '0' : '') + n; }
  function today(){ var d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth()+1) + '-' + pad(d.getDate()); }
  function nice(s){
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || ''); if(!m) return '';
    return new Date(+m[1], +m[2]-1, +m[3]).toLocaleDateString('en-GB', {day:'numeric', month:'short', year:'numeric'});
  }
  function el(tag, cls, text){ var e = document.createElement(tag); if(cls) e.className = cls; if(text != null) e.textContent = text; return e; }
  function valid(n){ return n && typeof n.t === 'string' && WHO[n.w]; }

  // ---------- Saving ----------
  function write(method, id, body){
    if(App.hasDb) App.api(method, '/notes/' + id, body).catch(function(){});
    else App.local('notes', notes);
  }
  function pull(){
    if(!App.hasDb || App.busy() || document.hidden) return;
    App.api('GET', '/notes').then(function(j){ if(App.busy()) return; notes = j || {}; render(); }).catch(function(){});
  }

  function add(w, t){
    var id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    notes[id] = { w: w, t: t, at: today(), c: Date.now() };
    render(); write('PUT', id, notes[id]);
  }
  function remove(id){ delete notes[id]; render(); write('DELETE', id); }

  // ---------- Drawing ----------
  function postIt(id, n){
    var card = el('article', 'note ' + n.w);
    var del = el('button', 'note-del', '×'); del.type = 'button';
    del.setAttribute('aria-label', 'Delete note from ' + WHO[n.w].label.toLowerCase());
    var timer;
    del.addEventListener('click', function(){ // tap twice to delete
      if(del.classList.contains('arm')){ clearTimeout(timer); remove(id); return; }
      del.classList.add('arm'); del.textContent = 'Delete?';
      timer = setTimeout(function(){ del.classList.remove('arm'); del.textContent = '×'; }, 3000);
    });
    card.appendChild(del);
    card.appendChild(el('p', 'note-text', n.t));
    var foot = el('footer', 'note-foot');
    foot.appendChild(el('time', null, nice(n.at)));
    foot.appendChild(el('span', 'note-who', '— ' + WHO[n.w].label.toLowerCase()));
    card.appendChild(foot);
    return card;
  }

  function render(){
    var sig = JSON.stringify(notes) + showAll; if(sig === lastSig) return; lastSig = sig;
    var ids = Object.keys(notes).filter(function(k){ return valid(notes[k]); })
      .sort(function(a, b){ return (notes[b].c || 0) - (notes[a].c || 0); }); // newest first
    q('.jar-n').textContent = ids.length;

    var grid = q('.jar-grid'); grid.textContent = '';
    var shown = showAll ? ids : ids.slice(0, SHOW_FIRST);
    shown.forEach(function(k){ grid.appendChild(postIt(k, notes[k])); });
    if(!ids.length) grid.appendChild(el('p', 'jar-empty', 'The jar is empty. Add the first note.'));

    var more = q('.jar-more');
    more.hidden = ids.length <= SHOW_FIRST;
    more.textContent = showAll ? 'Show less' : 'Show all (' + ids.length + ')';
  }

  q('.jar-more').addEventListener('click', function(){ showAll = !showAll; render(); });

  // ---------- Add-note form ----------
  var dlg = q('dialog'), text = q('#jar-text');
  function setWho(w){
    who = w;
    Array.prototype.forEach.call(root.querySelectorAll('.who'), function(b){
      b.setAttribute('aria-checked', b.dataset.who === w ? 'true' : 'false');
    });
  }
  Array.prototype.forEach.call(root.querySelectorAll('.who'), function(b){
    b.addEventListener('click', function(){ setWho(b.dataset.who); q('.jar-err').textContent = ''; text.focus(); });
  });
  function updateCount(){ q('.jar-count').textContent = text.value.length + ' / ' + MAX; }
  text.addEventListener('input', updateCount);

  q('.jar-add').addEventListener('click', function(){
    setWho(who); text.value = ''; updateCount(); q('.jar-err').textContent = '';
    if(dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', '');
    (who ? text : root.querySelector('.who')).focus();
  });
  function close(){ if(dlg.close) dlg.close(); else dlg.removeAttribute('open'); }
  q('.cancel').addEventListener('click', close);
  q('form').addEventListener('submit', function(ev){
    ev.preventDefault();
    var t = text.value.trim();
    if(!who){ q('.jar-err').textContent = 'Choose who it’s from.'; return; }
    if(!t){ q('.jar-err').textContent = 'Write something first.'; text.focus(); return; }
    App.local('jar_who', who);
    add(who, t.slice(0, MAX)); close();
  });

  // ---------- Start ----------
  if(App.hasDb){
    render(); pull(); setInterval(pull, 4000);
    document.addEventListener('visibilitychange', pull);
  } else {
    notes = App.local('notes') || {};
    render();
  }
};
