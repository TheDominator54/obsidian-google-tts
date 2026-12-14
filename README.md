# Google TTS

Listen to a note or selection with Google’s Charon voice. On desktop you can also save an MP3 and embed it above the passage. Requires Obsidian 1.11.4 or newer.

## iPhone and Android

1. Enable Google TTS in Community plugins. If installing manually, use the GitHub release below or sync the installed plugin from your desktop.
2. Get a [Gemini API key](https://aistudio.google.com/apikey). Open Settings → Google TTS and create or choose a secret for that key. Only the secret name goes in plugin settings. Your desktop Google Cloud login stays on the computer.
3. Open a note and optionally select text. Tap the floating **Play** button to start. The **Read selection or note** command opens the player without starting playback.

### Listening on your phone

- Tap the center button to pause or resume. Skip back 10 seconds or forward 15 seconds, or drag the timeline. An ≈ marks estimated duration until all passages have been synthesized.
- Tap the speed to cycle from 0.75× to 2×. The far-right button restarts the note.
- Swipe down on the title to minimize the player. Tap the chevron to expand. The player also shrinks when it detects the keyboard.
- Toggle follow mode with the text cursor icon. It highlights the visible line or paragraph containing the start of a passage when it can match the text. Editing, repeated phrases and complex Markdown can affect matching. The player reads a snapshot taken when you start.
- Close with **×**. Your place in a full note is saved on this device. Changing the spoken text or moving the note resets the bookmark. Selections have no saved position.

The player sends passages to Gemini 3.1 Flash TTS Preview when you start or seek. It buffers one passage ahead and keeps nearby audio in memory. Google may charge for these requests, including replays of discarded audio. Closing prevents further requests but cannot retract text already sent. Bookmarks store a note identifier hash, text fingerprint, passage number and offset locally. MP3 export and offline Mac voices are desktop features.

Keep Obsidian open for reliable playback. Media Session controls are enabled where available. Lock-screen playback, headset controls and background operation depend on the device and webview. Automated tests cover simulated Google responses and playback controls. Physical iPhone and Android testing is pending.

## Local Mac option

Choose Settings → Google TTS → Speech engine → macOS · Offline to use Samantha for English or Luciana for Brazilian Portuguese. This mode uses installed voices without sending text to Google. It requires neither Python nor a Google login. FFmpeg is still required for MP3 export. Use Test voice to hear the selected language. Both engines process up to four chunks at a time.

## Google Cloud requirements

Desktop only. This release has automated tests on macOS; it has not been tested on Windows or Linux. Python 3.10 or newer is required. FFmpeg is required for MP3 export. The Python speech client is bundled inside main.js, so no Codex installation is needed.

## Install from GitHub

[Download Google TTS 1.6.0](https://github.com/TheDominator54/obsidian-google-tts/releases/download/1.6.0/dom-google-tts-1.6.0.zip). Unzip it and move the `dom-google-tts` folder into your vault's `.obsidian/plugins/` folder. Reload Obsidian and enable Google TTS in Community plugins. On mobile, follow the phone setup above.

## Desktop Google Cloud setup

1. Install Python 3.10 or newer and FFmpeg. On an Apple Silicon Mac with Homebrew, use `brew install python ffmpeg`.
2. Set up your own Google Cloud project, enable Cloud Text-to-Speech, and configure billing if required. Google charges depend on the selected model and your account.
3. Install the Google Cloud CLI and run `gcloud auth application-default login`. Configure your project's quota billing with `gcloud auth application-default set-quota-project YOUR_PROJECT_ID`. Authentication files stay outside your vault. The plugin also supports an existing Google TTS helper credential file or GOOGLE_APPLICATION_CREDENTIALS inherited by Obsidian.
4. Install and enable this plugin. In its settings, set absolute Python and FFmpeg executable paths if automatic defaults do not work. Select your language and model.
5. Use the Test voice button, or the commands to read a note, read a selection, or generate article audio.

For manual installation, copy main.js, manifest.json, and styles.css into `.obsidian/plugins/dom-google-tts/` in your vault, then reload Obsidian and enable Google TTS.

## Privacy

Only text you explicitly ask to read or export is sent to Google for synthesis, with your Google authentication and billing project. Audio requests may run concurrently. Google processes that text under its own terms and privacy policies. There is no developer-operated server or analytics.

Desktop playback uses temporary local files that the plugin removes when the operation finishes. Exported MP3s remain in the vault until you delete them. A crash may leave temporary files. Local Google credentials are read to authorize requests; they are not bundled with the plugin or stored in the vault by this plugin. Do not publish your credentials or plugin settings containing private paths.

Saving audio inserts an embedded player in your note. Publish the audio file alongside the note if you want it available online. Only use text you have permission to send to Google and publish.

## Development

Run `node --test *.cjs`. The export tests use FFmpeg. The portability test uses the plugin’s Python detection. Automated tests do not establish live Obsidian UI or Google synthesis acceptance.

The complete readable Python client is embedded as a string near the top of main.js. It runs locally as a Python subprocess; no remote code is downloaded or executed.
