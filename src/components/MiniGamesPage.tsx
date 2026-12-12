import React, { useEffect, useMemo, useState } from 'react';
import {
  Anchor,
  ArrowLeft,
  Compass,
  Dices,
  Feather,
  Flame,
  Gamepad2,
  Grid3X3,
  Hash,
  Layers,
  Leaf,
  Moon,
  RotateCcw,
  Star,
  Sun,
  Zap,
} from 'lucide-react';

type GameId = 'menu' | 'tictactoe' | 'memory' | 'guess';

interface MiniGamesPageProps {
  username: string;
}

interface GameStats {
  tttWins: number;
  tttLosses: number;
  tttDraws: number;
  memoryBestMoves: number | null;
  guessBestAttempts: number | null;
}

const STATS_KEY_PREFIX = 'portal_minigames_stats_v1_';

function loadStats(username: string): GameStats {
  try {
    const raw = localStorage.getItem(`${STATS_KEY_PREFIX}${username.toLowerCase()}`);
    if (!raw) {
      return {
        tttWins: 0,
        tttLosses: 0,
        tttDraws: 0,
        memoryBestMoves: null,
        guessBestAttempts: null,
      };
    }
    const parsed = JSON.parse(raw);
    return {
      tttWins: Number(parsed.tttWins) || 0,
      tttLosses: Number(parsed.tttLosses) || 0,
      tttDraws: Number(parsed.tttDraws) || 0,
      memoryBestMoves:
        typeof parsed.memoryBestMoves === 'number' ? parsed.memoryBestMoves : null,
      guessBestAttempts:
        typeof parsed.guessBestAttempts === 'number' ? parsed.guessBestAttempts : null,
    };
  } catch {
    return {
      tttWins: 0,
      tttLosses: 0,
      tttDraws: 0,
      memoryBestMoves: null,
      guessBestAttempts: null,
    };
  }
}

function saveStats(username: string, stats: GameStats): void {
  localStorage.setItem(
    `${STATS_KEY_PREFIX}${username.toLowerCase()}`,
    JSON.stringify(stats)
  );
}

/* -------------------------------------------------------------------------- */
/*                               1. TIC-TAC-TOE                               */
/* -------------------------------------------------------------------------- */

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

function checkWinner(board: (string | null)[]): { winner: string | null; line: number[] } {
  for (const line of WIN_LINES) {
    const [a, b, c] = line;
    if (board[a] && board[a] === board[b] && board[a] === board[c]) {
      return { winner: board[a], line };
    }
  }
  return { winner: null, line: [] };
}

function pickBotMove(board: (string | null)[]): number {
  const empty = board
    .map((v, i) => (v === null ? i : -1))
    .filter((i) => i !== -1);
  if (empty.length === 0) return -1;

  for (const i of empty) {
    const copy = [...board];
    copy[i] = 'O';
    if (checkWinner(copy).winner === 'O') return i;
  }
  for (const i of empty) {
    const copy = [...board];
    copy[i] = 'X';
    if (checkWinner(copy).winner === 'X') return i;
  }
  if (board[4] === null) return 4;
  const corners = [0, 2, 6, 8].filter((i) => board[i] === null);
  if (corners.length > 0 && Math.random() < 0.75) {
    return corners[Math.floor(Math.random() * corners.length)];
  }
  return empty[Math.floor(Math.random() * empty.length)];
}

