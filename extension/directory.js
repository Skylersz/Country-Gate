'use strict';
function cgEdition(manifest){
  const files=manifest.content_scripts.flatMap(s=>s.js);
  if(manifest.permissions.includes('nativeMessaging')&&!manifest.web_accessible_resources.some(rule=>rule.resources.includes('src/pcm.js')))return 'desktop';
  return files.includes('src/wear.js')?'full':manifest.permissions.includes('nativeMessaging')?'speech':'portable';
}
// File system handles stay in the extension origin, never in a content script.
async function cgDirectory(handle){
  return new Promise((resolve,reject)=>{
    const open=indexedDB.open('cg-installer',1);
    open.onupgradeneeded=()=>open.result.createObjectStore('install');
    open.onerror=()=>reject(open.error);
    open.onsuccess=()=>{
      const db=open.result,tx=db.transaction('install',handle===undefined?'readonly':'readwrite');
      const s=tx.objectStore('install');
      const q=handle===undefined?s.get('dir'):handle===null?s.delete('dir'):s.put(handle,'dir');
      tx.oncomplete=()=>{db.close();resolve(q.result)};
      tx.onabort=()=>{db.close();reject(tx.error)};
    };
  });
}
