/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Request, Response } from 'express';
import { GoogleGenAI, Type } from '@google/genai';
import { dbInstance } from '../db/db';
import { DailySchedule, TimeBlock } from '../types';

let aiClient: GoogleGenAI | null = null;

function getGeminiClient(): GoogleGenAI {
  if (!aiClient) {
    const apiKey = process.env.GEMINI_API_KEY;
    aiClient = new GoogleGenAI({
      apiKey: apiKey || 'MOCK_KEY_FOR_DEV_IF_NONE_SPECIFIED',
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return aiClient;
}

// 1. Get all schedules for the authenticated user
export const getSchedules = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).userId;
    const token = (req as any).userToken;
    const schedules = await dbInstance.getSchedules(userId, token);
    res.json({ success: true, data: schedules });
  } catch (error: any) {
    console.error("Get Schedules Error:", error);
    res.status(500).json({ success: false, error: error.message });
  }
};

// 2. Get schedule by date
export const getScheduleByDate = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).userId;
    const token = (req as any).userToken;
    const { date } = req.params; // YYYY-MM-DD
    const schedule = await dbInstance.getScheduleByDate(userId, date, token);
    res.json({ success: true, data: schedule });
  } catch (error: any) {
    console.error("Get Schedule by Date Error:", error);
    res.status(500).json({ success: false, error: error.message });
  }
};

// 3. Save / Update Daily Schedule
export const saveSchedule = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).userId;
    const token = (req as any).userToken;
    const scheduleData: Omit<DailySchedule, 'userId'> = req.body;
    
    const schedule: DailySchedule = {
      ...scheduleData,
      userId,
      updatedAt: new Date().toISOString()
    };

    const saved = await dbInstance.saveSchedule(schedule, token);
    res.json({ success: true, data: saved });
  } catch (error: any) {
    console.error("Save Schedule Error:", error);
    res.status(500).json({ success: false, error: error.message });
  }
};

// 4. Delete Daily Schedule
export const deleteSchedule = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const token = (req as any).userToken;
    await dbInstance.deleteSchedule(id, token);
    res.json({ success: true });
  } catch (error: any) {
    console.error("Delete Schedule Error:", error);
    res.status(500).json({ success: false, error: error.message });
  }
};

