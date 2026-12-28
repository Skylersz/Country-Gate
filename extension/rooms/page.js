const sheet=new CSSStyleSheet();sheet.replaceSync(CGRoomView.css);
document.adoptedStyleSheets=[sheet];
document.querySelector('#app').innerHTML=CGRoomView.html;
document.querySelector('#rooms').hidden=false;
CountryGateRoom.create(document,true);
