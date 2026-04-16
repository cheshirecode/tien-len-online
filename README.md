# Tien Len Online

A 4-player multiplayer Tiến Lên Miền Nam web app built with Next.js and TypeScript.

## Features

- Southern Tiến Lên rules
- 4 players, 52 cards, 13 cards each
- Room-based multiplayer flow
- Observer mode when the room is already full
- Server-authoritative move validation
- Bomb / chop support for 2s
- Host setting to show or hide opponent card counts
- Manually reorder your hand with drag-and-drop
- Local vector-playing-cards artwork for hand and table cards
- Collapsible side panel so the table stays center stage
- Room state stored in Vercel Blob
- Ready for GitHub + Vercel deployment

## Rules implemented

- First hand starts with the player holding 3♠, and the opening play must include 3♠
- Rank order: 3 4 5 6 7 8 9 10 J Q K A 2
- Suit order: ♠ < ♣ < ♦ < ♥
- Legal combinations:
  - single
  - pair
  - triple
  - four of a kind
  - straight
  - double straight / consecutive pairs
- 2 cannot appear in a straight
- Passing locks a player out until the pile resets
- Bombs can chop 2s using Southern-rule thresholds

## Local development

```bash
npm install
npm run dev
```

## Production setup

This app expects:

- `BLOB_READ_WRITE_TOKEN` from a Vercel Blob store

Then deploy with Vercel.

## Card artwork

The in-game card faces are served locally from the vector-playing-cards archive:
https://code.google.com/archive/p/vector-playing-cards/downloads

This build uses the SVG 1.3 set, extracted into `public/cards/vector-playing-cards/`, plus a local custom card back that matches the table theme.
