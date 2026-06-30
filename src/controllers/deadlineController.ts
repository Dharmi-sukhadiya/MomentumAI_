/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Request, Response } from 'express';
import { dbInstance } from '../db/db';
import { Deadline, TaskStatus, SubTask } from '../types';

export const getDeadlines = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).userId;
    const token = (req as any).userToken;
    if (!userId) {
      res.status(401).json({ success: false, error: 'Unauthorized: User ID not found.' });
      return;
    }
    const deadlines = await dbInstance.getDeadlines(userId, token);
    res.json({ success: true, data: deadlines });
  } catch (error) {
    res.status(500).json({ success: false, error: (error as Error).message });
  }
};

export const getDeadlineById = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const userId = (req as any).userId;
    const token = (req as any).userToken;
    const deadline = await dbInstance.getDeadlineById(id, token);
    
    if (!deadline || deadline.userId !== userId) {
      res.status(404).json({ success: false, error: 'Deadline not found' });
      return;
    }
    res.json({ success: true, data: deadline });
  } catch (error) {
    res.status(500).json({ success: false, error: (error as Error).message });
  }
};

export const createDeadline = async (req: Request, res: Response) => {
  try {
    const { title, description, dueAt, category, urgencyLevel, subTasks, estimatedTimeHours, notes } = req.body;
    const userId = (req as any).userId;
    const token = (req as any).userToken;

    if (!userId) {
      res.status(401).json({ success: false, error: 'Unauthorized: User ID not found.' });
      return;
    }

    if (!title || !dueAt) {
      res.status(400).json({ success: false, error: 'Title and Due Date are required.' });
      return;
    }

    const formattedSubtasks: SubTask[] = (subTasks || []).map((t: any, idx: number) => ({
      id: t.id || `task-${Date.now()}-${idx}`,
      title: t.title,
      durationMinutes: Number(t.durationMinutes) || 30,
      description: t.description || '',
      status: TaskStatus.UPCOMING,
      order: idx + 1,
      aiDeliverableHint: t.aiDeliverableHint || ''
    }));

    const newDeadline: Deadline = {
      id: `deadline-${Date.now()}`,
      userId,
      title,
      description,
      dueAt,
      category: category || 'General',
      urgencyLevel: urgencyLevel || 'medium',
      subTasks: formattedSubtasks,
      currentSubTaskId: formattedSubtasks.length > 0 ? formattedSubtasks[0].id : undefined,
      isCompleted: false,
      panicModeActive: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      isArchived: false,
      estimatedTimeHours: Number(estimatedTimeHours) || 1,
      notes: notes || ""
    };

    const saved = await dbInstance.createDeadline(newDeadline, token);
    res.status(201).json({ success: true, data: saved });
  } catch (error) {
    res.status(500).json({ success: false, error: (error as Error).message });
  }
};

export const updateDeadline = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const userId = (req as any).userId;
    const token = (req as any).userToken;
    const existing = await dbInstance.getDeadlineById(id, token);
    
    if (!existing || existing.userId !== userId) {
      res.status(404).json({ success: false, error: 'Deadline not found' });
      return;
    }

    const updated = await dbInstance.updateDeadline(id, req.body, token);
    res.json({ success: true, data: updated });
  } catch (error) {
    res.status(500).json({ success: false, error: (error as Error).message });
  }
};

export const updateSubTaskStatus = async (req: Request, res: Response) => {
  try {
    const { deadlineId, subTaskId } = req.params;
    const { status } = req.body; // 'upcoming' | 'in_progress' | 'completed'
    const userId = (req as any).userId;
    const token = (req as any).userToken;

    const deadline = await dbInstance.getDeadlineById(deadlineId, token);
    if (!deadline || deadline.userId !== userId) {
      res.status(404).json({ success: false, error: 'Deadline not found' });
      return;
    }

    let isAllDone = true;
    const updatedSubTasks = deadline.subTasks.map((t) => {
      if (t.id === subTaskId) {
        const completedAt = status === TaskStatus.COMPLETED ? new Date().toISOString() : undefined;
        return { ...t, status, completedAt };
      }
      if (t.status !== TaskStatus.COMPLETED) {
        isAllDone = false;
      }
      return t;
    });

    // Recalculate global completion if all tasks are completed
    if (status !== TaskStatus.COMPLETED) {
      isAllDone = false;
    }

    const updates: Partial<Deadline> = {
      subTasks: updatedSubTasks,
      isCompleted: isAllDone,
      completedAt: isAllDone ? new Date().toISOString() : undefined
    };

    // If active subtask is completed, set next one as current
    if (status === TaskStatus.COMPLETED && deadline.currentSubTaskId === subTaskId) {
      const nextTask = updatedSubTasks
        .filter(t => t.status !== TaskStatus.COMPLETED)
        .sort((a, b) => a.order - b.order)[0];
      updates.currentSubTaskId = nextTask ? nextTask.id : undefined;
    }

    const updated = await dbInstance.updateDeadline(deadlineId, updates, token);
    res.json({ success: true, data: updated });
  } catch (error) {
    res.status(500).json({ success: false, error: (error as Error).message });
  }
};

export const updateActiveSubTask = async (req: Request, res: Response) => {
  try {
    const { deadlineId } = req.params;
    const { subTaskId } = req.body;
    const userId = (req as any).userId;
    const token = (req as any).userToken;

    const deadline = await dbInstance.getDeadlineById(deadlineId, token);
    if (!deadline || deadline.userId !== userId) {
      res.status(404).json({ success: false, error: 'Deadline not found' });
      return;
    }

    const updated = await dbInstance.updateDeadline(deadlineId, { currentSubTaskId: subTaskId }, token);
    res.json({ success: true, data: updated });
  } catch (error) {
    res.status(500).json({ success: false, error: (error as Error).message });
  }
};

export const deleteDeadline = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const userId = (req as any).userId;
    const token = (req as any).userToken;
    const existing = await dbInstance.getDeadlineById(id, token);
    
    if (!existing || existing.userId !== userId) {
      res.status(404).json({ success: false, error: 'Deadline not found' });
      return;
    }
    
    const success = await dbInstance.deleteDeadline(id, token);
    if (!success) {
      res.status(404).json({ success: false, error: 'Deadline not found' });
      return;
    }
    res.json({ success: true, message: 'Deadline deleted successfully' });
  } catch (error) {
    res.status(500).json({ success: false, error: (error as Error).message });
  }
};
