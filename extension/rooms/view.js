const CGRoomView=(()=>{
const html=`<section id="rooms" hidden aria-label="Camera room">
 <div class="duo-head"><strong>Camera room</strong><span id="duo-badge">Video only</span></div>
 <div id="duo-idle">
 <p>Invite one friend. Room video starts after you accept.</p>
 <div class="duo-line"><button class="duo-main" id="duo-relay">Host private relay</button><button id="duo-host">Create standard room</button></div>
 <p class="duo-small">Private relay encrypts video through localhost.run. The service sees your connection address. No TURN setup needed.</p>
 <div class="duo-or">or join a friend</div>
 <button id="duo-private-join" hidden>Join a private relay ↗</button>
 <div class="duo-line"><input id="duo-code" placeholder="Paste room code" aria-label="Room code" maxlength="110" autocomplete="off" spellcheck="false"><button id="duo-join">Join room</button></div>
 <label class="duo-consent"><input type="checkbox" id="duo-consent">I agree to share video with the host, who can include me in their outgoing camera.</label>
 <p class="duo-small">Only share codes with people you trust. Standard rooms use PeerJS Cloud and may reveal your network address to your friend.</p>
 <button id="duo-config">Standard room network test</button>
 </div>
 <div id="duo-inside" hidden>
 <div id="duo-invite" class="duo-line" hidden><input readonly aria-label="Your room code" id="duo-key"><button id="duo-copy">Copy code</button></div>
 <div id="duo-check" hidden><strong id="duo-match"></strong><p>Confirm these digits with your friend before allowing video.</p><div class="duo-line"><button id="duo-no">Decline</button><button class="duo-main" id="duo-yes">Accept friend</button></div></div>
 <div id="duo-stage"><canvas id="duo-preview" width="800" height="450" aria-label="Combined camera preview"></canvas><span id="duo-label">Local preview</span></div>
 <canvas id="duo-base" hidden></canvas>
 <div id="duo-edit" hidden>
 <div class="duo-tabs"><button id="duo-split">Side by side</button><button id="duo-inset">Inset</button><button id="duo-swap">Swap sides</button></div>
 <label class="duo-size">Guest size <input type="range" aria-label="Guest size" id="duo-size" min="18" max="72" value="50"><output id="duo-percent">50%</output></label>
 <div id="duo-inset-tools" hidden>
 <div class="duo-line"><select id="duo-shape" aria-label="Frame shape"><option value="soft">Rounded</option><option value="circle">Circle</option><option value="square">Square</option></select>
 <select id="duo-edge" aria-label="Border"><option value="white">White border</option><option value="dark">Dark border</option><option value="mint">Mint border</option><option value="none">No border</option></select></div>
 <p class="duo-small">Drag the inset on the preview to position it. Arrow keys move it too.</p></div>
 </div>
 <button id="duo-live" class="duo-main" hidden disabled>Share both on camera</button>
 <div class="duo-line"><button id="duo-pause" disabled>Pause video</button><button id="duo-leave">Leave room</button></div>
 </div>
 <p role="status" id="duo-info" aria-live="polite"></p>
 <p id="duo-policy" class="duo-small">The preview is shared with your friend. OmeTV prohibits altered outgoing video and can moderate it.</p>
</section>`;
const css=`
#rooms{font:14px/1.45 "Segoe UI",system-ui,sans-serif;color:#162522;padding:15px 0 0}
#rooms [hidden],#rooms[hidden]{display:none!important}
#rooms p{margin:9px 0 13px;color:#536562}
#rooms .duo-small{font-size:12px;color:#5b6866}
#rooms button,#rooms input,#rooms select{font:inherit;min-width:0;box-sizing:border-box}
#rooms button,#rooms select,#rooms input:not([type=range],[type=checkbox]){background:#eef2f1;border:1px solid transparent;border-radius:11px;padding:10px 12px;color:#1d3330}
#rooms button{font-weight:600;cursor:pointer}
#rooms button:hover{filter:brightness(.96)}
#rooms button:disabled{opacity:.5;cursor:default}
#rooms button.duo-main{background:#11634f;color:white;width:100%}
#rooms button#duo-live[aria-pressed=true],#rooms button#duo-leave{background:#fff0ec;color:#97351b}
#rooms input:not([type=range],[type=checkbox]){width:0;flex:1;background:white;border-color:#cedad6;font:600 16px/1.4 ui-monospace,monospace;letter-spacing:.04em;text-transform:uppercase}
#rooms input[type=checkbox]{width:16px;height:16px;flex:none;accent-color:#11634f}
#rooms .duo-consent{display:flex;align-items:flex-start;gap:8px;font-size:13px;margin:12px 0}
.duo-head,.duo-line,.duo-tabs,.duo-size{display:flex;align-items:center;gap:8px}
.duo-head{justify-content:space-between;font-size:17px;letter-spacing:-.03em}
#duo-badge{font-size:12px;font-weight:600;padding:5px 10px;background:#e6f4ed;color:#12624c;border-radius:20px;letter-spacing:0}
.duo-or{display:flex;gap:12px;align-items:center;font-size:12px;color:#687572;margin:13px 0}
.duo-or:before,.duo-or:after{content:"";height:1px;background:#e2e7e5;flex:1}
.duo-line,.duo-tabs{margin:10px 0}
#rooms .duo-line select,#rooms .duo-line button:not(#duo-join,#duo-copy){flex:1}
#duo-check{border-radius:12px;background:#eef6f2;padding:14px 14px 3px}
#duo-stage{position:relative;background:#152426;border-radius:15px;overflow:hidden;margin:12px 0 9px}
#duo-preview{display:block;max-height:clamp(175px,34vh,390px);max-width:100%;width:auto;height:auto;margin:auto}
#duo-preview.drag{touch-action:none;cursor:move}
#duo-label{position:absolute;bottom:9px;left:10px;background:#0a161bc7;color:#fff;border-radius:6px;font-size:11px;padding:4px 8px;pointer-events:none}
#rooms .duo-tabs button{flex:1;padding:8px 2px;font-size:13px}
#rooms .duo-tabs button[aria-pressed=true]{background:#1e3935;color:white}
#rooms .duo-size{font-size:13px;gap:12px;margin:13px 0}
#rooms .duo-size input{flex:1;accent-color:#11634f}
#rooms #duo-info{font-size:13px;color:#12604d;font-weight:550}
#rooms #duo-info[data-error=true]{color:#a63322}
#rooms #duo-info:empty{display:none}
@media(max-width:490px){nav button[data-panel]{padding-inline:3px;font-size:12px}#rooms input:not([type=range],[type=checkbox]){font-size:13px}}
:host, :root{color-scheme:dark;--ink:#fafbff;--dim:#c4ccda;--edge:#f5f7ff26;--wash:#edf3ff0e;--surf:#f6f7ff10;--hi:#b6dfff;--fog:linear-gradient(125deg,#e0e7ff24,transparent 45%),radial-gradient(110% 80% at 100% 0,#14507842,transparent),radial-gradient(95% 85% at 0% 100%,#96494136,transparent),#0f1829c2}
dialog,.launcher,.quick,main{color:var(--ink);font-family:"Segoe UI Variable",Inter,-apple-system,BlinkMacSystemFont,"Segoe UI",system-ui,sans-serif}
dialog,main{background:var(--fog);border:1px solid #fff3;border-radius:26px;box-shadow:inset 0 1px 1px #fff1,0 24px 88px #02061166;backdrop-filter:blur(38px) saturate(150%);isolation:isolate}
dialog{width:min(620px,calc(100vw - 24px));max-height:min(92dvh,880px)}
dialog[open],main{animation:cgAppear .32s cubic-bezier(.2,.75,.23,1)}
dialog.clear-page{backdrop-filter:none;background-color:#0d1525ed}
dialog::backdrop{background:#070b1730;backdrop-filter:blur(6px) saturate(110%)}
.header{padding:20px 23px 16px}.header h1,main header{font-weight:680;letter-spacing:-.045em}
.header .mark{color:#fff;filter:drop-shadow(0 1px 5px #bce5ff40)}
.launcher,.quick{background:#101c2ec7;border:1px solid #ffffff40;backdrop-filter:blur(18px);box-shadow:0 5px 16px #0002}
.launcher-dot,.indicator{background:#aeb8cd}
[data-active=true] :is(.indicator,.launcher-dot){background:#8cebcf;box-shadow:0 0 10px #64f2cd75}
.shortcut,.chip button,summary,#studio summary,#rooms,.sculpt-actions,#studio output{color:var(--ink)}
.shortcut{font-size:11px;color:var(--dim);border-radius:7px}
nav{padding:5px;border-radius:18px;background:#0308193b;border:1px solid var(--edge);margin:0 21px 2px;gap:3px}
nav button{min-width:0;display:flex;align-items:center;justify-content:center;gap:7px;border-radius:13px;padding:10px 5px;color:var(--dim);font-size:13px;letter-spacing:-.015em}
nav svg{width:17px;height:17px;flex:none}
nav button[aria-pressed=true],.parts button[aria-pressed=true],#rooms .duo-tabs button[aria-pressed=true],.backdrop[aria-pressed=true]{background:linear-gradient(120deg,#fff3,#e5efff1e);box-shadow:inset 0 0 0 1px #ffffff35,0 2px 8px #0001;color:#fff}
.body{padding:0 21px 21px;scrollbar-color:#ffffff42 transparent}
.body>div:not([hidden]),.body>section:not([hidden]),details[open]>:not(summary),#duo-inside:not([hidden]){animation:cgSlide .24s ease-out}
#controls section,#studio details,#subtitles,#rooms #duo-idle,#rooms #duo-inside,#duo-check{border-radius:18px;border:1px solid var(--edge);background:var(--wash);padding:15px 17px;margin-top:12px;box-shadow:inset 0 1px 0 #ffffff09}
#studio details{padding:12px 15px}#studio summary{padding:1px}#studio details[open] summary{padding-bottom:9px}
#studio .lens{background:#131e2bdd;backdrop-filter:blur(24px);border-radius:18px;padding:12px 14px;margin-top:12px;border:1px solid var(--edge);z-index:3}
#studio .monitor,.preview,#duo-stage{border:1px solid #ffffff23;box-shadow:inset 0 1px 3px #0003}
.stats,.parts,.chip{background:var(--wash);border:1px solid var(--edge)}
.stat+.stat{border-color:var(--edge)}.stat dd{margin-top:4px;letter-spacing:-.045em}
input,select,button,summary{transition:background .18s,color .18s,transform .2s,box-shadow .18s,border-color .18s}
input[type=text],select,.backdrop,.fx-row button,.fx-row select,#rooms button,#rooms select,#rooms input:not([type=range],[type=checkbox]),.resume-media,#warm,.resume[data-active=true],.sculpt-actions button{color:var(--ink);background:var(--surf);border:1px solid #ffffff30;border-radius:13px}
.backdrop{border-radius:22px}
.country-form input[type=text]{border-radius:24px;padding:11px 17px 11px 39px;background:var(--surf) url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='18' height='18' fill='none' stroke='%23e0e9f5' stroke-width='1.8'%3E%3Ccircle cx='7' cy='7' r='5.5'/%3E%3Cpath d='m11 11 5 5'/%3E%3C/svg%3E") no-repeat 13px center}
input::placeholder{color:#c3cde0}option,optgroup{background:#192339;color:white}
#rooms p,#rooms .duo-small,#rooms .duo-or,.parts button,.sculpt-actions,footer{color:var(--dim)}
#rooms .duo-or:before,#rooms .duo-or:after,.bar{background:var(--edge)}
.bar span{background:var(--hi)}#rooms .duo-head{padding:0 3px}
#rooms #duo-badge,#rooms #duo-info,#studio output,.delay-value{color:#b2f0df}
#rooms #duo-badge{background:#64dab819;border:1px solid #99e3cc38}
#rooms #duo-check{margin:10px 0;background:#81bff51a}
#rooms #duo-info[data-error=true],.storage-error,#fx-health.warn{color:#ffb2ac}
#rooms button#duo-leave,#rooms button#duo-live[aria-pressed=true]{background:#d9636326;color:#ffcfcc;border-color:#ffa5a52b}
#warning,.notice{color:#ffd698}
#rooms .duo-main,#rooms button.duo-main,#rooms #duo-join,.resume,.add,.primary,#fx-power.on,#fit-go,#subtitles .primary{border-radius:22px;background:#f2f6ff;color:#172337;border:1px solid #fff6;font-weight:650}
#rooms #duo-config{font-size:12px;color:#dce9ff;border-radius:22px;padding:7px 13px}
#rooms #duo-private-join{width:100%;color:#d9efff;border-color:#bbddff55;background:#8bcaff1a}
#rooms #duo-host,#rooms #duo-relay{padding:12px;flex:1}#rooms #duo-code{letter-spacing:normal;font-size:14px;text-align:left}
#fx-power,#fx-self:checked{background:#396885}#fx-self:before{transition:transform .2s}
#studio input,input,#rooms .duo-size input,#rooms input[type=checkbox]{accent-color:#b7ddff}
#rooms input:not([type=range],[type=checkbox]){text-transform:none}
button:hover:not(:disabled),#rooms button:hover:not(:disabled),summary:hover{filter:brightness(1.09);box-shadow:inset 0 0 0 1px #fff4,0 3px 12px #0001}
button:active:not(:disabled){transform:scale(.96)}
:focus-visible{outline:2px solid var(--hi);outline-offset:2px}
nav{position:relative;isolation:isolate;display:grid;grid-template-columns:repeat(var(--tabs),minmax(0,1fr))}
nav:before{content:"";position:absolute;pointer-events:none;z-index:-1;left:5px;top:5px;bottom:5px;width:calc((100% - 7px) / var(--tabs) - 3px);transform:translateX(calc(var(--active,0) * (100% + 3px)));transition:transform .32s cubic-bezier(.2,.8,.18,1.06);border-radius:13px;background:linear-gradient(125deg,#ffffff36,#deeaff1e);box-shadow:inset 0 0 0 1px #ffffff38,0 2px 8px #0002}
nav button[aria-pressed=true]{background:transparent;box-shadow:none}
nav button:hover svg{transform:translateY(-1px)}nav svg{transition:transform .18s ease}
#controls h2,#controls .timing label{display:flex;align-items:center;gap:8px}
#controls :is(h2,.timing label) svg{width:17px;height:17px;color:#e3edff}
input[type=range],#studio input[type=range],#rooms input[type=range]{appearance:none;background:transparent;cursor:pointer;height:20px;border:none;padding:0}
input[type=range]::-webkit-slider-runnable-track{height:5px;border-radius:9px;background:#ffffff35}
input[type=range]::-webkit-slider-thumb{appearance:none;margin-top:-5px;width:15px;height:15px;border-radius:50%;background:#f3f8ff;box-shadow:0 1px 4px #11162660,0 0 0 4px #c6ddff16;transition:transform .18s,box-shadow .18s}
input[type=range]:hover::-webkit-slider-thumb{transform:scale(1.12);box-shadow:0 0 0 5px #bddcff38}
#cg-delay::-webkit-slider-runnable-track{background:linear-gradient(to right,#bfdeff var(--delay),#ffffff35 var(--delay))}
@keyframes cgAppear{from{opacity:0;transform:translateY(10px) scale(.98)}to{opacity:1;transform:none}}
@keyframes cgSlide{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}
@media(max-width:520px){nav button{flex-direction:column;font-size:11px;gap:3px;padding:7px 3px}.header{padding:14px}.body{padding-inline:12px}nav{margin-inline:12px}#controls section,#rooms #duo-inside,#rooms #duo-idle{padding:12px}}
@media(prefers-reduced-motion:reduce){*,*::before,*::after{animation:none!important;transition:none!important}}

`;
return {html,css};
})();
