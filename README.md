# BrickFinder

[![CI](https://github.com/Piposaurio24/LEGO-App/actions/workflows/ci.yml/badge.svg)](https://github.com/Piposaurio24/LEGO-App/actions/workflows/ci.yml)

A phone app for rebuilding LEGO® sets from a mixed pile of bricks. Type a set number, get its full parts list, and tick off pieces as you find them.

The goal is to point the camera at the pile and have the app box the piece you can't find. **That part isn't built yet:** today the camera is only a viewfinder with a light.

![The three main screens: My sets, the checklist, and Find it](docs/figures/guide_screens.png)

*A drawing of the main screens, not screenshots. The dashed boxes show the planned piece spotting.*

## What works today

- **Parts lists** for any set on Rebrickable, with pictures, colours and quantities
- **Barcode scan:** point the camera at the box instead of typing the number. Older sets often need typing
- **Checklist** with progress, filters by colour or missing pieces, and sorting by type
- **Several sets at once** from one mixed pile, with each set keeping its own progress
- **Offline:** a set is downloaded once and then works without internet
- **English and Spanish**, and a colour-blind mode with a letter code on every colour

## Run it

You need [Node.js](https://nodejs.org) 26, the Expo Go app on your phone, and free [Rebrickable](https://rebrickable.com) and [Supabase](https://supabase.com) accounts. The Rebrickable key stays on the Supabase server, never in the app.

1. Get the code and its packages:

   ```bash
   git clone https://github.com/Piposaurio24/LEGO-App.git
   cd LEGO-App
   npm install
   ```

2. Create a project on Supabase. Copy `.env.example` to `.env` and fill in the project's URL and publishable key.

3. Copy `supabase/.env.example` to `supabase/.env`. Create a key in your Rebrickable account settings, under API, and paste it after `REBRICKABLE_KEY=`.

4. Set up the server. `link` asks which project to use:

   ```bash
   npx supabase login
   npx supabase link
   npx supabase db push --remote
   npx supabase secrets set --env-file supabase/.env
   npx supabase functions deploy set-manifest --use-api
   ```

5. Start it, then scan the QR code with your phone, on the same Wi-Fi as the computer:

   ```bash
   npx expo start
   ```

6. Try set `42678`.

Optional, for scanning box barcodes: put a free [Brickset](https://brickset.com/tools/webservices/requestkey) key after `BRICKSET_KEY=` in `supabase/.env`, then fill the barcode table. Repeat about once a week to pick up new sets:

```bash
node --env-file=supabase/.env scripts/sync-barcodes.mts
```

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

Set number → our Supabase function → Rebrickable (only the first time anyone asks for that set) → one line per part and colour → saved on the phone → checklist.

| Folder | Contents |
|---|---|
| `src/app/` | The screens (Expo Router) |
| `src/components/`, `src/hooks/` | Pieces of screens, and what feeds them data |
| `src/lib/` | The rules, the storage and the call to our server |
| `supabase/` | The server function that holds the Rebrickable key, and the tables for parts lists and barcodes |
| `src/i18n/` | Every text, in English and Spanish |
| `docs/` | The [project guide](docs/BrickFinder_project_guide.pdf) and research notes |
| `data/` | The 50 most common parts, the list of shapes the camera model will learn, and other parts it should ignore |
| `ml/render/` | Makes the [practice pictures](ml/render/README.md) for the camera model |
| `ml/colour/` | Measures the [colour check](ml/colour/README.md) that will tell the bricks' colours apart |
| `ml/shapes/` | Measures how well [look-alike shapes](ml/shapes/README.md) are told apart |
| `ml/spotting/` | Measures how well [one wanted part](ml/spotting/README.md) is found |

The [project guide](docs/BrickFinder_project_guide.pdf) explains all of this in detail, with the plan and the decisions so far.

## Known limits

- The camera doesn't recognise pieces yet. When it does, it will only know the 50 most common shapes.
- Progress is stored on one phone only, with no backup or sync.

## Credits

Parts data and pictures come from [Rebrickable](https://rebrickable.com), and barcodes from [Brickset](https://brickset.com). The practice pictures for the camera model use 3D models from the [LDraw Parts Library](https://library.ldraw.org), by its authors, under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Built with [Expo](https://expo.dev).

LEGO® is a trademark of the LEGO Group of companies, which does not sponsor, authorize or endorse this project.

## License

[MIT](LICENSE)
