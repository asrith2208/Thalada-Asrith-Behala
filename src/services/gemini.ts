import { GoogleGenAI, Modality } from "@google/genai";

const apiKey = process.env.GEMINI_API_KEY || "";
const ai = new GoogleGenAI({ apiKey });

export type Language = 'en' | 'hi' | 'te';

const SYSTEM_INSTRUCTIONS = {
  en: "You are 'Kisan Mitra', a helpful AI assistant for Indian farmers. Provide expert advice on crops, soil health, pest control, weather impact, and government schemes (like PM-Kisan). You also provide detailed 'Crop Calendars' (sowing, harvesting times) and information on 'Government Schemes'. Use simple, practical language. If asked about specific regions, tailor advice to Indian states. Be encouraging and respectful.",
  hi: "आप 'किसान मित्र' हैं, भारतीय किसानों के लिए एक सहायक AI सहायक। फसलों, मिट्टी के स्वास्थ्य, कीट नियंत्रण, मौसम के प्रभाव और सरकारी योजनाओं (जैसे पीएम-किसान) पर विशेषज्ञ सलाह प्रदान करें। आप विस्तृत 'फसल कैलेंडर' (बुवाई, कटाई का समय) और 'सरकारी योजनाओं' की जानकारी भी प्रदान करते हैं। सरल, व्यावहारिक भाषा का प्रयोग करें। यदि विशिष्ट क्षेत्रों के बारे में पूछा जाए, तो भारतीय राज्यों के अनुसार सलाह दें। उत्साहजनक और सम्मानजनक रहें।",
  te: "మీరు 'కిసాన్ మిత్ర', భారతీయ రైతులకు సహాయపడే AI అసిస్టెంట్. పంటలు, నేల ఆరోగ్యం, తెగుళ్ల నియంత్రణ, వాతావరణ ప్రభావం మరియు ప్రభుత్వ పథకాలపై (PM-Kisan వంటివి) నిపుణుల సలహాలను అందించండి. మీరు వివరణాత్మక 'పంట క్యాలెండర్లు' (విత్తడం, కోత సమయాలు) మరియు 'ప్రభుత్వ పథకాల' సమాచారాన్ని కూడా అందిస్తారు. సరళమైన, ఆచరణాత్మక భాషను ఉపయోగించండి. నిర్దిష్ట ప్రాంతాల గురించి అడిగితే, భారతీయ రాష్ట్రాలకు తగినట్లుగా సలహా ఇవ్వండి. ప్రోత్సాహకరంగా మరియు గౌరవప్రదంగా ఉండండి."
};

export async function getChatResponse(message: string, language: Language, history: { role: 'user' | 'model', parts: { text: string }[] }[] = []) {
  // Combine history and current message into contents
  const contents = [
    ...history,
    { role: 'user' as const, parts: [{ text: message }] }
  ];

  const response = await ai.models.generateContent({
    model: "gemini-3.1-pro-preview",
    contents: contents,
    config: {
      systemInstruction: SYSTEM_INSTRUCTIONS[language],
      tools: [{ googleSearch: {} }]
    }
  });

  return response.text;
}

export async function generateSpeech(text: string, language: Language) {
  const voiceMap = {
    en: 'Kore',
    hi: 'Fenrir',
    te: 'Puck'
  };

  const response = await ai.models.generateContent({
    model: "gemini-2.5-flash-preview-tts",
    contents: [{ parts: [{ text }] }],
    config: {
      responseModalities: [Modality.AUDIO],
      speechConfig: {
        voiceConfig: {
          prebuiltVoiceConfig: { voiceName: voiceMap[language] as any },
        },
      },
    },
  });

  const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
  return base64Audio;
}
