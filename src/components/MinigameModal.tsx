import {useState} from 'react';
import {RotateCcw, Trophy, X} from 'lucide-react';

interface MinigameModalProps {
  open: boolean;
  onClose: () => void;
}

type Cell = 'X' | 'O' | null;

const WIN_LINES = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
];

function checkWinner(board: Cell[]): Cell | 'DRAW' | null {
  for (const [a, b, c] of WIN_LINES) {
    if (board[a] && board[a] === board[b] && board[a] === board[c]) {
      return board[a];
    }
  }
  if (board.every((cell) => cell !== null)) return 'DRAW';
  return null;
}

export function MinigameModal({open, onClose}: MinigameModalProps) {
  const [board, setBoard] = useState<Cell[]>(Array(9).fill(null));
  const [score, setScore] = useState({win: 0, draw: 0, loss: 0});

  if (!open) return null;

  const result = checkWinner(board);

  const handleCellClick = (index: number) => {
    if (board[index] || result) return;
    const next = [...board];
    next[index] = 'X';

    const playerResult = checkWinner(next);
    if (playerResult === 'X') {
      setBoard(next);
      setScore((s) => ({...s, win: s.win + 1}));
      return;
    }
    if (playerResult === 'DRAW') {
      setBoard(next);
      setScore((s) => ({...s, draw: s.draw + 1}));
      return;
    }

    // Smart bot response
    const emptyIndices = next
      .map((v, i) => (v === null ? i : -1))
      .filter((i) => i !== -1);
    if (emptyIndices.length > 0) {
      let botMove = emptyIndices[Math.floor(Math.random() * emptyIndices.length)];
      // Try winning or blocking
      for (const candidate of emptyIndices) {
        const testBot = [...next];
        testBot[candidate] = 'O';
        if (checkWinner(testBot) === 'O') {
          botMove = candidate;
          break;
        }
      }
      if (next[botMove] === null) {
        for (const candidate of emptyIndices) {
          const testPlayer = [...next];
          testPlayer[candidate] = 'X';
          if (checkWinner(testPlayer) === 'X') {
            botMove = candidate;
            break;
          }
        }
      }
      next[botMove] = 'O';
      const botResult = checkWinner(next);
      if (botResult === 'O') {
        setScore((s) => ({...s, loss: s.loss + 1}));
      } else if (botResult === 'DRAW') {
        setScore((s) => ({...s, draw: s.draw + 1}));
      }
    }
    setBoard(next);
  };

  const resetBoard = () => setBoard(Array(9).fill(null));

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
      <div className="liquid-glass w-full max-w-sm rounded-3xl p-5">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-orange-500/20 text-orange-400">
              <Trophy className="h-4.5 w-4.5" />
            </div>
            <div>
              <h3 className="font-display text-base font-bold text-white">Minigame Tic-Tac-Toe</h3>
              <p className="text-xs text-zinc-400">Kamu (X) vs Bot KuraStream (O)</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup Minigame"
            className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-full bg-white/[0.06] text-zinc-300 hover:bg-white/[0.12]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mb-4 grid grid-cols-3 gap-2 text-center text-xs tabular-nums">
          <div className="rounded-xl bg-white/[0.05] py-2">
            <div className="text-zinc-400">Menang</div>
            <div className="mt-0.5 font-mono text-sm font-bold text-emerald-400">{score.win}</div>
          </div>
          <div className="rounded-xl bg-white/[0.05] py-2">
            <div className="text-zinc-400">Seri</div>
            <div className="mt-0.5 font-mono text-sm font-bold text-zinc-200">{score.draw}</div>
          </div>
          <div className="rounded-xl bg-white/[0.05] py-2">
            <div className="text-zinc-400">Kalah</div>
            <div className="mt-0.5 font-mono text-sm font-bold text-orange-400">{score.loss}</div>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2.5">
          {board.map((cell, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => handleCellClick(idx)}
              className="flex aspect-square items-center justify-center rounded-2xl border border-white/10 bg-white/[0.05] font-display text-2xl font-extrabold transition-transform active:scale-95 hover:bg-white/[0.09]"
            >
              {cell === 'X' && <span className="text-orange-400">X</span>}
              {cell === 'O' && <span className="text-sky-400">O</span>}
            </button>
          ))}
        </div>

        <div className="mt-4 flex items-center justify-between">
          <span className="text-xs font-medium text-zinc-300">
            {result === 'X'
              ? 'Selamat! Kamu menang!'
              : result === 'O'
                ? 'Bot menang kali ini!'
                : result === 'DRAW'
                  ? 'Pertandingan seri!'
                  : 'Giliran kamu (X)'}
          </span>
          <button
            type="button"
            onClick={resetBoard}
            className="flex min-h-[40px] items-center gap-1.5 rounded-xl bg-orange-500 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-orange-400"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Main Lagi
          </button>
        </div>
      </div>
    </div>
  );
}
