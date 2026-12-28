const CountryGateSession = (() => {
  const scanDelay = 0;
  const confirmLimit = 4000;
  const logLimit = 40;

  function create({ read, searchingNow, isForeground, onUpdate }) {
    let allow = new Set();
    let debug = false;
    let skipDelayMs = CountryGateSettings.defaults.skipDelayMs;
    let active = false;
    let dashboardOpen = false;
    let pauseReason = '';
    let match = null;
    let pending = null;
    let early = null;
    let target = null;
    let debounce = null;
    let timer = null;
    let state = '';
    let country = null;
    let kept = 0;
    let skipped = 0;
    const counts = new Map();
    const events = [];
    let lastView = '';

    function record(message) {
      if (!debug) return;
      events.push(new Date().toLocaleTimeString() + '  ' + message);
      if (events.length > logLimit) events.shift();
    }

    function publish(status, snapshot) {
      if (status !== state) {
        state = status;
        record(status);
      }
      const view = {
        status, active, pauseReason, country, kept, skipped, seen: [...counts.values()].reduce((sum, n) => sum + n, 0),
        distribution: [...counts].sort(([a, n], [b, m]) => m - n || a.localeCompare(b)),
        debug, details: snapshot.details, events: [...events].reverse()
      };
      const signature = JSON.stringify(view);
      if (signature !== lastView) {
        lastView = signature;
        onUpdate(view);
      }
    }

    function pause(reason = '') {
      active = false;
      pauseReason = reason;
      target = null;
    }

    function boundary(phase, now) {
      if (pending) {
        if (phase === 'searching' && now <= pending.deadline) {
          skipped++;
          record('Skip confirmed by searching state');
        } else {
          pause('Next was clicked without a confirmed search. Resume when ready.');
        }
      }
      pending = null;
      match = null;
      target = null;
    }

    function wakeAt(time, now) {
      timer = setTimeout(scan, Math.max(1, Math.ceil(time - now)));
    }

    function scan() {
      clearTimeout(timer);
      clearTimeout(debounce);
      timer = null;
      debounce = null;
      const now = performance.now();
      const snapshot = read();
      country = snapshot.country;
      if (snapshot.phase === 'searching' || snapshot.phase === 'idle') {
        boundary(snapshot.phase, now);
        if (snapshot.phase === 'searching' && active && !dashboardOpen && isForeground()) {
          wakeAt(now + 40, now);
          if (snapshot.preview) {
            country = snapshot.preview;
            if (early?.country !== country) {
              early = { country, keep: allow.has(country), readyAt: now + skipDelayMs };
            }
            publish(early.keep ? 'Incoming country allowed' : 'Incoming skip queued', snapshot);
            return;
          }
        }
        early = null;
        publish(snapshot.phase === 'searching' ? 'Searching for a match' : 'Waiting for you to start OmeTV', snapshot);
        return;
      }
      if (pending) {
        if (now < pending.deadline) {
          wakeAt(pending.deadline, now);
          publish('Waiting for OmeTV to advance', snapshot);
          return;
        }
        pending = null;
        pause('Next was clicked without a confirmed search. Resume when ready.');
      }
      if (!country || snapshot.phase !== 'connected') {
        early = null;
        target = null;
        publish(snapshot.phase === 'connected' ? 'Waiting for a verified country' : 'Waiting for a verified chat state', snapshot);
        return;
      }

      if (match && (match.notice !== snapshot.notice || match.country !== country)) match.uncertain = true;
      if (match?.uncertain || match?.manual || match?.attempted) {
        publish(match.uncertain ? 'Waiting for a verified match change' : match.manual ? 'Under manual control' : 'Next already attempted for this match', snapshot);
        return;
      }

      if (!match) {
        const readyAt = early?.country === country && !early.keep ? early.readyAt : null;
        early = null;
        match = { readyAt, notice: snapshot.notice, country, kept: false, attempted: false, manual: false, uncertain: false };
        counts.set(country, (counts.get(country) ?? 0) + 1);
        record('Country verified: ' + country);
      }
      if (match.kept || allow.has(country)) {
        if (!match.kept) {
          match.kept = true;
          kept++;
        }
        target = null;
        publish('Country allowed', snapshot);
        return;
      }
      if (!allow.size || !active || !snapshot.next || dashboardOpen || !isForeground()) {
        target = null;
        let status = 'Country outside the allowlist';
        if (!allow.size) status = 'Add a country to start filtering';
        else if (active && dashboardOpen) status = 'Close the dashboard to continue';
        else if (active && !isForeground()) status = 'Waiting for the tab to be visible';
        else if (active && !snapshot.next) status = 'Waiting for a verified Next control';
        publish(status, snapshot);
        return;
      }

      const { element, label } = snapshot.next;
      if (!target || target.element !== element || target.label !== label) {
        target = { element, label, readyAt: match.readyAt ?? now + skipDelayMs };
        match.readyAt = null;
      }
      if (target.readyAt > now) {
        wakeAt(target.readyAt, now);
        publish('Next queued', snapshot);
        return;
      }

      // The snapshot above was read on this tick. Lock the match before dispatching Next.
      match.attempted = true;
      pending = { deadline: now + confirmLimit };
      target = null;
      try {
        element.click();
        wakeAt(pending.deadline, now);
        publish('Waiting for OmeTV to advance', snapshot);
      } catch {
        pending = null;
        pause('OmeTV did not accept the Next action. Resume when ready.');
        publish('Next already attempted for this match', snapshot);
      }
    }

    function changed() {
      if (match && searchingNow()) boundary('searching', performance.now());
      if (debounce === null) debounce = setTimeout(scan, scanDelay);
    }

    function manualAction() {
      early = null;
      if (match) match.readyAt = null;
      // A trusted site click wins over a queued or pending automatic click.
      if (match) match.manual = true;
      else {
        const snapshot = read();
        if (snapshot.phase === 'connected') {
          match = { notice: snapshot.notice, country: snapshot.country, manual: true };
        }
      }
      pending = null;
      target = null;
      changed();
    }

    function configure(settings) {
      early = null;
      if (match) match.readyAt = null;
      allow = new Set(settings.allow);
      skipDelayMs = settings.skipDelayMs;
      if (debug !== settings.debug) {
        debug = settings.debug;
        events.length = 0;
        record('Diagnostic log enabled');
      }
      if (!allow.size) pause();
      target = null;
      changed();
    }

    function setActive(value) {
      early = null;
      if (match) match.readyAt = null;
      if (value && allow.size) {
        pauseReason = '';
        active = true;
      } else {
        pause();
      }
      changed();
    }

    function setDashboardOpen(value) {
      early = null;
      if (match) match.readyAt = null;
      dashboardOpen = value;
      target = null;
      changed();
    }

    return { changed, manualAction, configure, setActive, setDashboardOpen };
  }

  return { create };
})();
