importScripts('../updater.js');
// Only accept our top-level content script. There is no local network listener.
chrome.runtime.onConnect.addListener(port => {
  if (!['captions','wearact'].includes(port.name) || port.sender?.id !== chrome.runtime.id ||
      port.sender.frameId !== 0 || port.sender.origin !== 'https://ome.tv') {
    port.disconnect();
    return;
  }
  const native = chrome.runtime.connectNative('com.countrygate.'+port.name);
  port.onDisconnect.addListener(() => native.disconnect());
  native.onDisconnect.addListener(() => {
    void chrome.runtime.lastError;
    port.disconnect();
  });
  native.onMessage.addListener(message => port.postMessage(message));
  port.onMessage.addListener(message => {
    if (port.name==='wearact'){
      if ((['tee','jacket'].includes(message.kind)&&[512,640].includes(message.width))||
          (Array.isArray(message.batch)&&[5,8].includes(message.batch.length)))native.postMessage(message);
      return;
    }
    if (typeof message.pcm === 'string' && message.pcm.length < 450000) native.postMessage(message);
  });
});
