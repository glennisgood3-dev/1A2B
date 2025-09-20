# 1A2B (Mastermind) – Real-time Multiplayer

A mobile-first, real-time multiplayer 1A2B (Mastermind) game powered by Node.js, Express, and Socket.IO.

## Features

- **Turn-based 1A2B gameplay** with 6 marbles and 6 colors (Red, Orange, Yellow, Green, Blue, Purple)
- **Backend A/B calculation** with server-authoritative game state
- **Auto-matchmaking** system for instant opponent pairing
- **Private room mode** with custom room codes
- **Competitive mode** with 90-second per-turn timeout
- **Disconnect handling** and real-time game state synchronization
- **Mobile-first UI** with desktop enhancements
- **Chinese interface** (Traditional Chinese)

## Tech Stack

- **Backend**: Node.js + Express + Socket.IO
- **Frontend**: Static HTML/CSS/JavaScript (mobile-first responsive design)
- **Real-time Communication**: Socket.IO rooms and events
- **Game Logic**: Server-side turn management and A/B calculation

## Quick Start

```bash
# Install dependencies
npm ci

# Development mode (auto-reload with nodemon)
npm run dev

# Production mode
npm start
```

Visit http://localhost:3004 to play the game.

## Environment Variables

- `PORT` (optional, defaults to 3004) - Server port, required by platforms like Heroku/Render

## Game Rules

1A2B is a code-breaking game where players try to guess their opponent's secret 6-marble code.

- **Secret Code**: 6 marbles with colors that can repeat
- **Colors**: Red, Orange, Yellow, Green, Blue, Purple
- **A**: Correct color in correct position
- **B**: Correct color in wrong position
- **Win Condition**: 6A 0B (all marbles correct)

## Multiplayer Modes

### Auto-Matchmaking
1. Enter your name
2. Click "自動配對" (Auto Match)
3. Wait for opponent
4. Game starts automatically when matched

### Private Room
1. Enter your name
2. Create room: Click "創建私人房間" (Create Private Room)
3. Share room code with friend
4. Friend joins using room code
5. Game starts when both players ready

## Game Flow

1. **Ready Phase**: Both players confirm readiness
2. **Rules Phase**: Players confirm game rules
3. **Wager Phase**: Players confirm game mode (Casual/Competitive)
4. **Playing Phase**: Turn-based guessing with real-time updates
5. **Results Phase**: Winner announcement and secret reveal

## Socket.IO API

### Client → Server Events

- `joinGame` `{ name, mode? }` - Join matchmaking queue
- `joinPrivateRoom` `{ roomCode, playerData }` - Create/join private room
- `playerReady` - Mark player as ready
- `confirmRules` - Confirm game rules
- `confirmWager` `{ wagerAmount, gameMode }` - Confirm wager and mode
- `makeGuess` `[color1, color2, color3, color4, color5, color6]` - Submit guess

### Server → Client Events

- `waitingForOpponent` - Waiting in matchmaking queue
- `gameFound` `{ roomId, gameState }` - Match found, game room created
- `playerJoined` `{ gameState }` - Player joined room
- `roomStatusUpdate` `{ gameState }` - Room status changed
- `proceedToRules` - All players ready, show rules
- `proceedToWager` - Rules confirmed, show wager options
- `gameStart` `{ gameState, message }` - Game started
- `guessResult` `{ gameState, guessData }` - Guess result with A/B calculation
- `gameEnd` `{ gameResult, gameState }` - Game finished
- `playerDisconnected` `{ message }` - Opponent disconnected
- `error` `{ message }` - Error message

## File Structure

```
├── server.js              # Main server and game logic
├── package.json           # Dependencies and scripts
├── public/
│   └── index.html         # Frontend application
├── README.md              # This file
└── .gitignore            # Git ignore rules
```

## Core Implementation

- **Game Logic**: Complete 1A2B implementation in `server.js`
- **A/B Calculation**: Server-side algorithm for accurate scoring
- **Turn Management**: Server controls whose turn it is
- **Real-time Sync**: Socket.IO broadcasts game state to all players
- **Mobile-First**: Responsive CSS with mobile optimization

## Deployment

For WebSocket support, use platforms like:
- **Render** (recommended)
- **Heroku**
- **Railway**
- **Fly.io**

### Deployment Steps

1. Ensure platform sets `PORT` environment variable
2. Use start command: `node server.js`
3. Enable WebSocket support if required by platform

### Example Render Configuration

```yaml
# render.yaml
services:
  - type: web
    name: 1a2b-game
    env: node
    buildCommand: npm ci
    startCommand: node server.js
    envVars:
      - key: NODE_ENV
        value: production
```

## Development

### Local Testing

1. Start server: `npm run dev`
2. Open multiple browser tabs to http://localhost:3004
3. Test multiplayer functionality with different player names

### Game Testing Checklist

- [ ] Auto-matchmaking pairs two players
- [ ] Private rooms work with room codes
- [ ] Turn-based gameplay functions correctly
- [ ] A/B calculation is accurate
- [ ] Game ends on 6A 0B result
- [ ] Disconnect handling works
- [ ] Mobile interface is responsive

## Contributing

1. Fork the repository
2. Create feature branch: `git checkout -b feature/your-feature`
3. Commit changes: `git commit -am 'Add your feature'`
4. Push branch: `git push origin feature/your-feature`
5. Submit pull request

## License

MIT License - see LICENSE file for details.

## Credits

- **Developer**: Devin AI
- **GitHub**: @glennisgood3-dev
- **Devin Session**: https://app.devin.ai/sessions/5040535b7c534748b498edb65888736e
