import express, { Request, Response } from 'express';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI, Type } from '@google/genai';
import dotenv from 'dotenv';
import path from 'path';

dotenv.config();

const app = express();
app.use(express.json());

const PORT = 3000;

// Lazy-loaded Gemini AI client
let aiClient: GoogleGenAI | null = null;

function getGemini(): GoogleGenAI {
  if (!aiClient) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      console.error('CRITICAL ERROR: GEMINI_API_KEY is missing in the environment constraints.');
    }
    aiClient = new GoogleGenAI({
      apiKey: apiKey || '',
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return aiClient;
}

// 1. Endpoint: Generate Tailored Interview Questions
app.post('/api/interview/generate-questions', async (req: Request, res: Response) => {
  try {
    const { jobTitle, jobDescription, experienceLevel, focusArea } = req.body;

    if (!jobTitle || !jobDescription) {
      res.status(400).json({ error: 'Job title and job description are required.' });
      return;
    }

    const ai = getGemini();
    
    const prompt = `
      You are an expert hiring manager and technical recruiter. 
      Generate 5 highly relevant interview questions designed to evaluate a candidate for the following role:
      
      Job Title: ${jobTitle}
      Job Description: ${jobDescription}
      Candidate Experience level: ${experienceLevel}
      Focus Focus Area: ${focusArea || 'General competency'}
      
      Make sure to generate a balanced mix of questions:
      - 2 Technical questions specific to the role's stack, domain, or hard skills
      - 1 Behavioral question using the STAR method format (Situation, Task, Action, Result)
      - 1 Situational/Problem Solving question relative to the focus area
      - 1 General fit or communication question
      
      Return the output as a valid JSON object matching the requested schema.
    `;

    const response = await ai.models.generateContent({
      model: 'gemini-3.5-flash',
      contents: prompt,
      config: {
        systemInstruction: 'You are an elite, professional and friendly technical recruiter. You curate top-quality interview scripts targeted to assess concrete skills and behavioral adaptability. Generate highly realistic, customized questions.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            questions: {
              type: Type.ARRAY,
              description: 'Array of 5 generated interview questions',
              items: {
                type: Type.OBJECT,
                properties: {
                  id: { type: Type.STRING, description: 'Unique slug-like ID, e.g., q-1, q-2, etc.' },
                  questionText: { type: Type.STRING, description: 'The exact text of the question asked to the candidate.' },
                  category: { 
                    type: Type.STRING, 
                    description: 'The type of question',
                    enum: ['Technical', 'Behavioral', 'Situational', 'General'] 
                  },
                  rationale: { type: Type.STRING, description: "Recruiter tip on why this question is asked and what key skills it aims to trace." }
                },
                required: ['id', 'questionText', 'category', 'rationale']
              }
            }
          },
          required: ['questions']
        }
      }
    });

    const resultText = response.text || '{}';
    res.json(JSON.parse(resultText));
  } catch (error: any) {
    console.error('Error generating questions:', error);
    res.status(500).json({ error: error.message || 'Failed to generate interview questions' });
  }
});

