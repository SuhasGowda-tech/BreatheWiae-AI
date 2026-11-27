import { Fragment, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  Bot,
  ChevronDown,
  ChevronUp,
  Globe,
  Loader2,
  Mic,
  MicOff,
  RotateCcw,
  Send,
  Sparkles,
  User,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { getAqiCategory } from '../data/demoAirQualityData';
import {
  ChatMessage,
  DataModeId,
  DataProvenance,
  HourlyPoint,
  KnowledgeSourceReference,
  PollutantReading,
  ScheduleActivity,
  UrbanLocationDemo,
  WeatherSnapshot,
} from '../types/airQuality';
import {
  LanguageCode,
  SUPPORTED_LANGUAGES,
  getStoredLanguage,
  setStoredLanguage,
} from '../utils/translations';

interface BreatheWiseAssistantDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  selectedCity: UrbanLocationDemo;
  cityAqi: number;
  dominantPollutant: string;
  scenarioLabel: string;
  dataMode: DataModeId;
  provenance: DataProvenance;
  weather: WeatherSnapshot;
  pollutants: PollutantReading[];
  hourlyTrend: HourlyPoint[];
  plannerActivities: ScheduleActivity[];
  simulatorContext: {
    scenarioTitle: string;
    preference: string;
    topOptionTitle: string;
    topOptionAqi: number;
  };
}

const STARTER_PROMPTS_BY_LANG: Record<LanguageCode, string[]> = {
  en: [
    "Explain today's AQI in simple language",
    'Why is PM2.5 dangerous for lungs?',
    'What does CPCB say about temperature inversion?',
    'Compare my commute options right now',
    'How effective is an N95 mask against PM2.5?',
  ],
  hi: [
    'आज की वायु गुणवत्ता (AQI) आसान भाषा में समझाएं',
    'PM2.5 फेफड़ों के लिए क्यों खतरनाक है?',
    'तापमान व्युत्क्रमण (Temperature Inversion) क्या है?',
    'मेरे आवागमन (कम्यूट) के सुरक्षित विकल्प क्या हैं?',
    'N95 मास्क वायु प्रदूषण से कितनी सुरक्षा देता है?',
  ],
  kn: [
    'ಇಂದಿನ ವಾಯು ಗುಣಮಟ್ಟವನ್ನು ಸರಳವಾಗಿ ವಿವರಿಸಿ',
    'PM2.5 ಶ್ವಾಸಕೋಶಕ್ಕೆ ಏಕೆ ಹಾನಿಕಾರಕ?',
    'ತಾಪಮಾನ ವಿಲೋಮ (Temperature Inversion) ಎಂದರೇನು?',
    'ನನ್ನ ಪ್ರಯಾಣಕ್ಕೆ ಸುರಕ್ಷಿತ ಮಾರ್ಗಗಳು ಯಾವುವು?',
    'N95 ಮಾಸ್ಕ್ PM2.5 ವಿರುದ್ಧ ಎಷ್ಟು ಪರಿಣಾಮಕಾರಿ?',
  ],
  ta: [
    'இன்றைய காற்றின் தரத்தை எளிய தமிழில் விளக்குக',
    'PM2.5 நுரையீரலுக்கு ஏன் ஆபத்தானது?',
    'வெப்பநிலை தலைகீழ் மாற்றம் (Inversion) என்றால் என்ன?',
    'எனது பயணத்திற்கான பாதுகாப்பான வழிகள் யாவை?',
    'N95 முகக்கவசம் எவ்வளவு பயனுள்ளதாக இருக்கும்?',
  ],
  te: [
    'ఈరోజు గాలి నాణ్యతను సరళంగా వివరించండి',
    'PM2.5 ఊపిరితిత్తులకు ఎందుకు ప్రమాదకరం?',
    'ఉష్ణోగ్రత విలోమం (Inversion) అంటే ఏమిటి?',
    'నా ప్రయాణానికి సురక్షితమైన మార్గాలు ఏమిటి?',
    'N95 మాస్క్ ఎంత వరకు రక్షణ ఇస్తుంది?',
  ],
  ml: [
    'ഇന്നത്തെ വായു ഗുണനിലവാരം ലളിതമായി വിശദീകരിക്കുക',
    'PM2.5 ശ്വാസകോശത്തിന് ദോഷകരമാകുന്നത് എന്തുകൊണ്ട്?',
    'താപനില വിപരീതം (Temperature Inversion) എന്താണ്?',
    'സുരക്ഷിതമായ യാത്രാ മാർഗ്ഗങ്ങൾ ഏതെല്ലാം?',
    'N95 മാസ്ക് എത്രത്തോളം സംരക്ഷണം നൽകുന്നു?',
  ],
  mr: [
    'आजच्या हवेची गुणवत्ता (AQI) सोप्या भाषेत समजावून सांगा',
    'PM2.5 फुफ्फुसांसाठी का घातक आहे?',
    'तापमान व्यस्तता (Temperature Inversion) म्हणजे काय?',
    'प्रवासासाठी कोणते सुरक्षित पर्याय आहेत?',
    'N95 मास्क हवेतील प्रदूषणापासून किती संरक्षण देतो?',
  ],
};

