/**
 * Client-side Gemini API Fallback Service
 * Used when the Express backend is not accessible (e.g. static Cloudflare Pages / Workers hosting).
 */

const getClientApiKey = (): string | null => {
  // 1. Try Vite build environment variable
  const viteKey = ((import.meta as any).env?.VITE_GEMINI_API_KEY as string) || '';
  if (viteKey && viteKey.trim().length > 0 && viteKey !== 'MY_GEMINI_API_KEY') {
    return viteKey.trim();
  }
  // 2. Try localStorage cache (for personal direct key input in the UI)
  const cachedKey = localStorage.getItem('_intervai_user_api_key');
  if (cachedKey && cachedKey.trim().length > 0) {
    return cachedKey.trim();
  }
  return null;
};

export const hasClientApiKey = (): boolean => {
  return getClientApiKey() !== null;
};

export const saveClientApiKey = (key: string) => {
  if (key && key.trim().length > 0) {
    localStorage.setItem('_intervai_user_api_key', key.trim());
  } else {
    localStorage.removeItem('_intervai_user_api_key');
  }
};

export const clearClientApiKey = () => {
  localStorage.removeItem('_intervai_user_api_key');
};

/**
 * Helper to call standard Google Generative Language REST API
 */
async function callGeminiRest(prompt: string, systemInstruction: string, schema: any): Promise<any> {
  const apiKey = getClientApiKey();
  if (!apiKey) {
    throw new Error('Gemini API Key is missing. Please provide an API key in the configuration panel.');
  }

  // We default to gemini-2.5-flash for browser REST calls as it is universally available on personal keys
  const model = 'gemini-2.5-flash';
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;

  const payload = {
    contents: [
      {
        parts: [
          {
            text: prompt
          }
        ]
      }
    ],
    systemInstruction: {
      parts: [
        {
          text: systemInstruction
        }
      ]
    },
    generationConfig: {
      responseMimeType: 'application/json',
      responseSchema: schema
    }
  };

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(payload)
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    const message = errorData?.error?.message || `HTTP ${response.status} Error from Gemini Cloud Services.`;
    throw new Error(message);
  }

  const result = await response.json();
  const textStr = result?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!textStr) {
    throw new Error('Received an empty or malformed generation response from Gemini.');
  }

  try {
    return JSON.parse(textStr);
  } catch (e) {
    console.error('Failed to parse Gemini output as JSON:', textStr);
    throw new Error('Response returned by generative module could not be parsed as structural JSON.');
  }
}

/**
 * 1. Fallback Question Generator
 */
export async function clientGenerateQuestions(setup: {
  jobTitle: string;
  jobDescription: string;
  experienceLevel: string;
  focusArea: string;
}) {
  const systemInstruction = 'You are an elite, professional and friendly technical recruiter. You curate top-quality interview scripts targeted to assess concrete skills and behavioral adaptability. Generate highly realistic, customized questions.';
  
  const prompt = `
    You are an expert hiring manager and technical recruiter. 
    Generate 5 highly relevant interview questions designed to evaluate a candidate for the following role:
    
    Job Title: ${setup.jobTitle}
    Job Description: ${setup.jobDescription}
    Candidate Experience level: ${setup.experienceLevel}
    Focus Focus Area: ${setup.focusArea || 'General competency'}
    
    Make sure to generate a balanced mix of questions:
    - 2 Technical questions specific to the role's stack, domain, or hard skills
    - 1 Behavioral question using the STAR method format (Situation, Task, Action, Result)
    - 1 Situational/Problem Solving question relative to the focus area
    - 1 General fit or communication question
    
    Return the output as a valid JSON object matching the requested schema.
  `;

  const schema = {
    type: 'OBJECT',
    properties: {
      questions: {
        type: 'ARRAY',
        description: 'Array of 5 generated interview questions',
        items: {
          type: 'OBJECT',
          properties: {
            id: { type: 'STRING', description: 'Unique slug-like ID, e.g., q-1, q-2, etc.' },
            questionText: { type: 'STRING', description: 'The exact text of the question asked to the candidate.' },
            category: { 
              type: 'STRING', 
              description: 'The type of question',
              enum: ['Technical', 'Behavioral', 'Situational', 'General'] 
            },
            rationale: { type: TypeStringFix('STRING'), description: 'Recruiter tip on why this question is asked and what key skills it aims to trace.' }
          },
          required: ['id', 'questionText', 'category', 'rationale']
        }
      }
    },
    required: ['questions']
  };

  // Quick helper to bypass schema Types in rest declarations
  function TypeStringFix(v: string) { return v; }

  return callGeminiRest(prompt, systemInstruction, schema);
}

