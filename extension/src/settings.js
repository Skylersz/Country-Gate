const CountryGateSettings = (() => {
  const prefix = 'countrygate.allow.';
  const debugKey = 'countrygate.debug';
  const delayKey = 'countrygate.skipDelayMs';
  const skipDelayMax = 3000;
  const skipDelayStep = 50;
  const defaults = Object.freeze({ allow: Object.freeze([]), debug: false, skipDelayMs: 650 });

  function normalizeDelay(value) {
    return Number.isInteger(value) && value >= 0 && value <= skipDelayMax && value % skipDelayStep === 0
      ? value
      : defaults.skipDelayMs;
  }

  function connect(storage, onChange, onError) {
    const values = new Map();
    const changesDuringLoad = new Map();
    let loaded = false;
    let queue = Promise.resolve();

    function collect(key, value) {
      if (key !== debugKey && key !== delayKey && !key.startsWith(prefix)) return false;
      const source = loaded ? values : changesDuringLoad;
      if (source.has(key) && source.get(key) === value) return false;
      source.set(key, value);
      return true;
    }

    function publish() {
      const allow = [...values]
        .filter(([key, value]) => key.startsWith(prefix) && value === true)
        .map(([key]) => key.slice(prefix.length))
        .filter(CountryGateCountries.isCode)
        .sort();
      onChange({ allow, debug: values.get(debugKey) === true, skipDelayMs: normalizeDelay(values.get(delayKey)) });
    }

    storage.onChanged.addListener((changes, area) => {
      if (area !== 'local') return;
      let changed = false;
      for (const [key, change] of Object.entries(changes)) {
        if (collect(key, change.newValue)) changed = true;
      }
      if (loaded && changed) publish();
    });

    storage.local.get(null).then(result => {
      for (const [key, value] of Object.entries(result)) values.set(key, value);
      for (const [key, value] of changesDuringLoad) values.set(key, value);
      changesDuringLoad.clear();
      loaded = true;
      publish();
    }).catch(onError);

    function write(key, value) {
      const job = queue.then(async () => {
        const previous = values.get(key);
        if (value === undefined) await storage.local.remove(key);
        else await storage.local.set({ [key]: value });
        // Apply the saved value before the caller resumes, even if onChanged arrives later.
        if (loaded && values.get(key) === previous && value !== previous) {
          collect(key, value);
          publish();
        }
      });
      queue = job.catch(onError);
      return job;
    }

    function setAllowed(code, enabled) {
      if (!CountryGateCountries.isCode(code)) throw new TypeError('Unrecognized country code');
      return write(prefix + code, enabled ? true : undefined);
    }

    return {
      setAllowed,
      setDebug: enabled => write(debugKey, enabled ? true : undefined),
      setSkipDelay: delay => write(delayKey, normalizeDelay(delay))
    };
  }

  return { connect, defaults, skipDelayMax, skipDelayStep };
})();
