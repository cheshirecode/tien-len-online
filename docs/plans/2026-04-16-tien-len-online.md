# Tiến Lên Online Implementation Plan

> For Hermes: use the researched Southern Tiến Lên rules, build a room-based 4-player online game, then create a GitHub repo and deploy to Vercel.

Goal: Build a playable Southern-rule Tiến Lên web app for 4 players using a 52-card deck, 13 cards each, and room-based multiplayer.

Architecture: Use Next.js App Router for the UI plus Route Handlers for the backend. Persist room state as JSON in Vercel Blob so Vercel-hosted serverless routes can validate moves, update state, and let clients poll for changes. Keep the rules engine server-authoritative.

Tech Stack: Next.js 16, TypeScript, Tailwind CSS, Route Handlers, Vercel Blob, Vercel, GitHub.

Research summary:
- Sources checked: Wikipedia Tiến Lên page, Pagat Tiến Lên rules, CardGames.io Southern Thirteen rules, Pig Hunters Tiến Lên Miền Nam guide.
- Rules to implement: 4 players, 52 cards, 13 cards each, 3♠ starts first hand, rank 3..A..2, suit order ♠ < ♣ < ♦ < ♥, legal plays are single/pair/triple/four-of-a-kind/straight/double sequence, 2 cannot be part of a straight, bombs can chop 2s, passing locks you out until the pile resets, first player out wins the hand.
- Southern focus: mixed-suit straights are allowed and the game is the less-strict Southern style.

Implementation tasks:
1. Add the Vercel Blob room-state helpers and persistence layer.
2. Build the card/rules engine for Southern Tiến Lên validation and turn progression.
3. Add room creation, join, start, poll, play, and pass Route Handlers.
4. Build the room-based multiplayer UI with lobby, hand, table, players, status, and rules panel.
5. Verify with lint/build, create the GitHub repo, push main, and deploy to Vercel with the needed environment variables.
