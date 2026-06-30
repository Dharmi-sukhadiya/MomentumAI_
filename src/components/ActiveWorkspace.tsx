/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect, useRef } from 'react';
import { ArrowLeft, Play, Pause, AlertTriangle, Send, Sparkles, CheckSquare, Square, Clipboard, FileText, CheckCircle } from 'lucide-react';
import { Deadline, TaskStatus, SubTask, CopilotMessage } from '../types';
import { getApiUrl } from '../lib/api';

interface ActiveWorkspaceProps {
  deadline: Deadline;
  onBack: () => void;
  onUpdateTaskStatus: (deadlineId: string, subTaskId: string, status: TaskStatus) => Promise<void>;
  onTriggerRescue: (deadlineId: string) => Promise<void>;
  onSelectActiveTask: (deadlineId: string, subTaskId: string) => Promise<void>;
  token: string | null;
  onUpdateDeadline?: (id: string, updates: Partial<Deadline>) => Promise<void>;
}

export default function ActiveWorkspace({
  deadline,
  onBack,
  onUpdateTaskStatus,
  onTriggerRescue,
  onSelectActiveTask,
  token,
  onUpdateDeadline,
}: ActiveWorkspaceProps) {
  const [activeTask, setActiveTask] = useState<SubTask | null>(null);
  
  // Timer state (for the active task)
  const [timerSeconds, setTimerSeconds] = useState(0);
  const [timerRunning, setTimerRunning] = useState(false);

  // Overarching deadline countdown
  const [deadlineRemaining, setDeadlineRemaining] = useState('');

  // AI Chat state
  const [chatInput, setChatInput] = useState('');
  const [chatMessages, setChatMessages] = useState<CopilotMessage[]>([]);
  const [aiLoading, setAiLoading] = useState(false);
  const chatBottomRef = useRef<HTMLDivElement>(null);

  // Drafting Canvas state
  const [notepadContent, setNotepadContent] = useState('');
  const [copySuccess, setCopySuccess] = useState(false);

  // AI Priority state
  const [isAnalyzingPriority, setIsAnalyzingPriority] = useState(false);
  const [priorityError, setPriorityError] = useState('');
  const [showPanicConfirm, setShowPanicConfirm] = useState(false);

  // Fetch / update local states on mount and whenever deadline structure changes
  useEffect(() => {
    const currentTask = deadline.subTasks.find(t => t.id === deadline.currentSubTaskId) 
      || deadline.subTasks.filter(t => t.status !== TaskStatus.COMPLETED).sort((a,b) => a.order - b.order)[0]
      || deadline.subTasks[0] 
      || null;

    setActiveTask(currentTask);

    if (currentTask) {
      setTimerSeconds(currentTask.durationMinutes * 60);
      setTimerRunning(false);
    }
  }, [deadline]);

  // Overall Countdown Timer Hook
  useEffect(() => {
    const updateCountdown = () => {
      const ms = new Date(deadline.dueAt).getTime() - Date.now();
      if (ms <= 0) {
        setDeadlineRemaining('OVERDUE');
        return;
      }
      const totalMin = Math.floor(ms / (60 * 1000));
      const hr = Math.floor(totalMin / 60);
      const min = totalMin % 60;
      const sec = Math.floor((ms % (60 * 1000)) / 1000);
      setDeadlineRemaining(`${hr}h ${min}m ${sec}s`);
    };

    updateCountdown();
    const interval = setInterval(updateCountdown, 1000);
    return () => clearInterval(interval);
  }, [deadline.dueAt]);

  // Task Sprint Timer ticking Hook
  useEffect(() => {
    if (!timerRunning || timerSeconds <= 0) return;

    const interval = setInterval(() => {
      setTimerSeconds(prev => {
        if (prev <= 1) {
          setTimerRunning(false);
          // Visual alert can be triggered here
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [timerRunning, timerSeconds]);

  // Scroll chat to bottom
  useEffect(() => {
    chatBottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatMessages, aiLoading]);

  // Format active task timer (MM:SS)
  const formatTimer = (seconds: number) => {
    const min = Math.floor(seconds / 60);
    const sec = seconds % 60;
    return `${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
  };

  // Trigger Action Status updates
  const handleTaskCheck = async (task: SubTask) => {
    const nextStatus = task.status === TaskStatus.COMPLETED ? TaskStatus.UPCOMING : TaskStatus.COMPLETED;
    await onUpdateTaskStatus(deadline.id, task.id, nextStatus);
  };

  const handleTaskSelection = async (task: SubTask) => {
    if (task.status === TaskStatus.COMPLETED) return;
    await onSelectActiveTask(deadline.id, task.id);
  };

  // AI Chat Request handler
  const sendChatMessage = async (userInput: string) => {
    if (!userInput.trim() || !activeTask) return;

    const userMsg: CopilotMessage = {
      id: `msg-${Date.now()}`,
      role: 'user',
      text: userInput,
      timestamp: new Date().toISOString(),
      subTaskId: activeTask.id
    };

    setChatMessages(prev => [...prev, userMsg]);
    setChatInput('');
    setAiLoading(true);

    try {
      const response = await fetch(getApiUrl('/api/ai/copilot'), {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          deadlineId: deadline.id,
          subTaskId: activeTask.id,
          promptInput: userInput,
          messageHistory: chatMessages.slice(-6) // Include up to last 6 messages for context
        })
      });

      const resJson = await response.json();
      if (resJson.success) {
        const aiMsg: CopilotMessage = {
          id: `msg-ai-${Date.now()}`,
          role: 'model',
          text: resJson.data,
          timestamp: new Date().toISOString(),
          subTaskId: activeTask.id
        };
        setChatMessages(prev => [...prev, aiMsg]);
      } else {
        throw new Error(resJson.error || 'Failed to query AI');
      }
    } catch (e) {
      const errMsg: CopilotMessage = {
        id: `msg-error-${Date.now()}`,
        role: 'model',
        text: `[ERROR]: Unable to connect to server-side AI. Falling back to active drafting lines. Please double-check your API key.\n\nHere's a standard outline starting template for: **${activeTask.title}**\n\n1. State the central argument clearly.\n2. Support with 2 key points of evidence.\n3. Wrap up with a specific deliverable: *"${activeTask.aiDeliverableHint}"*`,
        timestamp: new Date().toISOString()
      };
      setChatMessages(prev => [...prev, errMsg]);
    } finally {
      setAiLoading(false);
    }
  };

  // Quick preset shortcuts to bypass writer's block
  const triggerQuickPreset = (presetType: 'draft' | 'outline' | 'brainstorm' | 'cite') => {
    if (!activeTask) return;
    let text = "";
    if (presetType === 'draft') {
      text = `Draft starter sentences or lines for this sub-task: "${activeTask.title}". Tailor them directly to meet the required deliverable check: "${activeTask.aiDeliverableHint}"`;
    } else if (presetType === 'outline') {
      text = `Create a clean bulleted outline to help me structure this specific sub-task: "${activeTask.title}".`;
    } else if (presetType === 'brainstorm') {
      text = `Brainstorm a few different creative angles, conceptual terms, or thesis strategies to approach: "${activeTask.title}".`;
    } else {
      text = `Suggest a simple citation template or review details for the criteria defined in: "${activeTask.title}"`;
    }
    sendChatMessage(text);
  };

  const handleCopyNotepad = () => {
    navigator.clipboard.writeText(notepadContent);
    setCopySuccess(true);
    setTimeout(() => setCopySuccess(false), 2000);
  };

  const handlePanicRescueTrigger = () => {
    setShowPanicConfirm(true);
  };

  const handleConfirmPanicRescue = async () => {
    setShowPanicConfirm(false);
    await onTriggerRescue(deadline.id);
  };

  const handleAnalyzePriority = async () => {
    setPriorityError('');
    setIsAnalyzingPriority(true);
    try {
      const response = await fetch(getApiUrl('/api/ai/priority-analysis'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ deadlineId: deadline.id })
      });

      const resJson = await response.json();
      if (resJson.success) {
        if (onUpdateDeadline) {
          await onUpdateDeadline(deadline.id, resJson.data);
        }
      } else {
        throw new Error(resJson.error || 'Failed to analyze priority');
      }
    } catch (e: any) {
      console.error(e);
      setPriorityError(e.message || 'Error communicating with priority engine.');
    } finally {
      setIsAnalyzingPriority(false);
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto px-6 animate-fade-in pb-12">
      
      {/* Workspace Header Panel */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-stone-200 dark:border-stone-800 pb-5">
        <div className="flex items-center gap-4">
          <button
            onClick={onBack}
            className="p-2 border border-stone-200 dark:border-stone-800 hover:border-stone-900 dark:hover:border-white text-stone-500 hover:text-stone-950 dark:hover:text-white transition-all cursor-pointer"
            aria-label="Back to dashboard"
          >
            <ArrowLeft size={14} />
          </button>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-mono text-[9px] uppercase tracking-wider px-1.5 py-0.5 border border-stone-200 dark:border-stone-800 text-stone-500 bg-stone-50 dark:bg-stone-950/20">
                {deadline.category}
              </span>
              {deadline.panicModeActive && (
                <span className="font-mono text-[9px] uppercase tracking-wider px-1.5 py-0.5 border border-orange-200 text-orange-600 bg-orange-50 dark:bg-orange-950/20 font-bold">
                  RESCUE ACTIVE
                </span>
              )}
            </div>
            <h2 className="font-display font-bold text-xl text-stone-900 dark:text-stone-50 tracking-tight leading-snug mt-1">
              {deadline.title}
            </h2>
          </div>
        </div>

        {/* Global Deadline Counter */}
        <div className="flex items-center gap-4">
          <div className="border border-stone-900 dark:border-white bg-stone-50 dark:bg-stone-950/20 p-3 flex flex-col items-center justify-center font-mono rounded-none min-w-[120px]">
            <span className="text-[10px] text-stone-400 uppercase tracking-widest">SUBMISSION TIME</span>
            <span className="text-sm font-bold text-stone-950 dark:text-white mt-0.5">{deadlineRemaining}</span>
          </div>

          {!deadline.isCompleted && !deadline.panicModeActive && (
            <button
              onClick={handlePanicRescueTrigger}
              className="flex items-center gap-1.5 border border-red-500 bg-red-50 dark:bg-red-950/20 text-red-600 hover:bg-red-500 hover:text-white dark:text-red-400 transition-all font-mono text-[11px] font-bold px-4 py-3.5 select-none cursor-pointer"
            >
              <AlertTriangle size={14} className="animate-pulse" /> PANIC BUTTON
            </button>
          )}
        </div>
      </div>

      {showPanicConfirm && (
        <div className="bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-900 p-4 font-mono text-xs text-red-700 dark:text-red-400 space-y-3">
          <div className="flex items-center gap-2 font-bold">
            <AlertTriangle size={16} />
            <span>CRITICAL WARNING</span>
          </div>
          <p>
            This will reorganize your entire timeline, scrap all non-essential requirements, and transition you into high-intensity MVP Sprint mode. Are you sure you want to proceed?
          </p>
          <div className="flex items-center gap-3">
            <button
              onClick={handleConfirmPanicRescue}
              className="bg-red-600 hover:bg-red-700 text-white font-bold px-3 py-1.5 border border-red-600 cursor-pointer"
            >
              YES, RESTRUCTURE NOW
            </button>
            <button
              onClick={() => setShowPanicConfirm(false)}
              className="border border-stone-300 dark:border-stone-750 text-stone-700 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-850 px-3 py-1.5 cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Main Split-Screen Workspace Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        
        {/* Left Column: Milestone list & Focus Timer (Span 5) */}
        <div className="lg:col-span-5 space-y-6">
          
          {/* SPRINT FOCUS TIMER CONTAINER */}
          {activeTask && !deadline.isCompleted && (
            <div className={`border p-6 flex flex-col items-center text-center space-y-4 ${
              deadline.panicModeActive 
                ? 'border-orange-500 bg-orange-50/10' 
                : 'border-stone-900 dark:border-white bg-white dark:bg-stone-900'
            }`}>
              <div className="space-y-1">
                <span className="font-mono text-[10px] text-stone-500 dark:text-stone-400 uppercase tracking-widest">ACTIVE SPRINT MILESTONE</span>
                <h3 className="font-display font-bold text-lg text-stone-900 dark:text-stone-100">{activeTask.title}</h3>
              </div>

              {/* Ticking Numbers */}
              <div className="font-mono text-4xl font-bold tracking-wider text-stone-950 dark:text-white py-1">
                {formatTimer(timerSeconds)}
              </div>

              {/* Play/Pause controls */}
              <div className="flex items-center gap-3">
                <button
                  onClick={() => setTimerRunning(!timerRunning)}
                  className={`flex items-center gap-2 border px-4 py-2 text-xs font-mono tracking-wider transition-colors cursor-pointer ${
                    timerRunning
                      ? 'border-stone-300 text-stone-600 dark:border-stone-700 dark:text-stone-400 hover:border-stone-900 dark:hover:text-white'
                      : 'border-stone-950 bg-stone-950 text-white dark:border-white dark:bg-white dark:text-stone-950 hover:opacity-90'
                  }`}
                >
                  {timerRunning ? (
                    <>
                      <Pause size={12} /> PAUSE SPRINT
                    </>
                  ) : (
                    <>
                      <Play size={12} fill="currentColor" /> START SPRINT
                    </>
                  )}
                </button>
                <button
                  onClick={() => setTimerSeconds(activeTask.durationMinutes * 60)}
                  className="px-3 py-2 text-xs font-mono border border-stone-200 dark:border-stone-850 hover:border-stone-900 dark:hover:text-white text-stone-500 hover:text-stone-900 transition-colors cursor-pointer"
                >
                  RESET
                </button>
              </div>

              {/* Required Deliverable hint */}
              {activeTask.aiDeliverableHint && (
                <div className="border-t border-stone-200 dark:border-stone-800 pt-3 w-full text-left">
                  <span className="font-mono text-[9px] text-stone-400 dark:text-stone-500 uppercase block tracking-wider">CRITICAL DELIVERABLE TARGET:</span>
                  <p className="text-xs font-sans font-medium text-stone-800 dark:text-stone-200 mt-1 leading-relaxed bg-stone-50 dark:bg-stone-950/20 p-2 border border-stone-100 dark:border-stone-850">
                    "{activeTask.aiDeliverableHint}"
                  </p>
                </div>
              )}
            </div>
          )}

          {/* AI PRIORITY ENGINE CARD */}
          <div className="border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-display font-bold text-sm text-stone-900 dark:text-stone-50 tracking-tight flex items-center gap-1.5">
                  <Sparkles size={14} className="text-amber-500" /> AI Priority Engine
                </h3>
                <p className="text-[10px] text-stone-400 font-mono uppercase tracking-wider mt-0.5">Real-time deadline triage & action recommendations</p>
              </div>
              {deadline.priorityAnalysis && (
                <button
                  onClick={handleAnalyzePriority}
                  disabled={isAnalyzingPriority}
                  className="text-[10px] font-mono text-stone-500 hover:text-stone-900 dark:hover:text-white border border-stone-200 dark:border-stone-800 px-2 py-1 flex items-center gap-1 hover:bg-stone-50 dark:hover:bg-stone-800/40 transition-colors disabled:opacity-50 cursor-pointer select-none"
                >
                  {isAnalyzingPriority ? 'ANALYZING...' : 'RE-RUN DIAGNOSIS'}
                </button>
              )}
            </div>

            {priorityError && (
              <div className="p-3 bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-900 text-red-600 dark:text-red-400 text-xs font-mono">
                {priorityError}
              </div>
            )}

            {isAnalyzingPriority ? (
              <div className="border border-stone-200 dark:border-stone-850 p-6 flex flex-col items-center justify-center text-center space-y-3 bg-stone-50 dark:bg-stone-950/20 py-8">
                <div className="relative flex items-center justify-center">
                  <div className="w-12 h-12 rounded-full border-2 border-stone-200 dark:border-stone-850 border-t-stone-950 dark:border-t-white animate-spin" />
                  <Sparkles size={16} className="absolute text-amber-500 animate-pulse" />
                </div>
                <div className="space-y-1">
                  <p className="text-xs font-mono font-bold text-stone-900 dark:text-stone-100 uppercase tracking-wide">Executing Cognitive Scan...</p>
                  <p className="text-[10px] text-stone-400 font-mono">Correlating deadline, estimated hours, category, and historical pace</p>
                </div>
              </div>
            ) : deadline.priorityAnalysis ? (
              <div className="space-y-4 animate-fade-in text-xs">
                {/* Priority & Urgency Metric Header */}
                <div className="grid grid-cols-3 gap-3">
                  <div className="border border-stone-200 dark:border-stone-800 p-3 bg-stone-50/50 dark:bg-stone-950/20 flex flex-col items-center justify-center text-center">
                    <span className="text-[8px] font-mono text-stone-400 uppercase tracking-wider block">PRIORITY SCORE</span>
                    <span className="text-2xl font-display font-black text-stone-950 dark:text-white mt-1 leading-none">
                      {deadline.priorityAnalysis.priorityScore}<span className="text-xs font-normal text-stone-400">/100</span>
                    </span>
                  </div>

                  <div className="col-span-2 border border-stone-200 dark:border-stone-800 p-3 bg-stone-50/50 dark:bg-stone-950/20 flex flex-col justify-center">
                    <span className="text-[8px] font-mono text-stone-400 uppercase tracking-wider block">CALCULATED URGENCY</span>
                    <div className="flex items-center gap-1.5 mt-1.5">
                      <span className={`w-2.5 h-2.5 rounded-full ${
                        deadline.priorityAnalysis.urgency === 'critical' ? 'bg-red-500 animate-pulse' :
                        deadline.priorityAnalysis.urgency === 'high' ? 'bg-orange-500' :
                        deadline.priorityAnalysis.urgency === 'medium' ? 'bg-blue-500' :
                        'bg-stone-400'
                      }`} />
                      <span className={`font-mono text-xs font-bold uppercase ${
                        deadline.priorityAnalysis.urgency === 'critical' ? 'text-red-600 dark:text-red-400 font-black' :
                        deadline.priorityAnalysis.urgency === 'high' ? 'text-orange-600 dark:text-orange-400' :
                        deadline.priorityAnalysis.urgency === 'medium' ? 'text-blue-600 dark:text-blue-400' :
                        'text-stone-600 dark:text-stone-400'
                      }`}>
                        {deadline.priorityAnalysis.urgency}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Reasoning Description */}
                <div className="space-y-1">
                  <span className="font-mono text-stone-400 uppercase text-[9px] block">AI DIAGNOSIS REASONING:</span>
                  <p className="text-stone-700 dark:text-stone-300 font-sans leading-relaxed text-xs">
                    {deadline.priorityAnalysis.reasoning}
                  </p>
                </div>

                {/* Recommended Action */}
                <div className="space-y-1.5 bg-amber-50/20 dark:bg-amber-950/10 p-3.5 border border-amber-200/50 dark:border-amber-900/40">
                  <span className="font-mono text-amber-700 dark:text-amber-400 uppercase text-[9px] font-black block tracking-wider">⚡ RECOMMENDED ACTION:</span>
                  <p className="text-stone-800 dark:text-stone-200 font-sans font-medium text-xs leading-relaxed">
                    {deadline.priorityAnalysis.recommendedAction}
                  </p>
                </div>

                <div className="text-[9px] text-stone-400 font-mono flex items-center justify-between border-t border-stone-100 dark:border-stone-850 pt-2">
                  <span>SYSTEM METRICS LOADED</span>
                  <span>LAST SCAN: {new Date(deadline.priorityAnalysis.analyzedAt).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false })}</span>
                </div>
              </div>
            ) : (
              <div className="border border-dashed border-stone-300 dark:border-stone-800 p-5 text-center space-y-4 bg-stone-50/50 dark:bg-stone-900/10">
                <p className="text-xs text-stone-500 font-mono uppercase tracking-wide max-w-xs mx-auto leading-relaxed">
                  Evaluate real-time priority score, urgency categorization, and actionable recommendations based on remaining hours, effort, and historical pace.
                </p>
                <button
                  type="button"
                  onClick={handleAnalyzePriority}
                  disabled={isAnalyzingPriority}
                  className="inline-flex items-center gap-1.5 border border-stone-900 dark:border-stone-100 px-4 py-2.5 text-xs font-mono tracking-wide hover:bg-stone-900 hover:text-white dark:hover:bg-white dark:hover:text-stone-900 transition-all cursor-pointer select-none"
                >
                  <Sparkles size={12} className="text-amber-500" /> RUN PRIORITY SCAN
                </button>
              </div>
            )}
          </div>

          {/* TASK SPECIFICATIONS & SCRATCHPAD NOTES */}
          <div className="border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-6 space-y-4">
            <div>
              <h3 className="font-display font-bold text-sm text-stone-900 dark:text-stone-50 tracking-tight">Timeline Specifications</h3>
              <p className="text-[10px] text-stone-400 font-mono uppercase tracking-wider mt-0.5">Scope guidelines & active scratchpad</p>
            </div>
            
            <div className="space-y-3.5 text-xs">
              <div className="flex justify-between items-center border-b border-stone-100 dark:border-stone-800 pb-2">
                <span className="font-mono text-stone-400 uppercase text-[10px]">Estimated Effort:</span>
                <span className="font-mono font-bold text-stone-900 dark:text-stone-100">{deadline.estimatedTimeHours || 2} Hours</span>
              </div>

              {deadline.description && (
                <div className="space-y-1">
                  <span className="font-mono text-stone-400 uppercase text-[10px] block">Primary Guidelines:</span>
                  <p className="text-stone-700 dark:text-stone-300 font-sans leading-relaxed">
                    {deadline.description}
                  </p>
                </div>
              )}

              {deadline.notes ? (
                <div className="space-y-1 bg-stone-50 dark:bg-stone-950/20 p-3 border border-stone-100 dark:border-stone-850">
                  <span className="font-mono text-stone-500 dark:text-stone-400 uppercase text-[9px] font-bold block">Active Scratchpad Notes:</span>
                  <p className="text-stone-600 dark:text-stone-400 font-sans leading-relaxed whitespace-pre-line italic">
                    "{deadline.notes}"
                  </p>
                </div>
              ) : (
                <p className="text-[10px] font-mono text-stone-400 uppercase italic">
                  No scratchpad notes defined. Use the dashboard edit tool to log task-specific guidelines.
                </p>
              )}
            </div>
          </div>

          {/* CHRONOLOGICAL MILESTONE LIST */}
          <div className="border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-6 space-y-4">
            <div>
              <h3 className="font-display font-bold text-sm text-stone-900 dark:text-stone-50 tracking-tight">Timeline Milestones</h3>
              <p className="text-[10px] text-stone-400 font-mono uppercase tracking-wider mt-0.5">Chronological workflow map</p>
            </div>

            <div className="space-y-2 max-h-[300px] overflow-y-auto pr-1">
              {deadline.subTasks.sort((a,b) => a.order - b.order).map((task) => {
                const isActive = activeTask?.id === task.id;
                const isCompleted = task.status === TaskStatus.COMPLETED;

                return (
                  <div
                    key={task.id}
                    onClick={() => handleTaskSelection(task)}
                    className={`flex items-start gap-3 p-3 border cursor-pointer select-none transition-all ${
                      isActive && !isCompleted
                        ? 'border-stone-900 dark:border-white bg-stone-50/50 dark:bg-stone-800/10'
                        : 'border-stone-200 dark:border-stone-850 hover:border-stone-400 dark:hover:border-stone-700'
                    }`}
                  >
                    {/* Checkbox */}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleTaskCheck(task);
                      }}
                      className={`mt-0.5 p-0.5 hover:text-stone-950 dark:hover:text-white transition-all cursor-pointer ${
                        isCompleted ? 'text-stone-950 dark:text-white' : 'text-stone-300 dark:text-stone-700'
                      }`}
                    >
                      {isCompleted ? <CheckSquare size={16} fill="currentColor" className="text-white dark:text-stone-900" /> : <Square size={16} />}
                    </button>

                    {/* Task details */}
                    <div className="flex-1 min-w-0 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <h4 className={`text-xs font-semibold truncate ${
                          isCompleted ? 'line-through text-stone-400' : 'text-stone-900 dark:text-stone-100'
                        }`}>
                          {task.title}
                        </h4>
                        <span className="font-mono text-[9px] text-stone-400 flex-shrink-0">
                          {task.durationMinutes}m
                        </span>
                      </div>
                      <p className={`text-[11px] font-sans leading-relaxed line-clamp-2 ${
                        isCompleted ? 'text-stone-300 dark:text-stone-600' : 'text-stone-500 dark:text-stone-400'
                      }`}>
                        {task.description}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right Column: AI Co-pilot & Writing Pad (Span 7) */}
        <div className="lg:col-span-7 space-y-6">
          
          {/* THE AI WORKSPACE ASSISTANT BOX */}
          <div className="border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 flex flex-col h-[400px]">
            
            {/* AI Assistant Header */}
            <div className="border-b border-stone-200 dark:border-stone-800 px-6 py-4 bg-stone-50 dark:bg-stone-950/20 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sparkles size={15} className="text-stone-950 dark:text-white" />
                <div>
                  <h3 className="font-display font-bold text-xs text-stone-900 dark:text-stone-50 uppercase tracking-wider">AI SPRINT COMPANION</h3>
                  <p className="text-[9px] text-stone-400 font-mono">Real-time contextual co-pilot</p>
                </div>
              </div>

              {activeTask && (
                <span className="font-mono text-[9px] border border-stone-300 dark:border-stone-700 px-2 py-0.5 text-stone-600 dark:text-stone-300">
                  REF: {activeTask.title.slice(0, 18)}...
                </span>
              )}
            </div>

            {/* Chat Messages Log */}
            <div className="flex-1 overflow-y-auto p-6 space-y-4 text-sm scrollbar">
              {chatMessages.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center space-y-3 p-4">
                  <div className="w-10 h-10 border border-stone-200 dark:border-stone-800 flex items-center justify-center text-stone-400 bg-stone-50 dark:bg-stone-950/20">
                    <Sparkles size={16} />
                  </div>
                  <div>
                    <h4 className="text-xs font-display font-semibold text-stone-850 dark:text-stone-100">Bypass Writer's Block Immediately</h4>
                    <p className="text-[11px] text-stone-500 max-w-xs mx-auto leading-relaxed mt-1 font-sans">
                      Don't stare at a blank page. Click a procrastination-bypass shortcut below or ask a specific question.
                    </p>
                  </div>
                </div>
              ) : (
                chatMessages.map((msg) => (
                  <div key={msg.id} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                    <div className={`p-4 border max-w-[85%] leading-relaxed ${
                      msg.role === 'user'
                        ? 'border-stone-900 bg-stone-900 text-white dark:border-stone-700 dark:bg-stone-800 text-xs'
                        : 'border-stone-200 bg-stone-50 dark:border-stone-800 dark:bg-stone-950/40 text-stone-800 dark:text-stone-200 text-xs font-sans whitespace-pre-wrap'
                    }`}>
                      {msg.text}
                    </div>
                  </div>
                ))
              )}
              {aiLoading && (
                <div className="flex justify-start">
                  <div className="p-4 border border-stone-200 bg-stone-50 dark:border-stone-800 dark:bg-stone-950/20 text-stone-400 text-xs font-mono flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-stone-400 animate-ping" />
                    GEMINI THINKING...
                  </div>
                </div>
              )}
              <div ref={chatBottomRef} />
            </div>

            {/* Procrastination Bypass Presets */}
            {activeTask && !deadline.isCompleted && chatMessages.length === 0 && (
              <div className="px-6 pb-2 grid grid-cols-2 gap-2">
                <button
                  onClick={() => triggerQuickPreset('draft')}
                  className="flex items-center gap-1.5 border border-stone-200 dark:border-stone-800 hover:border-stone-900 dark:hover:border-white p-2 text-left text-[11px] font-sans hover:bg-stone-50 dark:hover:bg-stone-800/40 cursor-pointer text-stone-700 dark:text-stone-300 font-medium"
                >
                  📄 Generate Draft Starters
                </button>
                <button
                  onClick={() => triggerQuickPreset('outline')}
                  className="flex items-center gap-1.5 border border-stone-200 dark:border-stone-800 hover:border-stone-900 dark:hover:border-white p-2 text-left text-[11px] font-sans hover:bg-stone-50 dark:hover:bg-stone-800/40 cursor-pointer text-stone-700 dark:text-stone-300 font-medium"
                >
                  📝 Outline Milestone Sections
                </button>
                <button
                  onClick={() => triggerQuickPreset('brainstorm')}
                  className="flex items-center gap-1.5 border border-stone-200 dark:border-stone-800 hover:border-stone-900 dark:hover:border-white p-2 text-left text-[11px] font-sans hover:bg-stone-50 dark:hover:bg-stone-800/40 cursor-pointer text-stone-700 dark:text-stone-300 font-medium"
                >
                  💡 Brainstorm Core Thesis Angle
                </button>
                <button
                  onClick={() => triggerQuickPreset('cite')}
                  className="flex items-center gap-1.5 border border-stone-200 dark:border-stone-800 hover:border-stone-900 dark:hover:border-white p-2 text-left text-[11px] font-sans hover:bg-stone-50 dark:hover:bg-stone-800/40 cursor-pointer text-stone-700 dark:text-stone-300 font-medium"
                >
                  🔍 Format Citation & Verify Rubrics
                </button>
              </div>
            )}

            {/* Input Form */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                sendChatMessage(chatInput);
              }}
              className="border-t border-stone-200 dark:border-stone-800 p-4 flex gap-2"
            >
              <input
                type="text"
                value={chatInput}
                onChange={e => setChatInput(e.target.value)}
                placeholder={deadline.isCompleted ? "Workspace is locked. Click 'Back' to view other goals." : "Ask for draft help, synonyms, structures..."}
                disabled={deadline.isCompleted || aiLoading}
                className="flex-1 px-3 py-2 border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-50 text-xs focus:outline-none focus:border-stone-950 dark:focus:border-white disabled:opacity-50"
              />
              <button
                type="submit"
                disabled={deadline.isCompleted || aiLoading || !chatInput.trim()}
                className="px-4 border border-stone-950 bg-stone-950 text-white dark:border-white dark:bg-white dark:text-stone-950 hover:opacity-90 flex items-center justify-center disabled:opacity-50 cursor-pointer"
              >
                <Send size={12} />
              </button>
            </form>
          </div>

          {/* DRAFTING NOTEPAD AREA */}
          <div className="border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-display font-bold text-sm text-stone-900 dark:text-stone-50 tracking-tight">Focus Drafting Canvas</h3>
                <p className="text-[10px] text-stone-400 font-mono uppercase tracking-wider mt-0.5">Write your final submissions here</p>
              </div>

              <div className="flex gap-2">
                <button
                  onClick={handleCopyNotepad}
                  disabled={!notepadContent.trim()}
                  className="flex items-center gap-1.5 border border-stone-200 dark:border-stone-800 px-3 py-1.5 text-xs font-mono text-stone-600 dark:text-stone-400 hover:border-stone-900 dark:hover:border-white hover:text-stone-950 dark:hover:text-white transition-all cursor-pointer disabled:opacity-50"
                >
                  {copySuccess ? <CheckCircle size={12} className="text-green-500" /> : <Clipboard size={12} />}
                  {copySuccess ? 'COPIED' : 'COPY TO CLIPBOARD'}
                </button>
              </div>
            </div>

            <textarea
              value={notepadContent}
              onChange={e => setNotepadContent(e.target.value)}
              rows={8}
              placeholder="Paste AI outline snippets, draft sections, or jot down notes. Your drafting is preserved locally as you work across milestones."
              className="w-full p-4 border border-stone-200 dark:border-stone-800 bg-stone-50 dark:bg-stone-950/20 text-stone-900 dark:text-stone-50 text-xs focus:outline-none focus:border-stone-500 font-mono leading-relaxed resize-none"
            />
            
            <div className="flex items-center justify-between text-[10px] font-mono text-stone-400">
              <span>WORDS: {notepadContent.trim() ? notepadContent.trim().split(/\s+/).length : 0}</span>
              <span>CHARACTERS: {notepadContent.length}</span>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
}
