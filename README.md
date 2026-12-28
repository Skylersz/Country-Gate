# Country Gate, the ultimate OmeTV mod

An independent Chrome and Edge extension for **OmeTV**. Share a video frame with a friend, tune your camera, choose countries and generate local captions.

[**Download the latest release**](https://github.com/Skylersz/Country-Gate/releases/latest) · [Setup guide](Getting%20started.txt) · [Build from source](BUILD.md)

| Platform | Download | Included |
| --- | --- | --- |
| Windows | [Setup.exe](https://github.com/Skylersz/Country-Gate/releases/download/v5.2.0/CountryGate-Setup-5.2.0.exe) | Core tools plus optional NVIDIA features |
| Mac, including Apple Silicon | [Mac.zip](https://github.com/Skylersz/Country-Gate/releases/download/v5.2.0/CountryGate-Mac-5.2.0.zip) | Browser tools and camera rooms |
| Linux or manual install | [Browser.zip](https://github.com/Skylersz/Country-Gate/releases/download/v5.2.0/CountryGate-Browser-5.2.0.zip) | Browser tools and camera rooms |

### Install

Run the unsigned setup or extract a ZIP to a permanent folder. Open `chrome://extensions` or `edge://extensions`, enable **Developer mode**, click **Load unpacked** and select the folder containing `manifest.json`. Pin Country Gate. Use **Right Shift** on OmeTV to open the dashboard.

### Share a frame

Open the extension menu and select **Open camera room**. Create a room and send its code privately to one friend. They can join from either operating system. Compare the four digits before accepting. Pick a split screen or drag a framed inset into position. The layout is saved locally.

Rooms are video only. The standalone room works without a public chat. In standard rooms PeerJS Cloud handles signaling. WebRTC may use a relay or reveal your network address to your guest. Only share with someone you trust. The host can share the combined picture.

### Private relay for VPNs

Windows hosts with Node.js 20+ in Program Files and the Windows OpenSSH client can run Setup to install the relay helper. The helper starts only when you choose **Host private relay**. Guests need only the updated browser extension on Mac, Windows or Linux. No TURN credentials or router changes are needed for this mode.

1. Open **Rooms** on the host, click **Host private relay** and share **Copy code** privately. A standalone room also works for preview.
2. The guest selects **Open camera room** from the extension icon, pastes the entire case-sensitive code, confirms sharing and selects **Join room**.
3. Compare the four digits over a separate channel, then click **Accept friend**. The host can adjust the preview and choose **Share both on camera** where permitted.

Private rooms use a temporary [localhost.run tunnel](https://localhost.run/docs/free-tier). The host needs outbound SSH on port 22. The guest uses secure WebSockets on port 443. No country filter applies. The tunnel service sees connection addresses and traffic timing. This mode sends AES-GCM encrypted WebP frames with a random key in the invite and does not send WebRTC candidates between friends. Keep the code secret. The recipient can record or redistribute the picture. This does not change other connections, including the site's own WebRTC traffic.

The free tunnel has shared bandwidth and rotating addresses. Video is capped at 384 pixels on the long side and 10 fps, and can slow down substantially. If the tunnel drops, start a fresh room. Invites expire after ten minutes without a guest and sessions last at most three hours. There is no automatic switch to a direct connection.

### Standard rooms and updates

Open **VPN & updates** from the extension icon. Try Automatic first. If the connection fails, select VPN mode on both machines and enter your own TURN connection details, preferably TLS over TCP port 443. Select **Test and save**, then create a fresh room. A third-party relay account may be needed. The connection test does not open a camera.

Install 5.2 manually once if upgrading from 5.0 or adding the Windows relay helper. To opt into automatic installation of signed browser updates, choose **Enable auto-update** and grant access to your installed extension folder. Country Gate checks GitHub twice a day. It waits for room and OmeTV tabs to close. Native tools are updated separately.

### Before using

- F8 pauses camera and microphone on the site. F9 restores the original camera. Leave the room to end sharing with a guest.
- Filters use local graphics. Optional Windows captioning and clothing features require supported NVIDIA hardware. The setup guide lists prerequisites.
- Follow [OmeTV’s rules](https://ome.tv/rules/). Altering outgoing video can lead to moderation. Use the standalone preview to test layouts.
- Original Country Gate code is [MIT licensed](LICENSE). Bundled dependencies and the optional LocAvatar engine have [separate terms](THIRD_PARTY.md).
