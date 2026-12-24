# BrickFinder

[![CI](https://github.com/Piposaurio24/LEGO-App/actions/workflows/ci.yml/badge.svg)](https://github.com/Piposaurio24/LEGO-App/actions/workflows/ci.yml)

A phone app for rebuilding LEGO® sets from a mixed pile of bricks. Type a set number, get its full parts list, and tick off pieces as you find them.

The goal is to point the camera at the pile and have the app box the piece you can't find. **That part isn't built yet:** today the camera is only a viewfinder with a light.

![The three main screens: My sets, the checklist, and Find it](docs/figures/guide_screens.png)

*A drawing of the main screens, not screenshots. The dashed boxes show the planned piece spotting.*

## What works today

- **Parts lists** for any set on Rebrickable, with pictures, colours and quantities
- **Checklist** with progress, filters by colour or missing pieces, and sorting by type
- **Several sets at once** from one mixed pile, with each set keeping its own progress
- **Offline:** a set is downloaded once and then works without internet
- **English and Spanish**, and a colour-blind mode with a letter code on every colour

## Run it

You need [Node.js](https://nodejs.org) 26, the Expo Go app on your phone, and a free [Rebrickable](https://rebrickable.com) account.

1. Get the code and its packages:

   ```bash
   git clone https://github.com/Piposaurio24/LEGO-App.git
   cd LEGO-App
   npm install
   ```

2. Copy `.env.example` to `.env`. Create a key in your Rebrickable account settings, under API, and paste it after `EXPO_PUBLIC_REBRICKABLE_API_KEY=`. The two Supabase values can stay empty: nothing uses them yet.

3. Start it, then scan the QR code with your phone, on the same Wi-Fi as the computer:

   ```bash
   npx expo start
   ```

4. Try set `42678`.

If Expo Go asks you to sign in, run `npx expo login` and use the same account in both. In Windows PowerShell, type `npx.cmd` and `npm.cmd` if `npx` and `npm` are blocked.

The app has been tested on an iPhone. Android is supported by the code but less tested, and the browser version doesn't build.

## Check your changes

```bash
npm run lint
npx tsc --noEmit
npm test
```

GitHub runs the same three on every pull request and every push to `main`.

## How it works

Set number → Rebrickable → one line per part and colour → saved on the phone → checklist.

| Folder | Contents |
|---|---|
| `src/app/` | The screens (Expo Router) |
| `src/components/`, `src/hooks/` | Pieces of screens, and what feeds them data |
| `src/lib/` | The rules, storage and Rebrickable client |
| `src/i18n/` | Every text, in English and Spanish |
| `docs/` | The [project guide](docs/BrickFinder_project_guide.pdf) and research notes |
| `data/` | The 50 most common parts, for the future camera model |

The [project guide](docs/BrickFinder_project_guide.pdf) explains all of this in detail, with the plan and the decisions so far.

## Known limits

- The camera doesn't recognise pieces yet.
- The Rebrickable key is built into the app, so don't share a build publicly. Moving it to a server is planned.
- Progress is stored on one phone only, with no backup or sync.

## Credits

Parts data and pictures come from [Rebrickable](https://rebrickable.com). Built with [Expo](https://expo.dev).

LEGO® is a trademark of the LEGO Group of companies, which does not sponsor, authorize or endorse this project.

## License

[MIT](LICENSE)
