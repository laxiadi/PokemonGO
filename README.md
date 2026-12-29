# Kanto GO — 151 Edition

A mobile web game by Liam, in the style of Pokémon GO.

Play: [https://laxiadi.github.io/PokemonGO/](https://laxiadi.github.io/PokemonGO/)

The public site is a static GitHub Pages build. Catching, the map, Pokédex, bag, and local save work in the browser. Live multiplayer raids and PvP need `server.ts`. Cloud save uses Firebase; Google sign-in needs `laxiadi.github.io` in the Firebase authorized domains.

## Local development

```bash
bun install
bun run dev
```

Copy `.env.example` to `.env` for optional keys. Do not commit `.env`.

## Firebase web config

`firebase-applet-config.json` holds the normal public Firebase web config. Restrict the API key by HTTP referrer to the published domain.
