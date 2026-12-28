importScripts('../updater.js');
// Native tools are available only to our top-level extension contexts.
chrome.runtime.onConnect.addListener(port => {
  if(port.name==='personal-room'){
    const from=port.sender;
    if(from?.id!==chrome.runtime.id||from.frameId!==0||
        (from.origin!=='https://ome.tv'&&from.url!==chrome.runtime.getURL('rooms/index.html')))return port.disconnect();
    const relay=chrome.runtime.connectNative('com.countrygate.relay');
    port.onDisconnect.addListener(()=>relay.disconnect());
    relay.onDisconnect.addListener(()=>{void chrome.runtime.lastError;port.disconnect()});
    relay.onMessage.addListener(data=>port.postMessage(data));
    port.onMessage.addListener(data=>{
      if(typeof data.token==='string'&&/^[a-f0-9]{32}$/.test(data.token))relay.postMessage({token:data.token});
      else if(typeof data.frame==='string'&&data.frame.length<66000)relay.postMessage({frame:data.frame});
    });
    return;
  }
  port.disconnect();
});
