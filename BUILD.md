# Building Country Gate

Use Node.js 22 or newer with npm and Python 3.11 or newer. From the root of a clean checkout, run `python build.py` (or `python3 build.py`). The build installs the locked ws dependency into dist/relay-deps with lifecycle scripts disabled. The extension includes its browser dependencies.

To register the Windows helper for a source installation, run `node native/relay/install.cjs`. The Windows OpenSSH client must be installed. To test with synthetic cameras, set CG_RELAY_TEST=1 and run `node tests/check.cjs extension dist/portable`. This opens a temporary public tunnel, copies an ephemeral invite to the clipboard, and closes the tunnel when the room ends.

The output in `dist/` includes separate Mac and portable ZIPs. On 64-bit Windows the script also uses the .NET Framework 4.x C# compiler to build the setup executable and write SHA256SUMS.txt. The Windows installer bundles three feature sets, enabling optional downloads only when selected. The files in the extension folder are the full Windows version. To build just the portable extension run `node installer/portable.cjs`.

## Checks

Install the test dependency with `npm install --no-save --package-lock=false playwright-core@1.65.1` and run `npx playwright-core install chromium`. Microsoft Edge must already be available for the two-browser checks.

```sh
node --test tests/extension.test.cjs tests/skip-timing.test.cjs
node tests/check.cjs extension dist/portable
node tests/standalone.cjs dist/portable extension
```

The first command uses a local page fixture. The room tests connect to PeerJS Cloud using synthetic media. The camera integration test intercepts the OmeTV page with a local fixture and checks the composed frames received by a second WebRTC peer. No real match is started. To extract the installer for inspection, run the executable with `--verify` followed by an absolute path to a new directory.

## Release checks

Run the room test with CG_TEST_TURN, CG_TEST_USER and CG_TEST_PASS environment variables set to a test TCP TURN address and credentials to force relayed WebRTC for both participants. Keep test credentials out of the repository.

The publisher runs python installer/sign.py on Windows after building. This uses a local, non-exportable P-256 key through Windows CNG. Commit the signed index and the generated edition-specific overrides with the matching version tag. Update clients verify the index and SHA-256 digests against their bundled trust key. Forks must supply their own signing identity, public verification key and update origin or remove the updater. Never distribute the private key.

## Optional NVIDIA runtime

The Windows setup includes a Linux x86-64 executable for Ubuntu 24.04 under WSL 2, targeting compute capability 8.9. Review [third-party terms](THIRD_PARTY.md) and the [LocAvatar license](native/wear/LocAvatar-BUSL-1.1.txt) first. The build helpers in native/engine modify the pinned upstream source at build time. To rebuild in Linux, install Git, Python, GCC with C++20, CMake 3.25+, Ninja, CUDA 12.8 and cuDNN 9 with headers. Set CUDA_HOME and CUDNN_ROOT to their installation directories. Run `bash native/engine/build.sh` from the project root. This creates fast/cg-live in the engine directory. After testing, replace native/wear/cg-live with that executable and run the packaging step again.

Only the distributable files matching SHA256SUMS.txt belong in a release. Do not publish the entire dist directory, local test captures, browser profiles, build logs or AI caches.
