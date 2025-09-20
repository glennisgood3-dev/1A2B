const express = require('express');
const http = require('http');
const socketIo = require('socket.io');
const path = require('path');
const { v4: uuidv4 } = require('uuid');

const app = express();
const server = http.createServer(app);
const io = socketIo(server, {
    cors: {
        origin: "*",
        methods: ["GET", "POST"]
    }
});

app.use(express.static(path.join(__dirname, 'public')));
app.use(express.json());

const PORT = process.env.PORT || 3004;

const COLORS = ['red', 'orange', 'yellow', 'green', 'blue', 'purple'];
const CODE_LENGTH = 6;

class Game1A2B {
    constructor(roomId) {
        this.roomId = roomId;
        this.players = new Map();
        this.gameState = 'waiting';
        this.currentTurn = null;
        this.gameMode = 'casual';
        this.secrets = new Map();
        this.guessHistory = [];
        this.turnTimer = null;
        this.createdAt = Date.now();
    }

    addPlayer(socketId, playerData) {
        if (this.players.size >= 2) {
            return false;
        }

        this.players.set(socketId, {
            ...playerData,
            socketId,
            isReady: false,
            rulesConfirmed: false,
            wagerConfirmed: false,
            secret: this.generateSecret()
        });

        if (this.players.size === 1) {
            this.currentTurn = socketId;
        }

        return true;
    }

    removePlayer(socketId) {
        this.players.delete(socketId);
        if (this.players.size === 0) {
            this.cleanup();
        }
    }

    generateSecret() {
        const secret = [];
        for (let i = 0; i < CODE_LENGTH; i++) {
            secret.push(COLORS[Math.floor(Math.random() * COLORS.length)]);
        }
        return secret;
    }

    calculateResult(guess, secret) {
        let a = 0;
        let b = 0;
        
        const guessCount = {};
        const secretCount = {};
        
        for (let i = 0; i < CODE_LENGTH; i++) {
            if (guess[i] === secret[i]) {
                a++;
            } else {
                guessCount[guess[i]] = (guessCount[guess[i]] || 0) + 1;
                secretCount[secret[i]] = (secretCount[secret[i]] || 0) + 1;
            }
        }
        
        for (const color in guessCount) {
            if (secretCount[color]) {
                b += Math.min(guessCount[color], secretCount[color]);
            }
        }
        
        return { a, b };
    }

    makeGuess(socketId, guess) {
        if (this.gameState !== 'playing' || this.currentTurn !== socketId) {
            return { success: false, message: 'Not your turn' };
        }

        if (!Array.isArray(guess) || guess.length !== CODE_LENGTH) {
            return { success: false, message: 'Invalid guess format' };
        }

        if (!guess.every(color => COLORS.includes(color))) {
            return { success: false, message: 'Invalid colors in guess' };
        }

        const opponent = this.getOpponent(socketId);
        if (!opponent) {
            return { success: false, message: 'No opponent found' };
        }

        const opponentSecret = this.players.get(opponent.socketId).secret;
        const result = this.calculateResult(guess, opponentSecret);

        const guessData = {
            player: this.players.get(socketId).name,
            playerId: socketId,
            guess: guess,
            result: result,
            timestamp: Date.now()
        };

        this.guessHistory.push(guessData);

        if (result.a === CODE_LENGTH) {
            this.endGame(socketId);
            return { success: true, gameEnded: true, winner: socketId };
        }

        this.switchTurn();
        
        if (this.gameMode === 'competitive') {
            this.startTurnTimer();
        }

        return { success: true, result, guessData };
    }

    getOpponent(socketId) {
        for (const [id, player] of this.players) {
            if (id !== socketId) {
                return player;
            }
        }
        return null;
    }

    switchTurn() {
        const playerIds = Array.from(this.players.keys());
        const currentIndex = playerIds.indexOf(this.currentTurn);
        this.currentTurn = playerIds[(currentIndex + 1) % playerIds.length];
    }

    startTurnTimer() {
        if (this.turnTimer) {
            clearTimeout(this.turnTimer);
        }

        this.turnTimer = setTimeout(() => {
            const opponent = this.getOpponent(this.currentTurn);
            if (opponent) {
                this.endGame(opponent.socketId);
            }
        }, 90000);
    }

    startGame(mode = 'casual') {
        if (this.players.size !== 2) {
            return false;
        }

        this.gameState = 'playing';
        this.gameMode = mode;
        this.guessHistory = [];

        if (mode === 'competitive') {
            this.startTurnTimer();
        }

        return true;
    }

    endGame(winnerId) {
        this.gameState = 'finished';
        
        if (this.turnTimer) {
            clearTimeout(this.turnTimer);
            this.turnTimer = null;
        }

        const winner = this.players.get(winnerId);
        const loser = this.getOpponent(winnerId);

        return {
            winner: winner,
            loser: loser,
            secrets: Array.from(this.players.entries()).map(([id, player]) => ({
                playerId: id,
                playerName: player.name,
                secret: player.secret
            }))
        };
    }

    cleanup() {
        if (this.turnTimer) {
            clearTimeout(this.turnTimer);
        }
    }

    getGameState() {
        return {
            roomId: this.roomId,
            gameState: this.gameState,
            currentTurn: this.currentTurn,
            gameMode: this.gameMode,
            players: Array.from(this.players.values()).map(p => ({
                name: p.name,
                socketId: p.socketId,
                isReady: p.isReady,
                rulesConfirmed: p.rulesConfirmed,
                wagerConfirmed: p.wagerConfirmed
            })),
            guessHistory: this.guessHistory
        };
    }
}

