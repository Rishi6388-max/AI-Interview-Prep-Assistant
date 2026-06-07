import { useState } from 'react';
import { SetupScreen, InterviewScreen, SummaryScreen } from './components';
import { InterviewSetup, Question, QuestionEvaluation } from './types';
import { BrainCircuit, Loader2, Sparkles, AlertCircle, RefreshCw, Key } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { hasClientApiKey, clientGenerateQuestions, clientSummarizeSession } from './lib/geminiFallback';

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
      let data;
      // If we have VITE environment variable or cached key, run browser direct-fetching automatically
      if (hasClientApiKey()) {
        data = await clientGenerateQuestions(setupParams);
      } else {
        const response = await fetch('/api/interview/generate-questions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(setupParams),
        });

        if (response.status === 404 || response.status === 405) {
          throw new Error('DEPLOYMENT_STATIC_BACKEND_MISSING');
        }

        if (!response.ok) {
          const errorText = await response.text();
          throw new Error(errorText || 'Server failed to curate custom questions.');
        }

        data = await response.json();
      }

      if (!data.questions || data.questions.length === 0) {
        throw new Error('AI was unable to generate a valid script. Please simplify or review your Job Description.');
      }

      setQuestions(data.questions);
      setAnswers({});
      setEvaluations({});
      setStatus('interviewing');
    } catch (err: any) {
      console.error(err);
      if (err.message === 'DEPLOYMENT_STATIC_BACKEND_MISSING') {
        setErrorMessage('STATIC_DEPLOYMENT_DETECTED');
      } else {
        setErrorMessage(err.message || 'An unexpected networking issue occurred while creating the script.');
      }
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
      let data;
      if (hasClientApiKey()) {
        data = await clientSummarizeSession({
          setup: setup!,
          questions,
          answers: finalAnswers,
          evaluations: finalEvaluations,
        });
      } else {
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

        if (response.status === 404 || response.status === 405) {
          throw new Error('DEPLOYMENT_STATIC_BACKEND_MISSING');
        }

        if (!response.ok) {
          throw new Error('Failed to summarize mock session history from server.');
        }

        data = await response.json();
      }

      setOverallScore(data.overallScore || 0);
      setOverallFeedback(data.overallFeedback || 'Assessment summary completed by system recruiter.');
      setStatus('completed');
    } catch (err: any) {
      console.error(err);
      if (err.message === 'DEPLOYMENT_STATIC_BACKEND_MISSING') {
        setErrorMessage('STATIC_DEPLOYMENT_DETECTED');
      } else {
        // Fallback fallback weighted score synthesis if summaries fail
        const scoreArr = Object.values(finalEvaluations).map((e) => e.score);
        const avgScore = scoreArr.length > 0 ? Math.round(scoreArr.reduce((a, b) => a + b, 0) / scoreArr.length) : 50;
        setOverallScore(avgScore);
        setOverallFeedback('Synthesizing error encountered: Here is a local scoring summary aggregated from your individual answered questions.');
        setStatus('completed');
      }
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
            {errorMessage === 'STATIC_DEPLOYMENT_DETECTED' ? (
              <div id="static-deployment-notice" className="p-5 bg-amber-50 border border-amber-300 rounded-2xl text-slate-800 text-sm flex flex-col sm:flex-row items-start gap-4">
                <div className="p-3 bg-amber-505 bg-amber-500 text-white rounded-xl shrink-0">
                  <AlertCircle className="w-6 h-6 text-white" />
                </div>
                <div className="flex-grow">
                  <span className="font-bold text-base text-slate-900 block mb-1">
                    Static Hosting / Cloudflare Environment Detected!
                  </span> 
                  <p className="text-sm text-slate-600 leading-relaxed mb-3">
                    This interview preparation tool is running as a static site. The custom Express backend is not alive on your Cloudflare instance, meaning backend API requests are responding with 405 (Method Not Allowed).
                  </p>
                  <p className="font-semibold text-sm text-slate-800 block mb-2">
                    To resolve this and prepare your custom mock interview:
                  </p>
                  <ol className="list-decimal pl-5 space-y-1.5 text-slate-600 text-xs mb-4">
                    <li><strong>Enter your key below:</strong> Scroll down and paste your personal Gemini API Key in the yellow <span className="font-semibold text-amber-800">Deployment Config</span> panel. It is saved completely locally in your browser!</li>
                    <li><strong>Continuous deployment fix:</strong> Provide <code>VITE_GEMINI_API_KEY</code> within your Cloudflare Pages Dashboard environment variables so it runs automatically.</li>
                  </ol>
                  <div className="flex gap-2">
                    <button 
                      id="dismiss-static-notice-btn"
                      onClick={() => setErrorMessage(null)} 
                      className="text-xs font-bold text-white bg-slate-900 hover:bg-slate-800 py-2.5 px-4 rounded-xl transition-colors shrink-0 cursor-pointer"
                    >
                      Configure API Key Below
                    </button>
                    <button 
                      id="reset-static-system-btn"
                      onClick={handleRestart} 
                      className="text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 py-2.5 px-4 rounded-xl transition-colors shrink-0 cursor-pointer"
                    >
                      Reset Setup
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl text-rose-800 text-sm flex items-start gap-3 w-full">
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
            )}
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
