import React, { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Gamepad2, Sparkles } from "lucide-react";
import { agentsApi, gamesApi } from "../../services/api";
import type { DifficultyLevel, GameCatalogItem } from "../../types";
import { useLanguage } from "../../context/LanguageContext";
import { getLocalizedGameMeta } from "../../utils/gameTranslations";
import { LoadingState } from "../../components/LoadingState";
import { ErrorState } from "../../components/ErrorState";

export const CognitiveGamesPage: React.FC = () => {
  const { language, t } = useLanguage();
  const navigate = useNavigate();
  const [catalog, setCatalog] = useState<GameCatalogItem[]>([]);
  const [difficulty, setDifficulty] = useState<DifficultyLevel>("easy");
  const [aiRecommendation, setAiRecommendation] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [asking, setAsking] = useState(false);

  const loadCatalog = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await gamesApi.catalog();
      setCatalog(data);
    } catch {
      setError(t("errorLoadGames"));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    loadCatalog();
  }, [loadCatalog]);

  const askRecommendation = async () => {
    setAsking(true);
    try {
      const res = await agentsApi.chat({
        message: "What cognitive game should I play today?",
        language,
      });
      setAiRecommendation(res.reply);
    } catch {
      setAiRecommendation(t("errorLoadGames"));
    } finally {
      setAsking(false);
    }
  };

  if (loading) return <LoadingState />;
  if (error) return <ErrorState message={error} onRetry={loadCatalog} />;

  return (
    <div className="space-y-8">
      <section className="rounded-3xl bg-white border border-sky-100 p-6 shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-3xl font-extrabold text-[#0f2537] flex items-center gap-2.5">
            <Gamepad2 className="w-8 h-8 text-teal-700" />
            <span>{t("gamesHubTitle")}</span>
          </h2>
          <p className="text-base text-slate-600 mt-1">{t("gamesSubtitle")}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <span className="font-bold text-slate-800 mr-1">{t("difficultyLabel")}:</span>
          {(["easy", "medium", "hard"] as DifficultyLevel[]).map((level) => (
            <button
              key={level}
              type="button"
              onClick={() => setDifficulty(level)}
              className={`px-4 py-2.5 rounded-xl font-bold text-base focus:outline-none focus:ring-2 focus:ring-teal-500 ${
                difficulty === level
                  ? "bg-teal-700 text-white shadow-xs"
                  : "bg-sky-50 text-slate-800 border border-sky-100 hover:bg-sky-100"
              }`}
            >
              {language === "en" ? level : t(level)}
            </button>
          ))}
        </div>
      </section>

      <section className="rounded-3xl bg-sky-50 border border-sky-200 p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="font-bold text-[#0f2537] flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-teal-700" />
            <span>{t("needHelpGame")}</span>
          </div>
          <p className="text-base text-slate-700">
            {aiRecommendation || t("suggestGamePrompt")}
          </p>
        </div>
        <button
          type="button"
          onClick={askRecommendation}
          disabled={asking}
          className="px-5 py-3 rounded-xl bg-[#0f2537] text-white font-bold text-base hover:bg-slate-800 shrink-0 disabled:opacity-60 focus:outline-none focus:ring-2 focus:ring-teal-500"
        >
          {asking ? t("askingAgent") : t("suggestGameBtn")}
        </button>
      </section>

      <section className="grid md:grid-cols-2 gap-6">
        {catalog.map((game) => {
          const localized = getLocalizedGameMeta(game.game_type, language, game);
          return (
            <div
              key={game.game_type}
              className="rounded-3xl bg-white border border-sky-100 p-7 shadow-sm hover:border-teal-300 flex flex-col justify-between gap-5"
            >
              <div className="space-y-2">
                <h3 className="text-2xl font-bold text-[#0f2537]">{localized.title}</h3>
                <p className="text-lg text-slate-700">{localized.description}</p>
                <p className="text-sm text-slate-500 pt-1">{localized.instructions}</p>
              </div>
              <button
                type="button"
                onClick={() =>
                  navigate(`/patient/games/${game.game_type}?difficulty=${difficulty}`)
                }
                className="w-full py-4 rounded-2xl bg-teal-700 text-white font-bold text-xl hover:bg-teal-800 shadow-xs focus:outline-none focus:ring-2 focus:ring-teal-500"
              >
                {t("playButton")} {localized.title} ({language === "en" ? difficulty : t(difficulty)})
              </button>
            </div>
          );
        })}
      </section>
    </div>
  );
};
