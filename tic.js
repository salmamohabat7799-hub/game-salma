// Your Firebase configuration — replace with your own config from Firebase Console
// For Firebase JS SDK v7.20.0 and later, measurementId is optional
const firebaseConfig = {
  apiKey: "AIzaSyCob4OCYyiWDqDF_z-VSVNc7Mf0157dDvM",
  authDomain: "tic-tac-toe-game-a7a01.firebaseapp.com",
  databaseURL: "https://tic-tac-toe-game-a7a01-default-rtdb.firebaseio.com",
  projectId: "tic-tac-toe-game-a7a01",
  storageBucket: "tic-tac-toe-game-a7a01.firebasestorage.app",
  messagingSenderId: "110826800500",
  appId: "1:110826800500:web:e72aa09cab295ea504d821",
  measurementId: "G-TF4B0TRLRX"
};

// Initialize Firebase
firebase.initializeApp(firebaseConfig);

// Globals
const urlParams = new URLSearchParams(window.location.search);
const roomId = urlParams.get("room") || "defaultRoom";
const gameRef = firebase.database().ref("game/" + roomId);

const board = document.getElementById("board");
const status = document.getElementById("status");
const playerInfo = document.getElementById("playerInfo");
const roomDisplay = document.getElementById("roomDisplay");

let playerSymbol = null;
let isMyTurn = false;
let winningCells = [];
let playerName = localStorage.getItem("playerName") || "Player";

// Create board UI
for (let i = 0; i < 9; i++) {
  const cell = document.createElement("div");
  cell.className = "cell";
  cell.dataset.index = i;
  cell.addEventListener("click", () => makeMove(i));
  board.appendChild(cell);
}

// Assign player & Setup game if room is specified
if (roomId !== "defaultRoom") {
  setupGame();
}

function setupGame() {
  // Show game screen, hide join
  document.getElementById("joinScreen").style.display = "none";
  document.getElementById("gameScreen").style.display = "block";
  roomDisplay.textContent = "Room: " + roomId;

  // Assign player
  gameRef.child("players").once("value").then(snapshot => {
    const players = snapshot.val() || {};

    if (!players.X) {
      playerSymbol = "X";
    } else if (!players.O) {
      playerSymbol = "O";
    } else {
      playerSymbol = "Spectator";
      status.textContent = "You're spectating this game.";
      document.querySelectorAll(".cell").forEach(cell => {
        cell.style.pointerEvents = "none";
      });
      document.querySelector("button[onclick='resetGame()']").style.display = "none";
      return;
    }

    gameRef.child(`players/${playerSymbol}`).set({ name: playerName });
    gameRef.child(`players/${playerSymbol}`).onDisconnect().remove();
    playerInfo.textContent = `You are ${playerName} (${playerSymbol})`;

    if (playerSymbol !== "X") {
      document.querySelector("button[onclick='resetGame()']").style.display = "none";
    }
  });

  // Sync game state
  gameRef.on("value", snapshot => {
    const data = snapshot.val();

    if (!data) {
      alert("Invalid room code or game not found.");
      window.location.href = window.location.pathname;
      return;
    }

    // Ensure board is initialized
    if (!Array.isArray(data.board) || data.board.length !== 9) {
      gameRef.child("board").set(Array(9).fill(""));
      return;
    }

    updateBoard(data.board);

    if (data.winner) {
      status.textContent = data.winner === "Draw"
        ? "It's a draw!"
        : `Player ${data.winner} wins!`;
      winningCells = data.winningCells || [];
      highlightWinningCells();
    } else if (playerSymbol !== "Spectator") {
      if (data.players?.X && data.players?.O) {
        isMyTurn = (data.turn === playerSymbol);
        status.textContent = isMyTurn
          ? `Your turn (${playerSymbol})`
          : `Opponent's turn (${data.turn})`;
      } else {
        status.textContent = "Waiting for opponent to join...";
      }
    }
  });
}

// Make move
function makeMove(index) {
  if (!isMyTurn || winningCells.length > 0) return;

  gameRef.transaction(data => {
    if (!data || !data.board || data.board[index] !== "" || data.winner || data.turn !== playerSymbol) return;

    data.board[index] = playerSymbol;
    const result = checkWinner(data.board);
    data.turn = result ? null : (playerSymbol === "X" ? "O" : "X");
    data.winner = result?.winner || null;
    data.winningCells = result?.cells || [];
    return data;
  });
}

// Update board UI
function updateBoard(boardArray) {
  document.querySelectorAll(".cell").forEach(cell => {
    const i = cell.dataset.index;
    const value = boardArray[i];
    cell.textContent = value;
    cell.className = "cell";
    if (value === "X") cell.classList.add("x");
    if (value === "O") cell.classList.add
    if (value === "O") cell.classList.add("o");
    if (winningCells.includes(Number(i))) cell.classList.add("win");
  });
}

// Highlight winning cells (called separately if needed)
function highlightWinningCells() {
  winningCells.forEach(i => {
    const cell = document.querySelector(`.cell[data-index="${i}"]`);
    if (cell) {
      cell.classList.add("win");
    }
  });
}

// Check winner logic
function checkWinner(board) {
  const wins = [
    [0,1,2], [3,4,5], [6,7,8],
    [0,3,6], [1,4,7], [2,5,8],
    [0,4,8], [2,4,6]
  ];
  for (let [a,b,c] of wins) {
    if (board[a] && board[a] === board[b] && board[a] === board[c]) {
      return { winner: board[a], cells: [a, b, c] };
    }
  }
  if (board.every(cell => cell !== "")) return { winner: "Draw", cells: [] };
  return null;
}

// Remove player on exit
window.addEventListener("beforeunload", () => {
  if (playerSymbol && playerSymbol !== "Spectator") {
    gameRef.child(`players/${playerSymbol}`).remove();
  }
});

// Reset game (only allowed for player X)
function resetGame() {
  if (playerSymbol !== "X") return;
  gameRef.once("value").then(snapshot => {
    const data = snapshot.val();
    gameRef.set({
      board: Array(9).fill(""),
      turn: "X",
      winner: null,
      players: data.players
    });
  });
}

// Create new game and navigate to room
function createGame() {
  const name = document.getElementById("playerNameInput").value.trim() || "Player";
  localStorage.setItem("playerName", name);
  const newRoomId = Math.random().toString(36).substr(2, 6).toUpperCase();

  firebase.database().ref("game/" + newRoomId).set({
    board: Array(9).fill(""),
    turn: "X",
    winner: null,
    players: {}
  }).then(() => {
    window.location.href = window.location.pathname + "?room=" + newRoomId;
  });
}

// Join existing game by room code
function joinGame() {
  const name = document.getElementById("playerNameInput").value.trim() || "Player";
  localStorage.setItem("playerName", name);
  const roomInput = document.getElementById("roomInput").value.trim().toUpperCase();
  if (roomInput) {
    window.location.href = window.location.pathname + "?room=" + roomInput;
  }
}

// Copy room code to clipboard (for convenience)
function copyRoomCode() {
  if (!roomId || roomId === "defaultRoom") return;
  navigator.clipboard.writeText(roomId)
    .then(() => alert("Room code copied to clipboard!"))
    .catch(() => alert("Failed to copy room code."));
}

// On DOM ready, if roomId present, setup game
window.addEventListener("DOMContentLoaded", () => {
  if (roomId !== "defaultRoom") {
    setupGame();
  }
});