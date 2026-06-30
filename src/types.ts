/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface User {
  id: string;
  email: string;
  name: string;
}

export enum TaskStatus {
  UPCOMING = 'upcoming',
  IN_PROGRESS = 'in_progress',
  COMPLETED = 'completed',
}

export interface SubTask {
  id: string;
  title: string;
  durationMinutes: number; // e.g. 15, 20
  description: string;
  status: TaskStatus;
  order: number;
  completedAt?: string;
  aiDeliverableHint?: string; // AI generated specific deliverable hint, e.g. "Write the 3-sentence thesis statement"
}

export interface Deadline {
  id: string;
  userId: string;
  title: string; // e.g. "CS101 Final Essay", "Marketing Pitch Deck"
  description?: string;
  dueAt: string; // ISO timestamp
  category: string; // e.g. "Academics", "Work", "Personal"
  urgencyLevel: 'low' | 'medium' | 'high' | 'panic';
  subTasks: SubTask[];
  currentSubTaskId?: string;
  isCompleted: boolean;
  completedAt?: string;
  createdAt: string;
  updatedAt: string;
  
  // Custom states
  panicModeActive: boolean;
  panicSprintId?: string;

  // New features
  isArchived?: boolean;
  estimatedTimeHours?: number;
  notes?: string;
  priorityAnalysis?: PriorityAnalysis;
}

export interface PriorityAnalysis {
  priorityScore: number; // 1-100
  urgency: 'low' | 'medium' | 'high' | 'critical';
  reasoning: string;
  recommendedAction: string;
  analyzedAt: string;
}

export interface PanicSprint {
  id: string;
  deadlineId: string;
  sprintGoal: string; // e.g. "Assemble a 3-page functional draft"
  originalTimelineMinutes: number;
  remainingMinutes: number;
  strategyName: string; // e.g. "The Skeleton Draft", "The MVP Slide-Deck"
  tacticalDirectives: string[]; // Strict actionable instructions
  activeSubTaskId?: string;
  createdAt: string;
}

export interface CopilotMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  timestamp: string;
  subTaskId?: string;
}

export interface TimeBlock {
  id: string;
  title: string;
  category: 'work' | 'meeting' | 'college' | 'study' | 'gym' | 'free' | 'other';
  startTime: string; // "HH:MM" e.g., "09:00"
  endTime: string;   // "HH:MM" e.g., "10:30"
  durationMinutes: number;
  description?: string;
  isCompleted?: boolean;
}

export interface DailySchedule {
  id: string;
  userId: string;
  date: string; // YYYY-MM-DD
  workingHours: { start: string; end: string };
  inputs: {
    meetings: string;
    college: string;
    study: string;
    gym: string;
    freeTime: string;
  };
  timeBlocks: TimeBlock[];
  createdAt: string;
  updatedAt: string;
}

export interface CoachMissedTask {
  id: string;
  title: string;
  category: string;
  deadlineTitle: string;
  dueAt: string;
}

export interface CoachReplannedTask {
  taskId: string;
  title: string;
  originalDue: string;
  newDue: string;
  reason: string;
}

export interface CoachTimeBlock {
  start: string;
  end: string;
  taskTitle: string;
}

export interface CoachSession {
  id: string;
  userId: string;
  createdAt: string; // ISO String
  dateString: string; // YYYY-MM-DD
  dailyMotivation: string;
  missedTaskAnalysis: {
    missedTasksCount: number;
    tasks: CoachMissedTask[];
    analysisText: string;
  };
  smartSuggestions: string[];
  focusRecommendations: {
    recommendationText: string;
    suggestedFocusHours: number;
    recommendedTimeBlocks: CoachTimeBlock[];
  };
  productivityInsights: {
    insights: string[];
    completionRate: number;
    sprintEngagement: string;
  };
  adaptivePlanning: {
    replannedTasks: CoachReplannedTask[];
    planningAdvice: string;
  };
}