function TicTacToeGame({
  stats,
  onUpdateStats,
}: {
  stats: GameStats;
  onUpdateStats: (next: GameStats) => void;
}) {
  const [board, setBoard] = useState<(string | null)[]>(Array(9).fill(null));
  const [xTurn, setXTurn] = useState(true);
  const [vsBot, setVsBot] = useState(true);
  const [roundRecorded, setRoundRecorded] = useState(false);

  const { winner, line } = useMemo(() => checkWinner(board), [board]);
  const isDraw = !winner && board.every((cell) => cell !== null);
  const isGameOver = Boolean(winner) || isDraw;

  useEffect(() => {
    if (!isGameOver || roundRecorded) return;
    if (winner === 'X') {
      onUpdateStats({ ...stats, tttWins: stats.tttWins + 1 });
    } else if (winner === 'O') {
      onUpdateStats({ ...stats, tttLosses: stats.tttLosses + 1 });
    } else if (isDraw) {
      onUpdateStats({ ...stats, tttDraws: stats.tttDraws + 1 });
    }
    setRoundRecorded(true);
  }, [isGameOver, winner, isDraw, roundRecorded, stats, onUpdateStats]);

  useEffect(() => {
    if (!vsBot || xTurn || isGameOver) return;
    const timer = window.setTimeout(() => {
      const move = pickBotMove(board);
      if (move === -1) return;
      setBoard((prev) => {
        if (prev[move] !== null) return prev;
        const next = [...prev];
        next[move] = 'O';
        return next;
      });
      setXTurn(true);
    }, 320);
    return () => window.clearTimeout(timer);
  }, [vsBot, xTurn, isGameOver, board]);

  const handleCellClick = (index: number) => {
    if (board[index] !== null || isGameOver) return;
    if (vsBot && !xTurn) return;
    const next = [...board];
    next[index] = xTurn ? 'X' : 'O';
    setBoard(next);
    setXTurn((prev) => !prev);
  };

  const resetBoard = () => {
    setBoard(Array(9).fill(null));
    setXTurn(true);
    setRoundRecorded(false);
  };

  const statusText = winner
    ? winner === 'X'
      ? vsBot
        ? 'คุณชนะรอบนี้'
        : 'ผู้เล่น X ชนะ'
      : vsBot
        ? 'บอทชนะรอบนี้'
        : 'ผู้เล่น O ชนะ'
    : isDraw
      ? 'เสมอกัน'
      : xTurn
        ? vsBot
          ? 'ตาของคุณ (X)'
          : 'ตาผู้เล่น X'
        : vsBot
          ? 'ตาของบอท (O)...'
          : 'ตาผู้เล่น O';

  return (
    <div className="bg-[#0c0f16]/95 border-2 border-emerald-500 rounded-2xl p-5 sm:p-8 max-w-md mx-auto shadow-[0_0_28px_-8px_rgba(34,197,94,0.45)]">
      <div className="flex items-center justify-between gap-4 mb-6">
        <div className="inline-flex p-1 bg-zinc-950 border border-zinc-800 rounded-lg">
          <button
            type="button"
            onClick={() => {
              setVsBot(true);
              resetBoard();
            }}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
              vsBot
                ? 'bg-emerald-500 text-zinc-950'
                : 'text-zinc-400 hover:text-white'
            }`}
          >
            เล่นกับบอท
          </button>
          <button
            type="button"
            onClick={() => {
              setVsBot(false);
              resetBoard();
            }}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
              !vsBot
                ? 'bg-emerald-500 text-zinc-950'
                : 'text-zinc-400 hover:text-white'
            }`}
          >
            เล่น 2 คน
          </button>
        </div>

        <button
          type="button"
          onClick={resetBoard}
          className="h-8 px-3 inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-200 bg-zinc-900 border border-zinc-700 hover:bg-zinc-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
          <span>เริ่มใหม่</span>
        </button>
      </div>

      <p className="text-center text-sm font-semibold text-white mb-4">{statusText}</p>

      <div className="grid grid-cols-3 gap-2.5 aspect-square w-full max-w-[300px] mx-auto">
        {board.map((cell, index) => {
          const isWinningCell = line.includes(index);
          return (
            <button
              key={index}
              type="button"
              onClick={() => handleCellClick(index)}
              disabled={cell !== null || isGameOver}
              aria-label={`ช่องที่ ${index + 1} ${cell ?? 'ว่าง'}`}
              className={`rounded-xl border-2 text-3xl sm:text-4xl font-bold flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 ${
                isWinningCell
                  ? 'bg-emerald-500 text-zinc-950 border-emerald-300 shadow-[0_0_18px_rgba(34,197,94,0.6)]'
                  : cell === 'X'
                    ? 'bg-zinc-950 border-blue-500 text-blue-400'
                    : cell === 'O'
                      ? 'bg-zinc-950 border-red-500 text-red-400'
                      : 'bg-zinc-950 border-zinc-800 hover:border-emerald-500/70 hover:bg-zinc-900 cursor-pointer'
              }`}
            >
              {cell}
            </button>
          );
        })}
      </div>

      <div className="mt-6 pt-5 border-t border-zinc-800 grid grid-cols-3 text-center">
        <div>
          <p className="text-xs text-blue-300">X ชนะ</p>
          <p className="mt-1 text-lg font-bold text-white tabular-nums">{stats.tttWins}</p>
        </div>
        <div>
          <p className="text-xs text-zinc-400">เสมอ</p>
          <p className="mt-1 text-lg font-bold text-white tabular-nums">{stats.tttDraws}</p>
        </div>
        <div>
          <p className="text-xs text-red-300">O ชนะ</p>
          <p className="mt-1 text-lg font-bold text-white tabular-nums">{stats.tttLosses}</p>
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                               2. MEMORY MATCH                              */
/* -------------------------------------------------------------------------- */

