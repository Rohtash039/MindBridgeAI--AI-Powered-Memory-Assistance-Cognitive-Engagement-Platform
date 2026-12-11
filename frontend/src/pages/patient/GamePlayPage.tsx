import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { ArrowLeft, CheckCircle2, PauseCircle, RotateCcw } from "lucide-react";
import { gamesApi } from "../../services/api";
import { useLanguage } from "../../context/LanguageContext";
import {
  getLocalizedGameMeta,
  getLocalizedWordPrompts,
  getSymbolLabel,
} from "../../utils/gameTranslations";
import type { DifficultyLevel, GameSession, GameType } from "../../types";

const MEMORY_SYMBOLS = [
  { id: "tea", label: "Assam Tea", emoji: "🍵" },
  { id: "orchid", label: "Orchid", emoji: "🌺" },
  { id: "sun", label: "Morning Sun", emoji: "☀️" },
  { id: "drum", label: "Bihu Drum", emoji: "🥁" },
  { id: "bird", label: "Hornbill", emoji: "🐦" },
  { id: "river", label: "Brahmaputra", emoji: "🌊" },
  { id: "mango", label: "Mango", emoji: "🥭" },
  { id: "lamp", label: "Diya Lamp", emoji: "🪔" },
];

const PICTURE_ITEMS = [
  { id: "tea", label: "Cup of Tea", emoji: "🍵" },
  { id: "flower", label: "Hibiscus", emoji: "🌺" },
  { id: "bamboo", label: "Bamboo", emoji: "🎋" },
  { id: "mango", label: "Mango", emoji: "🥭" },
  { id: "book", label: "Story Book", emoji: "📖" },
  { id: "umbrella", label: "Umbrella", emoji: "☂️" },
  { id: "bicycle", label: "Bicycle", emoji: "🚲" },
  { id: "music", label: "Folk Flute", emoji: "🎶" },
];

const VALID_GAMES: GameType[] = [
  "memory_match",
  "picture_recall",
  "number_sequence",
  "word_association",
];

