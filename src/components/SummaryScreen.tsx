import { useState } from 'react';
import { Question, QuestionEvaluation, InterviewSetup } from '../types';
import { Award, Briefcase, ThumbsUp, AlertTriangle, ArrowRight, RotateCcw, ChevronDown, ChevronUp, CheckCircle, Flame, Star, Sparkles, BookOpen } from 'lucide-react';
import { motion } from 'motion/react';

interface SummaryScreenProps {
  setup: InterviewSetup;
  questions: Question[];
  answers: Record<string, string>;
  evaluations: Record<string, QuestionEvaluation>;
  overallScore: number;
  overallFeedback: string;
  onRestart: () => void;
}

export default function SummaryScreen({
  setup,
  questions,
  answers,
  evaluations,
  overallScore,
  overallFeedback,
  onRestart
}: SummaryScreenProps) {
  const [expandedId, setExpandedId] = useState<string | null>(questions[0]?.id || null);

  const toggleExpand = (id: string) => {
    setExpandedId(prev => (prev === id ? null : id));
  };

  // Determine score label color
  const getScoreColor = (score: number) => {
    if (score >= 80) return 'text-emerald-600 bg-emerald-50 border-emerald-100';
    if (score >= 60) return 'text-amber-600 bg-amber-50 border-amber-100';
    return 'text-rose-600 bg-rose-50 border-rose-100';
  };

  const getScoreFill = (score: number) => {
    if (score >= 80) return 'stroke-emerald-600';
    if (score >= 60) return 'stroke-amber-500';
    return 'stroke-rose-500';
  };

  return (
    <div className="max-w-4xl mx-auto py-6 px-4">
      {/* Overview Analytics Dashboard Card */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
        
        {/* Synthetic Consensus Score Panel */}
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 flex flex-col items-center justify-center text-center">
          <span className="text-xs font-bold font-mono tracking-wider text-slate-400 uppercase mb-4">
            Interview Consensus Score
          </span>
          
          <div className="relative mb-4">
            <svg className="w-32 h-32 transform -rotate-90">
              <circle cx="64" cy="64" r="54" stroke="#f1f5f9" strokeWidth="10" fill="transparent" />
              <circle
                cx="64"
                cy="64"
                r="54"
                strokeWidth="10"
                fill="transparent"
                strokeDasharray={339.292}
                strokeDashoffset={339.292 - (339.292 * overallScore) / 100}
                className={`transition-all duration-1000 ease-out fill-none ${getScoreFill(overallScore)}`}
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-4xl font-extrabold text-slate-800 tracking-tight">{overallScore}</span>
              <span className="text-xs font-mono font-bold text-slate-400 uppercase tracking-wider">Out of 100</span>
            </div>
          </div>

          <span className={`inline-flex px-3 py-1 rounded-full text-xs font-bold border ${getScoreColor(overallScore)}`}>
            {overallScore >= 80 ? 'Excellent Match' : overallScore >= 60 ? 'Competent Match' : 'Development Required'}
          </span>
        </div>

        {/* Head of Talent Consensus Debrief */}
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 md:col-span-2 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 mb-3">
              <div className="p-1.5 bg-emerald-100 text-emerald-800 rounded-lg">
                <Sparkles className="w-4 h-4 text-emerald-600 animate-pulse" />
              </div>
              <h3 className="font-bold text-slate-800 font-display text-sm">Consultant Evaluation Diagnostics</h3>
            </div>
            
            <p className="text-sm text-slate-600 leading-relaxed max-h-[160px] overflow-y-auto">
              {overallFeedback}
            </p>
          </div>

          <div className="pt-4 border-t border-slate-100 mt-4 flex items-center justify-between text-xs text-slate-400">
            <span className="flex items-center gap-1.5 font-medium">
              <Briefcase className="w-3.5 h-3.5 text-slate-400" />
              {setup.jobTitle} • {setup.experienceLevel}
            </span>
            <span className="font-mono">Evaluated securely via LLM</span>
          </div>
        </div>
      </div>

      {/* Structured Drill-down Answer Review */}
      <div className="mb-8">
        <div className="flex items-center gap-2 mb-4">
          <BookOpen className="w-5 h-5 text-emerald-600" />
          <h2 className="text-lg font-bold font-display text-slate-800">Mock Interview Questionnaire Log</h2>
        </div>

        <div className="space-y-4">
          {questions.map((question, index) => {
            const answer = answers[question.id] || '';
            const evaluation = evaluations[question.id];
            const isExpanded = expandedId === question.id;

            return (
              <div 
                key={question.id}
                className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden transition-all duration-300"
              >
                {/* Collapsible header */}
                <button
                  id={`toggle-drilldown-${question.id}`}
                  onClick={() => toggleExpand(question.id)}
                  type="button"
                  className="w-full text-left p-4 sm:p-5 flex items-center justify-between gap-4 cursor-pointer hover:bg-slate-50/50"
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center flex-wrap gap-2 mb-1.5">
                      <span className="text-xs font-bold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded-full font-sans">
                        Q{index + 1}
                      </span>
                      <span className="text-xs font-bold text-slate-500 bg-slate-100 px-2 py-0.5 rounded-full uppercase tracking-wider font-mono">
                        {question.category}
                      </span>
                    </div>
                    <h3 className="font-bold text-slate-900 text-sm sm:text-base truncate leading-snug">
                      {question.questionText}
                    </h3>
                  </div>

                  <div className="flex items-center gap-3">
                    {evaluation && (
                      <span className="text-sm font-extrabold text-slate-800 bg-slate-100 py-1 px-2.5 rounded-lg border border-slate-200">
                        {evaluation.score}
                      </span>
                    )}
                    {isExpanded ? <ChevronUp className="w-5 h-5 text-slate-400" /> : <ChevronDown className="w-5 h-5 text-slate-400" />}
                  </div>
                </button>

                {/* Animated Body expanded */}
                {isExpanded && (
                  <div className="px-5 pb-5 pt-1 border-t border-slate-100 space-y-5 text-sm">
                    {/* User answer vs Model answer comparison */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-3">
                      
                      {/* Left: Candidate Answer */}
                      <div className="bg-slate-50/50 rounded-xl p-4 border border-slate-200/60">
                        <span className="font-bold font-display text-xs text-slate-500 block mb-2 uppercase tracking-wide">
                          Your Recorded Response
                        </span>
                        <p className="text-slate-700 leading-relaxed font-sans whitespace-pre-wrap min-h-[100px]">
                          {answer ? `"${answer}"` : 'No answer was provided for this question during testing.'}
                        </p>
                      </div>

                      {/* Right: Model Answer */}
                      <div className="bg-emerald-50/20 rounded-xl p-4 border border-emerald-100">
                        <span className="font-bold font-display text-xs text-emerald-700 block mb-2 uppercase tracking-wide flex items-center gap-1">
                          <CheckCircle className="w-3.5 h-3.5" />
                          Recommended Best-Practice Outline
                        </span>
                        <p className="text-slate-800 leading-relaxed font-sans whitespace-pre-wrap min-h-[100px] max-h-[220px] overflow-y-auto">
                          {evaluation?.modelAnswer || 'A model answer will compile upon completing the individual answer evaluation.'}
                        </p>
                      </div>
                    </div>

                    {/* Detailed Feedbacks if evaluated */}
                    {evaluation ? (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-slate-50 p-4 rounded-xl border border-slate-200/60">
                        <div>
                          <span className="font-bold text-xs text-emerald-800 block mb-1.5 uppercase tracking-wide">Strengths Highlighted:</span>
                          <ul className="space-y-1 text-xs text-slate-600 pl-4 list-disc">
                            {evaluation.strengths.map((item, key) => (
                              <li key={key}>{item}</li>
                            ))}
                          </ul>
                        </div>
                        <div>
                          <span className="font-bold text-xs text-amber-800 block mb-1.5 uppercase tracking-wide">Areas of Improvement:</span>
                          <ul className="space-y-1 text-xs text-slate-600 pl-4 list-disc">
                            {evaluation.weaknesses.map((item, key) => (
                              <li key={key}>{item}</li>
                            ))}
                          </ul>
                        </div>
                      </div>
                    ) : (
                      <div className="p-4 bg-amber-50 text-amber-800 rounded-xl text-xs flex items-center gap-2">
                        <AlertTriangle className="w-4 h-4 text-amber-600" />
                        This question was not submitted for evaluation during the session.
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Control Actions */}
      <div className="flex items-center justify-center gap-3 pt-4 border-t border-slate-200">
        <button
          id="summarize-restart-btn"
          onClick={onRestart}
          type="button"
          className="inline-flex items-center gap-2 px-6 py-3 border border-slate-200 hover:border-slate-300 text-slate-700 font-bold rounded-xl transition-all hover:bg-slate-50 cursor-pointer text-sm"
        >
          <RotateCcw className="w-4 h-4" />
          Retake / Practice Another Role
        </button>
      </div>
    </div>
  );
}
