// Browser-only build. Keep the camera hotkeys without any native host.
const CountryGateCaptions={markup:'',create(root){
  const field=root.querySelector('#stutter');
  let changed=false;
  function announce(){
    root.querySelector('#warning').hidden=field.value!=='stutter';
    document.dispatchEvent(new CustomEvent('countrygate:mode',{detail:field.value}));
    document.dispatchEvent(new Event('countrygate:media-query'));
  }
  field.oninput=e=>{if(e.isTrusted){changed=true;announce()}};
  field.onchange=async e=>{
    if(!e.isTrusted)return;
    const stored=await chrome.storage.local.get('cgPreferences');
    await chrome.storage.local.set({cgPreferences:{...stored.cgPreferences,stutter:field.value}});
  };
  chrome.storage.local.get('cgPreferences').then(({cgPreferences:v})=>{
    if(!changed&&['instant','stutter','loading'].includes(v?.stutter))field.value=v.stutter;
    announce();
  });
}};
