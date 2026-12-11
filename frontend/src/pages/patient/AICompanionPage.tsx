import React, { useEffect, useState } from "react";
import {
  Bot,
  Mic,
  MicOff,
  Send,
  ShieldCheck,
  Sparkles,
  Volume2,
} from "lucide-react";
import { agentsApi, conversationsApi } from "../../services/api";
import type {
  AgentExecutionSummary,
  GroundedMemorySource,
  SupportedLanguage,
} from "../../types";
import { useAuth } from "../../context/AuthContext";
import { useLanguage } from "../../context/LanguageContext";
import { AgentActivityPanel } from "../../components/AgentActivityPanel";
import { DemoProfileNotice } from "../../components/DemoProfileNotice";
import {
  getVoiceAvailability,
  isSpeechRecognitionSupported,
  isSpeechSynthesisSupported,
  speakText,
  startVoiceListening,
} from "../../utils/speech";

interface ChatTurn {
  role: "user" | "assistant";
  content: string;
  agentName?: string | null;
  sources?: GroundedMemorySource[];
  isWelcome?: boolean;
}

const QUICK_PROMPTS_BY_LANG: Record<SupportedLanguage, string[]> = {
  en: [
    "What was my favourite hobby?",
    "Tell me about the spring festival memory",
    "What cognitive game should I play today?",
    "What upcoming reminders do I have?",
    "I am feeling a little lonely today.",
  ],
  hi: [
    "मेरा पसंदीदा शौक क्या था?",
    "वसंत उत्सव की याद के बारे में बताइए",
    "आज मुझे कौन सा खेल खेलना चाहिए?",
    "मेरे आगामी रिमाइंडर क्या हैं?",
    "आज मुझे थोड़ा अकेलापन लग रहा है।",
  ],
  as: [
    "মোৰ প্ৰিয় চখ কি আছিল?",
    "বসন্ত উৎসৱৰ স্মৃতিৰ বিষয়ে কওক",
    "আজি মই কি খেল খেলিব লাগে?",
    "মোৰ আগন্তুক সোঁৱৰণীবোৰ কি?",
    "আজি মোৰ অলপ অকলশৰীয়া লাগিছে।",
  ],
  bn: [
    "আমার প্রিয় শখ কী ছিল?",
    "বসন্ত উৎসবের স্মৃতি সম্পর্কে বলুন",
    "আজ আমার কোন খেলা খেলা উচিত?",
    "আমার আসন্ন রিমাইন্ডারগুলো কী?",
    "আজ একটু একাকী লাগছে।",
  ],
  mni: [
    "ঐহাক্কী খ্বাইদগী পামজবা হবি করি ওইরম্বগে?",
    "য়েনিংথা কুম্মৈগী নিংশিংবা হায়বীয়ু",
    "ঙসি ঐহাক্না করি শান্নবা শান্নগনি?",
    "ঐহাক্কী লাক্কদবা রিমাইন্দরশিং করিনো?",
    "ঙসি ঐহাক খরা য়াম্না নোংজবা ফাওরি।",
  ],
  brx: [
    "आंनि मोजां मोनथाव मावथाया मा मोन?",
    "फोरबोनि गोसोखांनायखौ खिन्था",
    "दिनै आं मा गेम गेलेनांगौ?",
    "आंनि फैगौ गोसोखांहोनायफोर मा दं?",
    "दिनै आं एसे हारसिं मोनदों।",
  ],
  kha: [
    "Kaei ka kam ba nga ieid eh ban leh?",
    "Iathuh ia nga shaphang ka jingkynmaw festival",
    "Kano ka jinglehkai ba nga dei ban lehkai mynta?",
    "Kiei ki jingpynkynmaw ba ngan ioh?",
    "Nga sngew marwei khyndiat mynta ka sngi.",
  ],
  grt: [
    "Angni namnikgipa kamara mai?",
    "Kusi man·ani gisik ra·aniko aganbo",
    "Da·alo anga ma kal·aniko kal·gen?",
    "Angni re·bagipa gisik ra·atanirang mai?",
    "Da·alo anga saksa dongengani gita man·a.",
  ],
  lus: [
    "Ka thil tih nuam ber kha eng nge ni?",
    "Thal kut hriatrengna kha min hrilh teh",
    "Vawiinah eng infiamna nge ka khelh ang?",
    "Hriattirna lo awm tur engte nge ka neih?",
    "Vawiinah ka khua a har deuh tlat mai.",
  ],
};

