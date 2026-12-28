const CountryGateDashboardStyle = `
:host{all:initial;color-scheme:light;--ink:#181818;--dim:#686868;--edge:#e8e8e8;--wash:#f5f5f5}
*{box-sizing:border-box}
[hidden]{display:none!important}
dialog,.launcher,.quick{font:14px/1.45 "Segoe UI",system-ui,sans-serif;color:var(--ink);letter-spacing:-.012em}
button,input,select{font:inherit;color:inherit;accent-color:#191919}
button,select,summary,input[type=range]{cursor:pointer}
button{background:transparent;border:0;padding:0;font-weight:550}
button:disabled{opacity:.46;cursor:default}
button:hover:not(:disabled),summary:hover{filter:brightness(.94)}
:focus-visible{outline:2px solid #3276dc;outline-offset:2px}
.launcher,.quick{position:fixed;right:18px;bottom:18px;z-index:2147483646;padding:10px 16px;display:flex;align-items:center;gap:9px;border-radius:24px;background:white;box-shadow:0 2px 12px #0002;border:1px solid #0001;font-weight:600}
.mark{display:grid;place-items:center}
.launcher .mark svg{width:18px;height:18px}
.launcher-dot,.indicator{display:inline-block;width:7px;height:7px;border-radius:50%;background:#afafaf}
[data-active=true] :is(.launcher-dot,.indicator){background:#11966f}
.quick{bottom:68px;background:#181818;color:white;font-size:13px}
#duo-quick{bottom:164px;background:#913526;color:white}
#cap-stop{bottom:116px;background:#146451}
.cg-freeze[data-state]:not([data-state=ready]){background:#ffdfa1;color:#4e350b}
.cg-freeze:is([data-state=failed],[data-state=restore]){background:#b92626;color:white}
.cg-freeze[data-state=frozen][data-traffic=sending]{background:#b92626;color:white}
.cg-freeze[data-state=loading]{background:#20465d;color:white}
.cg-freeze[data-state=frozen][data-traffic=quiet]{background:#146451;color:white}
dialog{position:fixed;inset:0;margin:auto;background:#fff;border:1px solid #0001;border-radius:24px;padding:0;width:min(532px,calc(100vw - 24px));max-height:min(90dvh,860px);overflow:hidden;box-shadow:0 18px 90px #0003}
dialog[open]{display:flex;flex-direction:column}
dialog::backdrop{background:#10101066;backdrop-filter:blur(4px)}
dialog.clear-page::backdrop{background:transparent;backdrop-filter:none}
.header,.section-title,.country-form,.status-title,.transition,.consent,.debug-toggle,nav{display:flex;align-items:center;gap:9px}
.header{padding:17px 20px 13px;cursor:grab;touch-action:none;user-select:none;flex:none}
.header.moving{cursor:grabbing}
.grip{width:10px;height:16px;background:radial-gradient(circle,#a1aba9 1.2px,transparent 1.4px) 0 0/5px 5px}
.backdrop{display:flex;align-items:center;gap:6px;padding:5px 9px;border-radius:12px;background:#f2f3f4;color:#565f5e;font-size:12px}
.backdrop span{height:8px;width:8px;border:1px solid currentColor;border-radius:50%}
.backdrop[aria-pressed=true]{background:#e2f3eb;color:#146451}
.backdrop[aria-pressed=true] span{background:currentColor}
h1,h2,p,dl,dd,ul{margin:0}
h1{font-size:20px;font-weight:620;letter-spacing:-.045em}
h2,.status-title,.timing label{font-size:15px;font-weight:600;letter-spacing:-.02em}
.shortcut{margin-left:auto;font:12px system-ui;color:#737373;border:1px solid var(--edge);border-radius:6px;padding:3px 7px}
.close{font-size:23px;font-weight:400;width:30px;height:30px;line-height:1;border-radius:50%}
.close:hover,.chip button:hover{background:var(--wash)}
nav{margin:0 24px;padding:4px;gap:4px;background:var(--wash);border-radius:12px}
nav button{flex:1;color:var(--dim);padding:7px;border-radius:9px;font-size:13px}
nav [aria-pressed=true]{color:var(--ink);background:white;box-shadow:0 1px 4px #0002}
.body{padding:0 24px 20px;overflow:auto;scrollbar-width:thin;overscroll-behavior:contain}
section{padding:16px 0}
#controls section{border-bottom:1px solid var(--edge)}
.status{display:grid;grid-template-columns:1fr auto;gap:10px;align-items:center}
.status-message,.helper,.muted,.notice,dt,.debug-toggle,.consent{font-size:13px;color:var(--dim);font-weight:400}
.helper,.status-message{margin-top:4px}
.notice,.transition,#warning{grid-column:1/-1}
.notice,#warning{color:#925307}
.storage-error{color:#ae2525}
.transition,.section-title{justify-content:space-between}
.transition{font-size:13px}
.section-title{margin-bottom:8px}
.resume,.add,.primary,.resume-media,#warm{background:#181818;color:white;padding:9px 17px;white-space:nowrap;border-radius:30px;font-size:13px}
.resume-media,#warm,.resume[data-active=true]{background:white;border:1px solid #dadada;color:var(--ink)}
.delay-value,output{font-variant-numeric:tabular-nums;font-weight:500;font-size:13px;color:var(--dim)}
input[type=range]{display:block;width:100%;margin:5px 0;height:18px}
input[type=text],select{border:1px solid #ddd;border-radius:11px;background:white;padding:9px 11px;min-width:0;font-size:14px;font-weight:400}
input[type=text]{flex:1}
select{padding:6px 10px;font-size:13px}
.chips{display:flex;gap:6px;flex-wrap:wrap;max-height:94px;overflow:auto}
ul{padding:0;list-style:none;margin-top:9px}
.chip{display:flex;align-items:center;padding:3px 5px 3px 11px;gap:3px;border-radius:18px;background:var(--wash);font-size:13px}
.chip button{font-size:17px;color:#666;width:22px;line-height:1}
.stats{display:grid;grid-template-columns:repeat(3,1fr);background:var(--wash);border-radius:14px;padding:12px 0}
.stat{padding:0 16px}
.stat+.stat{border-left:1px solid #ddd}
.stat dd{font-size:21px;line-height:1.2;font-weight:600;font-variant-numeric:tabular-nums}
summary{font-size:13px;color:#555;font-weight:500}
details{padding-top:12px}
.inspector,.distribution-row{display:grid;grid-template-columns:auto 1fr;gap:6px 14px;font-size:13px;margin:8px 0}
.distribution-row{grid-template-columns:1fr 1fr 28px;align-items:center}
.bar{height:4px;background:#eee}.bar span{display:block;height:100%;background:#333}
.log{font:12px/1.6 monospace;max-height:160px;overflow:auto}
.pair{display:grid;grid-template-columns:1fr 1fr;gap:14px 22px;margin-top:16px}
.pair label{font-size:13px;font-weight:550;min-width:0}
.pair select{width:100%;display:block;margin-top:5px;padding:8px}
.consent{margin:12px 0;color:var(--ink);cursor:pointer}
input[type=checkbox]{height:16px;width:16px;margin:0}
output{float:right}
.preview{margin:16px 0;min-height:112px;padding:12px;display:grid;place-items:center;background:linear-gradient(135deg,#b5c5cd,#7c858c 45%,#d2bca5);border-radius:15px}
@media(max-width:475px){.header,.body{padding-inline:14px}nav{margin-inline:14px}.shortcut{display:none}.backdrop{margin-left:auto}.pair{gap:12px}.stat{padding:0 10px}.resume-media{padding-inline:10px}}
@media(max-width:350px){.header .mark{display:none}.header{gap:5px}.header h1{font-size:17px}}
`;
