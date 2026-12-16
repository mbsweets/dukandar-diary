// Play वाले नए ऐप (अपना WebView) में वो चीज़ें जो Chrome देता था, अब फ़ोन से: शेयर, फ़ाइल सेव, प्रिंट, सूचना, बोलकर लिखना, बाहर के लिंक।
// सिर्फ़ तब चलता है जब ऐप ने window.DDNative दिया हो — Chrome/PWA में यह फ़ाइल कुछ नहीं करती।
(function () {
  var N = window.DDNative;
  if (!N) return;
  var cbs = {}, seq = 0;
  window.__ddcb = function (id, json) { var f = cbs[id]; delete cbs[id]; if (f) { var v = null; try { v = JSON.parse(json); } catch (e) { v = null; } f(v); } };
  var call = function (fn) { var args = [].slice.call(arguments, 1); return new Promise(function (res) { var id = 'c' + (++seq); cbs[id] = res; args.push(id); N[fn].apply(N, args); }); };
  window.DDN = { call: call, cbs: cbs };
  var b64 = function (blob) { return new Promise(function (res, rej) { var r = new FileReader(); r.onload = function () { var s = String(r.result); res(s.slice(s.indexOf(',') + 1)); }; r.onerror = rej; r.readAsDataURL(blob); }); };
  var own = function (u) { try { var x = new URL(u, location.href); return x.origin === location.origin && x.pathname.indexOf('/dukandar-diary') === 0; } catch (e) { return false; } };

  // शेयर: फ़ोटो/फ़ाइल + संदेश फ़ोन की शेयर-सूची से
  navigator.canShare = function (d) { return !!d && (!!d.text || !!d.url || !!(d.files && d.files.length)); };
  navigator.share = function (d) {
    d = d || {};
    var text = [d.text, d.url].filter(Boolean).join('\n');
    var f = d.files && d.files[0];
    if (!f) { N.shareText(text, d.title || ''); return Promise.resolve(); }
    return b64(f).then(function (s) { N.shareFile(f.name || 'file', f.type || 'application/octet-stream', s, text); });
  };
  // a.download वाली फ़ाइलें (बैकअप, PDF, फ़ोटो) सीधे फ़ोन के Downloads में
  var aClick = HTMLAnchorElement.prototype.click;
  HTMLAnchorElement.prototype.click = function () {
    var h = this.href || '';
    if (this.hasAttribute('download') && /^(blob|data):/.test(h)) {
      var name = this.getAttribute('download') || 'file';
      fetch(h).then(function (r) { return r.blob(); }).then(function (bl) { return b64(bl).then(function (s) { N.saveFile(name, bl.type || 'application/octet-stream', s); }); }).catch(function () {});
      return;
    }
    if (h && !own(h)) { N.openExternal(h); return; }
    return aClick.apply(this, arguments);
  };
  window.print = function () { N.print(); };
  window.open = function (u) { if (u && !own(u)) { N.openExternal(String(u)); return null; } if (u) location.href = u; return window; };

  // सूचनाएँ: फ़ोन की अपनी
  var show = function (title, o) { o = o || {}; N.notify(String(title || ''), String(o.body || ''), String(o.tag || ''), String((o.data && o.data.url) || '')); };
  var NN = function (title, o) { show(title, o); };
  Object.defineProperty(NN, 'permission', { get: function () { return N.notifPerm(); } });
  NN.requestPermission = function () { return call('notifAsk').then(function (v) { return (v && v.p) || N.notifPerm(); }); };
  window.Notification = NN;
  if (window.ServiceWorkerRegistration) ServiceWorkerRegistration.prototype.showNotification = function (t, o) { show(t, o); return Promise.resolve(); };

  // बोलकर लिखना: फ़ोन की अपनी आवाज़ पहचान (Chrome वाले SpeechRecognition जैसी)
  var active = null;
  window.__ddsr = function (json) {
    var r = active; if (!r) return; var v = {}; try { v = JSON.parse(json); } catch (e) { return; }
    if (v.t === 'r') { var res = [[{ transcript: v.text, confidence: 1 }]]; res[0].isFinal = !!v.fin; if (r.onresult && (v.fin || r.interimResults)) r.onresult({ results: res, resultIndex: 0 }); }
    else if (v.t === 'e') { if (r.onerror) r.onerror({ error: v.error }); }
    else if (v.t === 'end') { active = null; if (r.onend) r.onend({}); }
  };
  var SR = function () { this.lang = 'hi-IN'; this.interimResults = false; this.maxAlternatives = 1; this.continuous = false; };
  SR.prototype.start = function () { active = this; N.speechStart(this.lang || 'hi-IN', !!this.interimResults); };
  SR.prototype.stop = function () { N.speechStop(); };
  SR.prototype.abort = SR.prototype.stop;
  window.SpeechRecognition = window.webkitSpeechRecognition = SR;
})();
