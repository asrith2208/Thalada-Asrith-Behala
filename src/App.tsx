import React, { useState, useRef, useEffect } from 'react';
import { 
  Send, 
  Leaf, 
  Languages, 
  User, 
  Bot, 
  Loader2, 
  Sprout, 
  Info,
  ChevronRight,
  Mic,
  MicOff,
  Volume2,
  Bookmark,
  ThumbsUp,
  ThumbsDown,
  History,
  X,
  Calendar,
  FileText
} from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import { motion, AnimatePresence } from 'motion/react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { getChatResponse, generateSpeech } from './services/gemini';
import { Message, Language, LANGUAGES, SavedQuery } from './types';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export default function App() {
  const [messages, setMessages] = useState<Message[]>(() => {
    const saved = localStorage.getItem('kisan_mitra_messages');
    if (saved) {
      return JSON.parse(saved).map((m: any) => ({ ...m, timestamp: new Date(m.timestamp) }));
    }
    return [{
      id: '1',
      text: "Namaste! I am Kisan Mitra. How can I help you with your farming today?",
      sender: 'ai',
      timestamp: new Date(),
    }];
  });
  
  const [savedQueries, setSavedQueries] = useState<SavedQuery[]>(() => {
    const saved = localStorage.getItem('kisan_mitra_saved_queries');
    return saved ? JSON.parse(saved) : [];
  });

  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [language, setLanguage] = useState<Language>('en');
  const [showLangMenu, setShowLangMenu] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [showSaved, setShowSaved] = useState(false);
  const [userLocation, setUserLocation] = useState<{ lat: number; lng: number } | null>(null);
  
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<any>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    localStorage.setItem('kisan_mitra_messages', JSON.stringify(messages));
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  useEffect(() => {
    localStorage.setItem('kisan_mitra_saved_queries', JSON.stringify(savedQueries));
  }, [savedQueries]);

  // Geolocation setup
  useEffect(() => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const loc = { lat: pos.coords.latitude, lng: pos.coords.longitude };
          setUserLocation(loc);
        },
        (err) => console.error("Geolocation error:", err)
      );
    }
  }, []);

  // Speech Recognition Setup
  useEffect(() => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (SpeechRecognition) {
      recognitionRef.current = new SpeechRecognition();
      recognitionRef.current.continuous = false;
      recognitionRef.current.interimResults = false;
      
      recognitionRef.current.onresult = (event: any) => {
        const transcript = event.results[0][0].transcript;
        setInput(transcript);
        setIsListening(false);
      };

      recognitionRef.current.onerror = (event: any) => {
        console.error("Speech recognition error:", event.error);
        setIsListening(false);
      };

      recognitionRef.current.onend = () => setIsListening(false);
    }
  }, []);

  const toggleListening = () => {
    if (isListening) {
      recognitionRef.current?.stop();
    } else {
      const langMap = { en: 'en-IN', hi: 'hi-IN', te: 'te-IN' };
      recognitionRef.current.lang = langMap[language];
      recognitionRef.current?.start();
      setIsListening(true);
    }
  };

  const speakText = async (text: string) => {
    if (isSpeaking) {
      audioRef.current?.pause();
      setIsSpeaking(false);
      return;
    }

    setIsSpeaking(true);
    try {
      const base64 = await generateSpeech(text, language);
      if (base64) {
        const audio = new Audio(`data:audio/mp3;base64,${base64}`);
        audioRef.current = audio;
        audio.onended = () => setIsSpeaking(false);
        audio.play();
      }
    } catch (error) {
      console.error("TTS error:", error);
      setIsSpeaking(false);
    }
  };

  const handleSend = async (e?: React.FormEvent, overrideInput?: string) => {
    e?.preventDefault();
    const textToSend = overrideInput || input;
    if (!textToSend.trim() || isLoading) return;

    if (textToSend.toLowerCase().includes('market') || textToSend.toLowerCase().includes('mandi')) {
      // Handle market queries via chat now that maps are removed
    }

    const userMessage: Message = {
      id: Date.now().toString(),
      text: textToSend,
      sender: 'user',
      timestamp: new Date(),
    };

    // Capture history before updating state
    const history = messages.map(m => ({
      role: m.sender === 'user' ? 'user' as const : 'model' as const,
      parts: [{ text: m.text }]
    }));

    setMessages(prev => [...prev, userMessage]);
    setInput('');
    setIsLoading(true);

    try {
      const response = await getChatResponse(textToSend, language, history);
      
      const aiMessage: Message = {
        id: (Date.now() + 1).toString(),
        text: response || "I'm sorry, I couldn't process that.",
        sender: 'ai',
        timestamp: new Date(),
      };

      setMessages(prev => [...prev, aiMessage]);
    } catch (error) {
      console.error('Chat error:', error);
      setMessages(prev => [...prev, {
        id: Date.now().toString(),
        text: "Error connecting to Kisan Mitra. Please try again.",
        sender: 'ai',
        timestamp: new Date(),
      }]);
    } finally {
      setIsLoading(false);
    }
  };

  const saveQuery = (text: string) => {
    if (!savedQueries.find(q => q.text === text)) {
      setSavedQueries(prev => [...prev, { id: Date.now().toString(), text, language }]);
    }
  };

  const handleFeedback = (msgId: string, type: 'positive' | 'negative') => {
    setMessages(prev => {
      const updated = prev.map(m => m.id === msgId ? { ...m, feedback: type } : m);
      localStorage.setItem('kisan_mitra_messages', JSON.stringify(updated));
      return updated;
    });
  };

  const changeLanguage = (lang: Language) => {
    setLanguage(lang);
    setShowLangMenu(false);
    const greetings = {
      en: "Namaste! I am Kisan Mitra. How can I help you today?",
      hi: "नमस्ते! मैं किसान मित्र हूँ। आज मैं आपकी कैसे मदद कर सकता हूँ?",
      te: "నమస్తే! నేను కిసాన్ మిత్రను. ఈరోజు నేను మీకు ఎలా సహాయపడగలను?"
    };
    setMessages([{ id: Date.now().toString(), text: greetings[lang], sender: 'ai', timestamp: new Date() }]);
  };

  return (
    <div className="flex flex-col h-screen bg-earth-50">
        {/* Header */}
        <header className="bg-agri-700 text-white p-4 shadow-lg flex items-center justify-between sticky top-0 z-10">
          <div className="flex items-center gap-3">
            <div className="bg-white/20 p-2 rounded-full">
              <Leaf className="w-6 h-6 text-agri-100" />
            </div>
            <div>
              <h1 className="font-serif text-xl font-bold leading-none">Kisan Mitra AI</h1>
              <p className="text-xs text-agri-200 mt-1">Your Farming Companion</p>
            </div>
          </div>
          
          <div className="flex items-center gap-2">
            <button onClick={() => setShowSaved(!showSaved)} className="p-2 hover:bg-white/10 rounded-full transition-colors">
              <History className="w-5 h-5" />
            </button>
            <div className="relative">
              <button 
                onClick={() => setShowLangMenu(!showLangMenu)}
                className="flex items-center gap-2 bg-white/10 hover:bg-white/20 px-3 py-1.5 rounded-full transition-colors text-sm"
              >
                <Languages className="w-4 h-4" />
                <span>{LANGUAGES.find(l => l.code === language)?.native}</span>
              </button>
              <AnimatePresence>
                {showLangMenu && (
                  <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 10 }} className="absolute right-0 mt-2 w-40 bg-white rounded-xl shadow-2xl border border-earth-200 overflow-hidden z-20">
                    {LANGUAGES.map((lang) => (
                      <button key={lang.code} onClick={() => changeLanguage(lang.code as Language)} className={cn("w-full text-left px-4 py-3 text-sm hover:bg-agri-50 transition-colors flex items-center justify-between", language === lang.code ? "text-agri-700 font-bold bg-agri-50" : "text-earth-700")}>
                        <span>{lang.native}</span>
                        {language === lang.code && <ChevronRight className="w-4 h-4" />}
                      </button>
                    ))}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </header>

        {/* Saved Queries Sidebar/Overlay */}
        <AnimatePresence>
          {showSaved && (
            <motion.div initial={{ x: '100%' }} animate={{ x: 0 }} exit={{ x: '100%' }} className="fixed inset-y-0 right-0 w-80 bg-white shadow-2xl z-30 border-l border-earth-200 p-4">
              <div className="flex items-center justify-between mb-6">
                <h2 className="font-serif text-xl font-bold text-agri-800 flex items-center gap-2">
                  <Bookmark className="w-5 h-5" /> Saved Queries
                </h2>
                <div className="flex gap-1">
                  <button onClick={() => { if(confirm('Clear all saved queries?')) setSavedQueries([]); }} className="p-2 hover:bg-red-50 text-red-500 rounded-full transition-colors" title="Clear All">
                    <History className="w-5 h-5" />
                  </button>
                  <button onClick={() => setShowSaved(false)} className="p-2 hover:bg-earth-100 rounded-full">
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>
              <div className="space-y-3 overflow-y-auto h-[calc(100vh-100px)]">
                {savedQueries.length === 0 ? (
                  <p className="text-center text-earth-400 py-10">No saved queries yet.</p>
                ) : (
                  savedQueries.map(q => (
                    <button key={q.id} onClick={() => { handleSend(undefined, q.text); setShowSaved(false); }} className="w-full text-left p-3 rounded-xl bg-earth-50 hover:bg-agri-50 border border-earth-200 transition-all text-sm group">
                      <p className="text-earth-800 line-clamp-2">{q.text}</p>
                      <span className="text-[10px] text-earth-400 mt-1 block uppercase tracking-wider">{q.language}</span>
                    </button>
                  ))
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Quick Actions */}
        <div className="bg-white border-b border-earth-200 p-3 flex gap-2 overflow-x-auto no-scrollbar">
          {[
            { icon: Sprout, label: language === 'en' ? 'Crop Advice' : language === 'hi' ? 'फसल सलाह' : 'పంట సలహా' },
            { icon: Calendar, label: language === 'en' ? 'Crop Calendar' : language === 'hi' ? 'फसल कैलेंडर' : 'పంట క్యాలెండర్' },
            { icon: FileText, label: language === 'en' ? 'Gov Schemes' : language === 'hi' ? 'सरकारी योजनाएं' : 'ప్రభుత్వ పథకాలు' },
            { icon: Info, label: language === 'en' ? 'Farming Info' : language === 'hi' ? 'खेती की जानकारी' : 'వ్యవసాయ సమాచారం' },
          ].map((action, i) => (
            <button key={i} onClick={() => handleSend(undefined, action.label)} className="flex items-center gap-2 whitespace-nowrap bg-earth-100 hover:bg-agri-100 text-earth-700 hover:text-agri-800 px-4 py-2 rounded-full text-sm transition-all border border-earth-200">
              <action.icon className="w-4 h-4" />
              <span>{action.label}</span>
            </button>
          ))}
        </div>

        {/* Chat Area */}
        <main className="flex-1 overflow-y-auto p-4 space-y-6 bg-earth-50/50">
          <AnimatePresence initial={false}>
            {messages.map((msg) => (
              <motion.div key={msg.id} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className={cn("flex w-full", msg.sender === 'user' ? "justify-end" : "justify-start")}>
                <div className={cn("flex gap-3 max-w-[85%]", msg.sender === 'user' ? "flex-row-reverse" : "flex-row")}>
                  <div className={cn("w-8 h-8 rounded-full flex items-center justify-center shrink-0 mt-1", msg.sender === 'user' ? "bg-earth-200" : "bg-agri-600")}>
                    {msg.sender === 'user' ? <User className="w-5 h-5 text-earth-600" /> : <Bot className="w-5 h-5 text-white" />}
                  </div>
                  
                  <div className={cn("p-4 rounded-2xl shadow-sm relative group", msg.sender === 'user' ? "bg-earth-900 text-white rounded-tr-none" : "bg-white text-earth-900 border border-earth-200 rounded-tl-none")}>
                    <div className="markdown-body">
                      <ReactMarkdown>{msg.text}</ReactMarkdown>
                    </div>
                    
                    {/* Message Actions */}
                    <div className={cn("flex items-center gap-3 mt-3 pt-2 border-t border-earth-100/20", msg.sender === 'user' ? "justify-end" : "justify-start")}>
                      {msg.sender === 'ai' && (
                        <>
                          <button onClick={() => speakText(msg.text)} className={cn("p-1.5 rounded-lg transition-colors", isSpeaking ? "bg-agri-100 text-agri-700" : "hover:bg-earth-100 text-earth-400")}>
                            <Volume2 className="w-4 h-4" />
                          </button>
                          <button onClick={() => saveQuery(messages[messages.indexOf(msg)-1]?.text || msg.text)} className="p-1.5 rounded-lg hover:bg-earth-100 text-earth-400 transition-colors">
                            <Bookmark className="w-4 h-4" />
                          </button>
                          <div className="flex items-center gap-1 ml-auto">
                            <button onClick={() => handleFeedback(msg.id, 'positive')} className={cn("p-1.5 rounded-lg transition-colors", msg.feedback === 'positive' ? "text-agri-600 bg-agri-50" : "text-earth-300 hover:text-agri-500")}>
                              <ThumbsUp className="w-4 h-4" />
                            </button>
                            <button onClick={() => handleFeedback(msg.id, 'negative')} className={cn("p-1.5 rounded-lg transition-colors", msg.feedback === 'negative' ? "text-red-500 bg-red-50" : "text-earth-300 hover:text-red-400")}>
                              <ThumbsDown className="w-4 h-4" />
                            </button>
                          </div>
                        </>
                      )}
                      <span className="text-[10px] opacity-50 ml-2">
                        {msg.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                  </div>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
          {isLoading && (
            <div className="flex justify-start">
              <div className="flex gap-3 items-center bg-white border border-earth-200 p-4 rounded-2xl rounded-tl-none shadow-sm">
                <div className="w-8 h-8 rounded-full bg-agri-600 flex items-center justify-center shrink-0"><Bot className="w-5 h-5 text-white" /></div>
                <div className="flex gap-1">
                  {[0, 0.2, 0.4].map(d => <motion.div key={d} animate={{ scale: [1, 1.2, 1] }} transition={{ repeat: Infinity, duration: 1, delay: d }} className="w-2 h-2 bg-agri-400 rounded-full" />)}
                </div>
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </main>

        {/* Input Area */}
        <footer className="p-4 bg-white border-t border-earth-200">
          <form onSubmit={handleSend} className="max-w-4xl mx-auto flex gap-2 items-center">
            <button type="button" onClick={toggleListening} className={cn("w-12 h-12 rounded-full flex items-center justify-center transition-all shadow-md", isListening ? "bg-red-500 text-white animate-pulse" : "bg-earth-100 text-earth-600 hover:bg-earth-200")}>
              {isListening ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
            </button>
            <div className="relative flex-1">
              <input type="text" value={input} onChange={(e) => setInput(e.target.value)} placeholder={language === 'en' ? "Ask Kisan Mitra..." : language === 'hi' ? "किसान मित्र से पूछें..." : "కిసాన్ మిత్రను అడగండి..."} className="w-full bg-earth-100 border-none rounded-full py-3 px-6 focus:ring-2 focus:ring-agri-500 transition-all text-earth-900" disabled={isLoading} />
            </div>
            <button type="submit" disabled={!input.trim() || isLoading} className={cn("w-12 h-12 rounded-full flex items-center justify-center transition-all shadow-md", !input.trim() || isLoading ? "bg-earth-200 text-earth-400 cursor-not-allowed" : "bg-agri-600 text-white hover:bg-agri-700 active:scale-95")}>
              {isLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Send className="w-5 h-5" />}
            </button>
          </form>
        </footer>
      </div>
    );
}
