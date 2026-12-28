const CountryGateOmeTV = (() => {
  const rootSelector = '#app > #roulette';
  const remoteSelector = '#remote-video-wrapper';
  const messagesSelector = '.chat__messages';
  const noticeSelector = ':scope > .message.system.connection-established-message';
  const controlsSelector = '.buttons > .buttons__wrapper';
  const searchingSelector = ':scope > .message.system > .message-bubble > .tr[data-tr="searching"][data-tr-id="1248"]';
  const states = ['stopped', 'searching', 'connected'];
  const labelIds = { start: '1232', stop: '1234', next: '1235' };
  const disabledSelector = '.disabled, :disabled, [aria-disabled="true"], [inert]';
  const observedAttributes = ['class', 'style', 'hidden', 'aria-hidden', 'aria-disabled', 'disabled', 'inert', 'data-tr', 'data-tr-id', 'open'];

  function only(parent, selector) {
    const matches = parent?.querySelectorAll(selector);
    return matches?.length === 1 ? matches[0] : null;
  }

  function visible(element) {
    if (!element?.isConnected || element.closest('[hidden], [aria-hidden="true"], [inert]')) return false;
    if (!element.getClientRects().length) return false;
    for (let node = element; node; node = node.parentElement) {
      const style = getComputedStyle(node);
      if (style.visibility !== 'visible' || Number(style.opacity) === 0 || style.contentVisibility === 'hidden') return false;
    }
    return true;
  }

  function readControl(controls, kind) {
    const element = only(controls, kind === 'stop'
      ? ':scope > .buttons__button.stop-button'
      : ':scope > .buttons__button.start-button');
    if (!element || (element.classList.contains('start-button') && element.classList.contains('stop-button'))) return null;
    const label = only(element, ':scope > .btn > .btn__bg > .tr[data-tr]');
    const action = label?.getAttribute('data-tr');
    if (!Object.hasOwn(labelIds, action) || label.getAttribute('data-tr-id') !== labelIds[action]) return null;
    if (!label.textContent.trim() || !visible(label) || only(controls, '.tr[data-tr="' + action + '"]') !== label) return null;
    if (element.querySelectorAll('.tr[data-tr]').length !== 1) return null;
    return { element, label, action, disabled: Boolean(label.closest(disabledSelector)) };
  }

  function readCountry(notice) {
    const bubble = only(notice, ':scope > .message-bubble');
    const connection = only(bubble, ':scope > .tr[data-tr="connection"][data-tr-id="1249"]');
    const country = only(bubble, ':scope > .tr-country');
    const flag = only(bubble, ':scope > i.flag.message-flag');
    if (!visible(connection) || !visible(country) || !country.textContent.trim() || !visible(flag)) return null;
    const code = country.getAttribute('data-tr');
    const flagCodes = [...flag.classList].filter(part => part.startsWith('flags-'));
    if (!CountryGateCountries.isCode(code) || flagCodes.length !== 1 || flagCodes[0] !== 'flags-' + code) return null;
    return code;
  }

  function canClick(element) {
    const rect = element.getBoundingClientRect();
    const x = rect.left + rect.width / 2;
    const y = rect.top + rect.height / 2;
    const hit = document.elementFromPoint(x, y);
    return element.contains(hit);
  }

  function preview(messages) {
    let code = null;
    const receive = event => { if (CountryGateCountries.isCode(event.detail)) code = event.detail; };
    messages.addEventListener('countrygate:preview', receive);
    try { messages.dispatchEvent(new Event('countrygate:probe')); }
    finally { messages.removeEventListener('countrygate:preview', receive); }
    return code;
  }

  function inspect() {
    const root = only(document, rootSelector);
    const remote = only(root, remoteSelector);
    const messages = only(root, messagesSelector);
    const controls = only(root, controlsSelector);
    const primary = readControl(controls, 'primary');
    const stop = readControl(controls, 'stop');
    const noticeCount = messages?.querySelectorAll(noticeSelector).length ?? 0;
    const notice = noticeCount === 1 ? only(messages, noticeSelector) : null;
    const searching = only(messages, searchingSelector);
    const phases = states.filter(state => remote?.classList.contains('video-container__remote-video--' + state));
    let phase = 'unknown';
    if (visible(root) && phases.length === 1) {
      if (phases[0] === 'stopped' && !noticeCount && primary?.action === 'start' &&
          !primary.disabled && stop?.action === 'stop' && stop.disabled) phase = 'idle';
      if (phases[0] === 'searching' && !noticeCount && visible(searching)) phase = 'searching';
      if (phases[0] === 'connected') phase = 'connected';
    }
    const country = phase === 'connected' && visible(notice) ? readCountry(notice) : null;
    const nextControl = phase === 'connected' && primary?.action === 'next' && !primary.disabled &&
      stop?.action === 'stop' && !stop.disabled ? primary : null;
    const next = nextControl && canClick(nextControl.element) ? nextControl : null;
    return {
      phase, notice, country, next, preview: phase === 'searching' ? preview(messages) : null,
      details: {
        layout: root ? 'OmeTV desktop' : 'Chat interface missing or duplicated',
        player: phases.length === 1 ? phases[0] : 'Unclear',
        notice: noticeCount === 1 ? 'One connection notice' : String(noticeCount) + ' connection notices',
        country: country ?? 'Unverified',
        controls: [primary ? primary.action + (primary.disabled ? ' (disabled)' : '') : 'Primary unverified',
          stop?.action === 'stop' ? 'stop' + (stop.disabled ? ' (disabled)' : '') : 'Stop unverified'].join(' / '),
        target: next ? 'Next is visible and clickable' : nextControl ? 'Next is covered or off-screen' : 'No verified Next control'
      }
    };
  }

  // Preserve a brief searching phase even when it ends before the debounced scan.
  function searchingNow() {
    const root = only(document, rootSelector);
    const remote = only(root, remoteSelector);
    if (!remote?.classList.contains('video-container__remote-video--searching') ||
        remote.classList.contains('video-container__remote-video--connected') ||
        remote.classList.contains('video-container__remote-video--stopped')) return false;
    const messages = only(root, messagesSelector);
    return !messages?.querySelector(noticeSelector) && visible(only(messages, searchingSelector));
  }

  // Watch UI state and system notices. Incoming chat rows and video changes do not trigger a read.
  function watch(onChange) {
    const selectors = '#app, #roulette, .buttons, .buttons__wrapper, .chat-container, .chat, .chat__body, ' +
      '.chat__messages, #remote-video-wrapper, #video-container, .video-container__wrapper, .roulette-box, .popup';
    const branches = '.buttons__wrapper > .start-button, .buttons__wrapper > .stop-button, .message.system, .popup';
    const discovery = '#app, #roulette, #remote-video-wrapper, .chat__messages, .buttons__wrapper, .message.system, .popup';
    const observer = new MutationObserver(records => {
      const relevant = records.some(record => {
        const element = record.target.nodeType === Node.ELEMENT_NODE ? record.target : record.target.parentElement;
        if (!element) return false;
        if (element.closest(branches)) return true;
        if (record.type === 'attributes') {
          return element.matches(selectors) || element === document.body || element === document.documentElement;
        }
        if (element.matches('.buttons__wrapper, #remote-video-wrapper')) return true;
        return [...record.addedNodes, ...record.removedNodes].some(node =>
          node.nodeType === Node.ELEMENT_NODE && (node.matches(discovery) ||
            (!element.matches('.chat__messages') && node.querySelector(discovery))));
      });
      if (relevant) onChange();
    });
    observer.observe(document.documentElement, {
      subtree: true, childList: true, attributes: true, attributeFilter: observedAttributes, characterData: true
    });
    return observer;
  }

  function isManualMatchAction(event) {
    return event.isTrusted && event.target instanceof Element &&
      Boolean(event.target.closest(rootSelector + ' ' + controlsSelector + ' > .buttons__button:is(.start-button,.stop-button)'));
  }

  return { inspect, searchingNow, watch, isManualMatchAction };
})();
