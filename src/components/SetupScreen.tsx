import React, { useState } from 'react';
import { PRESET_JOBS } from '../data/presets';
import { InterviewSetup } from '../types';
import { Briefcase, Key, Compass, Volume2, Mic, Sparkles, Loader2 } from 'lucide-react';
import { motion } from 'motion/react';
import { hasClientApiKey, saveClientApiKey, clearClientApiKey } from '../lib/geminiFallback';

interface SetupScreenProps {
  onStart: (setup: InterviewSetup) => void;
  isLoading: boolean;
}

export default function SetupScreen({ onStart, isLoading }: SetupScreenProps) {
  const [jobTitle, setJobTitle] = useState(PRESET_JOBS[0].title);
  const [jobDescription, setJobDescription] = useState(PRESET_JOBS[0].description);
  const [focusArea, setFocusArea] = useState(PRESET_JOBS[0].focusArea);
  const [experienceLevel, setExperienceLevel] = useState<'Junior' | 'Mid-Level' | 'Senior'>('Mid-Level');
  const [voiceModeEnabled, setVoiceModeEnabled] = useState(true);

  // Fallback direct configuration key state
  const [apiKey, setApiKey] = useState(() => localStorage.getItem('_intervai_user_api_key') || '');
  const [isKeyConfigOpen, setIsKeyConfigOpen] = useState(() => {
    // Open by default if they have a key or if a backend block might have occurred
    return localStorage.getItem('_intervai_user_api_key') !== null || window.location.hostname.includes('workers.dev') || window.location.hostname.includes('pages.dev');
  });

  const applyPreset = (preset: typeof PRESET_JOBS[0]) => {
    setJobTitle(preset.title);
    setJobDescription(preset.description);
    setFocusArea(preset.focusArea);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!jobTitle.trim() || !jobDescription.trim()) return;
    onStart({
      jobTitle: jobTitle.trim(),
      jobDescription: jobDescription.trim(),
      experienceLevel,
      focusArea: focusArea.trim(),
      voiceModeEnabled
    });
  };

  return (
    <div className="max-w-4xl mx-auto py-6 px-4">
      <div className="text-center mb-10">
        <motion.div
          initial={{ scale: 0.9, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ duration: 0.5 }}
          className="inline-flex items-center gap-2 bg-emerald-50 text-emerald-700 px-4 py-1.5 rounded-full text-sm font-semibold mb-3 border border-emerald-100"
        >
          <Sparkles className="w-4 h-4 text-emerald-600 animate-pulse" />
          Powered by Gemini 3.5 Flash
        </motion.div>
        
        <h1 className="text-4xl sm:text-5xl font-extrabold font-display tracking-tight text-slate-900 mb-4 bg-gradient-to-r from-slate-900 via-emerald-800 to-slate-900 bg-clip-text text-transparent">
          AI Interview Preparation Assistant
        </h1>
        <p className="text-lg text-slate-600 max-w-2xl mx-auto">
          Elevate your interview game. Generate custom mock scripts based on any job description, speak or write your answers, and receive detailed scoring diagnostics.
        </p>
      </div>

      {/* Preset Cards */}
      <div className="mb-10">
        <div className="flex items-center gap-2 mb-4">
          <Compass className="w-5 h-5 text-emerald-600" />
          <h2 className="text-lg font-bold font-display text-slate-800">Quick-Start Role Presets</h2>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
          {PRESET_JOBS.map((preset) => {
            const isSelected = jobTitle === preset.title;
            return (
              <button
                type="button"
                id={`preset-${preset.title.replace(/\s+/g, '-').toLowerCase()}`}
                key={preset.title}
                onClick={() => applyPreset(preset)}
                className={`text-left p-4 rounded-xl border transition-all ${
                  isSelected
                    ? 'border-emerald-500 bg-emerald-50/50 ring-2 ring-emerald-500/20 shadow-sm'
                    : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50'
                }`}
              >
                <div className="font-semibold text-slate-900 text-sm mb-1">{preset.title}</div>
                <div className="text-xs text-slate-500 line-clamp-2">{preset.focusArea}</div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Cloudflare Pages Static Hosting Deployment Config */}
      <div className="bg-amber-50 border border-amber-200 rounded-2xl p-5 mb-8 text-slate-800 shadow-sm relative overflow-hidden">
        <div className="absolute right-0 top-0 bg-amber-100 text-amber-800 px-3.5 py-1 rounded-bl-xl text-[10px] font-bold uppercase tracking-wider font-mono">
          Deployment Config
        </div>
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
          <div className="flex gap-3">
            <div className="p-2.5 bg-amber-500 text-white rounded-xl shrink-0 h-fit">
              <Key className="w-5 h-5 text-white" />
            </div>
            <div>
              <h4 className="font-bold font-display text-base text-slate-900 leading-snug">
                Running into Cloudflare Deployment Errors?
              </h4>
              <p className="text-xs text-slate-600 mt-1.5 max-w-2xl leading-relaxed">
                Because Cloudflare Pages hosts apps as pure static assets, the custom Express server file (<code>server.ts</code>) is ignored. 
                Providing your browser with a localized Google Gemini API Key bypasses the server completely!
              </p>
            </div>
          </div>
          <button
            type="button"
            id="toggle-deployment-controls-btn"
            onClick={() => setIsKeyConfigOpen(!isKeyConfigOpen)}
            className="text-xs font-bold text-amber-800 hover:text-amber-950 underline px-3 py-1.5 bg-amber-100/60 rounded-lg hover:bg-amber-100 shrink-0 h-fit cursor-pointer text-center md:text-right"
          >
            {isKeyConfigOpen ? 'Hide API Settings' : 'Configure API Key'}
          </button>
        </div>

        {isKeyConfigOpen && (
          <div className="mt-5 pt-4 border-t border-amber-200/50 flex flex-col md:flex-row gap-4 items-end">
            <div className="flex-1 w-full">
              <label htmlFor="client-api-key-input" className="block text-[10px] font-bold text-slate-600 mb-1.5 uppercase font-mono tracking-wider">
                Personal Google Gemini API Key
              </label>
              <input
                id="client-api-key-input"
                type="password"
                value={apiKey}
                onChange={(e) => {
                  setApiKey(e.target.value);
                  saveClientApiKey(e.target.value);
                }}
                placeholder="Paste AI Studio key (starts with AIzaSy...)"
                className="w-full px-4 py-2.5 text-xs rounded-xl border border-slate-200 focus:border-emerald-500 focus:outline-none bg-white font-mono shadow-inner"
              />
            </div>
            <div className="flex gap-2 w-full md:w-auto">
              <button
                type="button"
                id="save-fallback-key-btn"
                onClick={() => {
                  saveClientApiKey(apiKey);
                  alert("API Key saved successfully! The app is now fully armed for direct client-side generation on Cloudflare.");
                }}
                className="flex-1 md:flex-initial px-5 py-2.5 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-xl transition-colors cursor-pointer text-center"
              >
                Save Key
              </button>
              {apiKey && (
                <button
                  type="button"
                  id="clear-fallback-key-btn"
                  onClick={() => {
                    setApiKey('');
                    clearClientApiKey();
                    alert("Custom API Key cleared.");
                  }}
                  className="px-4 py-2.5 border border-slate-200 text-slate-600 hover:text-slate-800 hover:bg-slate-50 font-semibold text-xs rounded-xl transition-colors cursor-pointer"
                >
                  Clear
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Main Setup Form */}
      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
        <div className="p-6 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-emerald-500 text-white rounded-lg">
              <Briefcase className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-slate-800 font-display">Configure Interview Session</h3>
              <p className="text-xs text-slate-500">Provide details about the target position</p>
            </div>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-6">
          {/* Job Title and Focus Area */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label htmlFor="job-title-input" className="block text-sm font-semibold text-slate-700 mb-2">
                Job Title *
              </label>
              <input
                id="job-title-input"
                type="text"
                required
                value={jobTitle}
                onChange={(e) => setJobTitle(e.target.value)}
                placeholder="e.g. Senior Frontend Developer"
                className="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/15 focus:outline-none transition-all placeholder:text-slate-400"
              />
            </div>

            <div>
              <label htmlFor="focus-area-input" className="block text-sm font-semibold text-slate-700 mb-2">
                Focus Areas / Stack (Optional)
              </label>
              <input
                id="focus-area-input"
                type="text"
                value={focusArea}
                onChange={(e) => setFocusArea(e.target.value)}
                placeholder="e.g. React, system architecture, leadership"
                className="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/15 focus:outline-none transition-all placeholder:text-slate-400"
              />
            </div>
          </div>

          {/* Job Description */}
          <div>
            <label htmlFor="job-desc-input" className="block text-sm font-semibold text-slate-700 mb-2">
              Job Description / Key Requirements *
            </label>
            <textarea
              id="job-desc-input"
              required
              rows={5}
              value={jobDescription}
              onChange={(e) => setJobDescription(e.target.value)}
              placeholder="Paste full job description, responsibilities, or key traits here..."
              className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/15 focus:outline-none transition-all placeholder:text-slate-400 text-sm resize-none"
            />
          </div>

          {/* Experience Level & Features */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-2">
                Target Experience Level
              </label>
              <div className="grid grid-cols-3 gap-2">
                {(['Junior', 'Mid-Level', 'Senior'] as const).map((level) => {
                  const isMatch = experienceLevel === level;
                  return (
                    <button
                      type="button"
                      id={`level-${level.toLowerCase()}`}
                      key={level}
                      onClick={() => setExperienceLevel(level)}
                      className={`py-2 px-3 text-center rounded-xl font-medium border text-sm transition-all ${
                        isMatch
                          ? 'border-emerald-500 bg-emerald-50 text-emerald-700 font-semibold shadow-sm'
                          : 'border-slate-200 hover:bg-slate-50 text-slate-600'
                      }`}
                    >
                      {level}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-2">
                Interactive Voice Features (Highly Recommended)
              </label>
              <div
                onClick={() => setVoiceModeEnabled(!voiceModeEnabled)}
                className={`flex items-center gap-3 p-3 rounded-xl border cursor-pointer transition-all ${
                  voiceModeEnabled
                    ? 'border-emerald-200 bg-emerald-50/20'
                    : 'border-slate-200 hover:bg-slate-50'
                }`}
              >
                <div className={`p-2 rounded-lg ${voiceModeEnabled ? 'bg-emerald-500 text-white' : 'bg-slate-100 text-slate-400'}`}>
                  <Mic className="w-4 h-4" />
                </div>
                <div className="flex-1 pointer-events-none">
                  <div className="text-sm font-medium text-slate-800">Voice Assistant Mode</div>
                  <div className="text-xs text-slate-500">Enable Text-to-Speech & Speech-to-Text</div>
                </div>
                <div className={`w-10 h-6 rounded-full p-0.5 transition-all duration-200 ${voiceModeEnabled ? 'bg-emerald-500' : 'bg-slate-200'}`}>
                  <div className={`w-5 h-5 rounded-full bg-white shadow-sm transform transition-all duration-200 ${voiceModeEnabled ? 'translate-x-4' : 'translate-x-0'}`} />
                </div>
              </div>
            </div>
          </div>

          {/* Form Actions */}
          <div className="pt-4 border-t border-slate-100 flex justify-end">
            <button
              id="start-interview-btn"
              type="submit"
              disabled={isLoading}
              className={`inline-flex items-center justify-center gap-2 px-8 py-3.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl transition-all shadow-md shadow-emerald-600/10 active:scale-[0.98] cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed`}
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  Generating Custom Script...
                </>
              ) : (
                <>
                  <Sparkles className="w-5 h-5" />
                  Generate My Custom Interview
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
