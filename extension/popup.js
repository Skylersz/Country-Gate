const button = document.querySelector('button');
const status = document.querySelector('[role="status"]');
document.querySelector('#room').onclick=()=>chrome.tabs.create({url:chrome.runtime.getURL('rooms/index.html')});
const prefs=document.querySelector('#prefs');
prefs.onclick=()=>chrome.runtime.openOptionsPage();
chrome.storage.local.get('cgUpdateStatus').then(({cgUpdateStatus:r})=>{
  if(r?.available)prefs.textContent='Update available · '+r.available;
});
const check = document.querySelector('#check');
check.onclick = () => {
  check.disabled = true;
  status.textContent = 'Loading the local GPU model with silence. Keep this open…';
  let port, timer;
  function finish(message) {
    if (!check.disabled) return;
    check.disabled = false;
    clearTimeout(timer);
    status.textContent = message;
    port?.disconnect();
  }
  try {
    port = chrome.runtime.connectNative('com.countrygate.captions');
    timer = setTimeout(() => finish('No reply. Check install.log and GPU memory.'), 120000);
    port.onMessage.addListener(msg => finish(msg.ready
      ? 'GPU ready. Edge connected to Faster-Whisper.'
      : (msg.error || 'Model failed to load. Check install.log.')));
    port.onDisconnect.addListener(() => {
      void chrome.runtime.lastError;
      finish('Edge could not connect. Extract the full ZIP and run Install.cmd.');
    });
  } catch { finish('Cannot launch the caption service. Run Install.cmd.'); }
};

button.addEventListener('click', async () => {
  button.disabled = true;
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    const result = await chrome.tabs.sendMessage(tab.id, { type: 'countrygate.open' });
    if (result?.opened) {
      window.close();
      return;
    }
  } catch {
    // The content script is only present on the OmeTV home page.
  }
  status.textContent = 'Open or refresh OmeTV, then try again.';
  button.disabled = false;
});
