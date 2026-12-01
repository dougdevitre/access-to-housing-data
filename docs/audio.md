# Audio guide: how to generate and ship audio

The site plays an optional audio guide in Doug Devitre's cloned voice, plus short sound effects and light music. Audio never plays until a visitor taps **Listen** or turns on **Sound**. Until audio files exist, nothing audio-related shows on the site.

The full creative plan (scripts, sound direction, specs, quality bar) is in the "Audio Guide Master Plan" doc.

## Status (December 1, 2026)

| Part | State |
| --- | --- |
| English narration (43 files) | Live. Made with the ElevenLabs connector, voice `2ydcbtd5sJZRYFMNgMVZ`, eleven_v4. |
| Sound effects (28 files, 204 KB) | Live. ElevenLabs SFX v3, one take each, peak-normalized to about -7.5 dBFS. |
| Background music (4 pieces) | Not made. The plan adds music last, only if listening tests show it helps (about 1,800 credits per piece). |
| Spanish narration | Waiting on a native-speaker review of the scripts and a choice of Spanish voice. |

Captions: Home, the guided flow and the calculator use exact word timings. The other 40 narrations use captions estimated from pauses (`cueTiming: "estimated"` in the manifest).

Open listening items: "HUD" is said as a word in the calculator guide (`vo_costs`) but spelled out ("H-U-D") in the income guide and publish step 3; pick one and regenerate the odd one out. Effects to check first: `fh-flag` (should not sound like an alarm), `calc-over` (should sound neutral) and `start-over` (the quietest).

## Import takes made in ElevenLabs (connector path)

Takes made in the ElevenLabs web app or connector can be imported without an API key:

1. Make a branch named `audio/<anything>` with an `audio/imports.json` listing each take: `{ "id": "sfx_copy", "type": "sfx", "url": "<signed link>", "model": "..." }` (narration items also carry `lang` and optional word timings).
2. Push it. The **Import audio** workflow downloads the files, runs the same finishing chain, writes the manifest, deletes `imports.json` and pushes the result to the branch. Vercel builds a preview.
3. Listen on the preview, then squash-merge to `main`.

The workflow runs only when `audio/imports.json` changes in the push. To retry after a fix, change that file (any field) and push again. Signed links from ElevenLabs expire; import soon after making the takes.

## One-time setup (2 minutes)

1. In ElevenLabs, create an API key (Profile → API keys). Give it access to Text to Speech, Sound Effects and Music only.
2. In GitHub, open the repository's **Settings → Secrets and variables → Actions → New repository secret**. Name it `ELEVENLABS_API_KEY` and paste the key.

The English voice ID (`2ydcbtd5sJZRYFMNgMVZ`) is already set in `audio/scripts.json`. To use a different voice without editing files, add a repository *variable* named `ELEVENLABS_VOICE_ID_EN` (or `ELEVENLABS_VOICE_ID_ES` for Spanish).

## Generate audio (no computer needed)

1. Open **Actions → Generate audio → Run workflow**.
2. The defaults make the 3 pilot narrations (Home, guided flow, calculator) in English. To make everything, clear "Only these ids" and set "What to make" to `vo,sfx,mus`.
3. When it finishes, it opens a pull request. Vercel builds a preview of it.
4. On the preview: open **Sound** in the header, choose a mode, and tap **Listen** on each page. Use the listening checklist below.
5. Merge the pull request to publish the audio.

Cost: about 1 credit per character of narration (the whole English set is about 6,300 characters). Sound effects cost about 17 credits each. Transcribing a take to check it cost about 114 credits for a 20-second file. See the master plan for the full budget.

## Listening checklist

- Sounds like Doug, and like the other files.
- Every word stressed correctly, especially HUD, LIHTC, AMI and Fair Housing.
- No clicks, warble or odd pauses; no rushed endings.
- Calm, kind tone on the calculator and income pages.
- The caption strip matches the words, and the right help step lights up.
- Check on headphones and on a phone speaker.

If a take isn't right, run the workflow again for that id with **Takes** set to 3. The takes are kept on the runner only for that run, so for picking between takes it's easier to run locally (below).

## Spanish

Spanish scripts are in `audio/scripts.json` with `"approved": false`. A native speaker reviews and edits the `text`, then sets `"approved": true`. Then decide the Spanish voice (Doug's clone or a native Spanish voice), set `voiceDefaults.es` or the `ELEVENLABS_VOICE_ID_ES` variable, and run the workflow with language `es`.

## Keeping audio in sync

`npm run audio:check` runs in CI. It fails if:

- a page's help text changed since its narration script was written (update the script, then run `npm run audio:check -- --stamp`, then regenerate);
- a script or the voice settings changed but the audio wasn't regenerated;
- an audio file is missing, over its size budget, or not approved;
- a script contains an email address, phone number or a URL with a query string.

## Running locally (optional)

Requires Node 22 and ffmpeg. Put `ELEVENLABS_API_KEY=...` in a `.env` file (it is gitignored), then:

```
npm run audio -- --dry-run                       # what would be made, and the characters it would cost
npm run audio -- --only vo_costs --takes 3       # three takes into audio/takes/vo_costs_en/
# listen, then pick one in audio/picks.json: { "vo_costs:en": 2 }
npm run audio -- --only vo_costs                 # publish the picked take
```

## Files

| Path | What it is |
| --- | --- |
| `audio/scripts.json` | Every narration: on-screen transcript, optional performance text with delivery tags, approval |
| `audio/prompts.json` | Sound-effect and music prompts |
| `audio/plans/` | Saved music composition plans (edit to re-score) |
| `apps/web/public/audio/` | Finished MP3s and `manifest.json` (served by the site) |
| `scripts/audio-build.mjs` | Generates, finishes (ffmpeg chain), measures loudness, writes the manifest and captions |
| `scripts/audio-check.mjs` | The sync and budget check used in CI |
| `apps/web/src/audio/` | Player, Sound menu, Listen button, captions and the rules for when sounds play |
