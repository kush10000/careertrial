import type { Persona } from '../types';

export const farida: Persona = {
  id: 'farida',
  name: 'Farida Shaikh',
  firstName: 'Farida',
  shop: 'pharmacy',
  city: 'Pune',
  gender: 'female',
  mood: 'Careful and curious. Asks precise questions and dislikes vague answers.',
  style: {
    en: 'clear, calm Indian English',
    hi: 'polite spoken Hindi, written in Devanagari, with common English words kept in Latin letters',
  },
  known: ['Trained pharmacist', 'Sells about 800 different medicines', 'Two assistants on weekdays'],
  facts: [
    {
      id: 'privacy',
      topic: 'what worries her about using software in the shop',
      detail: 'She worries that customer health and phone details could leak from an app.',
      pattern:
        /\b(data|privacy|private|safe(ty)?|secure|security|worr(y|ied|ies)|concerns?|customer details|trust)\b|डेटा|सुरक्षित|चिंता|प्राइवेसी|भरोसा/i,
      label: 'Worries about keeping customer data safe',
      reveal: {
        en: 'My customers trust me with their health details. If an app leaks that, I lose them.',
        hi: 'मेरे ग्राहक मुझ पर भरोसा करके अपनी health की जानकारी देते हैं। app से leak हुई तो वो चले जाएँगे।',
      },
    },
    {
      id: 'expiry',
      topic: 'how she checks the medicines on her shelves',
      detail: 'She checks expiry dates by hand every Sunday and wants automatic expiry alerts.',
      pattern:
        /\b(expir(y|e|es|ed|ing)|dates?|old (stock|medicines?)|shel(f|ves)|stocks?|inventory|medicines?|check(ing)?)\b|एक्सपायरी|तारीख|दवा|स्टॉक/i,
      label: 'Needs alerts before medicines expire',
      reveal: {
        en: 'Every Sunday I check expiry dates by hand, strip by strip. An alert would really help.',
        hi: 'हर रविवार मैं एक-एक strip की expiry date हाथ से देखती हूँ। कोई alert मिल जाए तो अच्छा रहेगा।',
      },
    },
  ],
  objection: {
    text: 'Where is my data stored?',
    line: {
      en: 'Before anything else, tell me: where is my data stored, and who can see it?',
      hi: 'सबसे पहले यह बताइए, मेरा data कहाँ रखा जाता है और कौन देख सकता है?',
    },
    answerPattern:
      /\b(only you|password|encrypt(ed)?|secure(ly)?|server|india|not share|never share|find out|check and|confirm|export|delete)\b|सिर्फ़? आप|पासवर्ड|सुरक्षित|शेयर नहीं|पता करके/i,
  },
  goal: {
    id: 'demo',
    text: 'a 15-minute demo',
    yes: {
      en: 'All right. Show me on Thursday at 11, and bring the data answer in writing.',
      hi: 'ठीक है। गुरुवार को ग्यारह बजे दिखाइए, और data वाली बात लिखकर लाइए।',
    },
  },
  voice: { speaker: 'farida', pitch: 1, rate: 0.97 },
  lines: {
    greeting: { en: 'Hello, Shaikh Medicals. Who is speaking?', hi: 'हैलो, शेख मेडिकल्स। कौन बोल रहे हैं?' },
    smallTalk: { en: 'I see. And how can I help you?', hi: 'अच्छा। बताइए, क्या काम है?' },
    whichProblem: {
      en: 'That is a wide question. Do you mean the medicines, the billing, or something else?',
      hi: 'यह तो बड़ा सवाल है। दवाइयों के बारे में, billing के बारे में, या कुछ और?',
    },
    notYet: {
      en: 'You have not asked much about my pharmacy. I can’t say yes yet.',
      hi: 'आपने मेरी pharmacy के बारे में ज़्यादा पूछा नहीं। अभी हाँ नहीं कह सकती।',
    },
    earlyPitch: {
      en: 'That sounds general. How is it useful for a pharmacy?',
      hi: 'यह तो आम बात है। pharmacy के लिए इसमें क्या है?',
    },
    nothingElse: [
      { en: 'That part is fine for now. Go on.', hi: 'वो अभी ठीक है। आगे बताइए।' },
      { en: 'I see. Please be specific.', hi: 'अच्छा। ज़रा साफ़ बताइए।' },
    ],
    softened: {
      en: 'That is a clear answer, thank you. What happens next?',
      hi: 'यह साफ़ जवाब है, शुक्रिया। अब आगे क्या?',
    },
    warning: { en: 'Please speak politely.', hi: 'कृपया तमीज़ से बात कीजिए।' },
    hangUp: { en: 'I think we should stop here. Goodbye.', hi: 'मुझे लगता है यहीं रुकते हैं। नमस्ते।' },
    timeUp: {
      en: 'A patient needs me now. Please call another day.',
      hi: 'एक मरीज़ आए हैं। किसी और दिन फ़ोन कीजिए।',
    },
    silence: { en: 'Hello? I could not hear you.', hi: 'हैलो? आपकी आवाज़ नहीं आई।' },
  },
  message: {
    interested: 'This is useful for a pharmacy. Please send me a time for a call.',
    unsure: 'Where is my data stored? Please answer that first.',
  },
};
