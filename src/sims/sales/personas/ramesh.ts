import type { Persona } from '../types';

export const ramesh: Persona = {
  id: 'ramesh',
  name: 'Ramesh Gupta',
  firstName: 'Ramesh',
  shop: 'kirana store',
  city: 'Indore',
  gender: 'male',
  mood: 'Busy but polite. Customers keep walking in while he talks. Warms up when someone asks about his shop.',
  style: {
    en: 'simple Indian English with a few Hindi words such as "achha", "haan", "bhai"',
    hi: 'natural spoken Hinglish, written in Devanagari, with common English words kept in Latin letters',
  },
  known: ['Runs the shop with his son', 'Busiest from 6 to 9 in the evening', 'Opened 18 years ago'],
  facts: [
    {
      id: 'udhaar',
      topic: 'how he keeps track of customers who pay later',
      detail: 'He writes udhaar (credit) by hand in a notebook and loses about an hour every day on it.',
      pattern:
        /\b(credit|udh?aa?r|khaa?ta|notebook|note ?book|ledger|register|records?|record-keeping|accounts?|pay(ing)? later|owes?|dues?|pending|hisa+b|book-?keeping|paperwork)\b|उधार|खाता|खाते|हिसाब|रजिस्टर|कॉपी|बकाया|रिकॉर्ड/i,
      label: 'Loses about an hour a day on handwritten udhaar records',
      reveal: {
        en: 'Udhaar? I write everything in a notebook, bhai. Every night one full hour goes in that only.',
        hi: 'उधार? सब कॉपी में लिखता हूँ भाई। रोज़ रात को पूरा एक घंटा उसी में चला जाता है।',
      },
    },
    {
      id: 'stock',
      topic: 'how he manages the goods on his shelves',
      detail: 'He ran out of fast-selling items twice last month and lost customers to the shop opposite.',
      pattern:
        /\b(stocks?|inventory|run(ning)? out|ran out|out of stock|khatam|maal|shortages?|reorder|supplies|supplier|goods|items)\b|स्टॉक|माल|खत्म|ख़त्म|सामान/i,
      label: 'Ran out of stock twice last month',
      reveal: {
        en: 'Stock is a headache. Last month two times the atta finished, and customers went to the shop opposite.',
        hi: 'स्टॉक की तो दिक्कत है। पिछले महीने दो बार आटा खत्म हो गया, ग्राहक सामने वाली दुकान पर चले गए।',
      },
    },
  ],
  objection: {
    text: 'I don’t have time to learn an app.',
    line: {
      en: 'See, it sounds okay, but I don’t have time to learn an app. Shop is always full.',
      hi: 'देखो, बात ठीक है, पर मेरे पास app सीखने का time नहीं है। दुकान हमेशा भरी रहती है।',
    },
    answerPattern:
      /\b(easy|simple|minutes?|quick(ly)?|help you|teach|show you how|set ?(it )?up|your son|training|save(s)? (you )?time|one hour|aasaa?n|sikha)\b|आसान|मिनट|सिखा|मदद|बेटे|समय बच|टाइम बच|सेट ?अप/i,
  },
  goal: {
    id: 'demo',
    text: 'a 15-minute demo',
    yes: {
      en: 'Achha, okay. Come tomorrow at 3, shop is quiet then. Fifteen minutes only!',
      hi: 'अच्छा, ठीक है। कल तीन बजे आ जाओ, तब दुकान खाली रहती है। सिर्फ़ पंद्रह मिनट!',
    },
  },
  voice: { speaker: 'ramesh', pitch: 0.9, rate: 1 },
  lines: {
    greeting: {
      en: 'Haan, hello? Who is this? Speak fast, customers are standing.',
      hi: 'हाँ, हैलो? कौन बोल रहा है? जल्दी बोलो, ग्राहक खड़े हैं।',
    },
    smallTalk: {
      en: 'Achha. Day is busy, as always. Tell me, what is this about?',
      hi: 'अच्छा। दिन तो हमेशा की तरह busy है। बताओ, किस बारे में है?',
    },
    whichProblem: {
      en: 'Problems? In a shop there are many, bhai. Records, shelves, staff. What exactly do you want to know?',
      hi: 'परेशानी? दुकान में तो बहुत हैं भाई। हिसाब, सामान, स्टाफ। तुम्हें क्या जानना है?',
    },
    notYet: {
      en: 'Wait, wait. You don’t know my shop yet. Why would I need this?',
      hi: 'रुको रुको। अभी तुम मेरी दुकान को जानते नहीं। मुझे इसकी ज़रूरत क्यों है?',
    },
    earlyPitch: {
      en: 'Everyone calls me to sell something. What does it have to do with my shop?',
      hi: 'सब लोग कुछ न कुछ बेचने के लिए फ़ोन करते हैं। इसका मेरी दुकान से क्या लेना-देना?',
    },
    nothingElse: [
      { en: 'Hmm, that is going fine. One minute… haan, speak.', hi: 'हम्म, वो तो ठीक चल रहा है। एक मिनट… हाँ, बोलो।' },
      { en: 'Achha. Then?', hi: 'अच्छा। फिर?' },
      { en: 'Haan, I am listening. Customers are also waiting.', hi: 'हाँ, सुन रहा हूँ। ग्राहक भी खड़े हैं।' },
    ],
    softened: {
      en: 'Hmm. If it is that easy, then maybe. So what do you want me to do?',
      hi: 'हम्म। अगर इतना आसान है तो सोच सकते हैं। तो मुझे क्या करना होगा?',
    },
    warning: { en: 'Arre, talk properly. I am giving you my time.', hi: 'अरे, ठीक से बात करो। मैं अपना time दे रहा हूँ।' },
    hangUp: { en: 'Leave it, bhai. I have customers. Namaste.', hi: 'रहने दो भाई। ग्राहक खड़े हैं। नमस्ते।' },
    timeUp: {
      en: 'Okay, big customer has come, I have to go. Call another day.',
      hi: 'अच्छा, बड़ा ग्राहक आ गया, मुझे जाना होगा। किसी और दिन फ़ोन करना।',
    },
    silence: { en: 'Hello? Can’t hear you. Say again?', hi: 'हैलो? आवाज़ नहीं आई। फिर से बोलो?' },
  },
  message: {
    interested: 'Achha, this is about my shop only. Call me after 3, then we talk.',
    unsure: 'Who has time for a new app? Shop is full all day.',
  },
};
