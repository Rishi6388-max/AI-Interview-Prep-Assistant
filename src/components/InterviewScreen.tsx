import { useState, useRef, useEffect } from 'react';
import { Question, QuestionEvaluation, InterviewSetup } from '../types';
import { Volume2, VolumeX, Mic, MicOff, AlertCircle, ArrowRight, HelpCircle, Star, ThumbsUp, HelpCircle as HelpIcon, ChevronRight, CheckCircle2, RotateCcw, Award } from 'lucide-react';
import AudioVisualizer from './AudioVisualizer';
import { motion, AnimatePresence } from 'motion/react';
import { hasClientApiKey, clientEvaluateAnswer } from '../lib/geminiFallback';

interface InterviewScreenProps {
  setup: InterviewSetup;
  questions: Question[];
  onFinish: (answers: Record<string, string>, evaluations: Record<string, QuestionEvaluation>) => void;
  onRestart: () => void;
}

export default function InterviewScreen({ setup, questions, onFinish, onRestart }: InterviewScreenProps) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answerText, setAnswerText] = useState('');
  const [showRationale, setShowRationale] = useState(false);
  const [isEvaluating, setIsEvaluating] = useState(false);
  const [evaluation, setEvaluation] = useState<QuestionEvaluation | null>(null);
  
  // Audio state
  const [isListening, setIsListening] = useState(false);
  const [speechSupported, setSpeechSupported] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);

  // Completed answers & evaluations
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [evaluations, setEvaluations] = useState<Record<string, QuestionEvaluation>>({});

  const recognitionRef = useRef<any>(null);
  const currentQuestion = questions[currentIndex];

  // Speech Recognition Check
  useEffect(() => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (SpeechRecognition) {
      setSpeechSupported(true);
    }
  }, []);

  // Text-to-Speech (TTS)
  const speakQuestion = () => {
    if (!window.speechSynthesis) return;
    
    if (isSpeaking) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
      return;
    }

    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(currentQuestion.questionText);
    utterance.rate = 1.0;
    utterance.pitch = 1.0;
    
    utterance.onstart = () => setIsSpeaking(true);
    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => setIsSpeaking(false);

    window.speechSynthesis.speak(utterance);
  };

  // Stop speaking when question changes
  useEffect(() => {
    if (window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(false);
    setAnswerText(answers[currentQuestion?.id] || '');
    setEvaluation(evaluations[currentQuestion?.id] || null);
    setShowRationale(false);

    // Auto-read if voice mode is on and we just arrived on a new question
    if (setup.voiceModeEnabled && currentQuestion) {
      const timer = setTimeout(() => {
        const utterance = new SpeechSynthesisUtterance(currentQuestion.questionText);
        utterance.rate = 1.0;
        utterance.onstart = () => setIsSpeaking(true);
        utterance.onend = () => setIsSpeaking(false);
        window.speechSynthesis.speak(utterance);
      }, 550);
      return () => clearTimeout(timer);
    }
  }, [currentIndex, currentQuestion]);

  // Clean speech synthesis on unmount
  useEffect(() => {
    return () => {
      if (window.speechSynthesis) {
        window.speechSynthesis.cancel();
      }
      if (recognitionRef.current) {
        recognitionRef.current.stop();
      }
    };
  }, []);

  // Toggle speech-to-text
  const toggleListening = () => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      alert("Speech recognition isn't supported in this browser window. Please try using another browser or type directly.");
      return;
    }

    if (isListening) {
      if (recognitionRef.current) {
        recognitionRef.current.stop();
      }
      setIsListening(false);
    } else {
      try {
        const rec = new SpeechRecognition();
        rec.continuous = true;
        rec.interimResults = true;
        rec.lang = 'en-US';

        rec.onstart = () => {
          setIsListening(true);
        };

        rec.onresult = (event: any) => {
          let interimTranscript = '';
          let finalTranscript = '';

          for (let i = event.resultIndex; i < event.results.length; ++i) {
            const transcript = event.results[i][0].transcript;
            if (event.results[i].isFinal) {
              finalTranscript += transcript;
            } else {
              interimTranscript += transcript;
            }
          }

          if (finalTranscript) {
            setAnswerText(prev => {
              const needsSpace = prev.length > 0 && !prev.endsWith(' ');
              return prev + (needsSpace ? ' ' : '') + finalTranscript;
            });
          }
        };

        rec.onerror = (err: any) => {
          console.error("Speech recognition error", err);
          setIsListening(false);
        };

        rec.onend = () => {
          setIsListening(false);
        };

        recognitionRef.current = rec;
        rec.start();
      } catch (e) {
        console.error(e);
        setIsListening(false);
      }
    }
  };

  // Submit Answer & Evaluate via backend
  const evaluateAnswer = async () => {
    if (!answerText.trim() || isEvaluating) return;

    if (isListening && recognitionRef.current) {
      recognitionRef.current.stop();
      setIsListening(false);
    }

    setIsEvaluating(true);
    setEvaluation(null);

    try {
      let dataObj;
      if (hasClientApiKey()) {
        dataObj = await clientEvaluateAnswer({
          jobDescription: setup.jobDescription,
          questionObj: currentQuestion,
          userAnswer: answerText.trim()
        });
      } else {
        const response = await fetch('/api/interview/evaluate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            jobDescription: setup.jobDescription,
            questionObj: currentQuestion,
            userAnswer: answerText.trim()
          })
        });

        if (response.status === 404 || response.status === 405) {
          throw new Error('DEPLOYMENT_STATIC_BACKEND_MISSING');
        }

        if (!response.ok) {
          throw new Error('Could not evaluate response from the server.');
        }

        dataObj = await response.json() as QuestionEvaluation;
      }

      setEvaluation(dataObj);

      // Save answer and evaluation locally
      setAnswers(prev => ({ ...prev, [currentQuestion.id]: answerText.trim() }));
      setEvaluations(prev => ({ ...prev, [currentQuestion.id]: dataObj }));

    } catch (err: any) {
      if (err.message === 'DEPLOYMENT_STATIC_BACKEND_MISSING') {
        alert("This static client deployment requires a Gemini API Key to function. Please quit the session and enter an API Key in the setup dashboard config bar to evaluate answers!");
      } else {
        alert("Error evaluating response: " + err.message);
      }
    } finally {
      setIsEvaluating(false);
    }
  };

  const handleNext = () => {
    if (currentIndex < questions.length - 1) {
      setCurrentIndex(prev => prev + 1);
    } else {
      // Completed last question! Trigger overall analysis
      onFinish(answers, evaluations);
    }
  };

  const handleBack = () => {
    if (currentIndex > 0) {
      setCurrentIndex(prev => prev - 1);
    }
  };

  const progressPercent = Math.round(((currentIndex + 1) / questions.length) * 100);

  return (
    <div className="max-w-4xl mx-auto py-6 px-4">
      {/* Dynamic Header Step Counter */}
      <div className="mb-6">
        <div className="flex items-center justify-between text-sm mb-2 text-slate-500 font-medium">
          <button 
            onClick={onRestart}
            className="flex items-center gap-1.5 hover:text-slate-900 transition-colors"
          >
            <RotateCcw className="w-4 h-4" />
            Quit mock session
          </button>
          <span>Question {currentIndex + 1} of {questions.length}</span>
        </div>

        {/* Dynamic Timeline Bar */}
        <div className="w-full bg-slate-200 h-2 rounded-full overflow-hidden">
          <div 
            className="bg-emerald-500 h-full transition-all duration-500 ease-out"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Question Panel */}
        <div className="md:col-span-2 space-y-6">
          <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 relative overflow-hidden">
            {/* Corner Tag */}
            <div className="absolute right-0 top-0 bg-slate-100 text-slate-700 px-4 py-1.5 rounded-bl-xl text-xs font-semibold uppercase tracking-wider font-mono">
              {currentQuestion.category}
            </div>

            <span className="inline-block text-xs font-bold text-emerald-600 bg-emerald-50 px-2.5 py-1 rounded-md mb-4 uppercase tracking-wider">
              Recruiter prompt
            </span>

            <h2 className="text-xl sm:text-2xl font-bold font-display text-slate-900 mb-6 leading-snug">
              {currentQuestion.questionText}
            </h2>

            {/* Speaking voice utilities */}
            <div className="flex flex-wrap items-center gap-2 mb-4">
              <button
                type="button"
                id="voice-speak-question-btn"
                onClick={speakQuestion}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                  isSpeaking
                    ? 'bg-amber-100 text-amber-800 hover:bg-amber-100/85'
                    : 'bg-indigo-50 text-indigo-700 hover:bg-indigo-100'
                }`}
              >
                {isSpeaking ? (
                  <>
                    <VolumeX className="w-4 h-4" />
                    Mute Recruiter
                  </>
                ) : (
                  <>
                    <Volume2 className="w-4 h-4" />
                    Read Question Aloud
                  </>
                )}
              </button>

              <button
                type="button"
                id="show-rationale-btn"
                onClick={() => setShowRationale(!showRationale)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                  showRationale
                    ? 'bg-slate-200 text-slate-800'
                    : 'bg-slate-50 text-slate-600 hover:bg-slate-100'
                }`}
              >
                <HelpCircle className="w-4 h-4" />
                {showRationale ? 'Hide Recruiter Rationale' : 'Recruiter Tip'}
              </button>
            </div>

            <AnimatePresence>
              {showRationale && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  className="overflow-hidden"
                >
                  <div className="p-4 bg-amber-50/50 rounded-xl border border-amber-100 mt-2 text-sm text-slate-700 leading-relaxed">
                    <span className="font-bold text-amber-800 block mb-1">Recruiter Insight:</span>
                    {currentQuestion.rationale}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* User Response Area */}
          <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
            <h3 className="font-bold font-display text-slate-800 mb-3 flex items-center justify-between">
              <span>Your Answer Workspace</span>
              <span className="text-xs font-mono font-medium text-slate-400">
                {answerText.split(/\s+/).filter(Boolean).length} words
              </span>
            </h3>

            {/* Answer Field */}
            <div className="relative mb-4">
              <textarea
                id="answer-input-textarea"
                rows={6}
                value={answerText}
                onChange={(e) => setAnswerText(e.target.value)}
                placeholder="Draft your detailed answer here. Try to use real examples, achievements, metrics, and technical keywords..."
                className="w-full p-4 rounded-xl border border-slate-200 focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/15 focus:outline-none transition-all placeholder:text-slate-400 text-sm resize-none pr-10"
              />
              
              {/* Voice mode active button */}
              {speechSupported && (
                <button
                  type="button"
                  id="mic-speak-capture-btn"
                  onClick={toggleListening}
                  className={`absolute right-3.5 bottom-3.5 p-2.5 rounded-full transition-all cursor-pointer ${
                    isListening
                      ? 'bg-emerald-500 hover:bg-emerald-600 text-white shadow-md shadow-emerald-500/20'
                      : 'bg-slate-100 hover:bg-slate-200 text-slate-600'
                  }`}
                  title={isListening ? 'Stop transcription recording' : 'Dictate / Speak answer'}
                >
                  {isListening ? <MicOff className="w-5 h-5 animate-pulse" /> : <Mic className="w-5 h-5" />}
                </button>
              )}
            </div>

            {/* Audio waveform display during recording */}
            {speechSupported && (isListening || isEvaluating) && (
              <div className="mb-4 bg-slate-50 border border-slate-100 rounded-xl px-4 py-2 flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500">
                  {isListening ? 'Capture mode: Speak normal-paced into microphone...' : 'Gemini AI parsing details...'}
                </span>
                <AudioVisualizer isListening={isListening} isProcessing={isEvaluating} />
              </div>
            )}

            {/* Action buttons */}
            <div className="flex items-center justify-between border-t border-slate-100 pt-4">
              <div className="flex gap-2">
                <button
                  type="button"
                  id="previous-question-btn"
                  onClick={handleBack}
                  disabled={currentIndex === 0}
                  className="px-4 py-2 border border-slate-200 text-slate-600 font-medium text-sm rounded-lg hover:bg-slate-50 transition-colors disabled:opacity-40 disabled:hover:bg-transparent"
                >
                  Back
                </button>
              </div>

              <div className="flex gap-2">
                <button
                  id="evaluate-submission-btn"
                  type="button"
                  onClick={evaluateAnswer}
                  disabled={!answerText.trim() || isEvaluating}
                  className="px-6 py-2.5 bg-slate-900 hover:bg-slate-800 text-white font-bold text-sm rounded-lg transition-colors shadow-sm disabled:opacity-40 flex items-center gap-1.5 cursor-pointer"
                >
                  {isEvaluating ? 'Evaluating...' : (evaluation ? 'Re-Evaluate Answer' : 'Submit & Evaluate')}
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Real-Time Assessment Sidebar */}
        <div className="md:col-span-1">
          <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden sticky top-6">
            <div className="p-4 bg-slate-50 border-b border-slate-200">
              <h4 className="font-bold text-slate-800 font-display flex items-center gap-1.5 text-sm">
                <Award className="w-4 h-4 text-emerald-600" />
                Question Diagnostic
              </h4>
            </div>

            <div className="p-4 min-h-[300px] flex flex-col">
              <AnimatePresence mode="wait">
                {evaluation ? (
                  <motion.div
                    key="content"
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="flex-1 flex flex-col"
                  >
                    {/* Score badge circles */}
                    <div className="text-center mb-4 pt-2">
                      <div className="inline-block relative">
                        <svg className="w-20 h-20 transform -rotate-90">
                          {/* Background and progress track SVG */}
                          <circle cx="40" cy="40" r="34" stroke="#e2e8f0" strokeWidth="6" fill="transparent" />
                          <circle
                            cx="40"
                            cy="40"
                            r="34"
                            stroke={evaluation.score >= 80 ? '#10b981' : evaluation.score >= 50 ? '#f59e0b' : '#ef4444'}
                            strokeWidth="6"
                            fill="transparent"
                            strokeDasharray={213.628}
                            strokeDashoffset={213.628 - (213.628 * evaluation.score) / 100}
                            className="transition-all duration-1000 ease-out"
                          />
                        </svg>
                        <div className="absolute inset-0 flex flex-col items-center justify-center">
                          <span className="text-2xl font-extrabold text-slate-800">{evaluation.score}</span>
                          <span className="text-[9px] uppercase tracking-wider text-slate-400 font-bold font-mono">Pts</span>
                        </div>
                      </div>
                      <div className="mt-1 font-semibold text-xs text-slate-500">
                        Response score rating
                      </div>
                    </div>

                    {/* Quick strengths */}
                    <div className="space-y-3 flex-1 text-xs">
                      <div>
                        <span className="text-emerald-700 font-bold uppercase tracking-wider text-[10px] block mb-1">✓ Key Strengths</span>
                        <ul className="list-disc pl-4 space-y-1 text-slate-600">
                          {evaluation.strengths.slice(0, 2).map((item, id) => (
                            <li key={id}>{item}</li>
                          ))}
                        </ul>
                      </div>

                      <div>
                        <span className="text-amber-700 font-bold uppercase tracking-wider text-[10px] block mb-1">✗ Gaps Identified</span>
                        <ul className="list-disc pl-4 space-y-1 text-slate-600">
                          {evaluation.weaknesses.slice(0, 2).map((item, id) => (
                            <li key={id}>{item}</li>
                          ))}
                        </ul>
                      </div>
                    </div>

                    {/* View full feedback modal/collapsible switch */}
                    <div className="pt-4 border-t border-slate-100 mt-4 flex flex-col gap-2">
                      <div className="p-3 bg-slate-50 rounded-lg text-[11px] text-slate-500 italic">
                        "{evaluation.feedback.slice(0, 150)}..."
                      </div>
                      <button
                        id="next-question-btn"
                        onClick={handleNext}
                        className="w-full flex items-center justify-center gap-1 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-lg transition-colors cursor-pointer"
                      >
                        {currentIndex < questions.length - 1 ? 'Next Question' : 'Complete Interview'}
                        <ArrowRight className="w-4 h-4" />
                      </button>
                    </div>
                  </motion.div>
                ) : (
                  <motion.div
                    key="empty"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="flex-1 flex flex-col items-center justify-center text-center text-slate-400 py-10"
                  >
                    <AlertCircle className="w-10 h-10 text-slate-300 mb-3" />
                    <p className="text-sm font-medium">No results compiled yet</p>
                    <p className="text-xs text-slate-400 mt-1 max-w-[200px] leading-relaxed">
                      Write or speak your thoughts, then submit to receive real-time Gemini evaluation.
                    </p>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>
      </div>

      {/* Modal/Full view of evaluated question below workspace if available */}
      {evaluation && (
        <motion.div
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 mt-6 overflow-hidden"
        >
          <h4 className="text-base font-bold font-display text-slate-800 mb-4 border-b border-slate-100 pb-2 flex items-center gap-1.5">
            <CheckCircle2 className="w-5 h-5 text-emerald-600" />
            Full Evaluator Debrief
          </h4>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-sm">
            <div className="space-y-4">
              <div>
                <span className="font-bold text-slate-800 block mb-1">Hiring Manager Feedback:</span>
                <p className="text-slate-600 leading-relaxed bg-slate-50 p-4 rounded-xl border border-slate-100">
                  {evaluation.feedback}
                </p>
              </div>

              <div>
                <span className="font-bold text-slate-800 block mb-1.5">Candidate Strengths:</span>
                <ul className="space-y-1.5 pl-1">
                  {evaluation.strengths.map((item, id) => (
                    <li key={id} className="flex items-start gap-2 text-slate-600">
                      <span className="text-emerald-500 font-bold">✓</span>
                      {item}
                    </li>
                  ))}
                </ul>
              </div>

              <div>
                <span className="font-bold text-slate-800 block mb-1.5">Areas of Improvement:</span>
                <ul className="space-y-1.5 pl-1">
                  {evaluation.weaknesses.map((item, id) => (
                    <li key={id} className="flex items-start gap-2 text-slate-600">
                      <span className="text-amber-500 font-bold">•</span>
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div>
              <span className="font-bold text-slate-800 block mb-1.5">Model Answer (A+ Benchmark):</span>
              <div className="bg-emerald-50/20 border border-emerald-100 p-4 rounded-xl text-slate-700 leading-relaxed font-sans max-h-[360px] overflow-y-auto">
                {evaluation.modelAnswer}
              </div>
            </div>
          </div>
        </motion.div>
      )}
    </div>
  );
}
