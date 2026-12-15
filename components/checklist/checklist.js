// Checklist component: tasks grouped by category, a hidden Done section,
// an add-task form, editable comments and done dates, and copy buttons.
// Categories come from config.js. Tasks are saved in the database under "items".

App.components.checklist = function(root){

  // ---------- Settings ----------
  var DEFAULT_CATS = [ // used only if config.js has no categories
    { id: "dates", name: "Dates", emoji: "🍓" },
    { id: "food", name: "Food", emoji: "🍣" },
    { id: "trips", name: "Trips", emoji: "✈️" },
    { id: "home", name: "At home", emoji: "🏠" },
    { id: "adventures", name: "Adventures", emoji: "🎢" }
  ];
  var CATS = (Array.isArray(App.config.categories) ? App.config.categories : [])
    .filter(function(c){ return c && c.id && c.name; });
  if(!CATS.length) CATS = DEFAULT_CATS;
  var OTHER = { id: null, name: 'Other', emoji: '📌' };
  var PICKS = ['💗','🍓','🍣','🎬','✈️','🌅','🏖️','🎢','🍕','☕','🎁','📸'];

  // ---------- Layout of the component ----------
  root.classList.add('checklist');
  root.innerHTML =
    '<div class="bar">' +
      '<p class="sub"></p>' +
      '<div class="copy">' +
        '<button class="pill copyLink" type="button">Copy link</button>' +
        '<button class="pill copyText" type="button">Copy as text</button>' +
      '</div>' +
    '</div>' +
    '<button class="addMain" type="button">+ Add a task</button>' +
    '<div class="cats"></div>' +
    '<div><button class="doneToggle" type="button" aria-expanded="false">' +
      '<span>Done <span class="n doneN">0</span></span><span class="chev">▼</span>' +
    '</button></div>' +
    '<div class="doneWrap" hidden><ul class="doneList"></ul></div>' +
    '<dialog>' +
      '<form novalidate>' +
        '<h3>New task</h3>' +
        '<label>Category</label><div class="chips" role="radiogroup" aria-label="Category"></div>' +
        '<label for="cl-emoji">Pick one emoji</label>' +
        '<div class="emrow"><input id="cl-emoji" class="fEmoji" autocomplete="off" maxlength="16" placeholder="?"><div class="emrow picks"></div></div>' +
        '<label for="cl-title">Title</label><input id="cl-title" class="fTitle" maxlength="80" autocomplete="off" placeholder="Sushi night">' +
        '<label for="cl-note">Comment</label><textarea id="cl-note" class="fNote" rows="2" maxlength="300" placeholder="That new place near the beach"></textarea>' +
        '<p class="err" role="alert"></p>' +
        '<div class="actions"><button type="button" class="ghost cancel">Cancel</button><button type="submit" class="primary">Add</button></div>' +
      '</form>' +
    '</dialog>';
  var q = function(sel){ return root.querySelector(sel); };

  // ---------- State ----------
  var items = {}, lastSig = '', addCat = null, editing = false;

  // ---------- Helpers ----------
  function pad(n){ return (n < 10 ? '0' : '') + n; }
  function today(){ var d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth()+1) + '-' + pad(d.getDate()); }
  function nice(s){
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || ''); if(!m) return '';
    return new Date(+m[1], +m[2]-1, +m[3]).toLocaleDateString('en-GB', {day:'numeric', month:'short', year:'numeric'});
  }
  function catOf(it){ for(var i = 0; i < CATS.length; i++) if(CATS[i].id === it.cat) return CATS[i]; return null; }
  function el(tag, cls, text){ var e = document.createElement(tag); if(cls) e.className = cls; if(text != null) e.textContent = text; return e; }
  function valid(it){ return it && typeof it.t === 'string'; }
  function oneEmoji(s){
    s = (s || '').trim(); if(!s) return false;
    if(!/\p{Extended_Pictographic}|\p{Regional_Indicator}/u.test(s)) return false;
    if(window.Intl && Intl.Segmenter) return Array.from(new Intl.Segmenter().segment(s)).length === 1;
    return s.length <= 8;
  }
  function pos(k){ var it = items[k]; return typeof it.o === 'number' ? it.o : (it.c || 0); } // list order
  function byCreated(a, b){ return pos(a) - pos(b); }
  function byDoneDate(a, b){ return (items[b].at || '').localeCompare(items[a].at || ''); }

  // ---------- Saving ----------
  function write(method, id, body){
    if(App.hasDb) App.api(method, '/items/' + id, body).catch(function(){});
    else App.local('items', items);
  }
  function pull(){
    if(!App.hasDb || App.busy() || document.hidden) return;
    App.api('GET', '/items').then(function(j){ if(App.busy()) return; items = j || {}; render(); }).catch(function(){});
  }

  // ---------- Actions ----------
  function add(cat, e, t, n){
    var id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    items[id] = {cat: cat, e: e, t: t, n: n, d: false, at: null, c: Date.now()};
    render(); write('PUT', id, items[id]);
  }
  function setDone(id, done){
    var it = items[id]; if(!it) return;
    it.d = done; it.at = done ? today() : null;
    render(); write('PATCH', id, {d: done, at: it.at});
  }
  function setDate(id, val){
    var it = items[id]; if(!it || !/^\d{4}-\d{2}-\d{2}$/.test(val)) return;
    it.at = val; render(); write('PATCH', id, {at: val});
  }
  // swap a task with its neighbour in the same category (dir: -1 up, +1 down)
  function move(id, dir, list){
    var i = list.indexOf(id), j = i + dir; if(i < 0 || j < 0 || j >= list.length) return;
    var other = list[j], a = pos(id), b = pos(other);
    if(a === b) b = a + dir; // keep them distinct
    items[id].o = b; items[other].o = a;
    render(); write('PATCH', id, {o: b}); write('PATCH', other, {o: a});
  }
  function remove(id){ delete items[id]; render(); write('DELETE', id); }

  // Edit a task's title ('t') or comment ('n') in place.
  // Save by tapping outside or pressing Enter; Esc cancels. A title can't be left empty.
  function editField(id, node, field){
    var it = items[id]; if(!it || editing) return;
    editing = true;
    var isTitle = field === 't';
    var box = isTitle ? el('input', 'titleEdit') : el('textarea', 'noteEdit');
    if(!isTitle) box.rows = 2;
    box.value = it[field] || ''; box.maxLength = isTitle ? 80 : 300;
    box.placeholder = isTitle ? 'Task title' : 'Write a comment';
    box.setAttribute('aria-label', (isTitle ? 'Title of ' : 'Comment for ') + it.t);
    var cancelled = false;
    box.addEventListener('keydown', function(ev){
      if(ev.key === 'Enter' && !ev.shiftKey){ ev.preventDefault(); box.blur(); }
      if(ev.key === 'Escape'){ cancelled = true; box.blur(); }
    });
    box.addEventListener('blur', function(){
      editing = false;
      var val = box.value.trim();
      if(!cancelled && items[id] && !(isTitle && !val) && val !== (items[id][field] || '')){
        items[id][field] = val; var patch = {}; patch[field] = val; write('PATCH', id, patch);
      }
      lastSig = ''; render();
    });
    node.replaceWith(box); box.focus(); box.setSelectionRange(box.value.length, box.value.length);
  }
  function editable(node, label, onEdit){
    node.tabIndex = 0; node.setAttribute('role', 'button'); node.setAttribute('aria-label', label);
    node.addEventListener('click', onEdit);
    node.addEventListener('keydown', function(ev){ if(ev.key === 'Enter' || ev.key === ' '){ ev.preventDefault(); onEdit(); } });
  }

  // ---------- Drawing ----------
  function delButton(id, it){
    var b = el('button', 'del', '×'); b.type = 'button'; b.setAttribute('aria-label', 'Delete ' + it.t);
    var timer;
    b.addEventListener('click', function(){ // tap twice to delete
      if(b.classList.contains('arm')){ clearTimeout(timer); remove(id); return; }
      b.classList.add('arm'); b.textContent = 'Delete?';
      timer = setTimeout(function(){ b.classList.remove('arm'); b.textContent = '×'; }, 3000);
    });
    return b;
  }

  function moveButtons(id, it, list){
    var box = el('div', 'move'), i = list.indexOf(id);
    [[-1, '\u25b2', 'Move up: '], [1, '\u25bc', 'Move down: ']].forEach(function(m){
      var b = el('button', null, m[1]); b.type = 'button'; b.setAttribute('aria-label', m[2] + it.t);
      b.disabled = (m[0] < 0 && i === 0) || (m[0] > 0 && i === list.length - 1);
      b.addEventListener('click', function(){ move(id, m[0], list); });
      box.appendChild(b);
    });
    return box;
  }

  function taskRow(id, it, done, list){
    var li = el('li', 'task' + (done ? ' is-done' : ''));

    var ck = el('button', 'check', done ? '✓' : ''); ck.type = 'button';
    ck.setAttribute('role', 'checkbox'); ck.setAttribute('aria-checked', done ? 'true' : 'false');
    ck.setAttribute('aria-label', (done ? 'Mark not done: ' : 'Mark done: ') + it.t);
    ck.addEventListener('click', function(){ setDone(id, !done); });

    var txt = el('div', 'txt');
    var title = el('b', 'title', it.t);
    editable(title, 'Edit title: ' + it.t, function(){ editField(id, title, 't'); });
    txt.appendChild(title);
    var note = el('p', 'note' + (it.n ? '' : ' none'), it.n || 'Add a comment');
    editable(note, 'Edit comment for ' + it.t, function(){ editField(id, note, 'n'); });
    txt.appendChild(note);

    if(done){
      var meta = el('div', 'meta');
      var di = el('input', 'date'); di.type = 'date'; di.value = it.at || '';
      di.setAttribute('aria-label', 'Date done for ' + it.t);
      di.addEventListener('change', function(){ setDate(id, di.value); });
      var c = catOf(it);
      meta.appendChild(di); meta.appendChild(el('small', null, c ? c.emoji + ' ' + c.name : 'Other'));
      txt.appendChild(meta);
    }

    li.appendChild(ck); li.appendChild(el('span', 'emo', it.e || '✨')); li.appendChild(txt);
    if(!done) li.appendChild(moveButtons(id, it, list));
    li.appendChild(delButton(id, it));
    return li;
  }

  function render(){
    if(editing) return;
    var sig = JSON.stringify(items); if(sig === lastSig) return; lastSig = sig;

    var ids = Object.keys(items).filter(function(k){ return valid(items[k]); });
    var todo = ids.filter(function(k){ return !items[k].d; }).sort(byCreated);
    var done = ids.filter(function(k){ return items[k].d; }).sort(byDoneDate);

    q('.sub').textContent = todo.length + ' to do · ' + done.length + ' done';
    q('.doneN').textContent = done.length;

    var wrap = q('.cats'); wrap.textContent = '';
    var groups = CATS.slice();
    if(todo.some(function(k){ return !catOf(items[k]); })) groups.push(OTHER);
    groups.forEach(function(cat){
      var mine = todo.filter(function(k){ var c = catOf(items[k]); return cat === OTHER ? !c : c === cat; });
      var sec = el('section', 'cat'), h = el('header');
      h.appendChild(el('span', 'ce', cat.emoji || ''));
      h.appendChild(el('h2', null, cat.name));
      h.appendChild(el('span', 'n', mine.length));
      if(cat !== OTHER){
        var p = el('button', 'plus', '+'); p.type = 'button'; p.setAttribute('aria-label', 'Add to ' + cat.name);
        p.addEventListener('click', function(){ openAdd(cat); });
        h.appendChild(p);
      }
      sec.appendChild(h);
      var ul = el('ul');
      mine.forEach(function(k){ ul.appendChild(taskRow(k, items[k], false, mine)); });
      if(!mine.length) ul.appendChild(el('li', 'empty', 'Nothing here yet. Tap + to add something.'));
      sec.appendChild(ul); wrap.appendChild(sec);
    });

    var dl = q('.doneList'); dl.textContent = '';
    done.forEach(function(k){ dl.appendChild(taskRow(k, items[k], true)); });
    if(!done.length) dl.appendChild(el('li', 'empty', 'Nothing done yet.'));
  }

  // ---------- Add-task form ----------
  var dlg = q('dialog');
  function pickCat(cat){
    addCat = cat;
    Array.prototype.forEach.call(q('.chips').children, function(b){
      b.setAttribute('aria-checked', cat && b.dataset.id === cat.id ? 'true' : 'false');
    });
  }
  CATS.forEach(function(cat){
    var b = el('button', 'chip', (cat.emoji ? cat.emoji + ' ' : '') + cat.name); b.type = 'button';
    b.setAttribute('role', 'radio'); b.dataset.id = cat.id;
    b.addEventListener('click', function(){ pickCat(cat); q('.err').textContent = ''; });
    q('.chips').appendChild(b);
  });
  PICKS.forEach(function(e){
    var b = el('button', 'pk', e); b.type = 'button'; b.setAttribute('aria-label', 'Use ' + e);
    b.addEventListener('click', function(){ q('.fEmoji').value = e; q('.err').textContent = ''; q('.fTitle').focus(); });
    q('.picks').appendChild(b);
  });
  function openAdd(cat){
    pickCat(cat);
    q('.fEmoji').value = ''; q('.fTitle').value = ''; q('.fNote').value = ''; q('.err').textContent = '';
    if(dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', '');
    q('.fEmoji').focus();
  }
  function closeAdd(){ if(dlg.close) dlg.close(); else dlg.removeAttribute('open'); }
  q('.addMain').addEventListener('click', function(){ openAdd(null); });
  q('.cancel').addEventListener('click', closeAdd);
  q('form').addEventListener('submit', function(ev){
    ev.preventDefault();
    var e = q('.fEmoji').value.trim(), t = q('.fTitle').value.trim(), n = q('.fNote').value.trim();
    if(!addCat){ q('.err').textContent = 'Choose a category.'; return; }
    if(!oneEmoji(e)){ q('.err').textContent = 'Pick exactly one emoji for this task.'; q('.fEmoji').focus(); return; }
    if(!t){ q('.err').textContent = 'Give it a title.'; q('.fTitle').focus(); return; }
    add(addCat.id, e, t, n); closeAdd();
  });

  // ---------- Done section toggle ----------
  q('.doneToggle').addEventListener('click', function(){
    var open = this.getAttribute('aria-expanded') !== 'true';
    this.setAttribute('aria-expanded', open ? 'true' : 'false');
    q('.doneWrap').hidden = !open;
  });

  // ---------- Copy ----------
  function asText(){
    var ids = Object.keys(items).filter(function(k){ return valid(items[k]); });
    var lines = ['💗 *' + (App.config.title || 'Our list') + '*'];
    CATS.concat([OTHER]).forEach(function(cat){
      var mine = ids.filter(function(k){ var it = items[k], c = catOf(it); return !it.d && (cat === OTHER ? !c : c === cat); }).sort(byCreated);
      if(!mine.length) return;
      lines.push('', (cat.emoji ? cat.emoji + ' ' : '') + '*' + cat.name + '*');
      mine.forEach(function(k){ var it = items[k]; lines.push('⬜ ' + (it.e || '') + ' ' + it.t + (it.n ? ' — ' + it.n : '')); });
    });
    var done = ids.filter(function(k){ return items[k].d; }).sort(byDoneDate);
    if(done.length){
      lines.push('', '✅ *Done*');
      done.forEach(function(k){ var it = items[k]; lines.push('✅ ' + (it.e || '') + ' ' + it.t + (it.at ? ' (' + nice(it.at) + ')' : '')); });
    }
    return lines.join('\n');
  }
  q('.copyLink').addEventListener('click', function(){ App.copy(location.origin + location.pathname, 'Link copied'); });
  q('.copyText').addEventListener('click', function(){ App.copy(asText(), 'List copied as text'); });

  // ---------- Start ----------
  if(App.hasDb){
    render(); pull(); setInterval(pull, 4000);
    document.addEventListener('visibilitychange', pull);
  } else {
    items = App.local('items');
    if(!items){ try{ items = JSON.parse(localStorage.getItem('ourlist_ours') || 'null'); }catch(e){} } // older version
    items = items || {};
    render();
  }
};