function renderRichLines(text: string) {
  return text.split(/\n{2,}/).map((block, idx) => (
    <p key={idx} className="leading-relaxed">
      {block.split('\n').map((line, lIdx) => {
        const parts = line.split(/(\*\*[^*]+\*\*)/g);
        return (
          <Fragment key={lIdx}>
            {lIdx > 0 && <br />}
            {parts.map((part, pIdx) =>
              part.startsWith('**') && part.endsWith('**') && part.length > 4 ? (
                <strong key={pIdx} className="font-semibold text-white">
                  {part.slice(2, -2)}
                </strong>
              ) : (
                <Fragment key={pIdx}>{part}</Fragment>
              )
            )}
          </Fragment>
        );
      })}
    </p>
  ));
}

export function BreatheWiseAssistantDrawer({
  isOpen,
  onClose,
  selectedCity,
  cityAqi,
  dominantPollutant,
  scenarioLabel,
  dataMode,
  provenance,
  weather,
  pollutants,
  hourlyTrend,
  plannerActivities,
  simulatorContext,
}: BreatheWiseAssistantDrawerProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [followUps, setFollowUps] = useState<string[]>([]);
  const [inputVal, setInputVal] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [lastFailedPrompt, setLastFailedPrompt] = useState<string | null>(null);

  // Multilingual State
  const [selectedLanguage, setSelectedLanguage] = useState<LanguageCode>(() => getStoredLanguage());

  // Web Speech API STT State
  const [isListening, setIsListening] = useState(false);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const recognitionRef = useRef<any>(null);

  // Web Speech API TTS State
  const [playingMessageId, setPlayingMessageId] = useState<string | null>(null);

  // Expandable RAG sources tracking
  const [expandedSourceMsgId, setExpandedSourceMsgId] = useState<string | null>(null);

  const scrollEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 120);
    }
  }, [isOpen]);

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  // Clean up audio playback when component unmounts or drawer closes
  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // Ignore abort errors
        }
      }
    };
  }, []);

  const handleLanguageChange = (lang: LanguageCode) => {
    setSelectedLanguage(lang);
    setStoredLanguage(lang);
    if (playingMessageId && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      setPlayingMessageId(null);
    }
  };

  const currentLangOption =
    SUPPORTED_LANGUAGES.find((l) => l.code === selectedLanguage) || SUPPORTED_LANGUAGES[0];

  // Speech-to-Text Toggle
  const toggleListening = () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const win = window as any;
    const SpeechRecognitionConstructor = win.SpeechRecognition || win.webkitSpeechRecognition;

    if (!SpeechRecognitionConstructor) {
      setErrorMsg('Voice input is not supported in this browser. Please type your query in the box.');
      return;
    }

    if (isListening) {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // ignore
        }
      }
      setIsListening(false);
      return;
    }

    try {
      const recognition = new SpeechRecognitionConstructor();
      recognition.continuous = false;
      recognition.interimResults = false;
      recognition.lang = currentLangOption.speechCode || 'en-IN';

      recognition.onstart = () => {
        setIsListening(true);
        setErrorMsg(null);
      };

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      recognition.onresult = (event: any) => {
        const transcript = event.results?.[0]?.[0]?.transcript || '';
        if (transcript.trim()) {
          setInputVal((prev) => (prev ? `${prev} ${transcript.trim()}` : transcript.trim()));
        }
      };

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      recognition.onerror = (event: any) => {
        setIsListening(false);
        if (event.error === 'not-allowed') {
          setErrorMsg('Microphone access was denied. Please allow microphone permissions in browser.');
        } else if (event.error !== 'aborted') {
          setErrorMsg(`Voice recognition notice: ${event.error}. You can also type directly.`);
        }
      };

      recognition.onend = () => {
        setIsListening(false);
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch {
      setIsListening(false);
      setErrorMsg('Unable to initialize microphone input. Please type your question.');
    }
  };

  // Text-to-Speech Toggle
  const toggleSpeak = (msgId: string, text: string) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      setErrorMsg('Text-to-speech audio playback is not supported in this browser.');
      return;
    }

    if (playingMessageId === msgId) {
      window.speechSynthesis.cancel();
      setPlayingMessageId(null);
      return;
    }

    window.speechSynthesis.cancel();
    const cleanText = text.replace(/[*_#`[\]()]/g, ' ').replace(/\s+/g, ' ').trim();
    const utterance = new SpeechSynthesisUtterance(cleanText);
    utterance.lang = currentLangOption.speechCode || 'en-IN';
    utterance.rate = 0.95;

    utterance.onend = () => {
      setPlayingMessageId(null);
    };

    utterance.onerror = () => {
      setPlayingMessageId(null);
    };

    setPlayingMessageId(msgId);
    window.speechSynthesis.speak(utterance);
  };

  if (!isOpen) return null;

  const category = getAqiCategory(cityAqi);
  const sortedByAqi = [...hourlyTrend].sort((a, b) => a.aqi - b.aqi);
  const cleanestPt = sortedByAqi[0];
  const peakPt = sortedByAqi[sortedByAqi.length - 1];

  const starterPrompts = STARTER_PROMPTS_BY_LANG[selectedLanguage] || STARTER_PROMPTS_BY_LANG.en;

  const sendQuestion = async (rawText: string) => {
    const trimmed = rawText.trim();
    if (!trimmed) {
      setErrorMsg('Please enter a question about air quality, pollutants, or your schedule.');
      return;
    }
    if (trimmed.length > 1500) {
      setErrorMsg('Keep your question under 1,500 characters.');
      return;
    }

    if (isListening && recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
      setIsListening(false);
    }

    setErrorMsg(null);
    setLastFailedPrompt(null);

    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: trimmed,
      timestamp: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
      language: selectedLanguage,
    };

    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInputVal('');
    setLoading(true);

    try {
      const response = await fetch('/api/assistant/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: trimmed,
          history: messages.map((m) => ({ role: m.role, content: m.content })),
          language: selectedLanguage,
          context: {
            locationName: `${selectedCity.city}, ${selectedCity.district}`,
            region: selectedCity.state,
            aqi: cityAqi,
            category: category.label,
            dominantPollutant,
            scenarioLabel,
            dataMode:
              provenance.status === 'live_verified'
                ? 'Live Verified Data (CPCB NAQI)'
                : provenance.status === 'historical_verified'
                ? 'Historical Verified Data (CPCB NAQI)'
                : provenance.status === 'fallback_demo'
                ? `Simulated Demo Fallback (${dataMode} unavailable)`
                : 'Simulated Demo Data (CPCB NAQI)',
            providerName: provenance.providerName,
            observedAt: provenance.observedAtDisplay,
            emergencyModeActive: cityAqi >= 201,
            weather: {
              tempC: weather.tempC,
              humidityPct: weather.humidityPct,
              windKmh: weather.windKmh,
            },
            pollutants: pollutants.map((p) => ({
              key: p.key,
              label: p.symbol,
              value: p.value,
              unit: p.unit,
              subIndexAqi: p.subIndexAqi,
            })),
            hourlyHighlights: {
              cleanestWindow: cleanestPt
                ? `${cleanestPt.hourLabel} (NAQI ${cleanestPt.aqi})`
                : undefined,
              peakWindow: peakPt ? `${peakPt.hourLabel} (NAQI ${peakPt.aqi})` : undefined,
            },
            plannerActivities: plannerActivities.map((a) => ({
              title: a.title,
              timeSlot: a.timeSlot,
              environment: a.environment,
              transportMethod: a.transportMethod,
              timeConstraint: a.timeConstraint,
            })),
            simulatorSummary: simulatorContext,
          },
        }),
      });

      const data = (await response.json()) as {
        reply?: string;
        followUps?: string[];
        sources?: KnowledgeSourceReference[];
        language?: string;
        error?: string;
      };

      if (!response.ok || !data.reply) {
        throw new Error(data.error || 'Unable to reach BreatheWise AI Assistant.');
      }

      const aiMsg: ChatMessage = {
        id: `ai-${Date.now()}`,
        role: 'assistant',
        content: data.reply,
        timestamp: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
        sources: Array.isArray(data.sources) && data.sources.length > 0 ? data.sources : undefined,
        language: data.language || selectedLanguage,
      };

      setMessages((prev) => [...prev, aiMsg]);
      setFollowUps(Array.isArray(data.followUps) ? data.followUps : []);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unable to reach BreatheWise AI Assistant.';
      setErrorMsg(msg);
      setLastFailedPrompt(trimmed);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="assistant-drawer-heading"
      className="fixed inset-0 z-50 flex justify-end bg-black/70 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex h-full w-full max-w-lg flex-col border-l border-cyan-400/20 bg-[#080e18] shadow-2xl">
        {/* Header */}
        <div className="border-b border-slate-800 px-5 py-4 space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 text-xs font-mono font-semibold text-cyan-300">
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                <span>BreatheWise AI Assistant · RAG &amp; Multilingual</span>
              </div>
              <h2 id="assistant-drawer-heading" className="mt-1 font-display text-lg font-bold text-white">
                Air Quality &amp; Activity Assistant
              </h2>
              <p className="mt-0.5 text-xs text-slate-400">
                Active Context: <span className="text-slate-200 font-medium">{selectedCity.city}</span> ·{' '}
                {provenance.status === 'live_verified'
                  ? 'Live Verified NAQI'
                  : provenance.status === 'historical_verified'
                  ? 'Historical Verified NAQI'
                  : 'Demo NAQI'}{' '}
                <span className={`font-mono font-semibold tabular-nums ${category.textClass}`}>
                  {cityAqi} ({category.shortLabel})
                </span>{' '}
                · {dominantPollutant}
              </p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {messages.length > 0 && (
                <button
                  type="button"
                  aria-label="Reset conversation"
                  onClick={() => {
                    setMessages([]);
                    setFollowUps([]);
                    setErrorMsg(null);
                    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
                      window.speechSynthesis.cancel();
                    }
                    setPlayingMessageId(null);
                  }}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-700 bg-slate-900 text-slate-300 hover:text-white cursor-pointer"
                  title="Clear chat"
                >
                  <RotateCcw className="h-4 w-4" />
                </button>
              )}
              <button
                type="button"
                aria-label="Close AI Assistant"
                onClick={onClose}
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-700 bg-slate-900 text-slate-300 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Language Selector Strip */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/80 pt-2.5">
            <div className="flex items-center gap-1.5 text-xs text-slate-400">
              <Globe className="h-3.5 w-3.5 text-cyan-400" aria-hidden="true" />
              <span>Language:</span>
            </div>
            <div className="flex flex-wrap items-center gap-1">
              {SUPPORTED_LANGUAGES.map((lang) => (
                <button
                  key={lang.code}
                  type="button"
                  onClick={() => handleLanguageChange(lang.code)}
                  className={`rounded-md px-2 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                    selectedLanguage === lang.code
                      ? 'bg-cyan-500/25 border border-cyan-400/60 text-cyan-200 font-semibold'
                      : 'border border-slate-800 bg-slate-950/80 text-slate-400 hover:text-white hover:border-slate-700'
                  }`}
                  title={`${lang.label} (${lang.nativeLabel})`}
                >
                  {lang.nativeLabel}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Message Stream */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          {messages.length === 0 && (
            <div className="space-y-4">
              <div className="rounded-xl border border-slate-700/60 bg-slate-900/70 p-4 text-xs leading-relaxed text-slate-300 space-y-2">
                <p className="font-semibold text-emerald-300">
                  Grounding with CPCB NAQI &amp; Authoritative Environmental RAG:
                </p>
                <p>
                  I can see <strong className="text-white">{selectedCity.city}</strong>&apos;s active pollutant mix, diurnal trend, your{' '}
                  <strong className="text-white">{plannerActivities.length} planned activities</strong>, and cross-reference official CPCB, WHO, MoEFCC, and atmospheric inversion science.
                </p>
                <p className="text-slate-400">
                  Note: Answers are grounded in published environmental science standards, not medical diagnoses.
                </p>
              </div>

              <div>
                <p className="mb-2 text-xs font-medium text-slate-400">
                  Suggested questions in {currentLangOption.nativeLabel}:
                </p>
                <div className="flex flex-col gap-2">
                  {starterPrompts.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => void sendQuestion(prompt)}
                      className="rounded-xl border border-slate-700/70 bg-slate-900/80 px-3.5 py-2.5 text-left text-xs font-medium text-slate-200 transition-colors hover:border-cyan-400/50 hover:bg-slate-800 cursor-pointer"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex gap-2.5 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              {msg.role === 'assistant' && (
                <div className="mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-cyan-400/30 bg-cyan-500/15 text-cyan-300">
                  <Bot className="h-4 w-4" aria-hidden="true" />
                </div>
              )}

              <div
                className={`max-w-[85%] rounded-2xl px-4 py-3 text-xs sm:text-sm space-y-2 ${
                  msg.role === 'user'
                    ? 'bg-emerald-500/20 border border-emerald-400/35 text-slate-100'
                    : 'bg-slate-900/90 border border-slate-700/70 text-slate-200'
                }`}
              >
                {renderRichLines(msg.content)}

                {/* Authoritative Sources (RAG) Grounding Box */}
                {msg.role === 'assistant' && msg.sources && msg.sources.length > 0 && (
                  <div className="mt-2 pt-2 border-t border-slate-800/80">
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedSourceMsgId((prev) => (prev === msg.id ? null : msg.id))
                      }
                      className="inline-flex items-center gap-1.5 text-[11px] font-medium text-cyan-300 hover:text-cyan-200 cursor-pointer"
                    >
                      <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>
                        Authoritative Sources ({msg.sources.length} cited)
                      </span>
                      {expandedSourceMsgId === msg.id ? (
                        <ChevronUp className="h-3 w-3" />
                      ) : (
                        <ChevronDown className="h-3 w-3" />
                      )}
                    </button>

                    {expandedSourceMsgId === msg.id && (
                      <div className="mt-2 space-y-2 rounded-xl border border-cyan-400/20 bg-slate-950/80 p-2.5 text-[11px] text-slate-300">
                        {msg.sources.map((src, sIdx) => (
                          <div key={sIdx} className="space-y-0.5">
                            <div className="flex items-center gap-1.5">
                              <span className="rounded bg-cyan-500/20 px-1.5 py-0.5 font-mono text-[9px] font-bold text-cyan-200 uppercase">
                                {src.organization}
                              </span>
                              <span className="font-semibold text-white">{src.title}</span>
                              <span className="text-slate-400">({src.sourceYear})</span>
                            </div>
                            <p className="text-[10px] text-slate-400 pl-1">
                              Ref: {src.officialReference}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-800/60">
                  <span className="text-[10px] font-mono text-slate-400">{msg.timestamp}</span>

                  {msg.role === 'assistant' && (
                    <button
                      type="button"
                      onClick={() => toggleSpeak(msg.id, msg.content)}
                      className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-medium transition-colors cursor-pointer ${
                        playingMessageId === msg.id
                          ? 'bg-emerald-500/25 border border-emerald-400/50 text-emerald-200'
                          : 'text-slate-400 hover:text-cyan-300'
                      }`}
                      title={playingMessageId === msg.id ? 'Stop audio' : 'Listen with Voice'}
                    >
                      {playingMessageId === msg.id ? (
                        <>
                          <VolumeX className="h-3 w-3 text-emerald-300 animate-pulse" />
                          <span>Stop</span>
                        </>
                      ) : (
                        <>
                          <Volume2 className="h-3 w-3" />
                          <span>Listen</span>
                        </>
                      )}
                    </button>
                  )}
                </div>
              </div>

              {msg.role === 'user' && (
                <div className="mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-emerald-400/30 bg-emerald-500/15 text-emerald-300">
                  <User className="h-4 w-4" aria-hidden="true" />
                </div>
              )}
            </div>
          ))}

          {loading && (
            <div className="flex items-center gap-2.5 text-xs text-cyan-300">
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              <span>Analyzing {selectedCity.city}&apos;s context &amp; retrieving environmental knowledge...</span>
            </div>
          )}

          {errorMsg && (
            <div
              role="alert"
              className="rounded-xl border border-rose-400/35 bg-rose-500/10 p-3 text-xs text-rose-200 space-y-2"
            >
              <div className="flex items-start gap-2">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-300" aria-hidden="true" />
                <span>{errorMsg}</span>
              </div>
              {lastFailedPrompt && (
                <button
                  type="button"
                  onClick={() => void sendQuestion(lastFailedPrompt)}
                  className="rounded-lg border border-rose-300/35 bg-rose-500/20 px-3 py-1 font-semibold text-rose-100 hover:bg-rose-500/30 cursor-pointer"
                >
                  Retry Question
                </button>
              )}
            </div>
          )}

          {!loading && followUps.length > 0 && messages.length > 0 && (
            <div className="pt-1 space-y-1.5">
              <p className="text-[11px] font-medium text-slate-400">Suggested follow-ups:</p>
              <div className="flex flex-wrap gap-1.5">
                {followUps.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => void sendQuestion(q)}
                    className="rounded-lg border border-cyan-400/25 bg-cyan-500/10 px-2.5 py-1.5 text-left text-[11px] font-medium text-cyan-200 hover:bg-cyan-500/20 cursor-pointer"
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div ref={scrollEndRef} />
        </div>

        {/* Input Form with Voice Button & Language Badge */}
        <form
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            void sendQuestion(inputVal);
          }}
          className="border-t border-slate-800 bg-[#070b12] p-4 space-y-2"
        >
          {isListening && (
            <div className="flex items-center justify-between rounded-lg border border-rose-400/40 bg-rose-500/15 px-3 py-1.5 text-xs text-rose-200 animate-pulse">
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-rose-400 animate-ping" />
                <span>Listening in {currentLangOption.nativeLabel} ({currentLangOption.speechCode})... Speak now.</span>
              </div>
              <button
                type="button"
                onClick={toggleListening}
                className="font-bold text-rose-300 underline cursor-pointer"
              >
                Stop
              </button>
            </div>
          )}

          <div className="flex items-center gap-2">
            <label htmlFor="assistant-chat-input" className="sr-only">
              Ask BreatheWise AI Assistant a question
            </label>
            <input
              ref={inputRef}
              id="assistant-chat-input"
              type="text"
              value={inputVal}
              onChange={(e) => {
                setInputVal(e.target.value);
                if (errorMsg) setErrorMsg(null);
              }}
              placeholder={`Ask in ${currentLangOption.nativeLabel} (e.g. PM2.5, inversion, mask)...`}
              className="min-h-[42px] flex-1 rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2 text-sm text-white placeholder-slate-500 focus:border-cyan-400/60 focus:outline-none focus:ring-2 focus:ring-cyan-400/20"
            />

            {/* Voice Input Button */}
            <button
              type="button"
              onClick={toggleListening}
              aria-label={isListening ? 'Stop listening' : 'Start voice input'}
              className={`inline-flex min-h-[42px] min-w-[42px] items-center justify-center rounded-xl border transition-colors cursor-pointer ${
                isListening
                  ? 'border-rose-400 bg-rose-500/25 text-rose-200'
                  : 'border-slate-700 bg-slate-900 text-slate-300 hover:text-white hover:border-slate-600'
              }`}
              title={`Voice input in ${currentLangOption.nativeLabel}`}
            >
              {isListening ? (
                <MicOff className="h-4 w-4 text-rose-400" />
              ) : (
                <Mic className="h-4 w-4 text-cyan-400" />
              )}
            </button>

            {/* Send Button */}
            <button
              type="submit"
              disabled={loading}
              aria-label="Send question"
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-bold text-slate-950 transition-colors hover:bg-emerald-400 disabled:opacity-50 cursor-pointer"
            >
              <Send className="h-4 w-4" aria-hidden="true" />
              <span>Send</span>
            </button>
          </div>
          <div className="flex items-center justify-between text-[11px] text-slate-500">
            <span>Powered by Gemini on server · CPCB &amp; WHO RAG Grounding</span>
            <span>{currentLangOption.nativeLabel}</span>
          </div>
        </form>
      </div>
    </div>
  );
}
