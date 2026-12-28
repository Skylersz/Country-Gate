# Third-party components

The MIT license covers original Country Gate code. The following components keep their own licenses. Packages downloaded during setup are subject to their respective upstream terms.

## Browser

- PeerJS 1.5.5, bundled as extension/rooms/peer.js. See the adjacent PeerJS-LICENSE.txt and [upstream project](https://github.com/peers/peerjs).
- Google MediaPipe Tasks Vision 0.10.35, WebAssembly, face landmarker and selfie segmentation assets. See extension/vision/NOTICE.txt for sources and extension/vision/LICENSE.txt for the Apache 2.0 license.

## Optional Windows integrations

- The caption setup downloads [uv](https://github.com/astral-sh/uv), Python, the packages pinned in native/captions/requirements.txt, [Faster Whisper](https://huggingface.co/Systran/faster-whisper-large-v3) and [OPUS MT English to Spanish](https://huggingface.co/michaelfeil/ct2fast-opus-mt-en-es). The caption model hashes are in native/captions/checksums.txt.
- **LocAvatar is under the Business Source License 1.1.** This source-available dependency has separate production-use conditions. Read native/wear/LocAvatar-BUSL-1.1.txt before using the NVIDIA clothing option. The installer extracts that license beside the component. The modified cg-live executable, associated engine patches in native/engine and the two example garments and conditioning files derive from [LocAvatar, VatarStudio LLC](https://github.com/locraftapp/locavatar/tree/1f337ec5953494670fff26b1bcb35efd1fc969ae). Changes add framed streaming I/O, lazy initialization and cuDNN plan selection. The upstream WearAct notices are in native/wear/licenses. No model weights are included in the repository beyond the browser models and preset data.
- WearAct setup fetches NVIDIA runtime packages and [WearAct FP8 weights](https://huggingface.co/locraftapp/wearact-480p-fp8) from the URLs in native/wear/artifacts.json. See that file for hashes and versions.

The Windows relay helper uses [ws](https://github.com/websockets/ws) under the MIT license. Setup includes the license in relay/node_modules/ws/LICENSE. Private rooms use the independent localhost.run tunnel service.

The browser-only ZIP omits the optional Windows integrations.