export const AICompanionPage: React.FC = () => {
  const { user } = useAuth();
  const { language, t } = useLanguage();
  const [messages, setMessages] = useState<ChatTurn[]>([
    {
      role: "assistant",
      content: t("companionWelcome"),
      agentName: "conversation_agent",
      isWelcome: true,
    },
  ]);
  const [conversationId, setConversationId] = useState<string | undefined>(undefined);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [listening, setListening] = useState(false);
  const [voiceNote, setVoiceNote] = useState("");
  const [summary, setSummary] = useState<AgentExecutionSummary | null>(null);
  const [stopListeningFn, setStopListeningFn] = useState<(() => void) | null>(null);

  // Update the welcome greeting cleanly when user toggles language before starting conversation
  useEffect(() => {
    setMessages((prev) =>
      prev.map((m) => (m.isWelcome ? { ...m, content: t("companionWelcome") } : m))
    );
  }, [language, t]);

  useEffect(() => {
    conversationsApi
      .list()
      .then((convs) => {
        if (convs.length > 0 && convs[0].messages.length > 0) {
          setConversationId(convs[0].id);
          setMessages(
            convs[0].messages.map((m) => ({
              role: m.role === "user" ? "user" : "assistant",
              content: m.content,
              agentName: m.agent_name,
            }))
          );
        }
      })
      .catch(() => null);
  }, []);

  const sendMessage = async (textToSend?: string) => {
    const trimmed = (textToSend ?? input).trim();
    if (!trimmed || sending) return;

    setMessages((prev) => [...prev, { role: "user", content: trimmed }]);
    if (!textToSend) setInput("");
    setSending(true);
    setVoiceNote("");

    try {
      const resp = await agentsApi.chat({
        message: trimmed,
        conversation_id: conversationId,
        language,
      });
      setConversationId(resp.conversation_id);
      setSummary(resp.execution_summary);
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: resp.reply,
          agentName: resp.execution_summary.selected_agent,
          sources: resp.execution_summary.grounded_sources,
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: t("errorLoadDashboard"),
          agentName: "error_recovery",
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  const voiceAvail = getVoiceAvailability(language);

  const toggleVoice = () => {
    if (listening && stopListeningFn) {
      stopListeningFn();
      setListening(false);
      return;
    }
    if (!voiceAvail.sttSupported) {
      setVoiceNote(t("voiceUnavailableNotice"));
      return;
    }
    setVoiceNote("");
    setListening(true);
    const stopper = startVoiceListening(
      language,
      (transcript) => {
        setInput(transcript);
        setVoiceNote(transcript);
      },
      (errMsg) => setVoiceNote(errMsg),
      () => setListening(false)
    );
    if (stopper) {
      setStopListeningFn(() => stopper);
    }
  };

  const handleReadAloud = (text: string) => {
    const spoke = speakText(text, language);
    if (!spoke) {
      setVoiceNote(t("voiceUnavailableNotice"));
    }
  };

  const quickPrompts = QUICK_PROMPTS_BY_LANG[language] || QUICK_PROMPTS_BY_LANG.en;

  return (
    <div className="space-y-5">
      <DemoProfileNotice show={Boolean(user?.is_synthetic_demo)} />

      <div className="grid lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-7 bg-white rounded-3xl border border-sky-200 p-6 shadow-sm flex flex-col gap-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-[#0f2537] text-teal-300 flex items-center justify-center">
                <Bot className="w-6 h-6" />
              </div>
              <div>
                <h2 className="text-2xl font-extrabold text-[#0f2537]">
                  {t("companionTitle")}
                </h2>
                <p className="text-xs sm:text-sm text-slate-600">
                  {t("companionSubtitle")}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {sending && (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-sky-50 border border-sky-200 text-sky-900 text-xs font-bold">
                  <Sparkles className="w-3.5 h-3.5 animate-pulse text-teal-700" />
                  <span>{t("routingAgent")}</span>
                </span>
              )}
              <button
                type="button"
                onClick={() => {
                  setConversationId(undefined);
                  setSummary(null);
                  setVoiceNote("");
                  setMessages([
                    {
                      role: "assistant",
                      content: t("companionWelcome"),
                      agentName: "conversation_agent",
                      isWelcome: true,
                    },
                  ]);
                }}
                className="px-3.5 py-2 rounded-xl border border-sky-200 bg-sky-50 text-[#0f2537] text-xs font-bold hover:bg-sky-100 focus:outline-none focus:ring-2 focus:ring-teal-500"
              >
                {t("newConversation")}
              </button>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {quickPrompts.map((qp) => (
              <button
                key={qp}
                type="button"
                onClick={() => sendMessage(qp)}
                className="text-xs px-3 py-1.5 rounded-full bg-sky-50 text-sky-900 border border-sky-200 font-semibold hover:bg-sky-100"
              >
                {qp}
              </button>
            ))}
          </div>

          <div className="space-y-4 max-h-[450px] overflow-y-auto pr-1">
            {messages.map((m, idx) => (
              <div
                key={idx}
                className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}
              >
                <div
                  className={`max-w-[88%] rounded-2xl p-4 sm:p-5 text-base sm:text-lg leading-relaxed ${
                    m.role === "user"
                      ? "bg-[#0f2537] text-white shadow-xs"
                      : "bg-[#f4f8fc] text-slate-900 border border-sky-100"
                  }`}
                >
                  {m.role === "assistant" && m.sources && m.sources.length > 0 && (
                    <div className="mb-2.5 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-teal-100 text-teal-950 text-xs font-bold">
                      <ShieldCheck className="w-3.5 h-3.5 text-teal-700" />
                      <span>{t("groundedSources")}</span>
                    </div>
                  )}

                  <p>{m.content}</p>

                  {m.role === "assistant" && m.sources && m.sources.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {m.sources.map((src) => (
                        <span
                          key={src.memory_id}
                          className="text-xs px-2.5 py-1 rounded-lg bg-white border border-teal-200 text-teal-900 font-semibold"
                        >
                          {src.title} ({src.score.toFixed(2)})
                        </span>
                      ))}
                    </div>
                  )}

                  {m.role === "assistant" && (
                    <div className="flex items-center justify-between gap-3 mt-3 pt-2 border-t border-sky-200/70 text-xs text-slate-600">
                      <span className="font-medium">
                        Agent: <strong>{m.agentName || "conversation_agent"}</strong>
                      </span>
                      {isSpeechSynthesisSupported() && (
                        <button
                          type="button"
                          onClick={() => handleReadAloud(m.content)}
                          className="inline-flex items-center gap-1 font-bold text-teal-800 hover:underline"
                        >
                          <Volume2 className="w-4 h-4" />
                          <span>{t("readAloud")}</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            ))}

            {sending && (
              <div className="flex justify-start">
                <div className="rounded-2xl bg-[#f4f8fc] border border-sky-100 px-4 py-3 text-sm text-slate-600 font-medium">
                  {t("searching")}
                </div>
              </div>
            )}
          </div>

          {voiceNote && (
            <div className="text-sm rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2 text-amber-950">
              {voiceNote}
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage();
            }}
            className="flex flex-col sm:flex-row gap-3 pt-2"
          >
            <input
              type="text"
              aria-label={t("typePlaceholder")}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={t("typePlaceholder")}
              className="flex-1 px-4 py-3.5 rounded-2xl border border-slate-300 text-base sm:text-lg focus:border-teal-700 focus:ring-2 focus:ring-teal-500 focus:outline-none"
            />
            <div className="flex gap-2">
              {(isSpeechRecognitionSupported() || voiceAvail.requiresExternalProvider) && (
                <button
                  type="button"
                  onClick={toggleVoice}
                  className={`px-4 py-3.5 rounded-2xl font-bold text-base flex items-center gap-2 focus:outline-none focus:ring-2 focus:ring-teal-500 ${
                    listening
                      ? "bg-rose-600 text-white"
                      : "bg-sky-50 border border-sky-200 text-sky-900 hover:bg-sky-100"
                  }`}
                >
                  {listening ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
                  <span>{listening ? t("listening") : t("speakPrompt")}</span>
                </button>
              )}
              <button
                type="submit"
                disabled={sending || !input.trim()}
                className="px-6 py-3.5 rounded-2xl bg-teal-700 text-white font-bold text-base sm:text-lg flex items-center gap-2 hover:bg-teal-800 disabled:opacity-60 shadow-xs focus:outline-none focus:ring-2 focus:ring-teal-500"
              >
                <Send className="w-5 h-5" />
                <span>{t("sendMessage")}</span>
              </button>
            </div>
          </form>
        </section>

        <section className="lg:col-span-5">
          <AgentActivityPanel summary={summary} />
        </section>
      </div>
    </div>
  );
};
