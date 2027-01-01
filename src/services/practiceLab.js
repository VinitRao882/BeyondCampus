export const PRACTICE_QUESTIONS = [
  {
    id: 'python-list-length',
    prompt: {
      en: 'What does this Python expression return?',
      hi: 'यह Python expression क्या लौटाता है?',
    },
    code: 'len([2, 4, 6])',
    choices: [
      { id: 'two', label: { en: '2', hi: '2' } },
      { id: 'three', label: { en: '3', hi: '3' } },
      { id: 'six', label: { en: '6', hi: '6' } },
    ],
    correctChoiceId: 'three',
    explanation: {
      en: 'The list contains three items. len() counts items; it does not add their values.',
      hi: 'सूची में तीन आइटम हैं। len() आइटम गिनता है; उनके मानों को जोड़ता नहीं है।',
    },
  },
  {
    id: 'validate-required-name',
    prompt: {
      en: 'An API requires a name. Which check should run before saving the request?',
      hi: 'एक API में नाम ज़रूरी है। अनुरोध सहेजने से पहले कौन-सी जाँच करनी चाहिए?',
    },
    code: 'name = ""',
    choices: [
      {
        id: 'check-empty',
        label: { en: 'If name is empty, return a validation error.', hi: 'यदि नाम खाली है, तो सत्यापन त्रुटि लौटाएँ।' },
      },
      {
        id: 'save-anyway',
        label: { en: 'Save the request and fill in a name later.', hi: 'अनुरोध सहेजें और बाद में नाम भरें।' },
      },
      {
        id: 'check-length',
        label: { en: 'Accept it only when the name has exactly 10 characters.', hi: 'नाम में ठीक 10 अक्षर होने पर ही स्वीकार करें।' },
      },
    ],
    correctChoiceId: 'check-empty',
    explanation: {
      en: 'Validate required input before saving. An empty required name should be rejected with a clear error.',
      hi: 'सहेजने से पहले ज़रूरी इनपुट की जाँच करें। खाली ज़रूरी नाम को स्पष्ट त्रुटि के साथ अस्वीकार करना चाहिए।',
    },
  },
  {
    id: 'http-get-resource',
    prompt: {
      en: 'A client sends GET /api/tasks/42 to retrieve an existing task. What is the usual success status?',
      hi: 'क्लाइंट मौजूदा कार्य पाने के लिए GET /api/tasks/42 भेजता है। सामान्य सफलता स्थिति क्या है?',
    },
    choices: [
      { id: 'created', label: { en: '201 Created', hi: '201 Created' } },
      { id: 'ok', label: { en: '200 OK', hi: '200 OK' } },
      { id: 'no-content', label: { en: '204 No Content', hi: '204 No Content' } },
    ],
    correctChoiceId: 'ok',
    explanation: {
      en: '200 OK commonly means the requested resource was found and returned. 201 Created is for creating a resource.',
      hi: '200 OK का अर्थ आमतौर पर है कि माँगा गया संसाधन मिला और लौटाया गया। 201 Created किसी संसाधन को बनाने के लिए होता है।',
    },
  },
];

const LANGUAGES = ['en', 'hi'];

export function validateQuestionBank(questions) {
  const errors = [];
  const questionIds = new Set();

  if (!Array.isArray(questions)) return ['Question bank must be an array.'];

  questions.forEach((question, index) => {
    const prefix = `Question ${index + 1}`;
    if (!question || typeof question !== 'object') {
      errors.push(`${prefix} must be an object.`);
      return;
    }
    if (typeof question.id !== 'string' || !question.id.trim()) {
      errors.push(`${prefix} must have an ID.`);
    } else if (questionIds.has(question.id)) {
      errors.push(`${prefix} has a duplicate ID.`);
    } else {
      questionIds.add(question.id);
    }

    for (const field of ['prompt', 'explanation']) {
      for (const language of LANGUAGES) {
        if (typeof question[field]?.[language] !== 'string' || !question[field][language].trim()) {
          errors.push(`${prefix} is missing ${language} ${field}.`);
        }
      }
    }

    if (!Array.isArray(question.choices) || question.choices.length < 3 || question.choices.length > 4) {
      errors.push(`${prefix} must have 3 or 4 choices.`);
      return;
    }

    const choiceIds = new Set();
    question.choices.forEach((choice) => {
      if (typeof choice?.id !== 'string' || !choice.id.trim() || choiceIds.has(choice.id)) {
        errors.push(`${prefix} has an invalid or duplicate choice ID.`);
      } else {
        choiceIds.add(choice.id);
      }
      for (const language of LANGUAGES) {
        if (typeof choice?.label?.[language] !== 'string' || !choice.label[language].trim()) {
          errors.push(`${prefix} has a choice missing its ${language} label.`);
        }
      }
    });

    if (!choiceIds.has(question.correctChoiceId)) {
      errors.push(`${prefix} has an invalid correct choice.`);
    }
  });

  return errors;
}

export function evaluateAnswer(question, choiceId) {
  return question.choices.some((choice) => choice.id === choiceId && choice.id === question.correctChoiceId);
}

export function createPracticeState() {
  return {
    index: 0,
    selectedChoiceId: null,
    feedback: null,
    correctCount: 0,
    results: [],
    complete: false,
  };
}

export function practiceReducer(state, action) {
  switch (action.type) {
    case 'select': {
      const question = PRACTICE_QUESTIONS[state.index];
      if (state.complete || state.feedback !== null || !question?.choices.some((choice) => choice.id === action.choiceId)) return state;
      return { ...state, selectedChoiceId: action.choiceId };
    }
    case 'submit': {
      const question = PRACTICE_QUESTIONS[state.index];
      if (state.complete || state.feedback !== null || !state.selectedChoiceId || !question) return state;
      const isCorrect = evaluateAnswer(question, state.selectedChoiceId);
      return {
        ...state,
        feedback: isCorrect,
        correctCount: state.correctCount + Number(isCorrect),
        results: isCorrect
          ? [...state.results, { questionId: question.id, choiceId: state.selectedChoiceId }]
          : state.results,
      };
    }
    case 'retry':
      if (state.complete || state.feedback !== false) return state;
      return { ...state, selectedChoiceId: null, feedback: null };
    case 'next':
      if (state.complete || state.feedback !== true) return state;
      if (state.index === PRACTICE_QUESTIONS.length - 1) return { ...state, complete: true };
      return { ...state, index: state.index + 1, selectedChoiceId: null, feedback: null };
    case 'reset':
      return createPracticeState();
    default:
      return state;
  }
}
