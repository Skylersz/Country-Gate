// Hold outgoing camera and mic at the sender. The optional loading loop
// only sends a blurred still with animation. Never change receiver tracks.
(() => {
  if (location.pathname !== '/' || !window.RTCPeerConnection || !window.RTCRtpSender) return;
  const pc = RTCPeerConnection.prototype;
  const senderProto = RTCRtpSender.prototype;
  const replace = senderProto.replaceTrack;
  const peers = new Set();
  const held = new Map();
  const pending = new Set();
  const swaps = new WeakMap();
  let mode = 'instant';
  const studio = window.cgHoldStudio = {};
  let loop = null;
  function stopLoop(detachVideo = false) {
    if (!loop) return;
    const old = loop;
    loop = null;
    old.stop();
    if (detachVideo && old.sender) monitor(replace.call(old.sender, null));
  }
  function beginLoop() {
    const videos = [];
    for (const peer of peers) {
      for (const sender of peer.getSenders()) {
        if (swaps.has(sender)) return;
        if (sender.track?.kind === 'video' && sender.track.readyState === 'live') videos.push(sender);
      }
    }
    if (videos.length > 1) return;
    const sender = videos[0];
    try {
      const anim = studio.start?.(sender?.track);
      if (anim) loop = { ...anim, sender };
    } catch { /* No frame or capture support. Fall back to Instant. */ }
  }
  let sequence = null;
  document.addEventListener('countrygate:mode', e => { mode = e.detail; });
  let frozen = false;
  let state = 'ready';
  let pausedByUs = null;
  let checking = null;

  // OmeTV plays its original camera stream in a separate video element.
  // Pause only that player, never the remote player or the device itself.
  function mirror(pause) {
    const preview = document.querySelector?.('#local-video-wrapper video#local-video');
    if (pausedByUs && (!pause || pausedByUs !== preview)) {
      const previous = pausedByUs;
      pausedByUs = null;
      if (previous === preview && previous.srcObject && previous.isConnected)
        previous.play().catch(() => {});
    }
    if (pause && preview?.srcObject && !preview.paused) {
      preview.pause();
      pausedByUs = preview;
    }
  }

  // Compare cumulative outbound RTP counters. Missing reports cannot prove
  // a successful hold. Do not inspect payloads or expose peer identifiers.
  function monitorHold() {
    if (state !== 'frozen') {
      if (checking) clearTimeout(checking.timer);
      checking = null;
      return;
    }
    if (checking || !pc.getStats) return;
    const check = checking = { previous: new Map() };
    async function sample() {
      let outcome = 'unknown';
      try {
        const current = new Map();
        let changed = false, comparable = true;
        const kinds = new Set();
        for (const peer of peers) {
          if (!peer.getSenders().some(sender => held.has(sender))) continue;
          if (peer.connectionState !== 'connected') { comparable = false; continue; }
          const before = check.previous.get(peer);
          const counts = new Map();
          current.set(peer, counts);
          for (const stat of (await peer.getStats()).values()) {
            if (stat.type !== 'outbound-rtp' || !Number.isFinite(stat.packetsSent)) continue;
            counts.set(stat.id, stat.packetsSent);
            const old = before?.get(stat.id);
            if (old == null || old > stat.packetsSent) comparable = false;
            else if (stat.packetsSent > old) changed = true;
            else if (old > 0) kinds.add(stat.kind);
          }
          if (!counts.size || before?.size !== counts.size) comparable = false;
        }
        if (checking !== check) return;
        if (changed) outcome = 'sending';
        else if (comparable && kinds.has('audio') && kinds.has('video')) outcome = 'quiet';
        else if (!check.previous.size && current.size) outcome = 'checking';
        check.previous = current;
      } catch { check.previous.clear(); }
      if (checking !== check) return;
      mirror(outcome !== 'sending');
      document.dispatchEvent(new CustomEvent('countrygate:traffic', { detail: outcome }));
      check.timer = setTimeout(sample, 1000);
    }
    check.timer = setTimeout(sample, 450);
  }

  function publish() {
    const kinds = new Set();
    let leaking = false;
    for (const peer of peers) {
      for (const sender of peer.getSenders()) {
        if (sender.track !== loop?.track && sender.track?.readyState === 'live') leaking = true;
      }
    }
    for (const [sender, track] of held) {
      if (track.readyState === 'ended') held.delete(sender);
      else kinds.add(track.kind);
    }
    state = sequence ? 'stuttering' : pending.size ? 'busy' : !frozen ? (held.size ? 'restore' : 'ready')
      : leaking ? 'failed' : loop?.sender && loop.sender.track === loop.track ? 'loading'
      : loop && !loop.sender ? 'preview' : kinds.size === 2 ? 'frozen' : [...kinds][0] || 'armed';
    document.dispatchEvent(new CustomEvent('countrygate:media', { detail: state }));
    mirror(!!loop || state === 'frozen' || state === 'video' || (sequence && !sequence.live));
    monitorHold();
  }

  function forget(peer) {
    peers.delete(peer);
    if (loop && peer.getSenders().includes(loop.sender)) stopLoop();
    if (sequence && peer.getSenders().some(sender => sequence.sources.has(sender))) finish(false);
    for (const sender of peer.getSenders()) held.delete(sender);
    publish();
  }
  function watch(peer) {
    if (peers.has(peer)) return;
    peers.add(peer);
    if (loop) { stopLoop(true); publish(); }
    peer.addEventListener('signalingstatechange', () => {
      if (peer.signalingState === 'closed') forget(peer);
    });
  }

  // Native replaceTrack operations are queued by the browser. Keep the latest
  // requested source, including device swaps, until the user explicitly resumes.
  function monitor(operation) {
    pending.add(operation);
    const done = () => { pending.delete(operation); publish(); };
    operation.then(done, done);
    return operation;
  }
  function detach(sender, track) {
    held.set(sender, track);
    if (loop?.sender === sender) {
      const active = loop;
      monitor(replace.call(sender, active.track).catch(() => {
        if (loop === active) stopLoop();
        return replace.call(sender, null);
      }));
    } else monitor(replace.call(sender, null));
  }
  // End every transition in a hold unless the user explicitly cancels.
  // Only the original senders may briefly resume. A new peer stays detached.
  function finish(resume) {
    if (!sequence) return;
    clearTimeout(sequence.timer);
    sequence = null;
    apply(!resume);
  }
  function pulse() {
    const run = sequence;
    if (!run) return;
    if (document.hidden || performance.now() - run.started >= 2100 || !run.steps.length) {
      finish(false);
      return;
    }
    const [live, duration] = run.steps.shift();
    run.live = live;
    mirror(!live);
    for (const [sender, track] of run.sources) {
      if (held.get(sender) !== track || track.readyState !== 'live') continue;
      monitor(replace.call(sender, live ? track : null).catch(() => finish(false)));
    }
    run.timer = setTimeout(pulse, duration);
  }
  function toggle() {
    if (sequence) return finish(true);
    if (pending.size) return;
    if (loop) stopLoop(state === 'failed' || !held.has(loop.sender));
    if (mode === 'loading' && state === 'ready' && !frozen) beginLoop();
    const animate = mode === 'stutter' && state === 'ready' && !document.hidden;
    apply(state === 'failed' || (state !== 'restore' && !frozen));
    if (animate && held.size) {
      sequence = { sources: new Map(held), started: performance.now(),
        steps: [[true,245],[false,295],[true,175],[false,440],[true,140],[false,375],[true,105]] };
      sequence.timer = setTimeout(pulse, 230);
      publish();
    }
  }
  function apply(hold) {
    frozen = hold;
    if (frozen) {
      for (const peer of peers) {
        for (const sender of peer.getSenders()) {
          if (sequence === null && held.has(sender) && !sender.track) {
            monitor(replace.call(sender, null));
          } else if (swaps.has(sender)) {
            const next = swaps.get(sender);
            if (next) held.set(sender, next);
            monitor(replace.call(sender, null));
          } else if (sender.track?.readyState === 'live') detach(sender, sender.track);
        }
      }
    } else {
      for (const [sender, track] of held) {
        if (track.readyState !== 'live') { held.delete(sender); continue; }
        monitor(replace.call(sender, track).then(() => {
          if (held.get(sender) === track) held.delete(sender);
        }));
      }
    }
    publish();
  }

  for (const method of ['addTrack', 'addTransceiver']) {
    const add = pc[method];
    pc[method] = function(source, ...args) {
      // A new sender must never start with live media during a hold.
      const shield = frozen && source instanceof MediaStreamTrack ? source.clone() : null;
      if (shield) shield.enabled = false;
      try {
        const result = add.call(this, shield || source, ...args);
        watch(this);
        if (shield) {
          detach(method === 'addTrack' ? result : result.sender, source);
          publish();
        }
        return result;
      } finally { shield?.stop(); }
    };
  }
  // Older WebRTC clients can register a stream instead of individual tracks.
  if (pc.addStream) {
    const addStream = pc.addStream;
    pc.addStream = function(stream) {
      const result = addStream.call(this, stream);
      watch(this);
      if (frozen) {
        for (const sender of this.getSenders()) {
          if (sender.track && stream.getTracks().includes(sender.track)) detach(sender, sender.track);
        }
        publish();
      }
      return result;
    };
  }
  const remote = pc.setRemoteDescription;
  pc.setRemoteDescription = function(...args) {
    watch(this);
    return remote.apply(this, args);
  };
  const close = pc.close;
  pc.close = function() {
    forget(this);
    return close.call(this);
  };
  const remove = pc.removeTrack;
  pc.removeTrack = function(sender) {
    const result = remove.call(this, sender);
    if (loop?.sender === sender) stopLoop();
    if (held.delete(sender)) publish();
    return result;
  };
  senderProto.replaceTrack = function(track) {
    if (!frozen) {
      held.delete(this);
      // Native calls are ordered. Remember the newest source if the user
      // presses F8 before the browser has updated sender.track.
      const operation = replace.call(this, track);
      swaps.set(this, track);
      const clear = () => {
        if (swaps.get(this) === track) swaps.delete(this);
      };
      operation.then(clear, clear);
      return operation;
    }
    const previous = held.get(this) || this.track;
    if (track != null && (!(track instanceof MediaStreamTrack) || (previous && track.kind !== previous.kind))) {
      return Promise.reject(new TypeError('Invalid replacement track'));
    }
    if (track == null) held.delete(this);
    else held.set(this, track);
    // A device or Studio change only updates the source to restore.
    if (loop?.sender === this && track == null) stopLoop();
    const operation = monitor(replace.call(this, loop?.sender === this ? loop.track : null));
    publish();
    return operation;
  };

  if (document.addEventListener) {
    document.addEventListener('visibilitychange', () => { if (document.hidden) finish(false); });
    document.addEventListener('countrygate:boundary', () => {
      finish(false);
      if (loop?.sender) { stopLoop(true); publish(); }
    });
  }
  document.addEventListener('countrygate:media-query', publish);
  window.addEventListener('click', event => {
    if (event.isTrusted && event.composedPath()[0]?.matches?.('button.cg-freeze')) toggle();
  }, true);
  window.addEventListener('keydown', event => {
    if (!event.isTrusted || event.code !== 'F8' || event.repeat ||
        event.altKey || event.metaKey || event.ctrlKey || event.shiftKey) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    toggle();
  }, true);
})();
