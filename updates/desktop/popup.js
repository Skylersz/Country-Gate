const button = document.querySelector('button');
const status = document.querySelector('[role="status"]');
document.querySelector('#room').onclick=()=>chrome.tabs.create({url:chrome.runtime.getURL('rooms/index.html')});
const prefs=document.querySelector('#prefs');
prefs.onclick=()=>chrome.runtime.openOptionsPage();
chrome.storage.local.get('cgUpdateStatus').then(({cgUpdateStatus:r})=>{
  if(r?.available)prefs.textContent='Update available · '+r.available;
});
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
