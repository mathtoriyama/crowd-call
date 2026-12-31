# Crowd Call!

**Ready for mathtoriyama.github.io.** The room service is configured. Leave `config.js` as supplied in this ZIP. No PeerJS setup, API keys, or build steps are required.

## Publish on GitHub Pages

1. Sign in to **mathtoriyama** and create a public repository named **crowd-call**. You can use a different repository name on the same account.
2. Extract the ZIP on your computer. Upload the extracted **files and folders** at the repository root, including the **fonts** folder. Make sure **index.html** and **host.html** sit directly at the root. Commit to **main**.
3. In the repository, open **Settings → Pages**. Under **Build and deployment**, choose **Deploy from a branch**. Select **main**, **/(root)** and **Save**.
4. Once the deployment finishes, open the Pages URL GitHub provides. For the suggested repository the player lobby will be at [mathtoriyama.github.io/crowd-call/](https://mathtoriyama.github.io/crowd-call/) and the host board at [host.html](https://mathtoriyama.github.io/crowd-call/host.html).

Players need only a browser and a connection. They can play without a GitHub or ChatGPT account.

## Host a game

- Open **Host a game** on a laptop. Choose **Invite players** and share the QR code, invite link, or lobby address and seven-character room code. Keep this host tab open during the game.
- For a shared display, choose **Player screen** and move the new window to the TV. Read the question aloud. Only the host board displays it.
- Select **Start timer** for a 30-second countdown. Select the duration to set 1–600 seconds. **T** starts, pauses, resumes or restarts. The X beside the timer clears it. At zero you decide how to handle guesses, strikes and points.
- Use **Answer key** for a private preview. Reveal answers as they are guessed, add strikes, and award the round to the winning team. **Game settings → New game** shuffles the bank.
- Close the room in the player list when you finish. To test, join from a phone, buzz in, start a timer and check the host sees the same turn.

## Hosting and privacy

- GitHub Pages serves the static host and player screens. Both call the existing public [Crowd Call room service](https://crowd-call-play.pluckypanda18.chatgpt.site) for live play. Keep that service published. The player site above also accepts your room codes directly.
- The service allows the HTTPS origin **https://mathtoriyama.github.io**. Use that origin for this copy. A custom domain or another GitHub account requires an update to the service’s allowed origins. Opening a downloaded HTML file directly cannot start a live phone room.
- The host tab creates a random room credential and keeps it in session storage. A room code allows someone to join as a player. It gives no host controls over that room. Anyone visiting the public host page can start their own independent game.
- The built-in question list is visible in the repository source. Keep private questions out of the repository. Questions added from **Question bank** and saved game progress are local to that browser. Existing saves on other sites do not transfer automatically.
- Only public board data, the timer, player nicknames, team choices, buzzes and submitted guesses go to the room service. Other players cannot see your submitted guess. The room allows up to 40 active players. Rooms become unavailable after about three minutes without a host connection. Use **Close room** to remove a room immediately.

## Files and credits

- The main player files are **index.html**, **player.css** and **player.js**. The editable React source is **player-source.tsx**. The compiled bundle is included. The host uses **host.html** and the plain JavaScript and CSS files alongside it. **config.js** holds the live service address. Never add credentials to these files.
- The question bank uses original wording and survey data from [Kelly Rissman’s BuzzFeed collection](https://www.buzzfeed.com/kellyrissman/family-feud-questions).
- License notices for the fonts, QR library, React and icons are included.
- See [GitHub’s Pages publishing guide](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site).
