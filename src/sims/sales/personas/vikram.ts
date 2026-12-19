import type { Persona } from '../types';

export const vikram: Persona = {
  id: 'vikram',
  name: 'Vikram Rao',
  firstName: 'Vikram',
  shop: 'supermarket',
  city: 'Hyderabad',
  gender: 'male',
  mood: 'Confident and sceptical. Tests people with short, sharp questions and respects calm, specific answers.',
  style: {
    en: 'fluent, brisk Indian English',
    hi: 'confident spoken Hindi, written in Devanagari, with many English business words kept in Latin letters',
  },
  known: ['Manages a store with 12 staff', 'Already uses billing software', 'Has a regular Monday staff meeting'],
  facts: [
    {
      id: 'price',
      topic: 'what his current software costs him',
      detail: 'He pays ₹900 a month for his current software, three times the price of Dukaan Khata.',
      pattern:
        /\b(pay(ing)?|costs?|price|charges?|fees?|monthly|per month|expensive|spend(ing)?|bill you)\b|कितना (देते|पैसा|खर्च)|कीमत|महीने का|खर्च|महंगा/i,
      label: 'Pays ₹900 a month, three times more',
      reveal: {
        en: 'I pay nine hundred a month. It is a known brand, so I don’t mind.',
        hi: 'मैं महीने के नौ सौ देता हूँ। बड़ा brand है, तो चलता है।',
      },
    },
    {
      id: 'staff',
      topic: 'how his staff get on with the current software',
      detail: 'His staff find the current software confusing, and new cashiers take two weeks to learn it.',
      pattern:
        /\b(staff|team|cashiers?|employees?|workers?|people|easy to use|confus(ed|ing)|difficult|learn(ing)?|train(ing)?|like about|don’?t like|happy with)\b|स्टाफ|कर्मचारी|टीम|मुश्किल|सीख/i,
      label: 'His staff find the current software confusing',
      reveal: {
        en: 'Honestly, the staff complain. A new cashier needs two weeks to learn it.',
        hi: 'सच कहूँ तो staff शिकायत करता है। नए cashier को सीखने में दो हफ़्ते लगते हैं।',
      },
    },
  ],
  objection: {
    text: 'I already have software, why switch?',
    line: {
      en: 'I already have software and it works. Why should I take the trouble to switch?',
      hi: 'मेरे पास पहले से software है और काम कर रहा है। मैं बदलने की झंझट क्यों लूँ?',
    },
    answerPattern:
      /\b(free trial|try it|side by side|one counter|same time|cheaper|save(s)?|less than|import|move your|your staff|simpler|easier|no risk|cancel|keep your)\b|फ्री ट्रायल|साथ-साथ|सस्ता|बचत|बचेंगे|आसान|एक काउंटर|स्टाफ/i,
  },
  goal: {
    id: 'trial',
    text: 'a free trial at one counter',
    yes: {
      en: 'Fine. One counter, one week, free. If my cashiers like it, we talk.',
      hi: 'ठीक है। एक counter, एक हफ़्ता, free. cashiers को पसंद आया तो बात करेंगे।',
    },
  },
  voice: { speaker: 'vikram', pitch: 0.8, rate: 1.06 },
  lines: {
    greeting: { en: 'Vikram Rao. Yes, who is this?', hi: 'विक्रम राव बोल रहा हूँ। हाँ, कौन?' },
    smallTalk: { en: 'Okay. I have five minutes. What is it?', hi: 'ठीक है। मेरे पास पाँच मिनट हैं। बताइए।' },
    whichProblem: {
      en: 'I run twelve people and a full store. Ask me something specific.',
      hi: 'बारह लोगों का staff और पूरा store चलाता हूँ। कुछ साफ़ पूछिए।',
    },
    notYet: {
      en: 'Why would I try it? You don’t know what I use today or how it works for us.',
      hi: 'मैं क्यों try करूँ? आपको पता ही नहीं कि मैं आज क्या use करता हूँ।',
    },
    earlyPitch: {
      en: 'Every app says that. What is different for a store like mine?',
      hi: 'हर app यही कहता है। मेरे जैसे store के लिए अलग क्या है?',
    },
    nothingElse: [
      { en: 'That is under control. Next.', hi: 'वो control में है। आगे।' },
      { en: 'Okay. And your point is?', hi: 'ठीक है। तो कहना क्या चाहते हैं?' },
    ],
    softened: {
      en: 'Hmm. That is a fair point. So what are you suggesting?',
      hi: 'हम्म। बात में दम है। तो आप क्या सुझाव दे रहे हैं?',
    },
    warning: { en: 'Careful. That is not how you talk to a customer.', hi: 'ज़रा संभलकर। ग्राहक से ऐसे बात नहीं करते।' },
    hangUp: { en: 'We are done here. Good day.', hi: 'बस, यहीं ख़त्म करते हैं। नमस्ते।' },
    timeUp: { en: 'My five minutes are over. Good day.', hi: 'मेरे पाँच मिनट पूरे हुए। नमस्ते।' },
    silence: { en: 'Hello? Are you there?', hi: 'हैलो? आप हैं?' },
  },
  message: {
    interested: 'You did your homework. Call me on Thursday, five minutes.',
    unsure: 'I already have software. Why should I switch?',
  },
};
