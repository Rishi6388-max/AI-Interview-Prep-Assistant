import { useState } from 'react';
import { SetupScreen, InterviewScreen, SummaryScreen } from './components';
import { InterviewSetup, Question, QuestionEvaluation } from './types';
import { BrainCircuit, Loader2, Sparkles, AlertCircle, RefreshCw } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

export default function App() {
  const [status, setStatus] = useState<'setup' | 'interviewing' | 'completed'>('setup');
  const [setup, setSetup] = useState<InterviewSetup | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [evaluations, setEvaluations] = useState<Record<string, QuestionEvaluation>>({});

  // Loading and overall results states
  const [isLoading, setIsLoading] = useState(false);
  const [loadingText, setLoadingText] = useState('');
  const [overallScore, setOverallScore] = useState<number | null>(null);
  const [overallFeedback, setOverallFeedback] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Initialize Interview: Custom script generation
  const handleStartInterview = async (setupParams: InterviewSetup) => {
    setIsLoading(true);
    setErrorMessage(null);
    setLoadingText('Curating role-specific interview requirements...');
    setSetup(setupParams);
    
    try {
      const response = await fetch('/api/interview/generate-questions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(setupParams),
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(errorText || 'Server failed to curate custom questions.');
      }

      const data = await response.json();
      if (!data.questions || data.questions.length === 0) {
        throw new Error('AI was unable to generate a valid script. Please simplify or review your Job Description.');
      }

      setQuestions(data.questions);
      setAnswers({});
      setEvaluations({});
      setStatus('interviewing');
    } catch (err: any) {
      console.error(err);
      setErrorMessage(err.message || 'An unexpected networking issues occurred while creating the script.');
    } finally {
      setIsLoading(false);
    }
  };

  // Complete Interview: Synthesizing overall feedback analytics
  const handleFinishInterview = async (
    finalAnswers: Record<string, string>,
    finalEvaluations: Record<string, QuestionEvaluation>
  ) => {
    setIsLoading(true);
    setErrorMessage(null);
    setLoadingText('Analyzing candidate transcripts and aggregating executive talent consensus feedback...');
    setAnswers(finalAnswers);
    setEvaluations(finalEvaluations);

    try {
      const response = await fetch('/api/interview/summarize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          setup,
          questions,
          answers: finalAnswers,
          evaluations: finalEvaluations,
        }),
      });

      if (!response.ok) {
        throw new Error('Failed to summarize mock session history from server.');
      }

      const data = await response.json();
      setOverallScore(data.overallScore || 0);
      setOverallFeedback(data.overallFeedback || 'Assessment summary completed by system recruiter.');
      setStatus('completed');
    } catch (err: any) {
      console.error(err);
      // Fallback fallback weighted score synthesis if summaries fail
      const scoreArr = Object.values(finalEvaluations).map((e) => e.score);
      const avgScore = scoreArr.length > 0 ? Math.round(scoreArr.reduce((a, b) => a + b, 0) / scoreArr.length) : 50;
      setOverallScore(avgScore);
      setOverallFeedback('Synthesizing error encountered: Here is a local scoring summary aggregated from your individual answered questions.');
      setStatus('completed');
    } finally {
      setIsLoading(false);
    }
  };

  const handleRestart = () => {
    setStatus('setup');
    setSetup(null);
    setQuestions([]);
    setAnswers({});
    setEvaluations({});
    setOverallScore(null);
    setOverallFeedback(null);
    setErrorMessage(null);
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col font-sans">
      
      {/* Premium Professional Recruitment Platform Header */}
      <header className="border-b border-slate-200 bg-white/80 backdrop-blur-md sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          
          {/* Logo Brand */}
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-slate-900 rounded-xl text-white shadow-md shadow-slate-900/10">
              <BrainCircuit className="w-5 h-5 text-emerald-400 stroke-[2.5]" />
            </div>
            <div>
              <span className="font-extrabold font-display tracking-tight text-slate-900 text-base">
                IntervAI
              </span>
              <span className="text-[9px] uppercase tracking-wider font-bold block text-emerald-600 font-mono -mt-1">
                Elite recruitment prep
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <div className="text-right hidden sm:block">
              <div className="text-xs font-semibold text-slate-900">Enterprise Edition</div>
              <div className="text-[10px] text-slate-400 font-mono">Live Mock Environment</div>
            </div>
          </div>
        </div>
      </header>

      {/* Main Core Content Stage */}
      <main className="flex-1 max-w-7xl w-full mx-auto pb-16 pt-6">
        
        {/* Dynamic Global Notifications */}
        {errorMessage && (
          <div className="max-w-4xl mx-auto px-4 mb-6">
            <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl text-rose-800 text-sm flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
              <div className="flex-1">
                <span className="font-bold">IntervAI System Notice:</span> {errorMessage}
              </div>
              <button 
                onClick={handleRestart} 
                className="text-xs font-bold text-rose-700 bg-rose-100 hover:bg-rose-200 py-1 px-3 rounded-lg transition-colors flex items-center gap-1.5"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Reset System
              </button>
            </div>
          </div>
        )}

        <AnimatePresence mode="wait">
          {isLoading ? (
            <motion.div
              key="loader"
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              className="max-w-md mx-auto py-24 px-4 text-center mt-12"
            >
              <div className="relative inline-block mb-6">
                {/* Double pulsing ring loaders */}
                <div className="absolute inset-0 rounded-full bg-emerald-500/10 animate-ping" />
                <div className="p-5 bg-white/70 backdrop-blur-sm rounded-full border border-slate-200 relative">
                  <Loader2 className="w-10 h-10 text-emerald-600 animate-spin" />
                </div>
              </div>

              <h3 className="text-lg font-bold font-display text-slate-800 mb-2">
                Processing with Gemini AI
              </h3>
              <p className="text-sm text-slate-500 leading-relaxed max-w-xs mx-auto mb-4">
                {loadingText}
              </p>
              
              <div className="inline-flex items-center gap-1.5 bg-slate-100 text-slate-500 text-xs px-3 py-1.5 rounded-full font-mono font-medium">
                <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                Validating evaluation metrics...
              </div>
            </motion.div>
          ) : (
            <>
              {status === 'setup' && (
                <SetupScreen onStart={handleStartInterview} isLoading={isLoading} />
              )}

              {status === 'interviewing' && setup && (
                <InterviewScreen
                  setup={setup}
                  questions={questions}
                  onFinish={handleFinishInterview}
                  onRestart={handleRestart}
                />
              )}

              {status === 'completed' && setup && (
                <SummaryScreen
                  setup={setup}
                  questions={questions}
                  answers={answers}
                  evaluations={evaluations}
                  overallScore={overallScore || 0}
                  overallFeedback={overallFeedback || ''}
                  onRestart={handleRestart}
                />
              )}
            </>
          )}
        </AnimatePresence>
      </main>

      {/* Corporate Professional Footer */}
      <footer className="bg-white border-t border-slate-200 py-6 text-center text-xs text-slate-400">
        <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div>
            © 2026 IntervAI Recruitment Systems. All rights secured.
          </div>
          <div className="flex items-center gap-4">
            <span className="hover:text-slate-600 transition-colors">Privacy Agreement</span>
            <span>•</span>
            <span className="hover:text-slate-600 transition-colors">System Health: Green</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