/**
 * 2. Fallback Question Evaluator
 */
export async function clientEvaluateAnswer(params: {
  jobDescription: string;
  questionObj: { questionText: string; category: string; rationale: string };
  userAnswer: string;
}) {
  const systemInstruction = 'You are a professional, helpful corporate interview coach. Your goal is to guide the candidate to outstanding heights. Use encouraging yet objective language.';

  const prompt = `
    You are an expert recruiter and hiring manager conducting a mock interview debrief.
    Evaluate the candidate's answer for accuracy, professionalism, depth, and structural articulation.
    
    Job Context: ${params.jobDescription}
    
    Question Aspect:
    - Category: ${params.questionObj.category}
    - Rationale: ${params.questionObj.rationale}
    - Question: ${params.questionObj.questionText}
    
    Candidate's Provided Answer:
    "${params.userAnswer}"
    
    Perform a highly critical but constructive, supportive evaluation.
    Provide:
    1. A numeric score (0 to 100) representing the quality of the answer.
    2. Comprehensive constructive feedback.
    3. Active strengths of the response (give 2-3 granular points).
    4. Key weaknesses or areas missed (give 2-3 helpful points).
    5. A high-quality candidate model answer they could use as reference.
  `;

  const schema = {
    type: 'OBJECT',
    properties: {
      score: { type: 'INTEGER', description: 'Score out of 100 (e.g., 85)' },
      feedback: { type: 'STRING', description: 'Narrative overview detailing what was good and what could be better.' },
      strengths: { 
        type: 'ARRAY', 
        items: { type: 'STRING' },
        description: 'List of specific strengths identified in their reply'
      },
      weaknesses: { 
        type: 'ARRAY', 
        items: { type: 'STRING' },
        description: 'List of specific flaws, constructive items, or missing details in their reply'
      },
      modelAnswer: { 
        type: 'STRING', 
        description: 'A stellar, ideal response demonstrating top-tier execution for reference.' 
      }
    },
    required: ['score', 'feedback', 'strengths', 'weaknesses', 'modelAnswer']
  };

  return callGeminiRest(prompt, systemInstruction, schema);
}

/**
 * 3. Fallback Synthesized Summarizer
 */
export async function clientSummarizeSession(params: {
  setup: { jobTitle: string; jobDescription: string; experienceLevel: string; focusArea: string };
  questions: any[];
  answers: Record<string, string>;
  evaluations: Record<string, any>;
}) {
  const systemInstruction = 'You are a supportive, insightful executive interview mentor who helps candidates realize their potential and land high-paying roles.';

  const prompt = `
    You are the Head of Talent conducting a post-interview analysis.
    The candidate completed a mock interview for the following role:
    
    Job Title: ${params.setup.jobTitle}
    Job Description: ${params.setup.jobDescription}
    Experience Level: ${params.setup.experienceLevel}
    Focus Area: ${params.setup.focusArea}
    
    Here is the complete history:
    ${params.questions.map((q: any) => `
      Question (${q.category}): ${q.questionText}
      Rationale for asking is: ${q.rationale}
      Candidate Answer: "${params.answers[q.id] || '(No Answer Provided)'}"
      Evaluation details:
        Score: ${params.evaluations[q.id]?.score || 0}/100
        Feedback highlight: ${params.evaluations[q.id]?.feedback || 'N/A'}
    `).join('\n\n')}
    
    Synthesize this performance into:
    1. An overall interview consensus score (out of 100).
    2. A highly insightful overall feedback report (encourage them, provide 3 actionable long-term career prep tips tailored specifically to the gaps shown above, and sum up their cultural and technical fit).
  `;

  const schema = {
    type: 'OBJECT',
    properties: {
      overallScore: { type: 'INTEGER', description: 'Weighted or synthesized final score (0 to 100) based on all answers.' },
      overallFeedback: { type: 'STRING', description: 'Comprehensive developmental analysis, encouragement, and actionable next steps.' }
    },
    required: ['overallScore', 'overallFeedback']
  };

  return callGeminiRest(prompt, systemInstruction, schema);
}
