export interface InterviewSetup {
  jobTitle: string;
  jobDescription: string;
  experienceLevel: 'Junior' | 'Mid-Level' | 'Senior';
  focusArea: string; // e.g., Coding, Leadership, Problem Solving
  voiceModeEnabled: boolean;
}

export interface Question {
  id: string;
  questionText: string;
  category: 'Technical' | 'Behavioral' | 'Situational' | 'General';
  rationale: string;
}

export interface QuestionEvaluation {
  questionId: string;
  score: number; // 0 to 100
  feedback: string;
  strengths: string[];
  weaknesses: string[];
  modelAnswer: string;
}

export interface InterviewSession {
  id: string;
  setup: InterviewSetup;
  questions: Question[];
  currentQuestionIndex: number;
  answers: Record<string, string>; // questionId -> user response text
  evaluations: Record<string, QuestionEvaluation>; // questionId -> evaluation
  overallFeedback?: string;
  overallScore?: number;
  status: 'setup' | 'interviewing' | 'completed';
  createdAt: string;
}

export interface PresetJob {
  title: string;
  description: string;
  focusArea: string;
}
