(() => {
  if (location.pathname !== '/') return;

  const adapter = CountryGateOmeTV;
  const session = CountryGateSession.create({
    read: adapter.inspect,
    searchingNow: adapter.searchingNow,
    isForeground: () => document.visibilityState === 'visible' && location.pathname === '/',
    onUpdate: view => dashboard.render(view)
  });
  const dashboard = CountryGateDashboard.create({
    changeOpen: session.setDashboardOpen,
    changeActive: session.setActive,
    setAllowed: (code, value) => settings.setAllowed(code, value),
    setDebug: value => settings.setDebug(value),
    setSkipDelay: delay => settings.setSkipDelay(delay)
  });
  const settings = CountryGateSettings.connect(chrome.storage, value => {
    session.configure(value);
    dashboard.renderSettings(value);
  }, () => {
    session.setActive(false);
    dashboard.reportStorageError();
  });

  adapter.watch(() => {
    if (!document.querySelector('#remote-video-wrapper.video-container__remote-video--connected'))
      document.dispatchEvent(new Event('countrygate:boundary'));
    session.changed();
  });
  document.addEventListener('visibilitychange', session.changed);
  window.addEventListener('resize', session.changed);
  window.addEventListener('pageshow', session.changed);
  document.addEventListener('scroll', session.changed, { capture: true, passive: true });
  document.addEventListener('click', event => {
    if (adapter.isManualMatchAction(event)) session.manualAction();
    else if (event.isTrusted) session.changed();
  }, true);
  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (sender.id !== chrome.runtime.id || message?.type !== 'countrygate.open') return;
    dashboard.open();
    sendResponse({ opened: true });
  });
  session.changed();
})();
