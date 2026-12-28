# Country Gate, the ultimate OmniTV mod

An independent Chrome and Edge extension for **OmeTV**. Share a video frame with a friend, tune your camera, choose countries and generate local captions.

[**Download the latest release**](../../releases/latest) · [Setup guide](Getting%20started.txt) · [Build from source](BUILD.md)

| Platform | Download | Included |
| --- | --- | --- |
| Windows | [Setup.exe](../../releases/download/v5.0.0/CountryGate-Setup-5.0.0.exe) | Core tools plus optional NVIDIA features |
| Mac, including Apple Silicon | [Mac.zip](../../releases/download/v5.0.0/CountryGate-Mac-5.0.0.zip) | Browser tools and camera rooms |
| Linux or manual install | [Browser.zip](../../releases/download/v5.0.0/CountryGate-Browser-5.0.0.zip) | Browser tools and camera rooms |

### Install

Run the unsigned setup or extract a ZIP to a permanent folder. Open `chrome://extensions` or `edge://extensions`, enable **Developer mode**, click **Load unpacked** and select the folder containing `manifest.json`. Pin Country Gate. Use **Right Shift** on OmeTV to open the dashboard.

### Share a frame

Open the extension menu and select **Open camera room**. Create a room and send its code privately to one friend. They can join from either operating system. Compare the four digits before accepting. Pick a split screen or drag a framed inset into position. The layout is saved locally.

Rooms are video only. The standalone room works without a public chat. PeerJS Cloud handles signaling. WebRTC may use a relay or reveal your network address to your guest. Only share with someone you trust. The host can share the combined picture.

### Before using

- F8 pauses camera and microphone on the site. F9 restores the original camera. Leave the room to end sharing with a guest.
- Filters use local graphics. Optional Windows captioning and clothing features require supported NVIDIA hardware. The setup guide lists prerequisites.
- Follow [OmeTV’s rules](https://ome.tv/rules/). Altering outgoing video can lead to moderation. Use the standalone preview to test layouts.
- Original Country Gate code is [MIT licensed](LICENSE). Bundled dependencies and the optional LocAvatar engine have [separate terms](THIRD_PARTY.md).
