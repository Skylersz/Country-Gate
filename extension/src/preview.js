// Read only the chat component's current partner country during OmeTV's search delay.
(() => {
  if (location.pathname !== '/') return;
  document.addEventListener('countrygate:probe', event => {
    const messages = event.target;
    if (!messages.matches?.('#app > #roulette .chat__messages')) return;
    const key = Object.keys(messages).find(k => /^__react(InternalInstance|Fiber)\$/.test(k));
    let fiber = key && messages[key];
    for (let depth = 0; fiber && depth < 32; depth++, fiber = fiber.return) {
      // Class instance props stay current even when React swaps its two fiber trees.
      const props = fiber.stateNode?.props;
      if (props?.rouletteState !== 'searching' || !Object.hasOwn(props, 'interlocutor')) continue;
      const code = props.interlocutor?.Country;
      if (typeof code === 'string' && /^[A-Z]{2}$/.test(code)) {
        messages.dispatchEvent(new CustomEvent('countrygate:preview', { detail: code }));
      }
      return;
    }
  }, true);
})();
