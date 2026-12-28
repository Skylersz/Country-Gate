const CountryGateDashboard = (() => {
  const markup = [
    '<button class="launcher" type="button" aria-haspopup="dialog" aria-expanded="false" aria-keyshortcuts="Shift" title="Open CountryGate (Right Shift)">',
    '  <span class="mark" aria-hidden="true"><svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="9.5"/><ellipse cx="12" cy="12" rx="4.3" ry="9.5"/><path d="M3 9h18M3 15h18"/></svg></span> CountryGate <span class="launcher-dot" aria-hidden="true"></span>',
    '</button>',
    '<button class="cg-freeze quick" type="button" aria-keyshortcuts="F8" title="Toggle outgoing camera and mic (F8). Incoming audio continues." disabled>Freeze unavailable</button>',
    '<button id="cap-stop" class="quick" hidden>Stop CC</button>',
    '<button type="button" class="quick" id="duo-quick" hidden>Leave room</button>',
    '<dialog aria-labelledby="cg-title">',
    '  <header class="header" title="Drag to move · Double-click to center">',
    '    <span class="grip" aria-hidden="true"></span>',
    '    <span class="mark" aria-hidden="true"><svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="9.5"/><ellipse cx="12" cy="12" rx="4.3" ry="9.5"/><path d="M3 9h18M3 15h18"/></svg></span><h1 id="cg-title">CountryGate</h1>',
    '    <kbd class="shortcut">Right Shift</kbd>',
    '    <button type="button" class="backdrop" title="Blur the page behind the dashboard" aria-pressed="true"><span></span>Blur</button>',
    '    <button class="close" type="button" aria-label="Close dashboard" title="Close dashboard" autofocus>×</button>',
    '  </header>',
    '  <nav><button data-panel="controls" aria-pressed="true">Controls</button><button data-panel="subtitles" aria-pressed="false">Captions</button><button data-panel="studio" aria-pressed="false">Camera</button><button data-panel="rooms" aria-pressed="false">Rooms</button></nav>',
    '  <div class="body">',
    '  <div id="controls">',
    '    <section class="status" aria-label="Filtering status">',
    '      <div><p class="status-title"><span class="indicator" aria-hidden="true"></span><span id="cg-mode">Auto-skip paused</span></p>',
    '      <p class="status-message" id="cg-status" role="status">Waiting for a verified chat state</p></div>',
    '      <button class="resume" type="button" disabled>Resume</button><p class="notice" id="cg-notice" role="status" hidden></p>',
    '    </section>',
    '    <section class="timing" aria-label="Skip timing">',
    '      <div class="section-title"><label for="cg-delay">Skip delay</label><span class="delay-value" id="cg-delay-value"></span></div>',
    '      <input type="range" id="cg-delay" min="0" aria-describedby="cg-delay-help" disabled>',
    '      <p class="helper" id="cg-delay-help">Starts when a country is detected. Next is always verified.</p>',
    '    </section>',
    '    <p class="helper storage-error" role="alert" hidden></p>',
    '    <section aria-labelledby="cg-allow-title">',
    '      <div class="section-title"><h2 id="cg-allow-title">Allowed countries</h2><span class="muted" id="cg-selected">0 selected</span></div>',
    '      <form class="country-form">',
    '        <input type="text" id="cg-country" aria-label="Country name or code" aria-describedby="cg-form-help" list="cg-options" placeholder="Find a country" autocomplete="off" maxlength="100" disabled>',
    '        <datalist id="cg-options"></datalist><button class="add" type="submit" disabled>Add</button>',
    '      </form>',
    '      <p class="helper" id="cg-form-help" role="status">Add a country to enable auto-skip.</p><ul class="chips" aria-label="Allowed countries" hidden></ul>',
    '    </section>',
    '    <section class="status" aria-label="Outgoing media">',
    '      <div><h2>Camera &amp; mic</h2><p class="helper" role="status" id="cg-media">Waiting for media controls</p></div>',
    '      <button type="button" class="cg-freeze resume-media" disabled>Unavailable</button>',
    '      <label class="transition">Freeze style<select id="stutter"><option value="instant">Instant</option><option value="stutter">Stutter · 2 seconds</option><option value="loading">Blur + loading</option></select></label>',
    '      <p id="warning" class="helper" hidden>Camera and mic transmit in short bursts for two seconds before stopping.</p>',
    '    </section>',
    '    <section aria-labelledby="cg-stats-title">',
    '      <div class="section-title"><h2 id="cg-stats-title">Session</h2><span class="muted" id="cg-current" hidden></span></div>',
    '      <dl class="stats">',
    '        <div class="stat"><dt>Seen</dt><dd id="cg-seen">0</dd></div>',
    '        <div class="stat"><dt>Kept</dt><dd id="cg-kept">0</dd></div>',
    '        <div class="stat"><dt>Skipped</dt><dd id="cg-skipped">0</dd></div>',
    '      </dl>',
    '      <details class="distribution-group"><summary>Country breakdown</summary><p id="cg-no-matches" class="helper">No verified matches yet.</p><ul class="distribution" hidden></ul></details>',
    '    </section>',
    '    <details><summary>DOM inspector</summary>',
    '      <dl class="inspector"></dl>',
    '      <label class="debug-toggle"><input type="checkbox" disabled> Record session debug log</label>',
    '      <ul class="log" aria-label="Recent diagnostic events" hidden></ul>',
    '    </details>',
    '  </div>',
    CountryGateCaptions.markup, CountryGateStudio.markup, CGRoomView.html,
    '  </div>',
    '</dialog>'
  ].join('\n');
  const detailLabels = {
    layout: 'Layout',
    player: 'Player state',
    notice: 'Connection notice',
    country: 'Country code',
    controls: 'Control markers',
    target: 'Click target'
  };

  function movable(dialog){
    const header=dialog.querySelector('header'),blur=header.querySelector('.backdrop');
    let anchor=null,drag=null,dirty=false;
    const bound=x=>Math.max(0,Math.min(1,x));
    const space=()=>[innerWidth-dialog.offsetWidth-16,innerHeight-dialog.offsetHeight-16].map(n=>Math.max(0,n));
    function place(){
      if(!dialog.open)return;
      if(!anchor){dialog.style.removeProperty('inset');dialog.style.removeProperty('margin');return}
      const [w,h]=space();
      dialog.style.margin='0';
      dialog.style.inset=(8+Math.round(h*anchor.y))+'px auto auto '+(8+Math.round(w*anchor.x))+'px';
    }
    function setBlur(on){
      dialog.classList.toggle('clear-page',!on);
      blur.setAttribute('aria-pressed',String(on));
    }
    function save(){
      dirty=true;
      chrome.storage.local.set({cgWindow:{anchor,blur:!dialog.classList.contains('clear-page')}})
        .catch(()=>{header.title='Position and blur are available in this tab only.'});
    }
    chrome.storage.local.get('cgWindow').then(({cgWindow:v})=>{
      if(!v||dirty||drag)return;
      if(Number.isFinite(v.anchor?.x)&&Number.isFinite(v.anchor?.y))anchor={x:bound(v.anchor.x),y:bound(v.anchor.y)};
      setBlur(v.blur!==false);place();
    }).catch(()=>{});
    blur.onclick=e=>{if(e.isTrusted){setBlur(dialog.classList.contains('clear-page'));save()}};
    header.onpointerdown=e=>{
      if(!e.isTrusted||!e.isPrimary||e.button!==0||e.target.closest('button'))return;
      const rect=dialog.getBoundingClientRect();
      drag={id:e.pointerId,dx:e.clientX-rect.left,dy:e.clientY-rect.top};
      header.setPointerCapture(e.pointerId);header.classList.add('moving');
    };
    header.onpointermove=e=>{
      if(e.pointerId!==drag?.id)return;
      const [w,h]=space();
      anchor={x:w?bound((e.clientX-drag.dx-8)/w):.5,y:h?bound((e.clientY-drag.dy-8)/h):.5};
      place();
    };
    function finish(){
      if(!drag)return;
      drag=null;header.classList.remove('moving');save();
    }
    header.onlostpointercapture=finish;
    dialog.addEventListener('close',finish);
    header.ondblclick=e=>{if(e.isTrusted&&!e.target.closest('button')){anchor=null;place();save()}};
    new ResizeObserver(place).observe(dialog);
    window.addEventListener('resize',place);
    return place;
  }

  function create({ changeOpen, changeActive, setAllowed, setDebug, setSkipDelay }) {
    const host = document.createElement('div');
    const shadow = host.attachShadow({ mode: 'open' });
    shadow.innerHTML = markup;
    const icons={
      controls:'M3 7h7m4 0h7M3 17h11m4 0h3M10 4v6m8 4v6',
      subtitles:'M5 4h14q3 0 3 3v10q0 3-3 3H5q-3 0-3-3V7q0-3 3-3zm1 7h3m4 0h5M6 15h7m3 0h2',
      studio:'M5 7h9q2 0 2 2v6q0 2-2 2H5q-2 0-2-2V9q0-2 2-2zm11 4 5-3v8l-5-3',
      rooms:'M12 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0zM1 20a7 6 0 0 1 14 0M16 4a4 4 0 0 1 0 8m2 3q4 1 4 5'
    };
    const nav=shadow.querySelector('nav');
    nav.style.setProperty('--tabs',nav.childElementCount);
    function addIcon(tab,d){
      const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
      const path=document.createElementNS(svg.namespaceURI,'path');
      for(const [name,value] of Object.entries({'aria-hidden':'true',viewBox:'0 0 24 24',fill:'none',stroke:'currentColor','stroke-width':'1.7','stroke-linecap':'round','stroke-linejoin':'round'}))svg.setAttribute(name,value);
      path.setAttribute('d',d);svg.append(path);tab.prepend(svg);
    }
    for(const tab of nav.children)addIcon(tab,icons[tab.dataset.panel]);
    addIcon(shadow.querySelector('.timing label'),'M20 14a8 8 0 1 1-16 0 8 8 0 1 1 16 0zm-8 0 4-4M10 2h4m-2 0v3m6 2 2-2');
    addIcon(shadow.querySelector('#cg-allow-title'),'M5 21V4q3-2 7 0t7 0v10q-3 2-7 0t-7 0');
    addIcon(shadow.querySelector('.status h2'),icons.studio);
    addIcon(shadow.querySelector('#cg-stats-title'),'M4 20v-7m5 7V5m6 15V9m5 11V3');
    const stylesheet = new CSSStyleSheet();
    stylesheet.replaceSync(CountryGateDashboardStyle + CountryGateStudio.css + CGRoomView.css);
    shadow.adoptedStyleSheets = [stylesheet];
    document.documentElement.append(host);
    const find = selector => shadow.querySelector(selector);
    const launcher = find('.launcher');
    const dialog = find('dialog');
    const place=movable(dialog);
    CountryGateCaptions.create(shadow);
    CountryGateStudio.create(shadow);
    CountryGateRoom.create(shadow);
    for (const tab of shadow.querySelectorAll('nav button')) {
      tab.onclick = () => {
        nav.style.setProperty('--active',Array.from(nav.children).indexOf(tab));
        for (const other of shadow.querySelectorAll('nav button')) {
          other.setAttribute('aria-pressed',String(other === tab));
          find('#'+other.dataset.panel).hidden = other !== tab;
        }
        find('.body').scrollTop = 0;
      };
    }
    const mediaStates = {
      stuttering: ['Stuttering · F8', 'Still transmitting in bursts. F8 cancels and resumes.'],
      ready: ['Freeze · F8', 'Pause both while you keep listening.'],
      armed: ['Cancel freeze · F8', 'Freeze armed. No outgoing tracks detected.'],
      busy: ['Switching…', 'Waiting for the browser to confirm.'],
      frozen: ['Frozen · Resume F8', 'Camera and mic detached. F8 resumes both.'],
      loading: ['Loading · Resume F8', 'Sending an animated, blurred still. Live camera and mic are paused.'],
      preview: ['Preview · Resume F8', 'Local animation only. New calls stay frozen until you resume.'],
      video: ['Resume video · F8', 'Video paused. No outgoing mic detected.'],
      audio: ['Resume mic · F8', 'Mic paused. No outgoing video detected.'],
      failed: ['Retry freeze · F8', 'Freeze incomplete. You may still be live. Use Stop to leave.'],
      restore: ['Retry resume · F8', 'Could not restore all tracks. Retry or reconnect.']
    };
    const traffic = {
      checking: mediaStates.frozen,
      quiet: ['Frozen · Resume F8', 'No new outgoing camera or microphone packets in the last sample. F8 resumes both.'],
      sending: ['Traffic detected · F8', 'Outgoing packets increased. You may still be live. Use Stop to leave. F8 resumes both.'],
      unknown: ['Frozen · Resume F8', 'Both tracks detached. The browser did not provide comparable live counters for both.']
    };
    document.addEventListener('countrygate:traffic', event => {
      if (!Object.hasOwn(traffic,event.detail)) return;
      const [label,hint] = traffic[event.detail];
      for (const button of shadow.querySelectorAll('.cg-freeze[data-state="frozen"]')) {
        button.dataset.traffic = event.detail;
        button.textContent = label;
        button.title = hint;
        find('#cg-media').textContent = hint;
      }
    });
    document.addEventListener('countrygate:media', event => {
      if (!Object.hasOwn(mediaStates, event.detail)) return;
      const style = find('#stutter').value;
      const [label, hint] = event.detail === 'ready' && style === 'loading'
        ? ['Blur + loading · F8', 'Pause camera and mic. Send a blurred still with a spinning ring.']
        : event.detail === 'ready' && style === 'stutter'
        ? ['Stutter · F8', 'Both transmit in bursts for two seconds before freezing.']
        : mediaStates[event.detail];
      find('#cg-media').textContent = hint;
      for (const button of shadow.querySelectorAll('.cg-freeze')) {
        delete button.dataset.traffic;
        button.textContent = label;
        button.title = hint;
        button.disabled = event.detail === 'busy';
        button.dataset.state = event.detail;
      }
    });
    document.dispatchEvent(new Event('countrygate:media-query'));
    const closeButton = find('.close');
    const status = find('.status');
    const resume = find('.resume');
    const notice = find('#cg-notice');
    const delay = find('#cg-delay');
    const delayValue = find('#cg-delay-value');
    delay.max = String(CountryGateSettings.skipDelayMax);
    delay.step = String(CountryGateSettings.skipDelayStep);
    const input = find('#cg-country');
    const options = find('#cg-options');
    const add = find('.add');
    const guide = find('#cg-form-help');
    const chips = find('.chips');
    const distribution = find('.distribution');
    const inspector = find('.inspector');
    const debugToggle = find('.debug-toggle input');
    const log = find('.log');
    const storageError = find('.storage-error');
    const catalog = CountryGateCountries.list;
    const countryName = CountryGateCountries.name;
    let settings = CountryGateSettings.defaults;
    let loaded = false;
    let active = false;
    let writing = false;
    let pendingDelayWrites = 0;
    let rightShift = false;
    let previousFocus = null;
    let previousDistribution = '';
    let previousDetails = '';
    let previousEvents = '';

    function node(tag, text, className) {
      const element = document.createElement(tag);
      if (text !== undefined) element.textContent = text;
      if (className) element.className = className;
      return element;
    }

    function updateButtons() {
      resume.disabled = !loaded || writing || (!settings.allow.length && !active);
      add.disabled = !loaded || writing;
      input.disabled = !loaded || writing;
      debugToggle.disabled = !loaded || writing;
      delay.disabled = !loaded;
    }

    function reportStorageError() {
      storageError.textContent = loaded ? 'Couldn’t save settings. Try again.' : 'Couldn’t read settings. Reload the page to try again.';
      storageError.hidden = false;
      debugToggle.checked = settings.debug;
    }

    async function save(operation) {
      if (!loaded || writing) return false;
      writing = true;
      storageError.hidden = true;
      updateButtons();
      try {
        await operation();
        return true;
      } catch {
        reportStorageError();
        return false;
      } finally {
        writing = false;
        updateButtons();
      }
    }

    function open() {
      if (dialog.open) return;
      previousFocus = shadow.activeElement ?? document.activeElement;
      changeOpen(true);
      dialog.showModal();
      place();
      launcher.setAttribute('aria-expanded', 'true');
    }

    function close() {
      if (dialog.open) dialog.close();
    }

    function toggle() {
      if (dialog.open) close();
      else open();
    }

    launcher.addEventListener('click', event => { if (event.isTrusted) open(); });
    closeButton.addEventListener('click', event => { if (event.isTrusted) close(); });
    dialog.addEventListener('close', () => {
      if (dialog.open) return;
      changeOpen(pendingDelayWrites > 0);
      launcher.setAttribute('aria-expanded', 'false');
      if (previousFocus?.isConnected) previousFocus.focus({ preventScroll: true });
    });
    resume.addEventListener('click', event => {
      if (event.isTrusted && !resume.disabled) changeActive(!active);
    });
    window.addEventListener('keydown', event => {
      if (!event.isTrusted || event.repeat) return;
      rightShift = event.code === 'ShiftRight' && !event.ctrlKey && !event.altKey && !event.metaKey &&
        !event.composedPath()[0]?.closest?.('input, textarea, select, [contenteditable]:not([contenteditable="false"])');
    }, true);
    window.addEventListener('keyup', event => {
      if (!event.isTrusted || event.code !== 'ShiftRight') return;
      if (rightShift && !event.shiftKey) toggle();
      rightShift = false;
    }, true);
    window.addEventListener('blur', () => { rightShift = false; });

    function helper(text = '') {
      guide.textContent = text || (settings.allow.length ? '' : 'Add a country to enable auto-skip.');
      guide.hidden = !guide.textContent;
    }

    function suggestions() {
      const query = input.value.trim().toLowerCase();
      const available = catalog.filter(entry => !settings.allow.includes(entry.code) &&
        (!query || entry.name.toLowerCase().includes(query) || entry.code.toLowerCase().startsWith(query)));
      options.replaceChildren(...available.map(entry => {
        const option = node('option');
        option.value = entry.name;
        option.label = entry.code;
        return option;
      }));
      return available;
    }

    input.addEventListener('input', event => {
      if (!event.isTrusted) return;
      helper();
      suggestions();
    });
    find('.country-form').addEventListener('submit', async event => {
      event.preventDefault();
      if (!event.isTrusted || add.disabled) return;
      const query = input.value.trim().toLowerCase();
      const available = suggestions();
      const exact = catalog.find(entry => entry.code.toLowerCase() === query || entry.name.toLowerCase() === query);
      const country = exact ?? (query && available.length === 1 ? available[0] : null);
      if (!country || settings.allow.includes(country.code)) {
        helper(country ? 'That country is already allowed.' : 'Select a country or enter its two-letter code.');
        return;
      }
      if (await save(() => setAllowed(country.code, true))) {
        input.value = '';
        suggestions();
        helper();
        if (dialog.open) input.focus();
      }
    });
    debugToggle.addEventListener('change', event => {
      if (event.isTrusted) void save(() => setDebug(debugToggle.checked));
    });

    function displayDelay(milliseconds) {
      delay.style.setProperty('--delay',100*milliseconds/Number(delay.max)+'%');
      delayValue.textContent = milliseconds === 0 ? 'Instant' : milliseconds + ' ms';
      delay.setAttribute('aria-valuetext', milliseconds === 0 ? 'Instant' : milliseconds + ' milliseconds');
    }

    function syncDelay() {
      delay.value = String(settings.skipDelayMs);
      displayDelay(settings.skipDelayMs);
    }

    delay.addEventListener('input', event => {
      if (event.isTrusted) displayDelay(delay.valueAsNumber);
    });
    delay.addEventListener('change', async event => {
      if (!event.isTrusted || !loaded) return;
      pendingDelayWrites++;
      storageError.hidden = true;
      try {
        await setSkipDelay(delay.valueAsNumber);
      } catch {
        reportStorageError();
      } finally {
        pendingDelayWrites--;
        if (!pendingDelayWrites) {
          syncDelay();
          if (!dialog.open) changeOpen(false);
        }
      }
    });

    function renderSettings(nextSettings) {
      loaded = true;
      const updated = settings.allow.join(',') !== nextSettings.allow.join(',');
      const delayChanged = settings.skipDelayMs !== nextSettings.skipDelayMs;
      settings = nextSettings;
      if (delayChanged && !pendingDelayWrites) syncDelay();
      debugToggle.checked = settings.debug;
      find('#cg-selected').textContent = String(settings.allow.length) + ' selected';
      if (updated) {
        chips.replaceChildren(...catalog.filter(entry => settings.allow.includes(entry.code)).map(({ code, name }) => {
          const chip = node('li', name, 'chip');
          const remove = node('button', '×');
          remove.type = 'button';
          remove.setAttribute('aria-label', 'Remove ' + name);
          remove.addEventListener('click', async event => {
            if (!event.isTrusted) return;
            if (await save(() => setAllowed(code, false)) && dialog.open) input.focus();
          });
          chip.append(remove);
          return chip;
        }));
        chips.hidden = !settings.allow.length;
        helper();
        suggestions();
      }
      updateButtons();
    }

    function render(view) {
      active = view.active;
      const indicator = String(active);
      status.dataset.active = indicator;
      resume.dataset.active = indicator;
      launcher.dataset.active = indicator;
      find('#cg-mode').textContent = active ? 'Auto-skip active' : 'Auto-skip paused';
      find('#cg-status').textContent = view.status;
      resume.textContent = active ? 'Pause' : 'Resume';
      notice.textContent = view.pauseReason;
      notice.hidden = !view.pauseReason;
      for (const key of ['seen', 'kept', 'skipped']) find('#cg-' + key).textContent = String(view[key]);
      const current = find('#cg-current');
      current.textContent = view.country ? countryName(view.country) : '';
      current.hidden = !view.country;
      updateButtons();

      const distributionKey = JSON.stringify(view.distribution);
      if (distributionKey !== previousDistribution) {
        previousDistribution = distributionKey;
        distribution.replaceChildren(...view.distribution.map(([code, count]) => {
          const row = node('li', undefined, 'distribution-row');
          const bar = node('span', undefined, 'bar');
          const fill = node('span');
          fill.style.width = (count / view.distribution[0][1]) * 100 + '%';
          bar.setAttribute('aria-hidden', 'true');
          bar.append(fill);
          row.append(node('span', countryName(code)), bar, node('span', String(count), 'count'));
          return row;
        }));
        distribution.hidden = !view.distribution.length;
        find('#cg-no-matches').hidden = Boolean(view.distribution.length);
      }
      const detailsKey = JSON.stringify(view.details);
      if (detailsKey !== previousDetails) {
        previousDetails = detailsKey;
        inspector.replaceChildren(...Object.entries(detailLabels).flatMap(([key, label]) =>
          [node('dt', label), node('dd', view.details[key])]));
      }
      const eventsKey = JSON.stringify(view.events);
      if (eventsKey !== previousEvents) {
        previousEvents = eventsKey;
        log.replaceChildren(...view.events.map(line => node('li', line)));
      }
      log.hidden = !view.debug;
    }

    syncDelay();
    suggestions();
    return { open, render, renderSettings, reportStorageError };
  }

  return { create };
})();
