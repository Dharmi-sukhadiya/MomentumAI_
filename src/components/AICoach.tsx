/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { 
  Sparkles, 
  Calendar, 
  Clock, 
  Brain, 
  TrendingUp, 
  History, 
  CheckCircle2, 
  AlertTriangle, 
  CornerDownRight, 
  Compass, 
  Trash2, 
  Flame, 
  Loader2, 
  ArrowRight,
  ShieldCheck,
  Award
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { CoachSession, TaskStatus } from '../types';
import { getApiUrl } from '../lib/api';

interface AICoachProps {
  token: string | null;
}

export default function AICoach({ token }: AICoachProps) {
  const [history, setHistory] = useState<CoachSession[]>([]);
  const [activeSession, setActiveSession] = useState<CoachSession | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Fetch coaching history on mount
  useEffect(() => {
    if (token) {
      fetchHistory();
    }
  }, [token]);

  const fetchHistory = async () => {
    try {
      setIsLoading(true);
      setErrorMsg('');
      const response = await fetch(getApiUrl('/api/ai-coach/history'), {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      const resJson = await response.json();
      if (resJson.success) {
        setHistory(resJson.data);
        if (resJson.data.length > 0 && !activeSession) {
          // Default to the latest session
          setActiveSession(resJson.data[0]);
        }
      } else {
        throw new Error(resJson.error || 'Failed to fetch coach history');
      }
    } catch (e: any) {
      console.error("Fetch Coach History failed:", e);
      setErrorMsg(e.message || "Failed to load coach logs. Operating in client-first backup mode.");
      
      // Fallback local storage
      const cached = localStorage.getItem('momentum-coach-history');
      if (cached) {
        try {
          const parsed = JSON.parse(cached) as CoachSession[];
          setHistory(parsed);
          if (parsed.length > 0 && !activeSession) {
            setActiveSession(parsed[0]);
          }
        } catch (jsonErr) {
          console.error("Local storage coach history parse failed:", jsonErr);
        }
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleGenerate = async () => {
    try {
      setIsGenerating(true);
      setErrorMsg('');
      
      const response = await fetch(getApiUrl('/api/ai-coach/session'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        }
      });
      const resJson = await response.json();
      
      if (resJson.success) {
        const newSession: CoachSession = resJson.data;
        const updatedHistory = [newSession, ...history];
        setHistory(updatedHistory);
        setActiveSession(newSession);
        
        // Save to local storage cache
        localStorage.setItem('momentum-coach-history', JSON.stringify(updatedHistory));
      } else {
        throw new Error(resJson.error || 'Gemini coach generator failed.');
      }
    } catch (e: any) {
      console.error("Generate coach session failed:", e);
      setErrorMsg(e.message || "Gemini API failed to parse live workloads. Please retry.");
    } finally {
      setIsGenerating(false);
    }
  };

  const handleDeleteSession = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      const response = await fetch(getApiUrl(`/api/ai-coach/session/${id}`), {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      const resJson = await response.json();
      if (resJson.success) {
        const nextHistory = history.filter(s => s.id !== id);
        setHistory(nextHistory);
        localStorage.setItem('momentum-coach-history', JSON.stringify(nextHistory));
        
        if (activeSession?.id === id) {
          setActiveSession(nextHistory.length > 0 ? nextHistory[0] : null);
        }
      } else {
        throw new Error(resJson.error);
      }
    } catch (err) {
      // Offline fallback deletion
      const nextHistory = history.filter(s => s.id !== id);
      setHistory(nextHistory);
      localStorage.setItem('momentum-coach-history', JSON.stringify(nextHistory));
      if (activeSession?.id === id) {
        setActiveSession(nextHistory.length > 0 ? nextHistory[0] : null);
      }
    }
  };

  const formatDate = (dateStr: string) => {
    const d = new Date(dateStr);
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  };

  const formatTime = (isoStr: string) => {
    const d = new Date(isoStr);
    return d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
  };

  return (
    <div className="space-y-8" id="ai-coach-main-view">
      
      {/* Intro Header Card */}
      <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-850 p-6 md:p-8 flex flex-col md:flex-row justify-between items-start md:items-center gap-6 rounded-lg">
        <div className="space-y-1.5 max-w-2xl">
          <div className="flex items-center gap-2 text-stone-500 font-mono text-xs uppercase tracking-widest">
            <Brain size={14} className="text-orange-500 animate-pulse" />
            <span>AI HEURISTIC COGNITION ENGINE</span>
          </div>
          <h1 className="text-2xl md:text-3xl font-sans font-medium tracking-tight text-stone-900 dark:text-white">
            AI Productivity Coach
          </h1>
          <p className="text-xs text-stone-500 dark:text-stone-400 leading-relaxed font-mono">
            Analyzes active backlogs, computes missed task metrics, produces adaptive calendar shifts, and designs bespoke deep focus intervals.
          </p>
        </div>

        <button
          onClick={handleGenerate}
          disabled={isGenerating}
          className="w-full md:w-auto px-5 py-3 bg-stone-900 text-white dark:bg-white dark:text-stone-900 hover:bg-stone-800 dark:hover:bg-stone-100 text-xs font-mono uppercase tracking-widest flex items-center justify-center gap-2.5 transition-all duration-150 rounded-md cursor-pointer disabled:opacity-50"
        >
          {isGenerating ? (
            <>
              <Loader2 size={15} className="animate-spin" />
              <span>Coaching Workloads...</span>
            </>
          ) : (
            <>
              <Sparkles size={15} className="text-orange-400" />
              <span>Consult AI Coach</span>
            </>
          )}
        </button>
      </div>

      {errorMsg && (
        <div className="p-4 bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-900 text-red-700 dark:text-red-300 text-xs font-mono flex items-center gap-2.5 rounded">
          <AlertTriangle size={15} />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Main Grid: Sidebar History vs Active Details */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
        
        {/* Left Sidebar Log History */}
        <div className="lg:col-span-1 space-y-4">
          <div className="flex items-center gap-2 px-1 text-xs font-mono uppercase tracking-widest text-stone-400">
            <History size={14} />
            <span>Coaching Records</span>
          </div>

          {isLoading && history.length === 0 ? (
            <div className="p-8 text-center border border-stone-200 dark:border-stone-850 rounded bg-stone-50/50 dark:bg-stone-900/50">
              <Loader2 className="animate-spin mx-auto text-stone-400" size={18} />
              <p className="text-xs font-mono text-stone-500 mt-2">RETRIEVING MEMORY LOGS...</p>
            </div>
          ) : history.length === 0 ? (
            <div className="p-6 text-center border border-stone-200 dark:border-stone-850 rounded bg-stone-50/50 dark:bg-stone-900/50 text-stone-400">
              <p className="text-xs font-mono">No previous reports found. Run a consult to generate your first coach summary.</p>
            </div>
          ) : (
            <div className="space-y-2.5 max-h-[600px] overflow-y-auto pr-1">
              {history.map((session) => {
                const isActive = activeSession?.id === session.id;
                return (
                  <div
                    key={session.id}
                    onClick={() => setActiveSession(session)}
                    className={`p-4 border text-left cursor-pointer transition-all duration-150 rounded-lg group relative ${
                      isActive 
                        ? 'bg-stone-900 border-stone-900 text-white dark:bg-white dark:border-white dark:text-stone-900' 
                        : 'bg-white border-stone-200 dark:bg-stone-900 dark:border-stone-850 hover:border-stone-400 dark:hover:border-stone-700'
                    }`}
                  >
                    <div className="space-y-1">
                      <div className="flex justify-between items-center pr-6">
                        <span className="text-[11px] font-mono tracking-wider font-bold">
                          {formatDate(session.createdAt)}
                        </span>
                        <span className="text-[10px] font-mono opacity-60">
                          {formatTime(session.createdAt)}
                        </span>
                      </div>
                      
                      <div className="flex items-center gap-1.5 pt-1.5">
                        <Flame size={12} className={isActive ? 'text-orange-400' : 'text-orange-500'} />
                        <span className="text-xs font-medium truncate max-w-[130px]">
                          Efficiency: {session.productivityInsights.completionRate}%
                        </span>
                      </div>
                      
                      <div className="text-[10px] font-mono opacity-70 truncate pt-0.5">
                        Focus target: {session.focusRecommendations.suggestedFocusHours} hrs
                      </div>
                    </div>

                    {/* Delete session button */}
                    <button
                      onClick={(e) => handleDeleteSession(session.id, e)}
                      className={`absolute right-3 top-1/2 -translate-y-1/2 p-1.5 opacity-0 group-hover:opacity-100 transition-opacity hover:text-red-500 rounded ${
                        isActive ? 'text-stone-400 hover:text-white' : 'text-stone-400'
                      }`}
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right Active coaching report details */}
        <div className="lg:col-span-3">
          <AnimatePresence mode="wait">
            {activeSession ? (
              <motion.div
                key={activeSession.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="space-y-8"
              >
                
                {/* 1. Daily Motivation (Visual block) */}
                <div className="relative overflow-hidden bg-stone-900 text-white dark:bg-stone-100 dark:text-stone-900 p-8 rounded-lg border border-stone-800 dark:border-stone-200">
                  <div className="absolute right-6 top-6 opacity-10">
                    <Brain size={140} />
                  </div>
                  <div className="relative space-y-4 max-w-3xl">
                    <span className="inline-block px-2 py-0.5 border border-stone-700 dark:border-stone-300 text-[10px] font-mono uppercase tracking-widest opacity-80 rounded">
                      DAILY MOTIVATIONAL DIRECTIVE
                    </span>
                    <blockquote className="text-lg md:text-xl font-serif italic leading-relaxed font-medium">
                      "{activeSession.dailyMotivation}"
                    </blockquote>
                    <p className="text-[11px] font-mono uppercase tracking-widest opacity-60 flex items-center gap-1.5">
                      <ShieldCheck size={13} className="text-orange-400" />
                      <span>COACH HEURISTICS VERIFIED &bull; GENERATED ON {formatDate(activeSession.createdAt)}</span>
                    </p>
                  </div>
                </div>

                {/* Bento Grid Features */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                  
                  {/* 2. Missed Task Analysis Widget */}
                  <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-850 p-6 rounded-lg flex flex-col justify-between">
                    <div className="space-y-4">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <AlertTriangle className="text-orange-500" size={16} />
                          <h3 className="font-sans font-medium text-sm text-stone-900 dark:text-white uppercase tracking-wider">
                            Missed Task Analysis
                          </h3>
                        </div>
                        <span className="px-2 py-0.5 bg-orange-50 dark:bg-orange-950/20 text-orange-600 dark:text-orange-400 text-[10px] font-mono uppercase tracking-widest rounded">
                          {activeSession.missedTaskAnalysis.missedTasksCount} OVERDUE ITEMS
                        </span>
                      </div>

                      <p className="text-xs text-stone-600 dark:text-stone-400 leading-relaxed">
                        {activeSession.missedTaskAnalysis.analysisText}
                      </p>

                      {/* Overdue Task List */}
                      {activeSession.missedTaskAnalysis.tasks && activeSession.missedTaskAnalysis.tasks.length > 0 && (
                        <div className="space-y-2 pt-2">
                          <span className="text-[10px] font-mono uppercase tracking-widest text-stone-400">Overdue backlogs:</span>
                          <div className="space-y-1.5 max-h-[140px] overflow-y-auto pr-1">
                            {activeSession.missedTaskAnalysis.tasks.map((task) => (
                              <div key={task.id} className="p-2.5 bg-stone-50 dark:bg-stone-950 border border-stone-150 dark:border-stone-850 rounded flex items-start gap-2">
                                <AlertTriangle size={13} className="text-orange-500 mt-0.5 flex-shrink-0" />
                                <div className="space-y-0.5 min-w-0">
                                  <p className="text-xs font-mono font-bold truncate text-stone-800 dark:text-stone-200">
                                    {task.title}
                                  </p>
                                  <p className="text-[9px] font-mono text-stone-400 uppercase tracking-tight">
                                    {task.category} &bull; Due: {formatDate(task.dueAt)}
                                  </p>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* 3. Productivity Insights Widget */}
                  <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-850 p-6 rounded-lg flex flex-col justify-between">
                    <div className="space-y-4">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <TrendingUp className="text-stone-900 dark:text-white" size={16} />
                          <h3 className="font-sans font-medium text-sm text-stone-900 dark:text-white uppercase tracking-wider">
                            Productivity Insights
                          </h3>
                        </div>
                        <span className="px-2 py-0.5 bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300 text-[10px] font-mono uppercase tracking-widest rounded">
                          EFFICIENCY STATS
                        </span>
                      </div>

                      <div className="flex items-center gap-6 py-2 border-b border-stone-100 dark:border-stone-850">
                        <div className="text-center">
                          <p className="text-3xl font-sans font-medium text-stone-900 dark:text-white">
                            {activeSession.productivityInsights.completionRate}%
                          </p>
                          <p className="text-[10px] font-mono uppercase tracking-widest text-stone-400">Completion</p>
                        </div>
                        <div className="h-10 w-[1px] bg-stone-200 dark:bg-stone-800" />
                        <div>
                          <p className="text-sm font-mono font-bold text-stone-800 dark:text-stone-200 flex items-center gap-1.5">
                            <Flame size={14} className="text-orange-500 animate-pulse" />
                            {activeSession.productivityInsights.sprintEngagement} engagement
                          </p>
                          <p className="text-[10px] font-mono uppercase tracking-widest text-stone-400 mt-0.5">Focus status level</p>
                        </div>
                      </div>

                      <div className="space-y-2 pt-2">
                        <span className="text-[10px] font-mono uppercase tracking-widest text-stone-400">Behavioral Patterns:</span>
                        <ul className="space-y-1.5">
                          {activeSession.productivityInsights.insights.map((insight, idx) => (
                            <li key={idx} className="text-xs text-stone-600 dark:text-stone-400 flex items-start gap-2 leading-relaxed">
                              <span className="text-stone-400 dark:text-stone-500 mt-0.5">•</span>
                              <span>{insight}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  </div>

                  {/* 4. Focus Recommendations */}
                  <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-850 p-6 rounded-lg md:col-span-1 flex flex-col justify-between">
                    <div className="space-y-4">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <Clock className="text-stone-900 dark:text-white" size={16} />
                          <h3 className="font-sans font-medium text-sm text-stone-900 dark:text-white uppercase tracking-wider">
                            Focus Recommendations
                          </h3>
                        </div>
                        <span className="px-2 py-0.5 bg-orange-100 dark:bg-orange-950/20 text-orange-700 dark:text-orange-300 text-[10px] font-mono uppercase tracking-widest rounded">
                          {activeSession.focusRecommendations.suggestedFocusHours} Hrs Recommended
                        </span>
                      </div>

                      <p className="text-xs text-stone-600 dark:text-stone-400 leading-relaxed">
                        {activeSession.focusRecommendations.recommendationText}
                      </p>

                      <div className="space-y-2 pt-2">
                        <span className="text-[10px] font-mono uppercase tracking-widest text-stone-400">Suggested Focus Slots:</span>
                        <div className="space-y-1.5">
                          {activeSession.focusRecommendations.recommendedTimeBlocks && activeSession.focusRecommendations.recommendedTimeBlocks.map((block, idx) => (
                            <div key={idx} className="p-2.5 bg-stone-50 dark:bg-stone-950 border border-stone-150 dark:border-stone-850 rounded flex justify-between items-center">
                              <div className="flex items-center gap-2.5">
                                <Clock size={13} className="text-stone-400" />
                                <span className="text-xs font-mono text-stone-700 dark:text-stone-300">{block.start} - {block.end}</span>
                              </div>
                              <span className="text-xs font-mono font-bold truncate max-w-[160px] text-stone-800 dark:text-stone-200">
                                {block.taskTitle}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* 5. Smart Suggestions */}
                  <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-850 p-6 rounded-lg md:col-span-1 flex flex-col justify-between">
                    <div className="space-y-4">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <Compass className="text-stone-900 dark:text-white" size={16} />
                          <h3 className="font-sans font-medium text-sm text-stone-900 dark:text-white uppercase tracking-wider">
                            Smart Suggestions
                          </h3>
                        </div>
                        <span className="px-2 py-0.5 bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300 text-[10px] font-mono uppercase tracking-widest rounded">
                          TACTICAL ACTION ITEMS
                        </span>
                      </div>

                      <div className="space-y-3.5 pt-2">
                        {activeSession.smartSuggestions.map((suggestion, idx) => (
                          <div key={idx} className="flex gap-3 items-start group">
                            <div className="mt-0.5 flex items-center justify-center h-4 w-4 rounded-full border border-stone-300 dark:border-stone-700 group-hover:border-stone-900 dark:group-hover:border-white transition-colors">
                              <span className="text-[9px] font-mono font-bold">{idx + 1}</span>
                            </div>
                            <p className="text-xs text-stone-700 dark:text-stone-300 leading-relaxed flex-1">
                              {suggestion}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                </div>

                {/* 6. Adaptive Planning Widget */}
                <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-850 p-6 rounded-lg">
                  <div className="space-y-6">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Calendar className="text-stone-900 dark:text-white" size={16} />
                        <h3 className="font-sans font-medium text-sm text-stone-900 dark:text-white uppercase tracking-wider">
                          Adaptive Planning Shifts
                        </h3>
                      </div>
                      <span className="px-2 py-0.5 bg-orange-50 dark:bg-orange-950/20 text-orange-700 dark:text-orange-300 text-[10px] font-mono uppercase tracking-widest rounded">
                        CALENDAR RE-SCHEDULING PROPOSALS
                      </span>
                    </div>

                    <p className="text-xs text-stone-600 dark:text-stone-400 leading-relaxed max-w-4xl">
                      {activeSession.adaptivePlanning.planningAdvice}
                    </p>

                    {activeSession.adaptivePlanning.replannedTasks && activeSession.adaptivePlanning.replannedTasks.length > 0 ? (
                      <div className="space-y-3">
                        {activeSession.adaptivePlanning.replannedTasks.map((shift, idx) => (
                          <div key={idx} className="p-4 bg-stone-50 dark:bg-stone-950 border border-stone-200 dark:border-stone-850 rounded-lg flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                            <div className="space-y-1 max-w-xl">
                              <h4 className="text-xs font-mono font-bold text-stone-800 dark:text-stone-200">
                                {shift.title}
                              </h4>
                              <p className="text-xs text-stone-500 dark:text-stone-400 leading-relaxed">
                                {shift.reason}
                              </p>
                            </div>

                            <div className="flex items-center gap-3 font-mono text-[10px] uppercase tracking-wider bg-white dark:bg-stone-900 border border-stone-150 dark:border-stone-850 px-3 py-2 rounded">
                              <div className="text-center">
                                <span className="block text-red-500 line-through font-bold">
                                  {formatDate(shift.originalDue)}
                                </span>
                                <span className="block text-[8px] text-stone-400">WAS DUE</span>
                              </div>
                              <ArrowRight size={12} className="text-stone-400" />
                              <div className="text-center">
                                <span className="block text-green-600 dark:text-green-400 font-bold">
                                  {formatDate(shift.newDue)}
                                </span>
                                <span className="block text-[8px] text-stone-400">PROPOSED NEW TARGET</span>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="p-6 text-center border border-dashed border-stone-200 dark:border-stone-800 rounded bg-stone-50/20">
                        <p className="text-xs font-mono text-stone-500">No adaptive planning reschedules are currently proposed. All milestones are correctly balanced.</p>
                      </div>
                    )}
                  </div>
                </div>

              </motion.div>
            ) : (
              <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-850 rounded-lg p-12 text-center flex flex-col items-center justify-center gap-4">
                <div className="h-12 w-12 rounded-full bg-orange-100 dark:bg-orange-950/20 flex items-center justify-center text-orange-500 animate-pulse">
                  <Brain size={24} />
                </div>
                <div className="space-y-2 max-w-lg">
                  <h3 className="text-lg font-sans font-medium text-stone-900 dark:text-white">
                    Initialize Coaching Session
                  </h3>
                  <p className="text-xs text-stone-500 dark:text-stone-400 leading-relaxed">
                    Let the AI Productivity Coach scan your active daily schedules, inspect overdue milestones, and formulate a customized daily tactical execution outline.
                  </p>
                </div>
                <button
                  onClick={handleGenerate}
                  disabled={isGenerating}
                  className="mt-2 px-5 py-2.5 bg-stone-900 text-white dark:bg-white dark:text-stone-900 hover:bg-stone-800 dark:hover:bg-stone-100 text-xs font-mono uppercase tracking-widest flex items-center gap-2 rounded transition-all duration-150 cursor-pointer disabled:opacity-50"
                >
                  {isGenerating ? (
                    <>
                      <Loader2 size={14} className="animate-spin" />
                      <span>Computing workloads...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles size={14} className="text-orange-400" />
                      <span>Consult Coach Now</span>
                    </>
                  )}
                </button>
              </div>
            )}
          </AnimatePresence>
        </div>

      </div>

    </div>
  );
}