function shuffleArray<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export const GamePlayPage: React.FC = () => {
  const { gameType } = useParams<{ gameType: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { language, t } = useLanguage();

  const difficulty: DifficultyLevel = (["easy", "medium", "hard"].includes(
    searchParams.get("difficulty") || ""
  )
    ? searchParams.get("difficulty")
    : "easy") as DifficultyLevel;
  const isValidGame = Boolean(gameType && VALID_GAMES.includes(gameType as GameType));
  const resolvedGame: GameType = isValidGame
    ? (gameType as GameType)
    : "memory_match";

  const [runKey, setRunKey] = useState(0);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [completedSession, setCompletedSession] = useState<GameSession | null>(null);
  const [saveError, setSaveError] = useState("");
  const startedAtRef = useRef<number>(Date.now());
  const progressRef = useRef<{ attempts: number; correct: number; total: number }>({
    attempts: 1,
    correct: 0,
    total: 1,
  });

  useEffect(() => {
    if (!isValidGame) return;
    startedAtRef.current = Date.now();
    progressRef.current = { attempts: 1, correct: 0, total: 1 };
    setSessionId(null);
    setSaveError("");
    gamesApi
      .startSession({ game_type: resolvedGame, difficulty })
      .then((s) => setSessionId(s.id))
      .catch(() => setSessionId(null));
  }, [resolvedGame, difficulty, runKey, isValidGame]);

  const updateProgress = useCallback(
    (attempts: number, correct: number, total: number) => {
      progressRef.current = {
        attempts: Math.max(0, attempts),
        correct: Math.max(0, correct),
        total: Math.max(1, total),
      };
    },
    []
  );

  const finishGame = async (
    completed: boolean,
    interrupted: boolean,
    attempts: number,
    correctMatches: number,
    totalItems: number
  ) => {
    setSaveError("");
    const safeTotal = Math.max(1, totalItems);
    const safeCorrect = Math.min(Math.max(0, correctMatches), safeTotal);
    const durationSeconds = Math.max(
      1,
      Math.round((Date.now() - startedAtRef.current) / 1000)
    );
    if (!sessionId) {
      setCompletedSession({
        id: "local",
        patient_id: "",
        game_type: resolvedGame,
        difficulty,
        status: interrupted ? "interrupted" : "completed",
        attempts,
        correct_matches: safeCorrect,
        total_items: safeTotal,
        duration_seconds: durationSeconds,
        encouraging_feedback: t("lovelyEffort"),
        started_at: new Date().toISOString(),
      });
      return;
    }
    try {
      const res = await gamesApi.completeSession(sessionId, {
        completed,
        interrupted,
        attempts,
        correct_matches: safeCorrect,
        total_items: safeTotal,
        duration_seconds: durationSeconds,
      });
      setCompletedSession(res);
    } catch {
      setSaveError("Could not save session to the server, but your result is recorded locally below.");
      setCompletedSession({
        id: sessionId,
        patient_id: "",
        game_type: resolvedGame,
        difficulty,
        status: interrupted ? "interrupted" : "completed",
        attempts,
        correct_matches: safeCorrect,
        total_items: safeTotal,
        duration_seconds: durationSeconds,
        encouraging_feedback: t("lovelyEffort"),
        started_at: new Date().toISOString(),
      });
    }
  };

  if (!isValidGame) {
    return (
      <div className="max-w-xl mx-auto rounded-3xl bg-white border border-rose-200 p-8 text-center space-y-4">
        <h2 className="text-2xl font-bold text-slate-900">{t("gameNotFound")}</h2>
        <p className="text-base text-slate-700">{t("gamesSubtitle")}</p>
        <button
          type="button"
          onClick={() => navigate("/patient/games")}
          className="px-6 py-3 rounded-2xl bg-teal-700 text-white font-bold text-lg hover:bg-teal-800"
        >
          {t("backToGames")}
        </button>
      </div>
    );
  }

  if (completedSession) {
    return (
      <div className="max-w-2xl mx-auto rounded-3xl bg-white border-2 border-emerald-200 p-8 shadow-sm text-center space-y-6">
        <CheckCircle2 className="w-16 h-16 text-emerald-600 mx-auto" />
        <h2 className="text-3xl font-bold text-slate-900">
          {completedSession.status === "interrupted"
            ? t("sessionSaved")
            : t("lovelyEffort")}
        </h2>
        {saveError && (
          <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-sm text-amber-950">
            {saveError}
          </div>
        )}
        <p className="text-xl text-slate-700 leading-relaxed">
          {completedSession.encouraging_feedback}
        </p>
        <div className="grid grid-cols-3 gap-4 bg-stone-50 rounded-2xl p-4 text-center">
          <div>
            <div className="text-sm text-slate-600 font-semibold">{t("matchedCorrect")}</div>
            <div className="text-2xl font-bold text-slate-900">
              {completedSession.correct_matches} / {completedSession.total_items}
            </div>
          </div>
          <div>
            <div className="text-sm text-slate-600 font-semibold">{t("attemptsLabel")}</div>
            <div className="text-2xl font-bold text-slate-900">
              {completedSession.attempts}
            </div>
          </div>
          <div>
            <div className="text-sm text-slate-600 font-semibold">{t("timeLabel")}</div>
            <div className="text-2xl font-bold text-slate-900">
              {completedSession.duration_seconds}s
            </div>
          </div>
        </div>
        <div className="flex flex-wrap justify-center gap-4">
          <button
            type="button"
            onClick={() => {
              setCompletedSession(null);
              setRunKey((k) => k + 1);
            }}
            className="px-6 py-3.5 rounded-2xl bg-teal-700 text-white font-bold text-lg flex items-center gap-2 hover:bg-teal-800 focus:outline-none focus:ring-2 focus:ring-teal-500"
          >
            <RotateCcw className="w-5 h-5" />
            <span>{t("playAgain")}</span>
          </button>
          <button
            type="button"
            onClick={() => navigate("/patient/games")}
            className="px-6 py-3.5 rounded-2xl border-2 border-slate-300 text-slate-800 font-bold text-lg hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-500"
          >
            {t("allGames")}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div key={runKey} className="max-w-4xl mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <button
          type="button"
          onClick={() => navigate("/patient/games")}
          className="inline-flex items-center gap-2 text-lg font-bold text-teal-800 hover:underline focus:outline-none focus:ring-2 focus:ring-teal-500 rounded-lg px-2 py-1"
        >
          <ArrowLeft className="w-5 h-5" />
          <span>{t("backToGames")}</span>
        </button>

        <button
          type="button"
          onClick={() =>
            finishGame(
              false,
              true,
              progressRef.current.attempts,
              progressRef.current.correct,
              progressRef.current.total
            )
          }
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-100 text-amber-950 font-bold hover:bg-amber-200 focus:outline-none focus:ring-2 focus:ring-amber-500"
        >
          <PauseCircle className="w-5 h-5" />
          <span>{t("pauseAndSave")}</span>
        </button>
      </div>

      {resolvedGame === "memory_match" && (
        <MemoryMatchGame
          difficulty={difficulty}
          language={language}
          onProgress={updateProgress}
          onComplete={finishGame}
        />
      )}
      {resolvedGame === "picture_recall" && (
        <PictureRecallGame
          difficulty={difficulty}
          language={language}
          onProgress={updateProgress}
          onComplete={finishGame}
        />
      )}
      {resolvedGame === "number_sequence" && (
        <NumberSequenceGame
          difficulty={difficulty}
          language={language}
          onProgress={updateProgress}
          onComplete={finishGame}
        />
      )}
      {resolvedGame === "word_association" && (
        <WordAssociationGame
          difficulty={difficulty}
          language={language}
          onProgress={updateProgress}
          onComplete={finishGame}
        />
      )}
    </div>
  );
};

/* ---------------- Game 1: Memory Match ---------------- */
const MemoryMatchGame: React.FC<{
  difficulty: DifficultyLevel;
  language: ReturnType<typeof useLanguage>["language"];
  onProgress: (a: number, m: number, t: number) => void;
  onComplete: (c: boolean, i: boolean, a: number, m: number, t: number) => void;
}> = ({ difficulty, language, onProgress, onComplete }) => {
  const { t } = useLanguage();
  const meta = getLocalizedGameMeta("memory_match", language);
  const pairCount = difficulty === "easy" ? 3 : difficulty === "medium" ? 4 : 6;
  const cards = useMemo(() => {
    const selected = shuffleArray(MEMORY_SYMBOLS).slice(0, pairCount);
    const deck = [...selected, ...selected].map((item, idx) => ({
      uid: `${item.id}-${idx}`,
      pairId: item.id,
      fallbackLabel: item.label,
      emoji: item.emoji,
    }));
    return shuffleArray(deck);
  }, [pairCount]);

  const [flipped, setFlipped] = useState<string[]>([]);
  const [matched, setMatched] = useState<string[]>([]);
  const [attempts, setAttempts] = useState(0);
  const flipTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    onProgress(0, 0, pairCount);
    return () => {
      if (flipTimerRef.current) clearTimeout(flipTimerRef.current);
    };
  }, [pairCount, onProgress]);

  const handleFlip = (uid: string) => {
    if (flipped.length === 2 || flipped.includes(uid)) return;
    const card = cards.find((c) => c.uid === uid);
    if (!card || matched.includes(card.pairId)) return;

    const next = [...flipped, uid];
    setFlipped(next);

    if (next.length === 2) {
      const nextAttempts = attempts + 1;
      setAttempts(nextAttempts);
      const [firstUid, secondUid] = next;
      const c1 = cards.find((c) => c.uid === firstUid)!;
      const c2 = cards.find((c) => c.uid === secondUid)!;
      if (c1.pairId === c2.pairId) {
        const nextMatched = [...matched, c1.pairId];
        setMatched(nextMatched);
        setFlipped([]);
        onProgress(nextAttempts, nextMatched.length, pairCount);
        if (nextMatched.length === pairCount) {
          onComplete(true, false, nextAttempts, pairCount, pairCount);
        }
      } else {
        onProgress(nextAttempts, matched.length, pairCount);
        flipTimerRef.current = setTimeout(() => setFlipped([]), 850);
      }
    }
  };

  return (
    <div className="rounded-3xl bg-white border border-stone-200 p-7 shadow-sm space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">
            {meta.title} ({language === "en" ? difficulty : t(difficulty)})
          </h2>
          <p className="text-base text-slate-600">{meta.instructions}</p>
        </div>
        <div className="text-lg font-bold text-teal-800">
          {matched.length} / {pairCount} • {t("attemptsLabel")}: {attempts}
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
        {cards.map((card, idx) => {
          const isOpen = flipped.includes(card.uid) || matched.includes(card.pairId);
          const displayLabel = getSymbolLabel(card.pairId, language, card.fallbackLabel);
          return (
            <button
              key={card.uid}
              type="button"
              aria-label={isOpen ? displayLabel : `Hidden card ${idx + 1}`}
              onClick={() => handleFlip(card.uid)}
              className={`h-32 rounded-2xl border-2 flex flex-col items-center justify-center gap-2 font-bold text-lg focus:outline-none focus:ring-2 focus:ring-teal-500 ${
                isOpen
                  ? "bg-teal-50 border-teal-600 text-slate-900"
                  : "bg-teal-700 border-teal-800 text-white hover:bg-teal-800"
              }`}
            >
              {isOpen ? (
                <>
                  <span className="text-4xl">{card.emoji}</span>
                  <span className="text-sm">{displayLabel}</span>
                </>
              ) : (
                <span className="text-2xl" aria-hidden="true">?</span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
};

/* ---------------- Game 2: Picture Recall ---------------- */
const PictureRecallGame: React.FC<{
  difficulty: DifficultyLevel;
  language: ReturnType<typeof useLanguage>["language"];
  onProgress: (a: number, m: number, t: number) => void;
  onComplete: (c: boolean, i: boolean, a: number, m: number, t: number) => void;
}> = ({ difficulty, language, onProgress, onComplete }) => {
  const { t } = useLanguage();
  const meta = getLocalizedGameMeta("picture_recall", language);
  const targetCount = difficulty === "easy" ? 3 : difficulty === "medium" ? 4 : 5;
  const targets = useMemo(
    () => shuffleArray(PICTURE_ITEMS).slice(0, targetCount),
    [targetCount]
  );
  const gridOptions = useMemo(() => shuffleArray(PICTURE_ITEMS), []);
  const [phase, setPhase] = useState<"observe" | "recall">("observe");
  const [secondsLeft, setSecondsLeft] = useState(6);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  useEffect(() => {
    onProgress(0, 0, targetCount);
  }, [targetCount, onProgress]);

  useEffect(() => {
    if (phase !== "observe") return;
    if (secondsLeft <= 0) {
      setPhase("recall");
      return;
    }
    const timer = setTimeout(() => setSecondsLeft((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [phase, secondsLeft]);

  const togglePick = (id: string) => {
    const next = selectedIds.includes(id)
      ? selectedIds.filter((x) => x !== id)
      : [...selectedIds, id];
    setSelectedIds(next);
    const targetSet = new Set(targets.map((x) => x.id));
    const hits = next.filter((x) => targetSet.has(x)).length;
    const falsePos = next.filter((x) => !targetSet.has(x)).length;
    onProgress(next.length, Math.max(0, hits - falsePos), targetCount);
  };

  const submitRecall = () => {
    const targetSet = new Set(targets.map((x) => x.id));
    const hits = selectedIds.filter((id) => targetSet.has(id)).length;
    const falsePositives = selectedIds.filter((id) => !targetSet.has(id)).length;
    const netCorrect = Math.max(0, hits - falsePositives);
    onComplete(true, false, selectedIds.length, netCorrect, targetCount);
  };

  return (
    <div className="rounded-3xl bg-white border border-stone-200 p-7 shadow-sm space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-slate-900">
          {meta.title} ({language === "en" ? difficulty : t(difficulty)})
        </h2>
        <p className="text-base text-slate-600">{meta.instructions}</p>
      </div>

      {phase === "observe" ? (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 bg-amber-50 border border-amber-200 rounded-2xl p-4">
            <span className="text-lg font-bold text-amber-950">
              {targetCount} • {secondsLeft}s
            </span>
            <button
              type="button"
              onClick={() => setPhase("recall")}
              className="px-4 py-2 rounded-xl bg-teal-700 text-white font-bold focus:outline-none focus:ring-2 focus:ring-teal-500"
            >
              OK / Ready
            </button>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
            {targets.map((item) => (
              <div
                key={item.id}
                className="rounded-2xl bg-teal-50 border-2 border-teal-200 p-6 text-center space-y-2"
              >
                <div className="text-5xl">{item.emoji}</div>
                <div className="text-lg font-bold text-slate-900">
                  {getSymbolLabel(item.id, language, item.label)}
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          <p className="text-lg text-slate-700 font-medium">
            {meta.instructions} ({selectedIds.length} / {targetCount})
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {gridOptions.map((item) => {
              const picked = selectedIds.includes(item.id);
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={picked}
                  onClick={() => togglePick(item.id)}
                  className={`rounded-2xl border-2 p-5 text-center space-y-2 focus:outline-none focus:ring-2 focus:ring-teal-500 ${
                    picked
                      ? "bg-teal-700 border-teal-800 text-white"
                      : "bg-stone-50 border-stone-300 text-slate-900 hover:bg-stone-100"
                  }`}
                >
                  <div className="text-4xl">{item.emoji}</div>
                  <div className="text-base font-bold">
                    {getSymbolLabel(item.id, language, item.label)}
                  </div>
                </button>
              );
            })}
          </div>
          <button
            type="button"
            disabled={selectedIds.length === 0}
            onClick={submitRecall}
            className="px-8 py-4 rounded-2xl bg-teal-700 text-white font-bold text-xl hover:bg-teal-800 disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-teal-500"
          >
            {t("confirmLabel")}
          </button>
        </div>
      )}
    </div>
  );
};

/* ---------------- Game 3: Number Sequence ---------------- */
const NumberSequenceGame: React.FC<{
  difficulty: DifficultyLevel;
  language: ReturnType<typeof useLanguage>["language"];
  onProgress: (a: number, m: number, t: number) => void;
  onComplete: (c: boolean, i: boolean, a: number, m: number, t: number) => void;
}> = ({ difficulty, language, onProgress, onComplete }) => {
  const { t } = useLanguage();
  const meta = getLocalizedGameMeta("number_sequence", language);
  const length = difficulty === "easy" ? 3 : difficulty === "medium" ? 4 : 6;
  const sequence = useMemo(
    () => Array.from({ length }, () => Math.floor(Math.random() * 9) + 1),
    [length]
  );
  const [showSequence, setShowSequence] = useState(true);
  const [secondsLeft, setSecondsLeft] = useState(5);
  const [entered, setEntered] = useState("");

  useEffect(() => {
    onProgress(0, 0, length);
  }, [length, onProgress]);

  useEffect(() => {
    if (!showSequence) return;
    if (secondsLeft <= 0) {
      setShowSequence(false);
      return;
    }
    const timer = setTimeout(() => setSecondsLeft((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [showSequence, secondsLeft]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = entered.replace(/\s+/g, "");
    if (!cleaned) return;
    let correct = 0;
    for (let i = 0; i < sequence.length; i++) {
      if (cleaned[i] === String(sequence[i])) {
        correct++;
      }
    }
    onComplete(true, false, 1, correct, sequence.length);
  };

  return (
    <div className="rounded-3xl bg-white border border-stone-200 p-7 shadow-sm space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-slate-900">
          {meta.title} ({language === "en" ? difficulty : t(difficulty)})
        </h2>
        <p className="text-base text-slate-600">{meta.instructions}</p>
      </div>

      {showSequence ? (
        <div className="space-y-4 text-center py-6">
          <p className="text-lg text-slate-700 font-semibold">{secondsLeft}s</p>
          <div className="flex justify-center gap-4 flex-wrap">
            {sequence.map((num, idx) => (
              <div
                key={idx}
                className="w-20 h-20 rounded-2xl bg-teal-700 text-white text-4xl font-extrabold flex items-center justify-center"
              >
                {num}
              </div>
            ))}
          </div>
          <button
            type="button"
            onClick={() => setShowSequence(false)}
            className="px-6 py-3 rounded-xl bg-stone-200 text-slate-900 font-bold hover:bg-stone-300 focus:outline-none focus:ring-2 focus:ring-teal-500"
          >
            {t("confirmLabel")}
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-5 max-w-md">
          <label
            htmlFor="number-seq-input"
            className="block text-lg font-bold text-slate-800"
          >
            {meta.instructions} ({sequence.length})
          </label>
          <input
            id="number-seq-input"
            type="text"
            inputMode="numeric"
            value={entered}
            onChange={(e) => setEntered(e.target.value)}
            placeholder={`e.g. ${sequence.map(() => "5").join("")}`}
            className="w-full px-5 py-4 rounded-2xl border-2 border-stone-300 text-3xl tracking-widest font-bold focus:border-teal-700 focus:ring-2 focus:ring-teal-500 focus:outline-none"
          />
          <button
            type="submit"
            disabled={!entered.trim()}
            className="px-8 py-4 rounded-2xl bg-teal-700 text-white font-bold text-xl hover:bg-teal-800 disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-teal-500"
          >
            {t("sendMessage")}
          </button>
        </form>
      )}
    </div>
  );
};

/* ---------------- Game 4: Word Association ---------------- */
const WordAssociationGame: React.FC<{
  difficulty: DifficultyLevel;
  language: ReturnType<typeof useLanguage>["language"];
  onProgress: (a: number, m: number, t: number) => void;
  onComplete: (c: boolean, i: boolean, a: number, m: number, t: number) => void;
}> = ({ difficulty, language, onProgress, onComplete }) => {
  const { t } = useLanguage();
  const meta = getLocalizedGameMeta("word_association", language);
  const count = difficulty === "easy" ? 3 : difficulty === "medium" ? 4 : 6;
  const items = useMemo(() => {
    const prompts = getLocalizedWordPrompts(language);
    return shuffleArray(prompts)
      .slice(0, count)
      .map((item) => ({ ...item, options: shuffleArray(item.options) }));
  }, [count, language]);
  const [index, setIndex] = useState(0);
  const [correct, setCorrect] = useState(0);
  const [attempts, setAttempts] = useState(0);
  const [customWord, setCustomWord] = useState("");

  useEffect(() => {
    setIndex(0);
    setCorrect(0);
    setAttempts(0);
    onProgress(0, 0, items.length);
  }, [items.length, language, onProgress]);

  const current = items[index] || items[0];

  const handleChoice = (choice: string, isCustom = false) => {
    const clean = choice.trim();
    if (!clean) return;
    const nextAttempts = attempts + 1;
    const isHit = isCustom
      ? clean.length >= 2
      : clean.toLowerCase() === current.answer.toLowerCase();
    const nextCorrect = isHit ? correct + 1 : correct;
    setAttempts(nextAttempts);
    setCorrect(nextCorrect);
    setCustomWord("");
    onProgress(nextAttempts, nextCorrect, items.length);

    if (index + 1 >= items.length) {
      onComplete(true, false, nextAttempts, nextCorrect, items.length);
    } else {
      setIndex(index + 1);
    }
  };

  return (
    <div className="rounded-3xl bg-white border border-stone-200 p-7 shadow-sm space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold text-slate-900">
          {meta.title} ({language === "en" ? difficulty : t(difficulty)})
        </h2>
        <span className="font-bold text-teal-800 text-lg">
          {index + 1} / {items.length}
        </span>
      </div>

      <div className="rounded-2xl bg-teal-50 border border-teal-200 p-6 text-center">
        <p className="text-base text-teal-900 font-semibold">{meta.instructions}</p>
        <div className="text-4xl font-extrabold text-slate-900 mt-2">
          {current.word}
        </div>
      </div>

      <div className="grid sm:grid-cols-2 gap-4">
        {current.options.map((opt) => (
          <button
            key={opt}
            type="button"
            onClick={() => handleChoice(opt, false)}
            className="p-5 rounded-2xl border-2 border-stone-300 bg-white text-xl font-bold text-slate-900 hover:border-teal-700 hover:bg-teal-50 focus:outline-none focus:ring-2 focus:ring-teal-500"
          >
            {opt}
          </button>
        ))}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (customWord.trim().length >= 2) handleChoice(customWord, true);
        }}
        className="flex flex-col sm:flex-row gap-3 pt-2 border-t border-stone-100"
      >
        <input
          type="text"
          aria-label="Custom related word"
          value={customWord}
          onChange={(e) => setCustomWord(e.target.value)}
          placeholder="Use your own word..."
          className="flex-1 px-4 py-3 rounded-xl border border-stone-300 text-lg focus:border-teal-700 focus:ring-2 focus:ring-teal-500 focus:outline-none"
        />
        <button
          type="submit"
          disabled={customWord.trim().length < 2}
          className="px-6 py-3 rounded-xl bg-indigo-700 text-white font-bold disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-indigo-500"
        >
          Use My Word
        </button>
      </form>
    </div>
  );
};
