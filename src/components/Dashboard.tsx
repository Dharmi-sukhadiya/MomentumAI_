/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { 
  Calendar, 
  ChevronRight, 
  Clock, 
  AlertCircle, 
  Plus, 
  Trash2, 
  Archive, 
  Edit3, 
  Sparkles,
  TrendingUp,
  Award,
  Zap,
  Activity,
  CheckCircle,
  Circle,
  Flame,
  CheckCircle2,
  CalendarDays,
  Timer,
  BrainCircuit,
  ArrowUpRight
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Deadline, TaskStatus, DailySchedule, TimeBlock, CoachSession, SubTask } from '../types';
import { getApiUrl } from '../lib/api';

interface DashboardProps {
  deadlines: Deadline[];
  onSelectDeadline: (id: string) => void;
  onDeleteDeadline: (id: string) => void;
  onOpenAddModal: () => void;
  onUpdateDeadline: (id: string, updates: Partial<Deadline>) => Promise<void>;
  token: string | null;
}

export default function Dashboard({
  deadlines,
  onSelectDeadline,
  onDeleteDeadline,
  onOpenAddModal,
  onUpdateDeadline,
  token
}: DashboardProps) {
  const [filterCategory, setFilterCategory] = useState('All');
  const [filterStatus, setFilterStatus] = useState<'active' | 'completed' | 'all'>('active');
  const [now, setNow] = useState(Date.now());
  const [editingDeadline, setEditingDeadline] = useState<Deadline | null>(null);
  
  // Custom premium states
  const [todaySchedule, setTodaySchedule] = useState<DailySchedule | null>(null);
  const [coachHistory, setCoachHistory] = useState<CoachSession[]>([]);
  const [isLoadingSchedules, setIsLoadingSchedules] = useState(false);
  const [activeTab, setActiveTab] = useState<'all-sprints' | 'insights'>('all-sprints');
  const [hoveredWeekIndex, setHoveredWeekIndex] = useState<number | null>(null);

  // Update timer every 30 seconds to keep countdowns accurate
  useEffect(() => {
    const interval = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(interval);
  }, []);

  // Fetch today's schedule and AI Coach History
  useEffect(() => {
    if (token) {
      fetchTodaySchedule();
      fetchCoachHistory();
    }
  }, [token]);

  const fetchTodaySchedule = async () => {
    try {
      setIsLoadingSchedules(true);
      const todayStr = new Date().toISOString().split('T')[0];
      const response = await fetch(getApiUrl(`/api/schedules/${todayStr}`), {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      const resJson = await response.json();
      if (resJson.success && resJson.data) {
        setTodaySchedule(resJson.data);
      }
    } catch (e) {
      console.warn("Failed to load today's schedule for dashboard:", e);
    } finally {
      setIsLoadingSchedules(false);
    }
  };

  const fetchCoachHistory = async () => {
    try {
      const response = await fetch(getApiUrl('/api/ai-coach/history'), {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      const resJson = await response.json();
      if (resJson.success && resJson.data) {
        setCoachHistory(resJson.data);
      }
    } catch (e) {
      console.warn("Failed to load coaching history for dashboard:", e);
    }
  };

  const categories = ['All', ...new Set(deadlines.map(d => d.category))];

  // Filter deadlines
  const filteredDeadlines = deadlines.filter(d => {
    const matchesCategory = filterCategory === 'All' || d.category === filterCategory;
    
    let matchesStatus = false;
    if (filterStatus === 'active') {
      matchesStatus = !d.isCompleted && !d.isArchived;
    } else if (filterStatus === 'completed') {
      matchesStatus = d.isCompleted && !d.isArchived;
    } else { // 'all'
      matchesStatus = !d.isArchived;
    }
    
    return matchesCategory && matchesStatus;
  });

  // Calculate live countdown
  const getCountdownString = (dueIso: string) => {
    const msRemaining = new Date(dueIso).getTime() - now;
    if (msRemaining <= 0) return 'OVERDUE';
    
    const totalMinutes = Math.floor(msRemaining / (60 * 1000));
    const hours = Math.floor(totalMinutes / 60);
    const minutes = totalMinutes % 60;
    const days = Math.floor(hours / 24);

    if (days > 0) {
      return `${days}d ${hours % 24}h remaining`;
    }
    if (hours > 0) {
      return `${hours}h ${minutes}m remaining`;
    }
    return `${minutes}m remaining`;
  };

  const isCritical = (dueIso: string) => {
    const msRemaining = new Date(dueIso).getTime() - now;
    return msRemaining > 0 && msRemaining < 3 * 60 * 60 * 1000; // < 3 hours
  };

  const getPriorityBadgeClass = (urgency: string) => {
    switch (urgency) {
      case 'low':
        return 'border-stone-200 dark:border-stone-800 text-stone-500 bg-stone-50 dark:bg-stone-950/20';
      case 'medium':
        return 'border-blue-200 dark:border-blue-900/30 text-blue-600 dark:text-blue-400 bg-blue-50/10';
      case 'high':
        return 'border-rose-200 dark:border-rose-900/30 text-rose-600 dark:text-rose-400 bg-rose-50/10';
      case 'panic':
        return 'border-red-400 dark:border-red-900 text-red-600 dark:text-red-400 bg-red-100 dark:bg-red-950/30 font-bold animate-pulse';
      default:
        return 'border-stone-200 text-stone-500 bg-stone-50';
    }
  };

  // --- Dynamic Premium Score Calculations ---
  
  // 1. Overall Completion Percentage
  const totalSubTasks = deadlines.reduce((acc, d) => acc + d.subTasks.length, 0);
  const completedSubTasks = deadlines.reduce((acc, d) => acc + d.subTasks.filter(st => st.status === TaskStatus.COMPLETED).length, 0);
  const overallCompletionRate = totalSubTasks > 0 ? Math.round((completedSubTasks / totalSubTasks) * 100) : 0;

  // 2. AI Productivity Score (out of 100)
  // Evaluated based on active sprint engagement, early completions, and low overdue counts.
  const overdueCount = deadlines.filter(d => !d.isCompleted && new Date(d.dueAt).getTime() < now).length;
  const earlyCompletions = deadlines.filter(d => d.isCompleted && d.completedAt && new Date(d.completedAt).getTime() <= new Date(d.dueAt).getTime()).length;
  
  const rawProductivityScore = totalSubTasks > 0
    ? Math.round(
        75 + 
        (overallCompletionRate * 0.2) + 
        (earlyCompletions * 4) - 
        (overdueCount * 6)
      )
    : 75;
  const aiProductivityScore = Math.max(20, Math.min(100, rawProductivityScore));

  const getProductivityVerdict = (score: number) => {
    if (score >= 90) return { title: 'HYPER-FLOW STATE', desc: 'Rhythmic, early milestone completions. Velocity optimal.', color: 'text-emerald-500' };
    if (score >= 75) return { title: 'ACTIVE MOMENTUM', desc: 'Tasks moving systematically. Standby for adaptive shifts.', color: 'text-stone-900 dark:text-white' };
    if (score >= 50) return { title: 'MODERATE FRICTION', desc: 'Cognitive load causing slight backlog. Consult AI Coach.', color: 'text-orange-500' };
    return { title: 'CRITICAL OVERLOAD', desc: 'Milestones slip risk detected. Initialize Panic Sprint Rescue immediately.', color: 'text-red-500 font-bold animate-pulse' };
  };

  const verdict = getProductivityVerdict(aiProductivityScore);

  // 3. Focus Score (out of 100)
  // Calculated from planned study/work hours vs meetings or administrative hours
  const todayTimeBlocks = todaySchedule?.timeBlocks || [];
  const deepWorkBlocks = todayTimeBlocks.filter(b => b.category === 'work' || b.category === 'study' || b.category === 'college');
  const deepWorkMinutes = deepWorkBlocks.reduce((acc, b) => acc + b.durationMinutes, 0);
  const rawFocusScore = deepWorkMinutes > 0
    ? Math.round(55 + (deepWorkMinutes / 360) * 45)
    : 65;
  const focusScore = Math.max(30, Math.min(100, rawFocusScore));

  // --- Today's Tasks compilation ---
  // Combine today's schedule blocks and subtasks of active deadlines due today
  const todayStart = new Date();
  todayStart.setHours(0,0,0,0);
  const todayEnd = new Date();
  todayEnd.setHours(23,59,59,999);

  const subtasksDueToday: { deadline: Deadline; subtask: SubTask }[] = [];
  deadlines.forEach(d => {
    const isDueToday = new Date(d.dueAt).getTime() >= todayStart.getTime() && new Date(d.dueAt).getTime() <= todayEnd.getTime();
    if (!d.isCompleted && !d.isArchived) {
      d.subTasks.forEach(st => {
        // If deadline is due today or the subtask is active, highlight it for today!
        if (isDueToday || st.status === TaskStatus.IN_PROGRESS) {
          subtasksDueToday.push({ deadline: d, subtask: st });
        }
      });
    }
  });

  const handleToggleSubtask = async (deadline: Deadline, subtask: SubTask) => {
    const nextStatus = subtask.status === TaskStatus.COMPLETED ? TaskStatus.UPCOMING : TaskStatus.COMPLETED;
    const updatedSubTasks = deadline.subTasks.map(st => {
      if (st.id === subtask.id) {
        return {
          ...st,
          status: nextStatus,
          completedAt: nextStatus === TaskStatus.COMPLETED ? new Date().toISOString() : undefined
        };
      }
      return st;
    });

    // Check if overall deadline completed
    const allDone = updatedSubTasks.every(st => st.status === TaskStatus.COMPLETED);

    await onUpdateDeadline(deadline.id, {
      subTasks: updatedSubTasks,
      isCompleted: allDone,
      completedAt: allDone ? new Date().toISOString() : undefined
    });
  };

  // --- Weekly Completed Graph Data ---
  // Aggregate completed subtasks per day over the last 7 days
  const last7Days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (6 - i));
    return d;
  });

  const weeklyGraphData = last7Days.map(date => {
    const dateStr = date.toDateString();
    const completedCount = deadlines.reduce((acc, d) => {
      return acc + d.subTasks.filter(st => {
        if (st.status === TaskStatus.COMPLETED && st.completedAt) {
          const compDate = new Date(st.completedAt).toDateString();
          return compDate === dateStr;
        }
        return false;
      }).length;
    }, 0);

    return {
      label: date.toLocaleDateString('en-US', { weekday: 'short' }),
      count: completedCount,
      fullDate: dateStr
    };
  });

  const maxWeeklyCount = Math.max(...weeklyGraphData.map(d => d.count), 1);

  // --- Recent Activity Feed ---
  // Compile chronological audit trails based on real states
  interface ActivityItem {
    id: string;
    type: 'create' | 'complete' | 'rescue' | 'coach' | 'schedule';
    title: string;
    description: string;
    timestamp: Date;
  }

  const activities: ActivityItem[] = [];

  deadlines.forEach(d => {
    // 1. Creation event
    activities.push({
      id: `create-${d.id}`,
      type: 'create',
      title: 'Milestone Initiated',
      description: `Registered new goal: ${d.title}`,
      timestamp: new Date(d.createdAt)
    });

    // 2. Deadline completion event
    if (d.isCompleted && d.completedAt) {
      activities.push({
        id: `complete-dl-${d.id}`,
        type: 'complete',
        title: 'Sprint Accomplished',
        description: `Successfully achieved all targets for ${d.title}`,
        timestamp: new Date(d.completedAt)
      });
    }

    // 3. Subtask completion events
    d.subTasks.forEach(st => {
      if (st.status === TaskStatus.COMPLETED && st.completedAt) {
        activities.push({
          id: `complete-st-${st.id}`,
          type: 'complete',
          title: 'Objective Completed',
          description: `Finished subtask: ${st.title} (${d.title})`,
          timestamp: new Date(st.completedAt)
        });
      }
    });

    // 4. Rescue triggers
    if (d.panicModeActive) {
      activities.push({
        id: `rescue-${d.id}`,
        type: 'rescue',
        title: 'Rescue Engine Triggered',
        description: `AI Panic Sprint initialized for overdue milestone: ${d.title}`,
        timestamp: new Date(d.updatedAt)
      });
    }
  });

  // 5. Coach consultation logs
  coachHistory.forEach(s => {
    activities.push({
      id: `coach-${s.id}`,
      type: 'coach',
      title: 'AI Coach Consolidate',
      description: `Bespoke cognitive advice generated & compiled. Efficiency calculated at ${s.productivityInsights.completionRate}%`,
      timestamp: new Date(s.createdAt)
    });
  });

  // Sort activities chronologically (newest first)
  const recentActivities = activities
    .sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime())
    .slice(0, 5);

  const formatActivityTime = (date: Date) => {
    const diffMs = Date.now() - date.getTime();
    const mins = Math.floor(diffMs / 60000);
    const hrs = Math.floor(mins / 60);
    if (mins < 1) return 'just now';
    if (mins < 60) return `${mins}m ago`;
    if (hrs < 24) return `${hrs}h ago`;
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  };

  return (
    <div className="space-y-8" id="premium-dashboard">
      
      {/* 1. Header Banner */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 border-b border-stone-200 dark:border-stone-850 pb-6">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2 text-[10px] font-mono uppercase tracking-widest text-stone-400">
            <Timer size={13} className="text-orange-500 animate-pulse" />
            <span>MOMENTUM EXECUTIVE DASHBOARD</span>
          </div>
          <h2 className="font-sans font-medium text-2xl md:text-3xl text-stone-900 dark:text-stone-50 tracking-tight leading-none">
            Productivity Suite
          </h2>
          <p className="text-xs text-stone-500 font-mono tracking-wide uppercase">
            Interactive metrics, live sprint calendars, and cognitive focus insights.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button
            onClick={onOpenAddModal}
            className="flex items-center gap-2 bg-stone-900 dark:bg-white text-white dark:text-stone-900 px-4 py-2.5 text-xs font-mono tracking-wider hover:bg-stone-800 dark:hover:bg-stone-100 transition-all duration-150 rounded-md cursor-pointer select-none"
          >
            <Plus size={14} /> NEW SPRINT GOAL
          </button>
        </div>
      </div>

      {/* 2. Premium Analytics Bento-Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        
        {/* Core Metric 1: AI Productivity Score */}
        <motion.div 
          whileHover={{ y: -4 }}
          className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-850 p-6 rounded-lg relative overflow-hidden flex flex-col justify-between h-[170px]"
        >
          <div className="flex justify-between items-start">
            <div className="space-y-1">
              <span className="text-[10px] font-mono uppercase tracking-widest text-stone-400 flex items-center gap-1">
                <BrainCircuit size={12} className="text-orange-500" />
                Productivity Score
              </span>
              <h3 className={`text-xs font-mono font-bold uppercase tracking-wider ${verdict.color}`}>
                {verdict.title}
              </h3>
            </div>
            <div className="text-right">
              <span className="text-3xl font-sans font-bold text-stone-900 dark:text-white leading-none">
                {aiProductivityScore}
              </span>
              <span className="text-xs text-stone-400 font-mono">/100</span>
            </div>
          </div>
          
          <div className="space-y-2">
            <p className="text-xs text-stone-500 dark:text-stone-400 leading-snug line-clamp-2">
              {verdict.desc}
            </p>
            {/* Visual metric track */}
            <div className="w-full h-1 bg-stone-100 dark:bg-stone-800 overflow-hidden">
              <div 
                className="h-full bg-stone-900 dark:bg-white transition-all duration-700" 
                style={{ width: `${aiProductivityScore}%` }}
              />
            </div>
          </div>
        </motion.div>

        {/* Core Metric 2: Deep Work / Focus Score */}
        <motion.div 
          whileHover={{ y: -4 }}
          className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-850 p-6 rounded-lg relative overflow-hidden flex flex-col justify-between h-[170px]"
        >
          <div className="flex justify-between items-start">
            <div className="space-y-1">
              <span className="text-[10px] font-mono uppercase tracking-widest text-stone-400 flex items-center gap-1">
                <Flame size={12} className="text-orange-500" />
                Focus Intensity
              </span>
              <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-stone-800 dark:text-stone-200">
                {deepWorkMinutes > 0 ? `${(deepWorkMinutes / 60).toFixed(1)} hrs active focus` : 'Ready for focus'}
              </h3>
            </div>
            <div className="text-right">
              <span className="text-3xl font-sans font-bold text-stone-900 dark:text-white leading-none">
                {focusScore}
              </span>
              <span className="text-xs text-stone-400 font-mono">/100</span>
            </div>
          </div>

          <div className="space-y-2">
            <p className="text-xs text-stone-500 dark:text-stone-400 leading-snug">
              Based on deep work calendar blocks scheduled and milestone duration calculations today.
            </p>
            {/* Visual metric track */}
            <div className="w-full h-1 bg-stone-100 dark:bg-stone-800 overflow-hidden">
              <div 
                className="h-full bg-orange-500 transition-all duration-700" 
                style={{ width: `${focusScore}%` }}
              />
            </div>
          </div>
        </motion.div>

        {/* Core Metric 3: Overall Completion % */}
        <motion.div 
          whileHover={{ y: -4 }}
          className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-850 p-6 rounded-lg relative overflow-hidden flex flex-col justify-between h-[170px]"
        >
          <div className="flex justify-between items-start">
            <div className="space-y-1">
              <span className="text-[10px] font-mono uppercase tracking-widest text-stone-400 flex items-center gap-1">
                <CheckCircle2 size={12} className="text-emerald-500" />
                Completion Rate
              </span>
              <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-stone-800 dark:text-stone-200">
                {completedSubTasks} of {totalSubTasks} objectives
              </h3>
            </div>
            <div className="text-right">
              <span className="text-3xl font-sans font-bold text-stone-900 dark:text-white leading-none">
                {overallCompletionRate}%
              </span>
            </div>
          </div>

          <div className="space-y-2">
            <p className="text-xs text-stone-500 dark:text-stone-400 leading-snug">
              Comprehensive completion percentage across all active and scheduled academic & work sprints.
            </p>
            {/* Visual metric track */}
            <div className="w-full h-1 bg-stone-100 dark:bg-stone-800 overflow-hidden">
              <div 
                className="h-full bg-emerald-500 transition-all duration-700" 
                style={{ width: `${overallCompletionRate}%` }}
              />
            </div>
          </div>
        </motion.div>

        {/* Core Metric 4: Urgencies & Overdue Alarm */}
        <motion.div 
          whileHover={{ y: -4 }}
          className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-850 p-6 rounded-lg relative overflow-hidden flex flex-col justify-between h-[170px]"
        >
          <div className="flex justify-between items-start">
            <div className="space-y-1">
              <span className="text-[10px] font-mono uppercase tracking-widest text-stone-400 flex items-center gap-1">
                <AlertCircle size={12} className="text-red-500" />
                Urgency Watch
              </span>
              <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-stone-800 dark:text-stone-200">
                Risk assessment
              </h3>
            </div>
            <div className="text-right">
              <span className="text-3xl font-sans font-bold text-red-500 leading-none">
                {overdueCount}
              </span>
              <span className="text-xs text-stone-400 font-mono"> Overdue</span>
            </div>
          </div>

          <div className="space-y-2">
            <p className="text-xs text-stone-500 dark:text-stone-400 leading-snug">
              {overdueCount > 0 
                ? 'High danger of cognitive slippage! RESCUE recommended immediately.' 
                : 'All clear! System maintaining stable sprint trajectories.'}
            </p>
            {/* Visual metric track */}
            <div className="w-full h-1 bg-stone-100 dark:bg-stone-800 overflow-hidden">
              <div 
                className={`h-full transition-all duration-700 ${overdueCount > 0 ? 'bg-red-500 animate-pulse' : 'bg-stone-300'}`} 
                style={{ width: overdueCount > 0 ? '100%' : '0%' }}
              />
            </div>
          </div>
        </motion.div>

      </div>

      {/* 3. Main Dashboard Interactive Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* Left Columns (Span 2): Graph and Active Lists */}
        <div className="lg:col-span-2 space-y-8">
          
          {/* A. Weekly Activity Graph (Elegant Custom SVG Area Chart) */}
          <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-850 p-6 rounded-lg space-y-6">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
              <div className="space-y-1">
                <span className="text-[10px] font-mono uppercase tracking-widest text-stone-400 flex items-center gap-1">
                  <TrendingUp size={13} />
                  Performance Analytics
                </span>
                <h3 className="font-sans font-medium text-base text-stone-900 dark:text-white">
                  Weekly Velocity Graph
                </h3>
              </div>
              <div className="flex items-center gap-2 font-mono text-[10px] text-stone-500 uppercase bg-stone-50 dark:bg-stone-950 border border-stone-150 dark:border-stone-850 px-2.5 py-1">
                <span>Total Weekly Accomplishments: {weeklyGraphData.reduce((acc, d) => acc + d.count, 0)} items</span>
              </div>
            </div>

            {/* Premium custom SVG line/area chart */}
            <div className="relative pt-4">
              <div className="h-44 w-full flex items-end justify-between gap-2.5 md:gap-4 select-none">
                {weeklyGraphData.map((data, idx) => {
                  const heightPercent = (data.count / maxWeeklyCount) * 100;
                  const isHovered = hoveredWeekIndex === idx;

                  return (
                    <div 
                      key={idx} 
                      className="flex-1 flex flex-col justify-end items-center h-full group relative cursor-pointer"
                      onMouseEnter={() => setHoveredWeekIndex(idx)}
                      onMouseLeave={() => setHoveredWeekIndex(null)}
                    >
                      {/* Tooltip on Hover */}
                      <AnimatePresence>
                        {isHovered && (
                          <motion.div 
                            initial={{ opacity: 0, y: 5, scale: 0.95 }}
                            animate={{ opacity: 1, y: -4, scale: 1 }}
                            exit={{ opacity: 0, y: 5 }}
                            className="absolute z-10 bottom-full mb-2 bg-stone-900 text-white dark:bg-white dark:text-stone-950 text-[10px] font-mono px-2 py-1 rounded shadow-md border border-stone-800 dark:border-stone-200 whitespace-nowrap"
                          >
                            <span className="font-bold">{data.count} tasks</span> completed
                            <span className="block text-[8px] opacity-60 font-medium">{data.fullDate}</span>
                          </motion.div>
                        )}
                      </AnimatePresence>

                      {/* Bar Graphic representation */}
                      <div className="w-full bg-stone-50 dark:bg-stone-950/40 rounded-t h-full flex items-end border border-transparent group-hover:border-stone-200 dark:group-hover:border-stone-800 overflow-hidden transition-all duration-200">
                        <motion.div 
                          initial={{ height: 0 }}
                          animate={{ height: `${heightPercent || 6}%` }} // Min height so zero values are slightly visible
                          transition={{ delay: idx * 0.05, duration: 0.6 }}
                          className={`w-full rounded-t transition-colors duration-200 ${
                            data.count > 0 
                              ? 'bg-stone-900 dark:bg-stone-100 group-hover:bg-orange-500' 
                              : 'bg-stone-200/50 dark:bg-stone-800/40'
                          }`}
                        />
                      </div>

                      {/* Label */}
                      <span className="text-[10px] font-mono text-stone-400 mt-2.5 uppercase tracking-wider">
                        {data.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* B. Today's Tasks & Schedule Block (Unification of planner and dashboard) */}
          <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-850 p-6 rounded-lg space-y-5">
            <div className="flex justify-between items-center pb-2 border-b border-stone-100 dark:border-stone-850">
              <div className="space-y-0.5">
                <span className="text-[10px] font-mono uppercase tracking-widest text-stone-400 flex items-center gap-1">
                  <CalendarDays size={13} />
                  Synchronized Tasks
                </span>
                <h3 className="font-sans font-medium text-base text-stone-900 dark:text-white">
                  Today's Execution Agenda
                </h3>
              </div>
              <span className="px-2 py-0.5 bg-stone-100 dark:bg-stone-800 text-[10px] font-mono uppercase tracking-widest text-stone-600 dark:text-stone-300 rounded">
                {new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
              </span>
            </div>

            {/* Combined layout of daily schedule blocks and subtasks due today */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
              
              {/* Today's Planner Time Blocks (Optimized Blocks) */}
              <div className="md:col-span-5 space-y-3">
                <span className="text-[10px] font-mono uppercase tracking-widest text-stone-400 block font-bold">
                  Planned Focus Windows
                </span>
                {todayTimeBlocks.length > 0 ? (
                  <div className="space-y-2 max-h-[300px] overflow-y-auto pr-1">
                    {todayTimeBlocks.map((block) => (
                      <div 
                        key={block.id}
                        className="p-3 bg-stone-50 dark:bg-stone-950 border border-stone-150 dark:border-stone-850 rounded-lg flex items-start gap-3"
                      >
                        <Clock size={14} className="text-stone-400 mt-0.5 shrink-0" />
                        <div className="min-w-0 space-y-0.5">
                          <h4 className="text-xs font-mono font-bold truncate text-stone-800 dark:text-stone-200 leading-none">
                            {block.title}
                          </h4>
                          <p className="text-[10px] font-mono text-stone-400">
                            {block.startTime} - {block.endTime} ({block.durationMinutes}m) &bull; <span className="uppercase">{block.category}</span>
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="p-6 border border-dashed border-stone-200 dark:border-stone-800 rounded-lg text-center bg-stone-50/20">
                    <p className="text-xs font-mono text-stone-400">No time blocks optimized today.</p>
                    <p className="text-[10px] text-stone-500 font-mono uppercase mt-2">
                      Go to AI Daily Planner to build schedule
                    </p>
                  </div>
                )}
              </div>

              {/* Today's Due Subtasks (Interactive checkboxes) */}
              <div className="md:col-span-7 space-y-3">
                <span className="text-[10px] font-mono uppercase tracking-widest text-stone-400 block font-bold">
                  Interactive Sprints & Objectives
                </span>

                {subtasksDueToday.length > 0 ? (
                  <div className="space-y-2 max-h-[300px] overflow-y-auto pr-1">
                    {subtasksDueToday.map(({ deadline, subtask }) => {
                      const isCompleted = subtask.status === TaskStatus.COMPLETED;
                      return (
                        <div 
                          key={subtask.id}
                          className={`p-3 border rounded-lg flex items-start gap-3 transition-colors ${
                            isCompleted 
                              ? 'bg-stone-50/50 dark:bg-stone-950/20 border-stone-150 dark:border-stone-850 opacity-60' 
                              : 'bg-white dark:bg-stone-900 border-stone-200 dark:border-stone-800 hover:border-stone-300 dark:hover:border-stone-700'
                          }`}
                        >
                          <button
                            onClick={() => handleToggleSubtask(deadline, subtask)}
                            className="mt-0.5 hover:scale-110 transition-transform cursor-pointer shrink-0 text-stone-400 hover:text-stone-900 dark:hover:text-white"
                          >
                            {isCompleted ? (
                              <CheckCircle size={15} className="text-emerald-500" />
                            ) : (
                              <Circle size={15} />
                            )}
                          </button>
                          
                          <div className="min-w-0 space-y-0.5 flex-1">
                            <h4 className={`text-xs font-medium truncate ${isCompleted ? 'line-through text-stone-400' : 'text-stone-800 dark:text-stone-200'}`}>
                              {subtask.title}
                            </h4>
                            <p className="text-[10px] font-mono text-stone-400 truncate uppercase">
                              Sprint: {deadline.title} &bull; {deadline.category}
                            </p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="p-6 border border-dashed border-stone-200 dark:border-stone-800 rounded-lg text-center bg-stone-50/20">
                    <p className="text-xs font-mono text-stone-400">No deadline subtasks scheduled or active today.</p>
                    <p className="text-[10px] font-mono text-stone-400 mt-1 uppercase">Maintain high-velocity by creating a sprint goal.</p>
                  </div>
                )}
              </div>

            </div>
          </div>

        </div>

        {/* Right Column: Upcoming Deadlines & Recent Activities */}
        <div className="space-y-8">
          
          {/* C. Upcoming Deadlines (Timeline layout) */}
          <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-850 p-6 rounded-lg space-y-5">
            <div className="flex justify-between items-center pb-2 border-b border-stone-100 dark:border-stone-850">
              <div className="space-y-0.5">
                <span className="text-[10px] font-mono uppercase tracking-widest text-stone-400 flex items-center gap-1">
                  <Timer size={13} />
                  Milestone Track
                </span>
                <h3 className="font-sans font-medium text-base text-stone-900 dark:text-white">
                  Chronological Deadlines
                </h3>
              </div>
            </div>

            <div className="space-y-4 max-h-[380px] overflow-y-auto pr-1">
              {filteredDeadlines.slice(0, 5).map((deadline) => {
                const countdown = getCountdownString(deadline.dueAt);
                const critical = isCritical(deadline.dueAt) && !deadline.isCompleted;
                const completedCount = deadline.subTasks.filter(t => t.status === 'completed').length;
                const totalTasks = deadline.subTasks.length;
                const pct = totalTasks > 0 ? Math.round((completedCount / totalTasks) * 100) : 0;

                return (
                  <div 
                    key={deadline.id}
                    onClick={() => onSelectDeadline(deadline.id)}
                    className={`p-3.5 border hover:border-stone-400 dark:hover:border-stone-700 transition-all duration-150 cursor-pointer rounded-lg relative overflow-hidden group flex flex-col justify-between gap-3 ${
                      critical 
                        ? 'border-red-500 bg-red-50/10 dark:border-red-900' 
                        : 'border-stone-200 dark:border-stone-850 bg-stone-50/10 dark:bg-stone-950/20'
                    }`}
                  >
                    <div className="space-y-1">
                      <div className="flex justify-between items-start gap-2">
                        <span className="font-mono text-[8px] uppercase tracking-wider px-1.5 py-0.5 border border-stone-200 dark:border-stone-800 text-stone-500 bg-stone-50 dark:bg-stone-950/10">
                          {deadline.category}
                        </span>
                        <span className={`text-[9px] font-mono font-bold ${critical ? 'text-red-500' : 'text-stone-400'}`}>
                          {countdown}
                        </span>
                      </div>

                      <h4 className="text-xs font-semibold text-stone-800 dark:text-stone-200 group-hover:text-orange-500 transition-colors leading-snug line-clamp-1">
                        {deadline.title}
                      </h4>
                    </div>

                    <div className="space-y-1">
                      <div className="flex justify-between text-[9px] font-mono text-stone-400">
                        <span>METRIC PROGRESS</span>
                        <span>{pct}%</span>
                      </div>
                      <div className="w-full h-[2px] bg-stone-100 dark:bg-stone-800 overflow-hidden">
                        <div 
                          className={`h-full transition-all duration-300 ${critical ? 'bg-red-500' : 'bg-stone-800 dark:bg-white'}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}

              {filteredDeadlines.length === 0 && (
                <div className="py-8 text-center text-stone-400 border border-dashed border-stone-200 dark:border-stone-800 rounded">
                  <p className="text-xs font-mono">No active deadlines.</p>
                </div>
              )}
            </div>
          </div>

          {/* D. Recent Activity Feed */}
          <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-850 p-6 rounded-lg space-y-5">
            <div className="flex justify-between items-center pb-2 border-b border-stone-100 dark:border-stone-850">
              <div className="space-y-0.5">
                <span className="text-[10px] font-mono uppercase tracking-widest text-stone-400 flex items-center gap-1">
                  <Activity size={13} />
                  Audited Logs
                </span>
                <h3 className="font-sans font-medium text-base text-stone-900 dark:text-white">
                  Recent Activities
                </h3>
              </div>
            </div>

            <div className="space-y-4">
              {recentActivities.map((act, idx) => (
                <div key={act.id} className="flex gap-3 text-xs items-start">
                  <div className="mt-0.5 flex items-center justify-center h-4 w-4 rounded-full bg-stone-50 dark:bg-stone-950 border border-stone-200 dark:border-stone-800 shrink-0">
                    <span className="h-1.5 w-1.5 rounded-full bg-orange-500" />
                  </div>
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex justify-between gap-2">
                      <p className="font-semibold text-stone-800 dark:text-stone-200 truncate">
                        {act.title}
                      </p>
                      <span className="font-mono text-[9px] text-stone-400 whitespace-nowrap">
                        {formatActivityTime(act.timestamp)}
                      </span>
                    </div>
                    <p className="text-stone-500 dark:text-stone-400 text-[11px] leading-relaxed line-clamp-2">
                      {act.description}
                    </p>
                  </div>
                </div>
              ))}

              {recentActivities.length === 0 && (
                <div className="py-6 text-center text-stone-400">
                  <p className="text-xs font-mono">No actions logged yet.</p>
                </div>
              )}
            </div>
          </div>

        </div>

      </div>

      {/* 4. Secondary view: Full sprint grid (The original list view but upgraded to a premium slate grid card layout!) */}
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 pt-4 border-t border-stone-200 dark:border-stone-850">
          <div>
            <h3 className="font-sans font-medium text-lg text-stone-900 dark:text-white">
              Milestone Registry & Sprinting Pipelines
            </h3>
            <p className="text-xs text-stone-500 font-mono uppercase tracking-tight mt-0.5">
              Launch dedicated workspaces, manage parameters, and customize AI priority checklists.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Filter Tabs */}
            <div className="flex border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-1 rounded-md">
              {(['active', 'completed', 'all'] as const).map((st) => (
                <button
                  key={st}
                  onClick={() => setFilterStatus(st)}
                  className={`px-3 py-1.5 text-[10px] font-mono uppercase tracking-wider rounded-md transition-all cursor-pointer ${
                    filterStatus === st 
                      ? 'bg-stone-900 text-white dark:bg-white dark:text-stone-900 font-bold shadow-sm' 
                      : 'text-stone-400 hover:text-stone-700 dark:hover:text-stone-300'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>

            {/* Category Selector */}
            <select
              value={filterCategory}
              onChange={e => setFilterCategory(e.target.value)}
              className="border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-50 text-xs px-2.5 py-1.5 focus:outline-none focus:border-stone-500 rounded-md"
            >
              {categories.map(c => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
        </div>

        {/* Deadlines Grid */}
        {filteredDeadlines.length === 0 ? (
          <div className="border border-dashed border-stone-300 dark:border-stone-800 p-12 text-center space-y-4 bg-stone-50/50 dark:bg-stone-900/10">
            <Calendar size={32} className="mx-auto text-stone-300 dark:text-stone-700" />
            <div>
              <h3 className="font-display font-semibold text-stone-800 dark:text-stone-200 text-sm">No Sprints Found</h3>
              <p className="text-xs text-stone-500 font-mono mt-1 uppercase max-w-sm mx-auto">No pending deadlines in this filter. Log a task to initiate the AI Action Plan generator.</p>
            </div>
            <button
              onClick={onOpenAddModal}
              className="inline-flex items-center gap-1.5 border border-stone-900 dark:border-stone-100 px-4 py-2 text-xs font-mono tracking-wide hover:bg-stone-100 dark:hover:bg-stone-800 dark:text-white transition-all cursor-pointer"
            >
              <Plus size={12} /> ADD SPRINT GOAL
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {filteredDeadlines.map((deadline) => {
              const countdown = getCountdownString(deadline.dueAt);
              const critical = isCritical(deadline.dueAt) && !deadline.isCompleted;
              const completedCount = deadline.subTasks.filter(t => t.status === 'completed').length;
              const totalTasks = deadline.subTasks.length;
              const pct = totalTasks > 0 ? Math.round((completedCount / totalTasks) * 100) : 0;

              return (
                <div
                  key={deadline.id}
                  className={`border bg-white dark:bg-stone-900 flex flex-col justify-between transition-all duration-300 rounded-lg overflow-hidden ${
                    critical
                      ? 'border-red-500 dark:border-red-900 shadow-sm shadow-red-100 dark:shadow-none'
                      : deadline.panicModeActive
                      ? 'border-orange-500 dark:border-orange-900'
                      : 'border-stone-200 dark:border-stone-850 hover:border-stone-400 dark:hover:border-stone-700'
                  }`}
                >
                  {/* Card Upper */}
                  <div className="p-6 space-y-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-mono text-[9px] uppercase tracking-wider px-2 py-0.5 border border-stone-200 dark:border-stone-800 text-stone-500 bg-stone-50 dark:bg-stone-950/20">
                          {deadline.category}
                        </span>
                        <span className={`font-mono text-[9px] uppercase tracking-wider px-2 py-0.5 border ${getPriorityBadgeClass(deadline.urgencyLevel)}`}>
                          {deadline.urgencyLevel}
                        </span>
                        <span className="font-mono text-[9px] uppercase tracking-wider px-2 py-0.5 border border-stone-200 dark:border-stone-800 text-stone-500 bg-stone-50 dark:bg-stone-950/20">
                          {deadline.estimatedTimeHours || 2}H EST
                        </span>
                        {deadline.priorityAnalysis && (
                          <span className="font-mono text-[9px] uppercase tracking-wider px-2 py-0.5 border border-amber-300 dark:border-amber-800 text-amber-700 dark:text-amber-400 bg-amber-50/20 dark:bg-amber-950/20 font-bold flex items-center gap-1">
                            <Sparkles size={8} className="text-amber-500" /> SCORE: {deadline.priorityAnalysis.priorityScore}
                          </span>
                        )}
                      </div>
                      
                      {/* Live Alarm / Rescue Banner */}
                      <div className="flex items-center gap-1.5 font-mono text-[10px]">
                        {critical && (
                          <span className="flex items-center gap-1 px-2 py-0.5 border border-red-200 bg-red-50 dark:bg-red-950/20 text-red-600 dark:text-red-400 font-bold animate-pulse">
                            <AlertCircle size={10} /> CRITICAL SPRINT
                          </span>
                        )}
                        {deadline.panicModeActive && (
                          <span className="px-2 py-0.5 border border-orange-200 bg-orange-50 dark:bg-orange-950/20 text-orange-600 dark:text-orange-400 font-bold">
                            RESCUE ACTIVE
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Title */}
                    <div className="space-y-1">
                      <h3 className="font-display font-bold text-lg text-stone-900 dark:text-stone-50 tracking-tight leading-snug">
                        {deadline.title}
                      </h3>
                      <p className="text-xs text-stone-500 dark:text-stone-400 font-sans line-clamp-2 leading-relaxed">
                        {deadline.description || 'No detailed instructions logged.'}
                      </p>
                      {deadline.notes && (
                        <p className="text-[11px] font-mono text-stone-400 dark:text-stone-500 border-l border-stone-200 dark:border-stone-800 pl-2 mt-2 italic line-clamp-1">
                          Note: "{deadline.notes}"
                        </p>
                      )}
                    </div>

                    {/* Countdown Timer Row */}
                    <div className="flex items-center gap-2 pt-2 text-xs font-mono">
                      <Clock size={13} className={critical ? 'text-red-500' : 'text-stone-400'} />
                      <span className={`font-semibold ${
                        critical ? 'text-red-600 dark:text-red-400' : 'text-stone-700 dark:text-stone-300'
                      }`}>
                        {countdown}
                      </span>
                      <span className="text-stone-400 text-[10px]">
                        | Due {new Date(deadline.dueAt).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false })}
                      </span>
                    </div>

                    {/* Task Completion Progress */}
                    {totalTasks > 0 && (
                      <div className="space-y-2 pt-1">
                        <div className="flex justify-between text-[10px] font-mono text-stone-500 dark:text-stone-400">
                          <span>PROGRESS: {completedCount}/{totalTasks} MILESTONES</span>
                          <span>{pct}%</span>
                        </div>
                        <div className="w-full h-[3px] bg-stone-100 dark:bg-stone-800 rounded-none overflow-hidden">
                          <div
                            className={`h-full transition-all duration-500 ${
                              critical ? 'bg-red-500' : deadline.panicModeActive ? 'bg-orange-500' : 'bg-stone-900 dark:bg-stone-100'
                            }`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Card Actions Row */}
                  <div className="border-t border-stone-200 dark:border-stone-800 bg-stone-50 dark:bg-stone-900/40 p-4 flex items-center justify-between">
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => onDeleteDeadline(deadline.id)}
                        className="p-2 text-stone-400 hover:text-red-500 transition-colors border border-transparent hover:border-stone-200 dark:hover:border-stone-800 cursor-pointer"
                        title="Delete deadline sprint"
                      >
                        <Trash2 size={14} />
                      </button>
                      
                      <button
                        onClick={() => setEditingDeadline(deadline)}
                        className="p-2 text-stone-400 hover:text-stone-900 dark:hover:text-white transition-colors border border-transparent hover:border-stone-200 dark:hover:border-stone-800 cursor-pointer"
                        title="Edit task parameters"
                      >
                        <Edit3 size={14} />
                      </button>

                      <button
                        onClick={() => onUpdateDeadline(deadline.id, { isArchived: !deadline.isArchived })}
                        className="p-2 text-stone-400 hover:text-stone-900 dark:hover:text-white transition-colors border border-transparent hover:border-stone-200 dark:hover:border-stone-800 cursor-pointer"
                        title={deadline.isArchived ? "Restore Timeline" : "Archive Timeline"}
                      >
                        <Archive size={14} className={deadline.isArchived ? "text-stone-900 dark:text-white" : ""} />
                      </button>
                    </div>

                    <button
                      onClick={() => onSelectDeadline(deadline.id)}
                      className={`flex items-center gap-1.5 px-4 py-2 text-xs font-mono border tracking-wide transition-all cursor-pointer rounded-md ${
                        critical
                          ? 'border-red-500 text-red-500 hover:bg-red-50 dark:hover:bg-red-950/20 font-bold'
                          : deadline.panicModeActive
                          ? 'border-orange-500 text-orange-500 hover:bg-orange-50 dark:hover:bg-orange-950/20 font-bold'
                          : 'border-stone-900 bg-stone-900 text-white hover:opacity-90 dark:border-stone-100 dark:bg-stone-100 dark:text-stone-900'
                      }`}
                    >
                      {deadline.isCompleted ? 'REVIEW SUBMISSIONS' : 'ENTER WORKSPACE'} <ChevronRight size={13} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Edit Modal Dialog */}
      {editingDeadline && (
        <div className="fixed inset-0 bg-stone-950/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 w-full max-w-lg p-6 space-y-6 shadow-xl relative animate-scale-in rounded-lg">
            <div className="flex items-center justify-between border-b border-stone-100 dark:border-stone-800 pb-4">
              <h3 className="font-display font-bold text-lg text-stone-900 dark:text-stone-50">EDIT TIMELINE</h3>
              <button 
                onClick={() => setEditingDeadline(null)}
                className="text-stone-400 hover:text-stone-600 dark:hover:text-stone-300 font-mono text-xs cursor-pointer select-none"
              >
                [ESC / CLOSE]
              </button>
            </div>

            <form onSubmit={async (e) => {
              e.preventDefault();
              const form = e.currentTarget;
              const formData = new FormData(form);
              
              const dueVal = formData.get('dueAt') as string;
              
              const updates: Partial<Deadline> = {
                title: formData.get('title') as string,
                category: formData.get('category') as string,
                urgencyLevel: formData.get('urgencyLevel') as any,
                dueAt: dueVal ? new Date(dueVal).toISOString() : editingDeadline.dueAt,
                estimatedTimeHours: Number(formData.get('estimatedTimeHours')) || 1,
                description: formData.get('description') as string,
                notes: formData.get('notes') as string,
              };
              
              await onUpdateDeadline(editingDeadline.id, updates);
              setEditingDeadline(null);
            }} className="space-y-4">
              
              <div className="space-y-1.5">
                <label className="text-xs font-mono font-medium text-stone-600 dark:text-stone-400 uppercase tracking-wide">Project Title</label>
                <input
                  name="title"
                  type="text"
                  defaultValue={editingDeadline.title}
                  className="w-full px-3 py-2 border border-stone-300 dark:border-stone-800 bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-50 text-sm focus:outline-none focus:border-stone-900 dark:focus:border-stone-100 transition-all rounded-md"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-mono font-medium text-stone-600 dark:text-stone-400 uppercase tracking-wide">Category</label>
                  <select
                    name="category"
                    defaultValue={editingDeadline.category}
                    className="w-full px-3 py-2 border border-stone-300 dark:border-stone-800 bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-50 text-sm focus:outline-none focus:border-stone-900 dark:focus:border-stone-100 transition-all rounded-md"
                  >
                    <option value="Academics">Academics</option>
                    <option value="Work">Work</option>
                    <option value="Personal">Personal</option>
                    <option value="Side Project">Side Project</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-mono font-medium text-stone-600 dark:text-stone-400 uppercase tracking-wide">Priority</label>
                  <select
                    name="urgencyLevel"
                    defaultValue={editingDeadline.urgencyLevel}
                    className="w-full px-3 py-2 border border-stone-300 dark:border-stone-800 bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-50 text-sm focus:outline-none focus:border-stone-900 dark:focus:border-stone-100 transition-all rounded-md"
                  >
                    <option value="low">Low Priority</option>
                    <option value="medium">Medium Priority</option>
                    <option value="high">High Priority</option>
                    <option value="panic">Panic Mode</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-mono font-medium text-stone-600 dark:text-stone-400 uppercase tracking-wide">Estimated Hours</label>
                  <input
                    name="estimatedTimeHours"
                    type="number"
                    defaultValue={editingDeadline.estimatedTimeHours || 2}
                    min={1}
                    max={100}
                    className="w-full px-3 py-2 border border-stone-300 dark:border-stone-800 bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-50 text-sm focus:outline-none focus:border-stone-900 dark:focus:border-stone-100 transition-all font-mono rounded-md"
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-mono font-medium text-stone-600 dark:text-stone-400 uppercase tracking-wide">Due Date & Time</label>
                  <input
                    name="dueAt"
                    type="datetime-local"
                    defaultValue={editingDeadline.dueAt ? new Date(new Date(editingDeadline.dueAt).getTime() - (new Date().getTimezoneOffset() * 60000)).toISOString().slice(0, 16) : ""}
                    className="w-full px-3 py-2 border border-stone-300 dark:border-stone-800 bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-50 text-sm focus:outline-none focus:border-stone-900 dark:focus:border-stone-100 transition-all font-mono rounded-md"
                    required
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-mono font-medium text-stone-600 dark:text-stone-400 uppercase tracking-wide">Requirements / Guidelines</label>
                <textarea
                  name="description"
                  defaultValue={editingDeadline.description || ''}
                  rows={2}
                  className="w-full px-3 py-2 border border-stone-300 dark:border-stone-800 bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-50 text-sm focus:outline-none focus:border-stone-900 dark:focus:border-stone-100 transition-all resize-none font-sans rounded-md"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-mono font-medium text-stone-600 dark:text-stone-400 uppercase tracking-wide">Scratch Notes</label>
                <textarea
                  name="notes"
                  defaultValue={editingDeadline.notes || ''}
                  rows={2}
                  className="w-full px-3 py-2 border border-stone-300 dark:border-stone-800 bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-50 text-sm focus:outline-none focus:border-stone-900 dark:focus:border-stone-100 transition-all resize-none font-sans rounded-md"
                />
              </div>

              <div className="pt-4 flex gap-3">
                <button
                  type="button"
                  onClick={() => setEditingDeadline(null)}
                  className="flex-1 py-2.5 border border-stone-200 dark:border-stone-850 text-xs text-stone-600 dark:text-stone-400 font-mono tracking-wider hover:bg-stone-50 dark:hover:bg-stone-800/50 cursor-pointer rounded-md"
                >
                  CANCEL
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 bg-stone-900 dark:bg-white text-white dark:text-stone-900 text-xs font-mono tracking-wider hover:opacity-90 cursor-pointer rounded-md"
                >
                  SAVE CHANGES
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