// Helper to generate dynamic, sequential non-overlapping simulated schedule based on user inputs
const generateSimulatedSchedule = (
  workingHours: { start: string; end: string },
  meetings: string,
  college: string,
  study: string,
  gym: string,
  freeTime: string
): TimeBlock[] => {
  const blocks: TimeBlock[] = [];
  
  // Parse working hours
  let startHour = 9;
  let startMin = 0;
  if (workingHours?.start) {
    const parts = workingHours.start.split(':');
    if (parts.length === 2) {
      startHour = parseInt(parts[0]) || 9;
      startMin = parseInt(parts[1]) || 0;
    }
  }

  let endHour = 17;
  if (workingHours?.end) {
    const parts = workingHours.end.split(':');
    if (parts.length === 2) {
      endHour = parseInt(parts[0]) || 17;
    }
  }

  const formatTime = (h: number, m: number) => {
    return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}`;
  };

  let curH = startHour;
  let curM = startMin;

  const pushBlock = (title: string, category: "work" | "meeting" | "college" | "study" | "gym" | "free" | "other", durationMinutes: number, description: string) => {
    const startTimeStr = formatTime(curH, curM);
    
    const totalMins = curH * 60 + curM + durationMinutes;
    curH = Math.floor(totalMins / 60) % 24;
    curM = totalMins % 60;
    
    const endTimeStr = formatTime(curH, curM);
    
    blocks.push({
      id: `block-${Date.now()}-${blocks.length}-${Math.random().toString(36).substring(2, 6)}`,
      title,
      category,
      startTime: startTimeStr,
      endTime: endTimeStr,
      durationMinutes,
      description,
      isCompleted: false
    });
  };

  // 1. Morning Deep Focus Block
  pushBlock(
    "Morning Deep Focus Block",
    "work",
    120,
    "High-energy concentration window. Ideal for executing primary sprint objectives, deep technical tasks, and high-velocity writing."
  );

  // 2. Scheduled Meetings or Midday Sync
  if (meetings && meetings.trim() !== "") {
    pushBlock(
      `Synchronized Meeting: ${meetings}`,
      "meeting",
      60,
      `Align on deliverables: ${meetings}. Highlight progress and clear any active development blockers.`
    );
  } else {
    pushBlock(
      "Daily Touchpoint & Dev Sync",
      "meeting",
      45,
      "Quick status review, code check-ins, and coordination with team members or planning board."
    );
  }

  // 3. Lunch & Rest / Cognitive Recovery
  pushBlock(
    "Lunch & Rest (Cognitive Recharge)",
    "free",
    60,
    "Offline rest. Disconnect from screens, step outside, hydrate, and allow neural fatigue to reset before the afternoon block."
  );

  // 4. College Classes or Lectures
  if (college && college.trim() !== "") {
    pushBlock(
      `College Lectures: ${college}`,
      "college",
      90,
      `Dedicated time for: ${college}. Review notes, engage in lectures, and work on coursework assignments.`
    );
  } else {
    pushBlock(
      "Skill Expansion & System Outlining",
      "college",
      60,
      "Learn a new programming pattern, outline software architectures, or complete academic reviews."
    );
  }

  // 5. Afternoon Focus / Core Working Hours wrap-up
  const currentTotalMins = curH * 60 + curM;
  const targetEndMins = endHour * 60;
  let afternoonDuration = 90;
  if (targetEndMins > currentTotalMins) {
    afternoonDuration = targetEndMins - currentTotalMins;
  }
  if (afternoonDuration < 30) afternoonDuration = 90;

  pushBlock(
    "Afternoon Focal Alignment (Work Wrap-Up)",
    "work",
    afternoonDuration,
    "Process emails, handle peer code reviews, document progress, and finalize active sprint changes."
  );

  // 6. Rest before evening
  pushBlock(
    "Cognitive Buffer / Evening Transition",
    "free",
    30,
    "Brief transition break. Clear your desk, stretch, and relax before diving into personal or study goals."
  );

  // 7. Gym & Physical Exercise
  if (gym && gym.trim() !== "") {
    pushBlock(
      `Gym & Workout: ${gym}`,
      "gym",
      75,
      `Physical stress relief session: ${gym}. Boost endorphins, activate blood circulation, and reduce cognitive fatigue.`
    );
  } else {
    pushBlock(
      "Active Recovery / Cardiovascular Routine",
      "gym",
      60,
      "Brisk walking, cardio session, or functional stretching to restore physical energy levels."
    );
  }

  // 8. Dedicated Study Block
  if (study && study.trim() !== "") {
    pushBlock(
      `Focal Study Session: ${study}`,
      "study",
      90,
      `Deep concentration block targeting: ${study}. Solve problems, write research articles, and digest technical books.`
    );
  } else {
    pushBlock(
      "Algorithms Practice / Research Review",
      "study",
      90,
      "Dedicated focus session for competitive coding, solving puzzle backlogs, or revising technical principles."
    );
  }

  // 9. Free time / Leisure
  if (freeTime && freeTime.trim() !== "") {
    pushBlock(
      `Leisure Block: ${freeTime}`,
      "free",
      90,
      `Relaxation activities: ${freeTime}. Unwind, clear your mind, and prepare for high-quality sleep.`
    );
  } else {
    pushBlock(
      "Evening Wind-down & Mindful Relaxation",
      "free",
      90,
      "Read fiction, listen to ambient audio loops, talk to friends, and disconnect from all production devices."
    );
  }

  return blocks;
};

// 5. Optimize Daily Schedule using Gemini
export const optimizeSchedule = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).userId;
    const { workingHours, meetings, college, study, gym, freeTime, date } = req.body;

    const apiKey = process.env.GEMINI_API_KEY;
    const isMock = !apiKey || 
                   apiKey === 'undefined' || 
                   apiKey === 'null' || 
                   apiKey.trim() === '' ||
                   apiKey.startsWith('YOUR_') ||
                   apiKey.startsWith('MOCK_');

    let timeBlocks: TimeBlock[] = [];

    if (isMock) {
      console.log("Using dynamic simulated schedule optimization (API Key not defined or placeholder).");
      timeBlocks = generateSimulatedSchedule(workingHours, meetings, college, study, gym, freeTime);
      res.json({ success: true, data: timeBlocks });
      return;
    }

    try {
      const ai = getGeminiClient();
      const prompt = `
        You are a premier cognitive personal organizer and productivity scheduling system.
        The user wants to generate a highly optimized daily schedule for the date ${date}.
        
        The user has provided the following constraints/inputs:
        - Core Working Hours: ${workingHours?.start || "09:00"} to ${workingHours?.end || "17:00"}
        - Scheduled Meetings: ${meetings || 'None specified'}
        - College/Classes: ${college || 'None specified'}
        - Dedicated Study tasks: ${study || 'None specified'}
        - Gym/Workout details: ${gym || 'None specified'}
        - Free time / leisure: ${freeTime || 'None specified'}
        
        Generate a chronological list of scheduled time blocks for the day. Make sure:
        1. There are absolutely NO overlapping time blocks.
        2. Any listed meetings and college classes with explicit times are prioritized at those exact times.
        3. Work, study, and gym blocks are partitioned elegantly to avoid mental fatigue.
        4. Add helpful but short titles and high-value, crisp focus descriptions to each block.
        5. The categories MUST be exactly one of: 'work', 'meeting', 'college', 'study', 'gym', 'free', 'other'.
        
        Generate and return a structured JSON list matching this schema:
        [
          {
            "title": "String",
            "category": "work" | "meeting" | "college" | "study" | "gym" | "free" | "other",
            "startTime": "HH:MM",
            "endTime": "HH:MM",
            "durationMinutes": Number,
            "description": "String"
          }
        ]
      `;

      const response = await ai.models.generateContent({
        model: 'gemini-3.5-flash',
        contents: prompt,
        config: {
          systemInstruction: 'You are an advanced time-management and behavioral scheduling coach. Your schedules are highly actionable, perfectly aligned with the user inputs, and structured strictly in JSON.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                category: {
                  type: Type.STRING,
                  enum: ['work', 'meeting', 'college', 'study', 'gym', 'free', 'other']
                },
                startTime: { type: Type.STRING },
                endTime: { type: Type.STRING },
                durationMinutes: { type: Type.INTEGER },
                description: { type: Type.STRING }
              },
              required: ['title', 'category', 'startTime', 'endTime', 'durationMinutes', 'description']
            }
          }
        }
      });

      const text = response.text;
      if (text) {
        const parsed = JSON.parse(text);
        timeBlocks = parsed.map((block: any, index: number) => ({
          ...block,
          id: `block-${Date.now()}-${index}`,
          isCompleted: false
        }));
      } else {
        throw new Error("No response from Gemini API");
      }
    } catch (apiError: any) {
      console.warn("Real Gemini schedule optimizer call failed. Falling back to dynamic simulated schedule.", apiError);
      timeBlocks = generateSimulatedSchedule(workingHours, meetings, college, study, gym, freeTime);
    }

    res.json({ success: true, data: timeBlocks });
  } catch (error: any) {
    console.error("Optimize Daily Schedule Error:", error);
    res.status(500).json({ success: false, error: error.message });
  }
};