const games = new Map();
const waitingPlayers = [];

app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.get('/health', (req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

io.on('connection', (socket) => {
    console.log(`Player connected: ${socket.id}`);

    socket.on('joinGame', (playerData) => {
        console.log(`Player ${playerData.name} wants to join game`);
        
        if (waitingPlayers.length > 0) {
            const waitingPlayer = waitingPlayers.shift();
            const roomId = uuidv4();
            const game = new Game1A2B(roomId);
            
            game.addPlayer(waitingPlayer.socketId, waitingPlayer.playerData);
            game.addPlayer(socket.id, playerData);
            
            games.set(roomId, game);
            
            waitingPlayer.socket.join(roomId);
            socket.join(roomId);
            
            io.to(roomId).emit('gameFound', {
                roomId,
                gameState: game.getGameState()
            });
            
        } else {
            waitingPlayers.push({
                socket,
                socketId: socket.id,
                playerData
            });
            
            socket.emit('waitingForOpponent');
        }
    });

    socket.on('joinPrivateRoom', (data) => {
        const { roomCode, playerData } = data;
        
        let game = Array.from(games.values()).find(g => g.roomCode === roomCode);
        
        if (!game) {
            const roomId = uuidv4();
            game = new Game1A2B(roomId);
            game.roomCode = roomCode;
            games.set(roomId, game);
        }
        
        if (game.addPlayer(socket.id, playerData)) {
            socket.join(game.roomId);
            
            io.to(game.roomId).emit('playerJoined', {
                gameState: game.getGameState()
            });
            
            if (game.players.size === 2) {
                io.to(game.roomId).emit('gameFound', {
                    roomId: game.roomId,
                    gameState: game.getGameState()
                });
            }
        } else {
            socket.emit('roomFull');
        }
    });

    socket.on('playerReady', () => {
        const game = findGameBySocket(socket.id);
        if (game && game.players.has(socket.id)) {
            game.players.get(socket.id).isReady = true;
            
            io.to(game.roomId).emit('roomStatusUpdate', {
                gameState: game.getGameState()
            });
            
            const allReady = Array.from(game.players.values()).every(p => p.isReady);
            if (allReady && game.players.size === 2) {
                io.to(game.roomId).emit('proceedToRules');
            }
        }
    });

    socket.on('confirmRules', () => {
        const game = findGameBySocket(socket.id);
        if (game && game.players.has(socket.id)) {
            game.players.get(socket.id).rulesConfirmed = true;
            
            io.to(game.roomId).emit('roomStatusUpdate', {
                gameState: game.getGameState()
            });
            
            const allConfirmed = Array.from(game.players.values()).every(p => p.rulesConfirmed);
            if (allConfirmed && game.players.size === 2) {
                io.to(game.roomId).emit('proceedToWager');
            }
        }
    });

    socket.on('confirmWager', (data) => {
        const { wagerAmount, gameMode } = data;
        const game = findGameBySocket(socket.id);
        
        if (game && game.players.has(socket.id)) {
            const player = game.players.get(socket.id);
            player.wagerConfirmed = true;
            player.wagerAmount = wagerAmount;
            
            io.to(game.roomId).emit('roomStatusUpdate', {
                gameState: game.getGameState()
            });
            
            const allConfirmed = Array.from(game.players.values()).every(p => p.wagerConfirmed);
            if (allConfirmed && game.players.size === 2) {
                game.startGame(gameMode);
                
                io.to(game.roomId).emit('gameStart', {
                    gameState: game.getGameState(),
                    message: 'Game starting! Player A goes first.'
                });
            }
        }
    });

    socket.on('makeGuess', (guess) => {
        const game = findGameBySocket(socket.id);
        if (!game) {
            socket.emit('error', { message: 'Game not found' });
            return;
        }

        const result = game.makeGuess(socket.id, guess);
        
        if (result.success) {
            io.to(game.roomId).emit('guessResult', {
                gameState: game.getGameState(),
                guessData: result.guessData
            });
            
            if (result.gameEnded) {
                const gameResult = game.endGame(result.winner);
                io.to(game.roomId).emit('gameEnd', {
                    gameResult,
                    gameState: game.getGameState()
                });
            }
        } else {
            socket.emit('error', { message: result.message });
        }
    });

    socket.on('disconnect', () => {
        console.log(`Player disconnected: ${socket.id}`);
        
        const waitingIndex = waitingPlayers.findIndex(p => p.socketId === socket.id);
        if (waitingIndex !== -1) {
            waitingPlayers.splice(waitingIndex, 1);
        }
        
        const game = findGameBySocket(socket.id);
        if (game) {
            game.removePlayer(socket.id);
            
            if (game.players.size > 0) {
                io.to(game.roomId).emit('playerDisconnected', {
                    message: 'Opponent disconnected. You win by default!'
                });
            }
            
            if (game.players.size === 0) {
                games.delete(game.roomId);
            }
        }
    });
});

function findGameBySocket(socketId) {
    for (const game of games.values()) {
        if (game.players.has(socketId)) {
            return game;
        }
    }
    return null;
}

server.listen(PORT, () => {
    console.log(`1A2B Game Server running on port ${PORT}`);
});
