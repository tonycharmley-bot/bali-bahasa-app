# Kawani audio: how to make it

Run this once, on your computer. It makes about 7,000 small audio files: 3,491 phrases and words, each in a female and a male voice. The files go in `public/audio`. You then deploy as usual, and no server is needed.

## 1. Put the files in your project

Unzip this into your project folder. You should then have:

```
your-project/
  scripts/make-audio.mjs
  scripts/audio-texts.json
  src/…
  public/…
```

## 2. Get a Google Cloud key (about 10 minutes)

1. Go to **console.cloud.google.com** and sign in with your Google account.
2. At the top, click the project picker, then **New project**. Name it "Kawani" and create it.
3. **Billing:** Google needs a billing account on the project, even when you stay inside the free allowance. If it asks, go to **Billing** and link a card.
4. **Turn on the API:** in the search bar at the top, type **Cloud Text-to-Speech API**, open it and click **Enable**.
5. **Make a key:** go to **APIs & Services → Credentials → Create credentials → API key**, then copy the key.
6. **Lock the key down (recommended):** click the key, go to **API restrictions → Restrict key**, tick **Cloud Text-to-Speech API**, and save.

Keep the key private. Don't paste it into the app, a chat or any file.

## 3. Try a few samples first

Open a terminal in your project folder.

**Mac:**
```
export GOOGLE_TTS_KEY=paste-your-key-here
node scripts/make-audio.mjs --sample
```

**Windows (PowerShell):**
```
$env:GOOGLE_TTS_KEY="paste-your-key-here"
node scripts/make-audio.mjs --sample
```

This saves five short phrases in each voice to a folder called `audio-samples`, so you can listen to them.

If Google offers its newer **Chirp 3 HD** voices for Indonesian, you'll also get files starting with `hd-`. Pick whichever voices you prefer.

## 4. Make everything

In the same terminal window, run:

```
node scripts/make-audio.mjs
```

Or, to use the HD voices:

```
node scripts/make-audio.mjs --hd
```

- It takes roughly 10 to 20 minutes and shows its progress as it goes.
- If it stops for any reason, just run it again. It skips any files it has already made.
- When it finishes it writes `public/audio/manifest.json`. The app reads that file to know which clips exist.

**Cost:** it sends about 112,000 characters in total (both voices). That is well inside Google's free monthly allowance for WaveNet and Chirp 3 HD voices, which is 1 million characters a month each at the time of writing.

## 5. Deploy

Deploy the way you normally do, so that `public/audio` goes up with the app. The folder is roughly 40–60 MB.

- The `audio-samples` folder isn't part of the app, so you can delete it.
- The `scripts` folder never reaches users' phones, because only `public/` and `src/` are built into the app.

## Later

- **When phrases change** (for example after your native speaker's corrections), I'll give you a new `audio-texts.json`. Run step 4 again and it only makes the new clips.
- **Your own recordings:** to replace a clip with a real person's voice, find its file name with the command below, then save your recording as an MP3 with that name in `public/audio/female/` or `public/audio/male/`.

  ```
  node scripts/make-audio.mjs --find "Selamat pagi"
  ```
