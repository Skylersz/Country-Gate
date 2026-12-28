const CGRoomView=(()=>{
const html=`<section id="rooms" hidden aria-label="Camera room">
 <div class="duo-head"><strong>Camera room</strong><span id="duo-badge">Video only</span></div>
 <div id="duo-idle">
 <button id="duo-config">VPN setup &amp; network test</button>
 <p>Invite one friend to share a frame. Both cameras stay private until you connect and the host accepts.</p>
 <button class="duo-main" id="duo-host">Create room</button>
 <div class="duo-or">or join a friend</div>
 <div class="duo-line"><input id="duo-code" placeholder="XXXX-XXXX-XXXX" aria-label="Room code" maxlength="18" autocomplete="off" spellcheck="false"><button id="duo-join">Join room</button></div>
 <label class="duo-consent"><input type="checkbox" id="duo-consent">I agree to share video with the host, who can include me in their outgoing camera.</label>
 <p class="duo-small">Only share codes with people you trust. PeerJS Cloud handles connection setup. WebRTC may reveal your network address to your friend or use a relay. No microphone or recording.</p>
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
`;
return {html,css};
})();
