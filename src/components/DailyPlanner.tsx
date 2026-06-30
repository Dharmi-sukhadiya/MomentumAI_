/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { 
  Calendar, 
  Clock, 
  Sparkles, 
  Plus, 
  Trash2, 
  Edit3, 
  Save, 
  Check, 
  ArrowRight, 
  Activity, 
  CheckCircle,
  FileText,
  Bookmark,
  ChevronRight,
  Loader2,
  Trash,
  X,
  PlusCircle,
  Dribbble,
  BookOpen,
  GraduationCap,
  Users,
  Briefcase,
  Smile,
  MoveUp,
  MoveDown,
  Sliders
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { DailySchedule, TimeBlock } from '../types';
import { getApiUrl } from '../lib/api';

interface DailyPlannerProps {
  token: string | null;
}

export default function DailyPlanner({ token }: DailyPlannerProps) {
  const [selectedDate, setSelectedDate] = useState<string>(() => {
    const today = new Date();
    return today.toISOString().split('T')[0];
  });

  // Schedule States
  const [scheduleId, setScheduleId] = useState<string | null>(null);
  const [workingHours, setWorkingHours] = useState({ start: '09:00', end: '17:00' });
  const [meetings, setMeetings] = useState('');
  const [college, setCollege] = useState('');
  const [study, setStudy] = useState('');
  const [gym, setGym] = useState('');
  const [freeTime, setFreeTime] = useState('');
  
  const [timeBlocks, setTimeBlocks] = useState<TimeBlock[]>([]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [plannerError, setPlannerError] = useState<string | null>(null);

  // Drag and Drop States
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);

  // Edit Block Modal State
  const [editingBlock, setEditingBlock] = useState<TimeBlock | null>(null);

  // Fetch saved schedule when date changes
  useEffect(() => {
    if (token) {
      loadScheduleForDate(selectedDate);
    }
  }, [selectedDate, token]);

  const loadScheduleForDate = async (dateStr: string) => {
    try {
      setIsLoading(true);
      setPlannerError(null);
      const response = await fetch(getApiUrl(`/api/schedules/${dateStr}`), {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      const resJson = await response.json();
      if (resJson.success && resJson.data) {
        const schedule: DailySchedule = resJson.data;
        setScheduleId(schedule.id);
        setWorkingHours(schedule.workingHours || { start: '09:00', end: '17:00' });
        setMeetings(schedule.inputs.meetings || '');
        setCollege(schedule.inputs.college || '');
        setStudy(schedule.inputs.study || '');
        setGym(schedule.inputs.gym || '');
        setFreeTime(schedule.inputs.freeTime || '');
        setTimeBlocks(schedule.timeBlocks || []);
      } else {
        // No saved schedule for this date, load default or empty
        setScheduleId(null);
        setTimeBlocks([]);
      }
    } catch (e) {
      console.error("Failed to load schedule from API:", e);
    } finally {
      setIsLoading(false);
    }
  };

  const handleOptimize = async () => {
    try {
      setIsGenerating(true);
      setSaveStatus('idle');
      setPlannerError(null);
      const response = await fetch(getApiUrl('/api/ai/optimize-schedule'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          date: selectedDate,
          workingHours,
          meetings,
          college,
          study,
          gym,
          freeTime
        })
      });

      const resJson = await response.json();
      if (resJson.success) {
        setTimeBlocks(resJson.data);
      } else {
        setPlannerError(resJson.error || "Optimization failed");
      }
    } catch (e: any) {
      console.error("Optimization failed:", e);
      setPlannerError("Error optimizing schedule. Please try again.");
    } finally {
      setIsGenerating(false);
    }
  };

  const handleSave = async () => {
    try {
      setIsSaving(true);
      setSaveStatus('saving');
      setPlannerError(null);
      
      const payload: DailySchedule = {
        id: scheduleId || `schedule-${selectedDate}-${Date.now()}`,
        userId: '', // set by backend
        date: selectedDate,
        workingHours,
        inputs: {
          meetings,
          college,
          study,
          gym,
          freeTime
        },
        timeBlocks,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };

      const response = await fetch(getApiUrl('/api/schedules'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(payload)
      });

      const resJson = await response.json();
      if (resJson.success) {
        setScheduleId(resJson.data.id);
        setSaveStatus('saved');
        setTimeout(() => setSaveStatus('idle'), 3000);
      } else {
        setSaveStatus('error');
      }
    } catch (e) {
      console.error("Failed to save schedule:", e);
      setSaveStatus('error');
    } finally {
      setIsSaving(false);
    }
  };

  // Drag & Drop logic
  const handleDragStart = (e: React.DragEvent, index: number) => {
    setDraggedIndex(index);
    e.dataTransfer.effectAllowed = 'move';
    // set standard transparent image for dragging if desired, or let native handle
  };

  const handleDragOver = (e: React.DragEvent, index: number) => {
    e.preventDefault();
  };

  const handleDrop = (e: React.DragEvent, targetIndex: number) => {
    e.preventDefault();
    if (draggedIndex === null || draggedIndex === targetIndex) return;

    const list = [...timeBlocks];
    const draggedItem = list[draggedIndex];
    list.splice(draggedIndex, 1);
    list.splice(targetIndex, 0, draggedItem);

    // Re-calculate times sequentially based on durations!
    recalculateBlockTimes(list);
    setDraggedIndex(null);
  };

  const recalculateBlockTimes = (blocks: TimeBlock[]) => {
    if (blocks.length === 0) return;

    // Start from the earliest startTime of the original set, or default to working hours start
    let currentStartTime = blocks[0].startTime || workingHours.start || "08:00";

    const updated = blocks.map((block) => {
      const [startH, startM] = currentStartTime.split(':').map(Number);
      const startTotalMinutes = startH * 60 + startM;
      const endTotalMinutes = startTotalMinutes + block.durationMinutes;

      const endH = Math.floor(endTotalMinutes / 60) % 24;
      const endM = endTotalMinutes % 60;

      const formatTimeNum = (num: number) => String(num).padStart(2, '0');
      const nextStartTime = `${formatTimeNum(endH)}:${formatTimeNum(endM)}`;

      const updatedBlock = {
        ...block,
        startTime: currentStartTime,
        endTime: nextStartTime
      };

      currentStartTime = nextStartTime; // step to next block
      return updatedBlock;
    });

    setTimeBlocks(updated);
  };

  const toggleBlockCompleted = (id: string) => {
    setTimeBlocks(prev => prev.map(b => b.id === id ? { ...b, isCompleted: !b.isCompleted } : b));
  };

  const deleteBlock = (id: string) => {
    const nextBlocks = timeBlocks.filter(b => b.id !== id);
    recalculateBlockTimes(nextBlocks);
  };

  const addEmptyBlock = () => {
    const lastBlock = timeBlocks[timeBlocks.length - 1];
    const startTime = lastBlock ? lastBlock.endTime : workingHours.start || '09:00';
    const [h, m] = startTime.split(':').map(Number);
    const endTotal = h * 60 + m + 60;
    const endH = Math.floor(endTotal / 60) % 24;
    const endM = endTotal % 60;
    const formatNum = (n: number) => String(n).padStart(2, '0');
    const endTime = `${formatNum(endH)}:${formatNum(endM)}`;

    const newBlock: TimeBlock = {
      id: `block-manual-${Date.now()}`,
      title: 'New Time Block',
      category: 'other',
      startTime,
      endTime,
      durationMinutes: 60,
      description: 'Custom activity block',
      isCompleted: false
    };

    setTimeBlocks([...timeBlocks, newBlock]);
  };

  const saveEditedBlock = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingBlock) return;

    // Recalculate duration minutes based on custom edited times or vice-versa
    const [startH, startM] = editingBlock.startTime.split(':').map(Number);
    const [endH, endM] = editingBlock.endTime.split(':').map(Number);
    
    let startMinutes = startH * 60 + startM;
    let endMinutes = endH * 60 + endM;
    
    if (endMinutes < startMinutes) {
      endMinutes += 24 * 60; // next day wrap
    }
    
    const durationMinutes = endMinutes - startMinutes;

    const nextBlocks = timeBlocks.map(b => 
      b.id === editingBlock.id 
        ? { ...editingBlock, durationMinutes } 
        : b
    );

    setTimeBlocks(nextBlocks);
    setEditingBlock(null);
  };

  // Helpers to fetch colors/icons based on category
  const getCategoryStyles = (category: string) => {
    switch (category) {
      case 'work':
        return {
          bg: 'bg-stone-50 dark:bg-stone-900/60',
          border: 'border-stone-200 dark:border-stone-800',
          accent: 'border-l-stone-600 dark:border-l-stone-300',
          text: 'text-stone-900 dark:text-stone-100',
          badge: 'bg-stone-100 dark:bg-stone-950 text-stone-600 dark:text-stone-300 border-stone-200 dark:border-stone-800',
          icon: <Briefcase size={14} className="text-stone-500" />
        };
      case 'meeting':
        return {
          bg: 'bg-amber-50/20 dark:bg-amber-950/10',
          border: 'border-amber-200 dark:border-amber-900/40',
          accent: 'border-l-amber-500',
          text: 'text-amber-950 dark:text-amber-200',
          badge: 'bg-amber-50 dark:bg-amber-950/30 text-amber-700 dark:text-amber-400 border-amber-200 dark:border-amber-900/30',
          icon: <Users size={14} className="text-amber-500" />
        };
      case 'college':
        return {
          bg: 'bg-indigo-50/20 dark:bg-indigo-950/10',
          border: 'border-indigo-200 dark:border-indigo-900/40',
          accent: 'border-l-indigo-500',
          text: 'text-indigo-950 dark:text-indigo-200',
          badge: 'bg-indigo-50 dark:bg-indigo-950/30 text-indigo-700 dark:text-indigo-400 border-indigo-200 dark:border-indigo-900/30',
          icon: <GraduationCap size={14} className="text-indigo-500" />
        };
      case 'study':
        return {
          bg: 'bg-violet-50/20 dark:bg-violet-950/10',
          border: 'border-violet-200 dark:border-violet-900/40',
          accent: 'border-l-violet-500',
          text: 'text-violet-950 dark:text-violet-200',
          badge: 'bg-violet-50 dark:bg-violet-950/30 text-violet-700 dark:text-violet-400 border-violet-200 dark:border-violet-900/30',
          icon: <BookOpen size={14} className="text-violet-500" />
        };
      case 'gym':
        return {
          bg: 'bg-emerald-50/10 dark:bg-emerald-950/10',
          border: 'border-emerald-200 dark:border-emerald-900/40',
          accent: 'border-l-emerald-500',
          text: 'text-emerald-950 dark:text-emerald-200',
          badge: 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-900/30',
          icon: <Dribbble size={14} className="text-emerald-500" />
        };
      case 'free':
        return {
          bg: 'bg-sky-50/20 dark:bg-sky-950/10',
          border: 'border-sky-200 dark:border-sky-900/40',
          accent: 'border-l-sky-500',
          text: 'text-sky-950 dark:text-sky-200',
          badge: 'bg-sky-50 dark:bg-sky-950/30 text-sky-700 dark:text-sky-400 border-sky-200 dark:border-sky-900/30',
          icon: <Smile size={14} className="text-sky-500" />
        };
      default:
        return {
          bg: 'bg-stone-50/50 dark:bg-stone-900/30',
          border: 'border-stone-200 dark:border-stone-850',
          accent: 'border-l-stone-400',
          text: 'text-stone-700 dark:text-stone-300',
          badge: 'bg-stone-100 dark:bg-stone-800 text-stone-500 dark:text-stone-400 border-stone-250',
          icon: <Clock size={14} className="text-stone-400" />
        };
    }
  };

  const shiftBlockUp = (index: number) => {
    if (index === 0) return;
    const list = [...timeBlocks];
    const temp = list[index];
    list[index] = list[index - 1];
    list[index - 1] = temp;
    recalculateBlockTimes(list);
  };

  const shiftBlockDown = (index: number) => {
    if (index === timeBlocks.length - 1) return;
    const list = [...timeBlocks];
    const temp = list[index];
    list[index] = list[index + 1];
    list[index + 1] = temp;
    recalculateBlockTimes(list);
  };

  return (
    <div className="space-y-6 animate-fade-in" id="daily-planner-container">
      {plannerError && (
        <div className="p-4 bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-900 text-red-600 dark:text-red-400 text-xs font-mono flex items-center justify-between">
          <span>[PLANNER ERROR]: {plannerError}</span>
          <button onClick={() => setPlannerError(null)} className="text-red-400 hover:text-red-600 font-bold ml-2 cursor-pointer">×</button>
        </div>
      )}
      
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      {/* LEFT COLUMN: Input Configuration */}
      <div className="lg:col-span-5 space-y-6">
        {/* Date Selector Card */}
        <div className="border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-display font-bold text-sm text-stone-900 dark:text-stone-50 uppercase tracking-widest flex items-center gap-2">
              <Calendar size={15} className="text-stone-900 dark:text-white" /> Planning Date
            </h3>
            <span className="font-mono text-[9px] uppercase tracking-wider px-2 py-0.5 border border-stone-200 dark:border-stone-800 text-stone-500">
              NoSQL Doc DB
            </span>
          </div>
          
          <div className="relative">
            <input 
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="w-full font-mono text-sm border border-stone-200 dark:border-stone-800 p-3 bg-stone-50 dark:bg-stone-950 focus:outline-none focus:border-stone-900 dark:focus:border-white transition-colors"
            />
          </div>
        </div>

        {/* Dynamic Inputs Form */}
        <div className="border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-6 shadow-sm space-y-5">
          <div className="flex items-center justify-between pb-3 border-b border-stone-100 dark:border-stone-850">
            <h3 className="font-display font-bold text-sm text-stone-900 dark:text-stone-50 uppercase tracking-widest flex items-center gap-2">
              <Sliders className="text-stone-500" size={15} /> Input Constraints
            </h3>
            <span className="text-[10px] text-stone-400 font-mono">Gemini Context Specs</span>
          </div>

          {/* Working Hours Input */}
          <div className="space-y-2">
            <label className="block font-mono text-[10px] text-stone-500 uppercase tracking-wider font-bold">
              1. Working Hours
            </label>
            <div className="grid grid-cols-2 gap-3">
              <div className="relative flex items-center">
                <span className="absolute left-3 text-[10px] font-mono text-stone-400 uppercase">START</span>
                <input 
                  type="time" 
                  value={workingHours.start}
                  onChange={(e) => setWorkingHours(prev => ({ ...prev, start: e.target.value }))}
                  className="w-full text-right font-mono text-sm border border-stone-200 dark:border-stone-850 p-2.5 pl-14 bg-stone-50/55 dark:bg-stone-950/40 focus:outline-none focus:border-stone-800 dark:focus:border-stone-300"
                />
              </div>
              <div className="relative flex items-center">
                <span className="absolute left-3 text-[10px] font-mono text-stone-400 uppercase">END</span>
                <input 
                  type="time" 
                  value={workingHours.end}
                  onChange={(e) => setWorkingHours(prev => ({ ...prev, end: e.target.value }))}
                  className="w-full text-right font-mono text-sm border border-stone-200 dark:border-stone-850 p-2.5 pl-14 bg-stone-50/55 dark:bg-stone-950/40 focus:outline-none focus:border-stone-800 dark:focus:border-stone-300"
                />
              </div>
            </div>
          </div>

          {/* Meetings */}
          <div className="space-y-1.5">
            <label className="block font-mono text-[10px] text-stone-500 uppercase tracking-wider font-bold flex justify-between">
              <span>2. Meetings</span>
              <span className="text-stone-400 font-normal">Amber Category</span>
            </label>
            <input 
              type="text"
              placeholder="e.g., Weekly Sprint Sync at 11:00 AM (45m)"
              value={meetings}
              onChange={(e) => setMeetings(e.target.value)}
              className="w-full font-sans text-xs border border-stone-200 dark:border-stone-850 p-3 bg-stone-50/55 dark:bg-stone-950/40 focus:outline-none focus:border-stone-800 dark:focus:border-stone-300"
            />
          </div>

          {/* College */}
          <div className="space-y-1.5">
            <label className="block font-mono text-[10px] text-stone-500 uppercase tracking-wider font-bold flex justify-between">
              <span>3. College / Classes</span>
              <span className="text-stone-400 font-normal">Indigo Category</span>
            </label>
            <input 
              type="text"
              placeholder="e.g., AI lecture from 14:00 to 15:30"
              value={college}
              onChange={(e) => setCollege(e.target.value)}
              className="w-full font-sans text-xs border border-stone-200 dark:border-stone-850 p-3 bg-stone-50/55 dark:bg-stone-950/40 focus:outline-none focus:border-stone-800 dark:focus:border-stone-300"
            />
          </div>

          {/* Study */}
          <div className="space-y-1.5">
            <label className="block font-mono text-[10px] text-stone-500 uppercase tracking-wider font-bold flex justify-between">
              <span>4. Study Session</span>
              <span className="text-stone-400 font-normal">Violet Category</span>
            </label>
            <input 
              type="text"
              placeholder="e.g., Prep for Algorithms exam, 2 hours"
              value={study}
              onChange={(e) => setStudy(e.target.value)}
              className="w-full font-sans text-xs border border-stone-200 dark:border-stone-850 p-3 bg-stone-50/55 dark:bg-stone-950/40 focus:outline-none focus:border-stone-800 dark:focus:border-stone-300"
            />
          </div>

          {/* Gym */}
          <div className="space-y-1.5">
            <label className="block font-mono text-[10px] text-stone-500 uppercase tracking-wider font-bold flex justify-between">
              <span>5. Gym / Physical Workout</span>
              <span className="text-stone-400 font-normal">Emerald Category</span>
            </label>
            <input 
              type="text"
              placeholder="e.g., Strength Leg day at 18:00 (1h)"
              value={gym}
              onChange={(e) => setGym(e.target.value)}
              className="w-full font-sans text-xs border border-stone-200 dark:border-stone-850 p-3 bg-stone-50/55 dark:bg-stone-950/40 focus:outline-none focus:border-stone-800 dark:focus:border-stone-300"
            />
          </div>

          {/* Free time */}
          <div className="space-y-1.5">
            <label className="block font-mono text-[10px] text-stone-500 uppercase tracking-wider font-bold flex justify-between">
              <span>6. Free Time / Relaxation</span>
              <span className="text-stone-400 font-normal">Sky Category</span>
            </label>
            <input 
              type="text"
              placeholder="e.g., Read technical articles or watch movie, 1.5h"
              value={freeTime}
              onChange={(e) => setFreeTime(e.target.value)}
              className="w-full font-sans text-xs border border-stone-200 dark:border-stone-850 p-3 bg-stone-50/55 dark:bg-stone-950/40 focus:outline-none focus:border-stone-800 dark:focus:border-stone-300"
            />
          </div>

          {/* Generate Button */}
          <button
            onClick={handleOptimize}
            disabled={isGenerating}
            className="w-full border border-amber-400 dark:border-amber-500 text-stone-950 dark:text-stone-50 bg-amber-400/10 dark:bg-amber-550/10 hover:bg-amber-400 dark:hover:bg-amber-500 hover:text-stone-950 dark:hover:text-stone-950 p-3 flex items-center justify-center gap-2 font-mono text-xs uppercase tracking-widest font-black transition-all cursor-pointer disabled:opacity-50"
          >
            {isGenerating ? (
              <>
                <Loader2 size={14} className="animate-spin text-amber-500" />
                <span>Creating optimized schedule...</span>
              </>
            ) : (
              <>
                <Sparkles size={14} className="text-amber-500" />
                <span>Optimization</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* RIGHT COLUMN: Gorgeous Interactive Timeline */}
      <div className="lg:col-span-7 space-y-5">
        
        {/* Section Header Controls */}
        <div className="flex items-center justify-between flex-wrap gap-4">
          <div>
            <h2 className="font-display font-black text-lg text-stone-900 dark:text-stone-50 uppercase tracking-wider flex items-center gap-2">
              Daily Schedule Timeline
            </h2>
            <p className="text-[11px] font-mono text-stone-400">Drag to reorder blocks • Times automatically cascade sequentially</p>
          </div>

          <div className="flex items-center gap-2.5">
            {timeBlocks.length > 0 && (
              <button
                onClick={addEmptyBlock}
                className="border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 hover:bg-stone-100 dark:hover:bg-stone-850 text-stone-900 dark:text-stone-100 px-3 py-2 text-[10px] font-mono uppercase tracking-wider flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Plus size={12} /> Add Block
              </button>
            )}

            <button
              onClick={handleSave}
              disabled={isSaving || timeBlocks.length === 0}
              className={`px-3 py-2 text-[10px] font-mono uppercase tracking-wider flex items-center gap-1.5 transition-colors cursor-pointer border ${
                saveStatus === 'saved' 
                  ? 'bg-emerald-500 border-emerald-500 text-white' 
                  : saveStatus === 'error'
                  ? 'bg-red-500 border-red-500 text-white'
                  : 'bg-stone-900 dark:bg-white text-white dark:text-stone-950 border-stone-900 dark:border-white hover:opacity-85'
              }`}
            >
              {isSaving ? (
                <>
                  <Loader2 size={12} className="animate-spin" />
                  <span>Saving...</span>
                </>
              ) : saveStatus === 'saved' ? (
                <>
                  <Check size={12} />
                  <span>Saved to NoSQL!</span>
                </>
              ) : (
                <>
                  <Save size={12} />
                  <span>Save Schedule</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Timeline Listing */}
        {isLoading ? (
          <div className="border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-20 flex flex-col items-center justify-center gap-3">
            <Loader2 className="animate-spin text-stone-900 dark:text-white" size={24} />
            <p className="text-xs font-mono text-stone-400 uppercase tracking-widest">Retrieving schedule records...</p>
          </div>
        ) : timeBlocks.length === 0 ? (
          <div className="border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-20 flex flex-col items-center justify-center text-center space-y-4">
            <div className="w-12 h-12 border border-dashed border-stone-300 dark:border-stone-700 flex items-center justify-center text-stone-400">
              <Calendar size={20} />
            </div>
            <div className="max-w-sm space-y-1">
              <h4 className="font-display font-bold text-sm text-stone-900 dark:text-stone-50 uppercase tracking-wider">No Schedule Configured</h4>
              <p className="text-xs text-stone-400">
                Enter your constraint inputs on the left panel and click the Optimization button to map out your day perfectly!
              </p>
            </div>
          </div>
        ) : (
          <div className="relative border-l border-stone-200 dark:border-stone-800 pl-4 md:pl-6 space-y-4 ml-2">
            <AnimatePresence initial={false}>
              {timeBlocks.map((block, idx) => {
                const styles = getCategoryStyles(block.category);
                const isDragging = draggedIndex === idx;

                return (
                  <motion.div
                    key={block.id}
                    layout
                    initial={{ opacity: 0, y: 15 }}
                    animate={{ opacity: isDragging ? 0.4 : 1, y: 0 }}
                    exit={{ opacity: 0, x: -20 }}
                    transition={{ type: "spring", stiffness: 500, damping: 30 }}
                    className={`relative border-l-4 ${styles.accent} border ${styles.border} ${styles.bg} p-4 flex flex-col md:flex-row md:items-center justify-between gap-4 group transition-shadow hover:shadow-sm`}
                    draggable
                    onDragStart={(e) => handleDragStart(e, idx)}
                    onDragOver={(e) => handleDragOver(e, idx)}
                    onDrop={(e) => handleDrop(e, idx)}
                  >
                    {/* Left Connector Dot */}
                    <div className="absolute -left-[23px] md:-left-[31px] top-5 w-3 h-3 bg-stone-100 dark:bg-stone-900 border-2 border-stone-400 dark:border-stone-600 rounded-full group-hover:scale-125 transition-transform" />

                    {/* Left Info Area */}
                    <div className="flex items-start gap-3.5 flex-1">
                      {/* Drag Handles */}
                      <div className="flex flex-col gap-1 text-stone-350 dark:text-stone-600 opacity-60 group-hover:opacity-100 transition-opacity justify-center pt-1.5 cursor-grab">
                        <button 
                          onClick={() => shiftBlockUp(idx)} 
                          disabled={idx === 0}
                          className="hover:text-stone-900 dark:hover:text-stone-300 disabled:opacity-20 cursor-pointer"
                          title="Move Up"
                        >
                          <MoveUp size={11} />
                        </button>
                        <button 
                          onClick={() => shiftBlockDown(idx)} 
                          disabled={idx === timeBlocks.length - 1}
                          className="hover:text-stone-900 dark:hover:text-stone-300 disabled:opacity-20 cursor-pointer"
                          title="Move Down"
                        >
                          <MoveDown size={11} />
                        </button>
                      </div>

                      {/* Time Marker & Status Box */}
                      <div className="space-y-1 shrink-0">
                        <div className="flex items-center gap-1.5 font-mono text-xs font-bold text-stone-900 dark:text-stone-100">
                          <Clock size={12} className="text-stone-400" />
                          <span>{block.startTime}</span>
                          <span className="text-stone-300 dark:text-stone-700 font-normal">•</span>
                          <span>{block.endTime}</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono text-[9px] uppercase font-semibold text-stone-400">
                            {block.durationMinutes} MINS
                          </span>
                          <span className={`font-mono text-[8px] uppercase tracking-wider px-1.5 py-0.5 border border-dashed rounded-none ${styles.badge}`}>
                            {block.category}
                          </span>
                        </div>
                      </div>

                      {/* Description Text */}
                      <div className="space-y-1">
                        <h4 className={`font-display font-bold text-sm tracking-tight leading-tight ${block.isCompleted ? 'line-through text-stone-400 dark:text-stone-500' : styles.text}`}>
                          {block.title}
                        </h4>
                        <p className={`text-[11px] leading-relaxed ${block.isCompleted ? 'text-stone-400 dark:text-stone-500' : 'text-stone-500 dark:text-stone-400'}`}>
                          {block.description}
                        </p>
                      </div>
                    </div>

                    {/* Right Interactive Controls */}
                    <div className="flex items-center gap-2 self-end md:self-auto shrink-0">
                      {/* Check completed */}
                      <button
                        onClick={() => toggleBlockCompleted(block.id)}
                        className={`w-7 h-7 flex items-center justify-center border transition-colors cursor-pointer ${
                          block.isCompleted 
                            ? 'bg-stone-900 border-stone-900 text-white dark:bg-white dark:border-white dark:text-stone-950' 
                            : 'border-stone-200 dark:border-stone-800 hover:bg-stone-100 dark:hover:bg-stone-850 text-stone-400'
                        }`}
                        title={block.isCompleted ? "Mark as Incomplete" : "Mark as Completed"}
                      >
                        <Check size={14} className={block.isCompleted ? "stroke-[3px]" : "opacity-0 group-hover:opacity-40"} />
                      </button>

                      {/* Edit Block */}
                      <button
                        onClick={() => setEditingBlock(block)}
                        className="w-7 h-7 flex items-center justify-center border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 text-stone-500 hover:text-stone-900 dark:hover:text-stone-100 hover:bg-stone-100 dark:hover:bg-stone-850 cursor-pointer transition-colors"
                        title="Edit Details"
                      >
                        <Edit3 size={12} />
                      </button>

                      {/* Delete Block */}
                      <button
                        onClick={() => deleteBlock(block.id)}
                        className="w-7 h-7 flex items-center justify-center border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 text-stone-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/20 cursor-pointer transition-colors"
                        title="Remove Block"
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  </motion.div>
                );
              })}
            </AnimatePresence>
          </div>
        )}
      </div>
    </div>

      {/* EDIT MODAL DIALOG */}
      <AnimatePresence>
        {editingBlock && (
          <div className="fixed inset-0 bg-stone-950/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 p-6 shadow-xl max-w-md w-full relative"
            >
              {/* Close Button */}
              <button 
                onClick={() => setEditingBlock(null)}
                className="absolute top-4 right-4 text-stone-400 hover:text-stone-900 dark:hover:text-stone-100 cursor-pointer"
              >
                <X size={16} />
              </button>

              <h3 className="font-display font-bold text-sm text-stone-900 dark:text-stone-50 uppercase tracking-wider mb-5 flex items-center gap-2">
                <Edit3 size={15} className="text-amber-500" /> Edit Time Block
              </h3>

              <form onSubmit={saveEditedBlock} className="space-y-4">
                {/* Title */}
                <div className="space-y-1.5">
                  <label className="block font-mono text-[10px] text-stone-400 uppercase font-bold">Title</label>
                  <input
                    type="text"
                    required
                    value={editingBlock.title}
                    onChange={(e) => setEditingBlock({ ...editingBlock, title: e.target.value })}
                    className="w-full font-sans text-xs border border-stone-200 dark:border-stone-800 p-2.5 bg-stone-50 dark:bg-stone-950/40 focus:outline-none focus:border-stone-900"
                  />
                </div>

                {/* Description */}
                <div className="space-y-1.5">
                  <label className="block font-mono text-[10px] text-stone-400 uppercase font-bold">Description</label>
                  <textarea
                    rows={2}
                    value={editingBlock.description || ''}
                    onChange={(e) => setEditingBlock({ ...editingBlock, description: e.target.value })}
                    className="w-full font-sans text-xs border border-stone-200 dark:border-stone-800 p-2.5 bg-stone-50 dark:bg-stone-950/40 focus:outline-none focus:border-stone-900"
                  />
                </div>

                {/* Times */}
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label className="block font-mono text-[10px] text-stone-400 uppercase font-bold">Start Time</label>
                    <input
                      type="time"
                      required
                      value={editingBlock.startTime}
                      onChange={(e) => setEditingBlock({ ...editingBlock, startTime: e.target.value })}
                      className="w-full font-mono text-xs border border-stone-200 dark:border-stone-800 p-2.5 bg-stone-50 dark:bg-stone-950/40 focus:outline-none focus:border-stone-900"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="block font-mono text-[10px] text-stone-400 uppercase font-bold">End Time</label>
                    <input
                      type="time"
                      required
                      value={editingBlock.endTime}
                      onChange={(e) => setEditingBlock({ ...editingBlock, endTime: e.target.value })}
                      className="w-full font-mono text-xs border border-stone-200 dark:border-stone-800 p-2.5 bg-stone-50 dark:bg-stone-950/40 focus:outline-none focus:border-stone-900"
                    />
                  </div>
                </div>

                {/* Category */}
                <div className="space-y-1.5">
                  <label className="block font-mono text-[10px] text-stone-400 uppercase font-bold">Category</label>
                  <select
                    value={editingBlock.category}
                    onChange={(e) => setEditingBlock({ ...editingBlock, category: e.target.value as any })}
                    className="w-full font-mono text-xs border border-stone-200 dark:border-stone-800 p-2.5 bg-stone-50 dark:bg-stone-950/40 focus:outline-none focus:border-stone-900"
                  >
                    <option value="work">Work</option>
                    <option value="meeting">Meeting</option>
                    <option value="college">College</option>
                    <option value="study">Study</option>
                    <option value="gym">Gym</option>
                    <option value="free">Free Time</option>
                    <option value="other">Other</option>
                  </select>
                </div>

                {/* Actions */}
                <div className="flex justify-end gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={() => setEditingBlock(null)}
                    className="border border-stone-200 dark:border-stone-800 px-4 py-2 font-mono text-[10px] uppercase tracking-wider hover:bg-stone-50 dark:hover:bg-stone-850 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="bg-stone-900 dark:bg-white text-white dark:text-stone-950 px-4 py-2 font-mono text-[10px] uppercase tracking-wider hover:opacity-85 cursor-pointer"
                  >
                    Apply Changes
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