const MEMORY_SYMBOLS = [
  { id: 'sun', Icon: Sun, label: 'พระอาทิตย์' },
  { id: 'moon', Icon: Moon, label: 'พระจันทร์' },
  { id: 'star', Icon: Star, label: 'ดาว' },
  { id: 'leaf', Icon: Leaf, label: 'ใบไม้' },
  { id: 'flame', Icon: Flame, label: 'ไฟ' },
  { id: 'zap', Icon: Zap, label: 'สายฟ้า' },
  { id: 'compass', Icon: Compass, label: 'เข็มทิศ' },
  { id: 'feather', Icon: Feather, label: 'ขนนก' },
  { id: 'anchor', Icon: Anchor, label: 'สมอเรือ' },
].slice(0, 8);

interface MemoryCard {
  uid: number;
  symbolId: string;
  Icon: React.FC<{ className?: string; 'aria-hidden'?: boolean | 'true' | 'false' }>;
  label: string;
}

function createShuffledDeck(): MemoryCard[] {
  const deck: MemoryCard[] = [];
  let uid = 0;
  for (const s of MEMORY_SYMBOLS) {
    deck.push({ uid: uid++, symbolId: s.id, Icon: s.Icon, label: s.label });
    deck.push({ uid: uid++, symbolId: s.id, Icon: s.Icon, label: s.label });
  }
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

function MemoryMatchGame({
  stats,
  onUpdateStats,
}: {
  stats: GameStats;
  onUpdateStats: (next: GameStats) => void;
}) {
  const [deck, setDeck] = useState<MemoryCard[]>(() => createShuffledDeck());
  const [flipped, setFlipped] = useState<number[]>([]);
  const [matched, setMatched] = useState<string[]>([]);
  const [moves, setMoves] = useState(0);
  const [locked, setLocked] = useState(false);

  const isComplete = matched.length === MEMORY_SYMBOLS.length;

  useEffect(() => {
    if (!isComplete) return;
    if (stats.memoryBestMoves === null || moves < stats.memoryBestMoves) {
      onUpdateStats({ ...stats, memoryBestMoves: moves });
    }
  }, [isComplete, moves, stats, onUpdateStats]);

  const handleCardClick = (index: number) => {
    if (locked || flipped.includes(index)) return;
    const card = deck[index];
    if (matched.includes(card.symbolId)) return;

    const nextFlipped = [...flipped, index];
    setFlipped(nextFlipped);

    if (nextFlipped.length === 2) {
      setMoves((m) => m + 1);
      const [aIdx, bIdx] = nextFlipped;
      if (deck[aIdx].symbolId === deck[bIdx].symbolId) {
        setMatched((prev) => [...prev, deck[aIdx].symbolId]);
        setFlipped([]);
      } else {
        setLocked(true);
        window.setTimeout(() => {
          setFlipped([]);
          setLocked(false);
        }, 650);
      }
    }
  };

  const restart = () => {
    setDeck(createShuffledDeck());
    setFlipped([]);
    setMatched([]);
    setMoves(0);
    setLocked(false);
  };

  return (
    <div className="bg-[#0c0f16]/95 border-2 border-blue-500 rounded-2xl p-5 sm:p-8 max-w-md mx-auto shadow-[0_0_28px_-8px_rgba(59,130,246,0.45)]">
      <div className="flex items-center justify-between gap-4 mb-6">
        <div className="flex items-center gap-3 text-xs text-zinc-300 tabular-nums">
          <span>
            เปิดไปแล้ว <strong className="text-blue-400">{moves}</strong> ครั้ง
          </span>
          <span className="text-zinc-600" aria-hidden="true">·</span>
          <span>
            สถิติดีสุด{' '}
            <strong className="text-emerald-400">
              {stats.memoryBestMoves !== null ? `${stats.memoryBestMoves}` : '-'}
            </strong>
          </span>
        </div>

        <button
          type="button"
          onClick={restart}
          className="h-8 px-3 inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-200 bg-zinc-900 border border-zinc-700 hover:bg-zinc-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
          <span>เริ่มใหม่</span>
        </button>
      </div>

      <div className="grid grid-cols-4 gap-2.5">
        {deck.map((card, index) => {
          const isMatched = matched.includes(card.symbolId);
          const isOpen = flipped.includes(index) || isMatched;
          const IconComponent = card.Icon;
          return (
            <button
              key={card.uid}
              type="button"
              onClick={() => handleCardClick(index)}
              disabled={isMatched}
              aria-label={isOpen ? card.label : `การ์ดใบที่ ${index + 1}`}
              className={`aspect-square rounded-xl border-2 flex items-center justify-center transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 ${
                isMatched
                  ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400 shadow-[0_0_12px_rgba(34,197,94,0.35)]'
                  : isOpen
                    ? 'bg-blue-500/20 text-blue-300 border-blue-400'
                    : 'bg-zinc-950 border-zinc-800 hover:border-blue-500/70 hover:bg-zinc-900 cursor-pointer'
              }`}
            >
              {isOpen ? (
                <IconComponent className="w-6 h-6" aria-hidden="true" />
              ) : (
                <Gamepad2 className="w-4 h-4 text-zinc-700" aria-hidden="true" />
              )}
            </button>
          );
        })}
      </div>

      {isComplete && (
        <div className="mt-6 pt-5 border-t border-zinc-800 text-center">
          <p className="text-sm font-bold text-emerald-400">
            จับคู่ครบทั้งหมดใน {moves} ครั้ง
          </p>
        </div>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                               3. NUMBER GUESS                              */
/* -------------------------------------------------------------------------- */

function NumberGuessGame({
  stats,
  onUpdateStats,
}: {
  stats: GameStats;
  onUpdateStats: (next: GameStats) => void;
}) {
  const [target, setTarget] = useState(() => Math.floor(Math.random() * 100) + 1);
  const [input, setInput] = useState('');
  const [history, setHistory] = useState<{ value: number; hint: 'high' | 'low' | 'correct' }[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [won, setWon] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (won) return;
    setError(null);
    const num = Number(input);
    if (!input.trim() || !Number.isInteger(num) || num < 1 || num > 100) {
      setError('กรุณากรอกตัวเลขจำนวนเต็มระหว่าง 1 ถึง 100');
      return;
    }

    const hint: 'high' | 'low' | 'correct' =
      num === target ? 'correct' : num > target ? 'high' : 'low';
    const nextHistory = [{ value: num, hint }, ...history];
    setHistory(nextHistory);
    setInput('');

    if (hint === 'correct') {
      setWon(true);
      const attempts = nextHistory.length;
      if (stats.guessBestAttempts === null || attempts < stats.guessBestAttempts) {
        onUpdateStats({ ...stats, guessBestAttempts: attempts });
      }
    }
  };

  const restart = () => {
    setTarget(Math.floor(Math.random() * 100) + 1);
    setInput('');
    setHistory([]);
    setError(null);
    setWon(false);
  };

  const latest = history[0];

  return (
    <div className="bg-[#0c0f16]/95 border-2 border-red-500 rounded-2xl p-5 sm:p-8 max-w-md mx-auto shadow-[0_0_28px_-8px_rgba(239,68,68,0.45)]">
      <div className="flex items-center justify-between gap-4 mb-6">
        <div className="flex items-center gap-3 text-xs text-zinc-300 tabular-nums">
          <span>
            ทายไปแล้ว <strong className="text-red-400">{history.length}</strong> ครั้ง
          </span>
          <span className="text-zinc-600" aria-hidden="true">·</span>
          <span>
            สถิติดีสุด{' '}
            <strong className="text-emerald-400">
              {stats.guessBestAttempts !== null ? `${stats.guessBestAttempts}` : '-'}
            </strong>
          </span>
        </div>

        <button
          type="button"
          onClick={restart}
          className="h-8 px-3 inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-200 bg-zinc-900 border border-zinc-700 hover:bg-zinc-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
          <span>เริ่มใหม่</span>
        </button>
      </div>

      <p className="text-sm text-zinc-300 mb-4">
        ระบบสุ่มตัวเลขไว้ระหว่าง <strong className="text-white tabular-nums">1–100</strong> ลองทายดูว่าคือเลขอะไร
      </p>

      <form onSubmit={handleSubmit} className="flex gap-2">
        <input
          type="number"
          min={1}
          max={100}
          disabled={won}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="กรอกเลข 1–100"
          className="flex-1 h-11 px-3.5 text-sm tabular-nums text-white placeholder:text-zinc-500 bg-zinc-950 border-2 border-zinc-800 rounded-lg focus:outline-none focus:border-red-500 disabled:opacity-60"
        />
        <button
          type="submit"
          disabled={won}
          className="h-11 px-5 arcade-chamfer inline-flex items-center gap-1.5 text-sm font-bold text-white bg-red-600 hover:bg-red-500 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
        >
          <Dices className="w-4 h-4" aria-hidden="true" />
          <span>ทายเลย</span>
        </button>
      </form>

      {error && <p className="mt-2.5 text-xs text-red-400">{error}</p>}

      {latest && (
        <div
          className={`mt-5 px-4 py-3 rounded-lg text-sm font-semibold text-center border-2 ${
            won
              ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400'
              : 'bg-zinc-950 text-zinc-100 border-zinc-700'
          }`}
        >
          {latest.hint === 'correct' &&
            `ถูกต้อง คำตอบคือ ${target} (ใช้ไป ${history.length} ครั้ง)`}
          {latest.hint === 'high' && `${latest.value} มากเกินไป ลองเลขที่น้อยกว่านี้`}
          {latest.hint === 'low' && `${latest.value} น้อยเกินไป ลองเลขที่มากกว่านี้`}
        </div>
      )}

      {history.length > 0 && (
        <div className="mt-5 pt-4 border-t border-zinc-800">
          <p className="text-xs text-zinc-400 mb-2">ประวัติการทาย</p>
          <div className="flex flex-wrap gap-2 text-xs tabular-nums">
            {history.map((item, idx) => (
              <span key={`${item.value}-${idx}`} className="text-zinc-200">
                {item.value}
                <span className="ml-0.5 text-blue-400">
                  {item.hint === 'high' ? '↓' : item.hint === 'low' ? '↑' : '✓'}
                </span>
                {idx < history.length - 1 && (
                  <span className="ml-2 text-zinc-700" aria-hidden="true">·</span>
                )}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                            MINI-GAME MENU SHELL                            */
/* -------------------------------------------------------------------------- */

export function MiniGamesPage({ username }: MiniGamesPageProps) {
  const [selectedGame, setSelectedGame] = useState<GameId>('menu');
  const [stats, setStats] = useState<GameStats>(() => loadStats(username));

  const updateStats = (next: GameStats) => {
    setStats(next);
    saveStats(username, next);
  };

  const games = [
    {
      id: 'tictactoe' as const,
      title: 'โอเอกซ์ (XO)',
      description: 'เกมเรียงสัญลักษณ์ 3 ช่อง เล่นแข่งกับบอทหรือเล่น 2 คนในเครื่องเดียว',
      record: `ชนะ ${stats.tttWins} · เสมอ ${stats.tttDraws}`,
      Icon: Grid3X3,
      borderClass: 'border-emerald-500 hover:shadow-[0_0_24px_-6px_rgba(34,197,94,0.55)]',
      iconBoxClass: 'bg-emerald-500/15 border-emerald-500 text-emerald-400',
      buttonClass: 'bg-emerald-400 hover:bg-emerald-300 text-zinc-950',
      stripClass: 'bg-emerald-500',
    },
    {
      id: 'memory' as const,
      title: 'จับคู่ความจำ',
      description: 'เปิดการ์ดหาสัญลักษณ์ที่เหมือนกันให้ครบทั้ง 8 คู่โดยใช้จำนวนครั้งน้อยที่สุด',
      record:
        stats.memoryBestMoves !== null
          ? `สถิติดีสุด ${stats.memoryBestMoves} ครั้ง`
          : 'ยังไม่มีสถิติ',
      Icon: Layers,
      borderClass: 'border-blue-500 hover:shadow-[0_0_24px_-6px_rgba(59,130,246,0.55)]',
      iconBoxClass: 'bg-blue-500/15 border-blue-500 text-blue-400',
      buttonClass: 'bg-blue-600 hover:bg-blue-500 text-white',
      stripClass: 'bg-blue-500',
    },
    {
      id: 'guess' as const,
      title: 'ทายตัวเลข',
      description: 'ทายตัวเลขปริศนาตั้งแต่ 1 ถึง 100 จากคำใบ้ว่ามากไปหรือน้อยไป',
      record:
        stats.guessBestAttempts !== null
          ? `สถิติดีสุด ${stats.guessBestAttempts} ครั้ง`
          : 'ยังไม่มีสถิติ',
      Icon: Hash,
      borderClass: 'border-red-500 hover:shadow-[0_0_24px_-6px_rgba(239,68,68,0.55)]',
      iconBoxClass: 'bg-red-500/15 border-red-500 text-red-400',
      buttonClass: 'bg-red-600 hover:bg-red-500 text-white',
      stripClass: 'bg-red-500',
    },
  ];

  const activeGameMeta = games.find((g) => g.id === selectedGame);

  if (selectedGame === 'menu') {
    return (
      <section className="mt-8">
        <div className="mb-6">
          <h2 className="text-xl font-bold text-white inline-flex items-center gap-2">
            <Gamepad2 className="w-5 h-5 text-emerald-400" aria-hidden="true" />
            <span>เลือกมินิเกม</span>
          </h2>
          <p className="mt-1 text-sm text-zinc-400">
            เลือกตู้เกมที่ต้องการเล่น สถิติของคุณจะถูกบันทึกไว้ในบัญชีนี้
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {games.map((game) => {
            const Icon = game.Icon;
            return (
              <div
                key={game.id}
                className={`bg-[#0c0f16]/95 border-2 rounded-2xl overflow-hidden flex flex-col justify-between transition-all ${game.borderClass}`}
              >
                <div className={`h-1.5 w-full ${game.stripClass}`} aria-hidden="true" />
                <div className="p-6 flex-1 flex flex-col justify-between">
                  <div>
                    <div
                      className={`w-12 h-12 arcade-chamfer border-2 flex items-center justify-center mb-5 ${game.iconBoxClass}`}
                    >
                      <Icon className="w-6 h-6" aria-hidden="true" />
                    </div>
                    <h3 className="text-base font-bold text-white">{game.title}</h3>
                    <p className="mt-2 text-sm text-zinc-400 leading-relaxed">
                      {game.description}
                    </p>
                  </div>

                  <div className="mt-6 pt-4 border-t border-zinc-800 flex items-center justify-between gap-3">
                    <span className="text-xs text-zinc-300 tabular-nums">{game.record}</span>
                    <button
                      type="button"
                      onClick={() => setSelectedGame(game.id)}
                      className={`h-9 px-4 arcade-chamfer text-xs font-bold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white ${game.buttonClass}`}
                    >
                      เริ่มเล่น
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    );
  }

  return (
    <section className="mt-8">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <button
          type="button"
          onClick={() => setSelectedGame('menu')}
          className="h-9 px-3 -ml-1 inline-flex items-center gap-1.5 text-sm font-semibold text-zinc-300 hover:text-white bg-zinc-900/90 border border-zinc-700 hover:border-zinc-500 rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>กลับหน้าเลือกมินิเกม</span>
        </button>

        {activeGameMeta && (
          <span className="text-sm font-bold text-white">{activeGameMeta.title}</span>
        )}
      </div>

      {selectedGame === 'tictactoe' && (
        <TicTacToeGame stats={stats} onUpdateStats={updateStats} />
      )}
      {selectedGame === 'memory' && (
        <MemoryMatchGame stats={stats} onUpdateStats={updateStats} />
      )}
      {selectedGame === 'guess' && (
        <NumberGuessGame stats={stats} onUpdateStats={updateStats} />
      )}
    </section>
  );
}