// 2. Endpoint: Evaluate Individual User Answer
app.post('/api/interview/evaluate', async (req: Request, res: Response) => {
  try {
    const { jobDescription, questionObj, userAnswer } = req.body;

    if (!userAnswer || userAnswer.trim().length === 0) {
      res.status(400).json({ error: 'User answer cannot be empty.' });
      return;
    }

    const ai = getGemini();

    const prompt = `
      You are an expert recruiter and hiring manager conducting a mock interview debrief.
      Evaluate the candidate's answer for accuracy, professionalism, depth, and structural articulation.
      
      Job Context: ${jobDescription}
      
      Question Aspect:
      - Category: ${questionObj.category}
      - Rationale: ${questionObj.rationale}
      - Question: ${questionObj.questionText}
      
      Candidate's Provided Answer:
      "${userAnswer}"
      
      Perform a highly critical but constructive, supportive evaluation.
      Provide:
      1. A numeric score (0 to 100) representing the quality of the answer.
      2. Comprehensive constructive feedback.
      3. Active strengths of the response (give 2-3 granular points).
      4. Key weaknesses or areas missed (give 2-3 helpful points).
      5. A high-quality candidate model answer they could use as reference.
    `;

    const response = await ai.models.generateContent({
      model: 'gemini-3.5-flash',
      contents: prompt,
      config: {
        systemInstruction: 'You are a professional, helpful corporate interview coach. Your goal is to guide the candidate to outstanding heights. Use encouraging yet objective language.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            score: { type: Type.INTEGER, description: 'Score out of 100 (e.g., 85)' },
            feedback: { type: Type.STRING, description: 'Narrative overview detailing what was good and what could be better.' },
            strengths: { 
              type: Type.ARRAY, 
              items: { type: Type.STRING },
              description: 'List of specific strengths identified in their reply'
            },
            weaknesses: { 
              type: Type.ARRAY, 
              items: { type: Type.STRING },
              description: 'List of specific flaws, constructive items, or missing details in their reply'
            },
            modelAnswer: { 
              type: Type.STRING, 
              description: 'A stellar, ideal response demonstrating top-tier execution for reference.' 
            }
          },
          required: ['score', 'feedback', 'strengths', 'weaknesses', 'modelAnswer']
        }
      }
    });

    const resultText = response.text || '{}';
    res.json(JSON.parse(resultText));
  } catch (error: any) {
    console.error('Error evaluating response:', error);
    res.status(500).json({ error: error.message || 'Failed to evaluate interview answer' });
  }
});

// 3. Endpoint: Synthesize Final Overall Feedback
app.post('/api/interview/summarize', async (req: Request, res: Response) => {
  try {
    const { setup, questions, answers, evaluations } = req.body;

    const ai = getGemini();

    const prompt = `
      You are the Head of Talent conducting a post-interview analysis.
      The candidate completed a mock interview for the following role:
      
      Job Title: ${setup.jobTitle}
      Job Description: ${setup.jobDescription}
      Experience Level: ${setup.experienceLevel}
      Focus Area: ${setup.focusArea}
      
      Here is the complete history:
      ${questions.map((q: any) => `
        Question (${q.category}): ${q.questionText}
        Rationale for asking is: ${q.rationale}
        Candidate Answer: "${answers[q.id] || '(No Answer Provided)'}"
        Evaluation details:
          Score: ${evaluations[q.id]?.score || 0}/100
          Feedback highlight: ${evaluations[q.id]?.feedback || 'N/A'}
      `).join('\n\n')}
      
      Synthesize this performance into:
      1. An overall interview consensus score (out of 100).
      2. A highly insightful overall feedback report (encourage them, provide 3 actionable long-term career prep tips tailored specifically to the gaps shown above, and sum up their cultural and technical fit).
    `;

    const response = await ai.models.generateContent({
      model: 'gemini-3.5-flash',
      contents: prompt,
      config: {
        systemInstruction: 'You are a supportive, insightful executive interview mentor who helps candidates realize their potential and land high-paying roles.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            overallScore: { type: Type.INTEGER, description: 'Weighted or synthesized final score (0 to 100) based on all answers.' },
            overallFeedback: { type: Type.STRING, description: 'Comprehensive developmental analysis, encouragement, and actionable next steps.' }
          },
          required: ['overallScore', 'overallFeedback']
        }
      }
    });

    const resultText = response.text || '{}';
    res.json(JSON.parse(resultText));
  } catch (error: any) {
    console.error('Error summarizing interview:', error);
    res.status(500).json({ error: error.message || 'Failed to synthesize summary report' });
  }
});


// Hook Vite dev server middleware in non-production, or serve static build files in production
async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server starting on http://localhost:${PORT}`);
  });
}

startServer();
