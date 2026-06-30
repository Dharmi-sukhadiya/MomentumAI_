/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import fs from 'fs';
import path from 'path';
import { initializeApp, getApps, getApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import { Deadline, PanicSprint, User, DailySchedule, CoachSession } from '../types';

// Safely initialize firebase-admin
let adminApp;
try {
  if (getApps().length === 0) {
    adminApp = initializeApp({
      projectId: firebaseConfig.projectId,
    });
  } else {
    adminApp = getApp();
  }
} catch (e) {
  console.error("Firebase admin init failed:", e);
}

// Get Firestore reference
let firestoreDb: any = null;
try {
  if (adminApp) {
    firestoreDb = firebaseConfig.firestoreDatabaseId
      ? getFirestore(adminApp, firebaseConfig.firestoreDatabaseId)
      : getFirestore(adminApp);
  }
} catch (e) {
  console.error("Firestore init failed, falling back to local storage:", e);
}

// --- FIRESTORE REST API HELPERS AND CONVERTERS ---
function toFirestoreValue(val: any): any {
  if (val === null || val === undefined) {
    return { nullValue: null };
  }
  if (typeof val === 'boolean') {
    return { booleanValue: val };
  }
  if (typeof val === 'number') {
    return { doubleValue: val };
  }
  if (typeof val === 'string') {
    return { stringValue: val };
  }
  if (Array.isArray(val)) {
    return {
      arrayValue: {
        values: val.map(toFirestoreValue)
      }
    };
  }
  if (typeof val === 'object') {
    const fields: any = {};
    for (const [k, v] of Object.entries(val)) {
      if (v !== undefined) {
        fields[k] = toFirestoreValue(v);
      }
    }
    return {
      mapValue: {
        fields
      }
    };
  }
  return { stringValue: String(val) };
}

function fromFirestoreValue(val: any): any {
  if (!val) return null;
  if ('nullValue' in val) return null;
  if ('booleanValue' in val) return val.booleanValue;
  if ('integerValue' in val) return parseInt(val.integerValue, 10);
  if ('doubleValue' in val) return parseFloat(val.doubleValue);
  if ('stringValue' in val) return val.stringValue;
  if ('arrayValue' in val) {
    const values = val.arrayValue.values || [];
    return values.map(fromFirestoreValue);
  }
  if ('mapValue' in val) {
    const fields = val.mapValue.fields || {};
    const obj: any = {};
    for (const [k, v] of Object.entries(fields)) {
      obj[k] = fromFirestoreValue(v);
    }
    return obj;
  }
  return null;
}

function toFirestoreFields(obj: any): any {
  const fields: any = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) {
      fields[k] = toFirestoreValue(v);
    }
  }
  return { fields };
}

function fromFirestoreFields(doc: any): any {
  if (!doc || !doc.fields) return null;
  const obj: any = {};
  for (const [k, v] of Object.entries(doc.fields)) {
    obj[k] = fromFirestoreValue(v);
  }
  return obj;
}

async function callFirestoreREST(
  method: string,
  path: string,
  body: any = null,
  token: string | null = null
): Promise<any> {
  if (!token) {
    throw new Error("No authorization token supplied for Firestore REST call");
  }

  const projectId = firebaseConfig.projectId;
  const databaseId = firebaseConfig.firestoreDatabaseId;
  const baseUrl = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/${databaseId}/documents`;
  const url = path.startsWith(':') ? `${baseUrl}${path}` : `${baseUrl}/${path}`;

  const headers: Record<string, string> = {
    'Authorization': `Bearer ${token}`,
    'Content-Type': 'application/json',
  };

  const options: any = {
    method,
    headers,
  };

  if (body) {
    options.body = JSON.stringify(body);
  }

  const response = await fetch(url, options);
  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Firestore REST error: ${response.status} ${response.statusText} - ${errText}`);
  }

  return response.json();
}
// --- END FIRESTORE REST API HELPERS ---

const DATA_DIR = path.join(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'db.json');

interface LocalDatabase {
  users: Record<string, User>;
  deadlines: Record<string, Deadline>;
  panicSprints: Record<string, PanicSprint>;
  schedules: Record<string, DailySchedule>;
  coachingSessions?: Record<string, CoachSession>;
}

const DEFAULT_DB: LocalDatabase = {
  users: {
    'demo-user': {
      id: 'demo-user',
      email: 'dharmisukhadiya@gmail.com',
      name: 'Dharmi Sukhadiya',
    }
  },
  deadlines: {
    'demo-deadline-1': {
      id: 'demo-deadline-1',
      userId: 'demo-user',
      title: 'CS310 Research Proposal Essay',
      description: 'Draft an architectural proposal detailing custom scheduling routines for clustered containers.',
      dueAt: new Date(Date.now() + 4 * 60 * 60 * 1000).toISOString(),
      category: 'Academics',
      urgencyLevel: 'high',
      isCompleted: false,
      panicModeActive: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      isArchived: false,
      estimatedTimeHours: 3,
      notes: "Remember to focus on the container daemon scheduling overhead.",
      subTasks: [
        {
          id: 'sub-1',
          title: 'Define Thesis & Container Constraints',
          durationMinutes: 30,
          description: 'Outline the resource caps (CPU/Memory limits) and custom orchestrator latency overheads.',
          status: 'upcoming' as any,
          order: 1,
          aiDeliverableHint: 'Draft 3 bulleted arguments demonstrating orchestrator delay factors.'
        },
        {
          id: 'sub-2',
          title: 'Structure System Architecture Design',
          durationMinutes: 45,
          description: 'Create a text-based block diagram mapping the container daemon, agent, and scheduler state loops.',
          status: 'upcoming' as any,
          order: 2,
          aiDeliverableHint: 'Write down the clear input/output flow for the controller routine.'
        },
        {
          id: 'sub-3',
          title: 'Draft Introduction & Background',
          durationMinutes: 60,
          description: 'Introduce the core problem: why Kubernetes default scheduler fails in ultra-low latency scenarios.',
          status: 'upcoming' as any,
          order: 3,
          aiDeliverableHint: 'Write a strong 150-word opening paragraph and key references.'
        }
      ]
    },
    'demo-deadline-2': {
      id: 'demo-deadline-2',
      userId: 'demo-user',
      title: 'Q2 Product Launch Slide-Deck',
      description: 'Prepare final deliverables detailing milestones, user acquisition channels, and burn-rates for Q3.',
      dueAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
      category: 'Work',
      urgencyLevel: 'medium',
      isCompleted: false,
      panicModeActive: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      isArchived: false,
      estimatedTimeHours: 5,
      notes: "Need final review from marketing lead.",
      subTasks: [
        {
          id: 'sub-4',
          title: 'Outline Q3 Acquisition Channels',
          durationMinutes: 20,
          description: 'Identify 3 paid and organic marketing engines with projected CAC estimates.',
          status: 'completed' as any,
          order: 1,
          completedAt: new Date().toISOString(),
          aiDeliverableHint: 'List Search Ads, Content Marketing, and Direct Sales targets.'
        },
        {
          id: 'sub-5',
          title: 'Draft Financial Projections Slide',
          durationMinutes: 40,
          description: 'Estimate Q2 actual burn-rate and specify required Q3 funding targets.',
          status: 'in_progress' as any,
          order: 2,
          aiDeliverableHint: 'State total Q2 burn rate ($45k/mo) and proposed Q3 safety buffer.'
        }
      ]
    }
  },
  panicSprints: {},
  schedules: {},
  coachingSessions: {}
};

class LocalNoSQLDatabase {
  private memoryCache: LocalDatabase | null = null;

  constructor() {
    this.ensureInitialized();
  }

  private ensureInitialized() {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (!fs.existsSync(DB_FILE)) {
      fs.writeFileSync(DB_FILE, JSON.stringify(DEFAULT_DB, null, 2), 'utf-8');
    }
  }

  private read(): LocalDatabase {
    if (this.memoryCache) return this.memoryCache;
    this.ensureInitialized();
    try {
      const content = fs.readFileSync(DB_FILE, 'utf-8');
      this.memoryCache = JSON.parse(content);
      return this.memoryCache!;
    } catch (e) {
      console.error("Failed to read database file, resetting to default", e);
      this.memoryCache = JSON.parse(JSON.stringify(DEFAULT_DB));
      return this.memoryCache!;
    }
  }

  private write(data: LocalDatabase) {
    this.memoryCache = data;
    this.ensureInitialized();
    fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2), 'utf-8');
  }

  // User Actions
  async getUsers(token?: string) {
    if (token) {
      try {
        const result = await callFirestoreREST('GET', 'users', null, token);
        const users: User[] = [];
        if (result && result.documents) {
          result.documents.forEach((doc: any) => {
            const data = fromFirestoreFields(doc);
            if (data) users.push(data as User);
          });
        }
        return users;
      } catch (e: any) {
        console.warn("REST getUsers failed, falling back:", e.message || e);
      }
    }
    if (firestoreDb) {
      try {
        const snapshot = await firestoreDb.collection('users').get();
        const users: User[] = [];
        snapshot.forEach((doc: any) => {
          users.push(doc.data() as User);
        });
        return users;
      } catch (e: any) {
        console.warn("Firestore getUsers failed, falling back to local file:", e.message || e);
      }
    }
    return Object.values(this.read().users);
  }
  
  async getUserById(id: string, token?: string) {
    if (token) {
      try {
        const result = await callFirestoreREST('GET', `users/${id}`, null, token);
        const data = fromFirestoreFields(result);
        if (data) return data as User;
      } catch (e: any) {
        console.warn("REST getUserById failed, falling back:", e.message || e);
      }
    } else if (firestoreDb) {
      try {
        const doc = await firestoreDb.collection('users').doc(id).get();
        if (doc.exists) {
          return doc.data() as User;
        }
      } catch (e: any) {
        console.warn("Firestore getUserById failed, falling back to local file:", e.message || e);
      }
    }
    return this.read().users[id] || null;
  }

  // Deadline Actions
  async getDeadlines(userId: string, token?: string) {
    if (token) {
      try {
        const query = {
          structuredQuery: {
            from: [{ collectionId: 'deadlines' }],
            where: {
              fieldFilter: {
                field: { fieldPath: 'userId' },
                op: 'EQUAL',
                value: { stringValue: userId }
              }
            }
          }
        };
        const results = await callFirestoreREST('POST', ':runQuery', query, token);
        const deadlines: Deadline[] = [];
        if (Array.isArray(results)) {
          for (const item of results) {
            if (item.document) {
              const data = fromFirestoreFields(item.document);
              if (data) deadlines.push(data as Deadline);
            }
          }
        }
        
        // If empty Firestore, seed with default demo tasks
        if (deadlines.length === 0 && userId === 'demo-user') {
          const defaults = Object.values(DEFAULT_DB.deadlines);
          for (const d of defaults) {
            await this.createDeadline(d, token);
          }
          return defaults;
        }
        
        return deadlines;
      } catch (e: any) {
        console.warn("REST getDeadlines failed, falling back:", e.message || e);
      }
    }
    if (firestoreDb) {
      try {
        const snapshot = await firestoreDb.collection('deadlines').where('userId', '==', userId).get();
        const deadlines: Deadline[] = [];
        snapshot.forEach((doc: any) => {
          deadlines.push(doc.data() as Deadline);
        });
        
        // If empty Firestore, seed with default demo tasks
        if (deadlines.length === 0 && userId === 'demo-user') {
          const defaults = Object.values(DEFAULT_DB.deadlines);
          for (const d of defaults) {
            await this.createDeadline(d);
          }
          return defaults;
        }
        
        return deadlines;
      } catch (e: any) {
        console.warn("Firestore getDeadlines failed, falling back to local file:", e.message || e);
      }
    }
    return Object.values(this.read().deadlines).filter(d => d.userId === userId);
  }

  async getDeadlineById(id: string, token?: string) {
    if (token) {
      try {
        const result = await callFirestoreREST('GET', `deadlines/${id}`, null, token);
        const data = fromFirestoreFields(result);
        if (data) return data as Deadline;
      } catch (e: any) {
        console.warn("REST getDeadlineById failed, falling back:", e.message || e);
      }
    } else if (firestoreDb) {
      try {
        const doc = await firestoreDb.collection('deadlines').doc(id).get();
        if (doc.exists) {
          return doc.data() as Deadline;
        }
      } catch (e: any) {
        console.warn("Firestore getDeadlineById failed, falling back to local file:", e.message || e);
      }
    }
    return this.read().deadlines[id] || null;
  }

  async createDeadline(deadline: Deadline, token?: string) {
    // Standardize optional fields
    const task: Deadline = {
      ...deadline,
      isArchived: deadline.isArchived ?? false,
      estimatedTimeHours: deadline.estimatedTimeHours ?? 1,
      notes: deadline.notes ?? ""
    };

    if (token) {
      try {
        const body = toFirestoreFields(task);
        await callFirestoreREST('PATCH', `deadlines/${task.id}`, body, token);
      } catch (e: any) {
        console.warn("REST createDeadline failed, falling back:", e.message || e);
      }
    } else if (firestoreDb) {
      try {
        await firestoreDb.collection('deadlines').doc(task.id).set(task);
      } catch (e: any) {
        console.warn("Firestore createDeadline failed, falling back to local file:", e.message || e);
      }
    }

    const db = this.read();
    db.deadlines[task.id] = task;
    this.write(db);
    return task;
  }

  async updateDeadline(id: string, updates: Partial<Deadline>, token?: string) {
    const db = this.read();
    const existing = db.deadlines[id];
    
    let baseTask = existing;
    if (token) {
      try {
        const result = await callFirestoreREST('GET', `deadlines/${id}`, null, token);
        const data = fromFirestoreFields(result);
        if (data) baseTask = data as Deadline;
      } catch (e: any) {
        console.warn("REST fetch for update failed, falling back:", e.message || e);
      }
    } else if (firestoreDb) {
      try {
        const doc = await firestoreDb.collection('deadlines').doc(id).get();
        if (doc.exists) {
          baseTask = doc.data() as Deadline;
        }
      } catch (e: any) {
        console.warn("Firestore fetch for update failed:", e.message || e);
      }
    }

    if (!baseTask) return null;
    
    const updated = {
      ...baseTask,
      ...updates,
      updatedAt: new Date().toISOString()
    };

    if (token) {
      try {
        const body = toFirestoreFields(updated);
        await callFirestoreREST('PATCH', `deadlines/${id}`, body, token);
      } catch (e: any) {
        console.warn("REST updateDeadline failed, falling back:", e.message || e);
      }
    } else if (firestoreDb) {
      try {
        await firestoreDb.collection('deadlines').doc(id).set(updated, { merge: true });
      } catch (e: any) {
        console.warn("Firestore updateDeadline failed:", e.message || e);
      }
    }

    db.deadlines[id] = updated;
    this.write(db);
    return updated;
  }

  async deleteDeadline(id: string, token?: string) {
    let success = false;
    if (token) {
      try {
        await callFirestoreREST('DELETE', `deadlines/${id}`, null, token);
        success = true;
      } catch (e: any) {
        console.warn("REST deleteDeadline failed, falling back:", e.message || e);
      }
    } else if (firestoreDb) {
      try {
        await firestoreDb.collection('deadlines').doc(id).delete();
        success = true;
      } catch (e: any) {
        console.warn("Firestore deleteDeadline failed:", e.message || e);
      }
    }

    const db = this.read();
    if (db.deadlines[id]) {
      delete db.deadlines[id];
      this.write(db);
      success = true;
    }
    return success;
  }

  // Panic Sprint Actions
  async getPanicSprint(deadlineId: string, token?: string) {
    if (token) {
      try {
        const query = {
          structuredQuery: {
            from: [{ collectionId: 'panicSprints' }],
            where: {
              fieldFilter: {
                field: { fieldPath: 'deadlineId' },
                op: 'EQUAL',
                value: { stringValue: deadlineId }
              }
            }
          }
        };
        const results = await callFirestoreREST('POST', ':runQuery', query, token);
        if (Array.isArray(results)) {
          for (const item of results) {
            if (item.document) {
              const data = fromFirestoreFields(item.document);
              if (data) return data as PanicSprint;
            }
          }
        }
        return null;
      } catch (e: any) {
        console.warn("REST getPanicSprint failed, falling back to local storage:", e.message || e);
        const data = this.read();
        return Object.values(data.panicSprints || {}).find(ps => ps.deadlineId === deadlineId) || null;
      }
    }
    if (firestoreDb) {
      try {
        const snapshot = await firestoreDb.collection('panicSprints').where('deadlineId', '==', deadlineId).get();
        if (!snapshot.empty) {
          return snapshot.docs[0].data() as PanicSprint;
        }
      } catch (e: any) {
        console.warn("Firestore getPanicSprint failed:", e.message || e);
      }
    }
    return Object.values(this.read().panicSprints).find(p => p.deadlineId === deadlineId) || null;
  }

  async createPanicSprint(sprint: PanicSprint, token?: string) {
    if (token) {
      try {
        const body = toFirestoreFields(sprint);
        await callFirestoreREST('PATCH', `panicSprints/${sprint.id}`, body, token);
      } catch (e: any) {
        console.warn("REST createPanicSprint failed, falling back:", e.message || e);
      }
    } else if (firestoreDb) {
      try {
        await firestoreDb.collection('panicSprints').doc(sprint.id).set(sprint);
      } catch (e: any) {
        console.warn("Firestore createPanicSprint failed:", e.message || e);
      }
    }
    const db = this.read();
    db.panicSprints[sprint.id] = sprint;
    this.write(db);
    return sprint;
  }

  async updatePanicSprint(id: string, updates: Partial<PanicSprint>, token?: string) {
    const db = this.read();
    const existing = db.panicSprints[id];
    
    let baseSprint = existing;
    if (token) {
      try {
        const result = await callFirestoreREST('GET', `panicSprints/${id}`, null, token);
        const data = fromFirestoreFields(result);
        if (data) baseSprint = data as PanicSprint;
      } catch (e: any) {
        console.warn("REST fetch panicSprint failed, falling back:", e.message || e);
      }
    } else if (firestoreDb) {
      try {
        const doc = await firestoreDb.collection('panicSprints').doc(id).get();
        if (doc.exists) {
          baseSprint = doc.data() as PanicSprint;
        }
      } catch (e: any) {
        console.warn("Firestore fetch panicSprint failed:", e.message || e);
      }
    }

    if (!baseSprint) return null;

    const updated = {
      ...baseSprint,
      ...updates
    };

    if (token) {
      try {
        const body = toFirestoreFields(updated);
        await callFirestoreREST('PATCH', `panicSprints/${id}`, body, token);
      } catch (e: any) {
        console.warn("REST updatePanicSprint failed, falling back:", e.message || e);
      }
    } else if (firestoreDb) {
      try {
        await firestoreDb.collection('panicSprints').doc(id).set(updated, { merge: true });
      } catch (e: any) {
        console.warn("Firestore updatePanicSprint failed:", e.message || e);
      }
    }

    db.panicSprints[id] = updated;
    this.write(db);
    return updated;
  }

  // Daily Schedule Actions
  async getSchedules(userId: string, token?: string): Promise<DailySchedule[]> {
    if (token) {
      try {
        const query = {
          structuredQuery: {
            from: [{ collectionId: 'schedules' }],
            where: {
              fieldFilter: {
                field: { fieldPath: 'userId' },
                op: 'EQUAL',
                value: { stringValue: userId }
              }
            }
          }
        };
        const results = await callFirestoreREST('POST', ':runQuery', query, token);
        const schedules: DailySchedule[] = [];
        if (Array.isArray(results)) {
          for (const item of results) {
            if (item.document) {
              const data = fromFirestoreFields(item.document);
              if (data) schedules.push(data as DailySchedule);
            }
          }
        }
        return schedules;
      } catch (e: any) {
        console.warn("REST getSchedules failed, falling back:", e.message || e);
      }
    }
    if (firestoreDb) {
      try {
        const snapshot = await firestoreDb.collection('schedules').where('userId', '==', userId).get();
        const schedules: DailySchedule[] = [];
        snapshot.forEach((doc: any) => {
          schedules.push(doc.data() as DailySchedule);
        });
        return schedules;
      } catch (e: any) {
        console.warn("Firestore getSchedules failed, falling back to local file:", e.message || e);
      }
    }
    const data = this.read();
    return Object.values(data.schedules || {}).filter(s => s.userId === userId);
  }

  async getScheduleByDate(userId: string, date: string, token?: string): Promise<DailySchedule | null> {
    if (token) {
      try {
        const query = {
          structuredQuery: {
            from: [{ collectionId: 'schedules' }],
            where: {
              compositeFilter: {
                op: 'AND',
                filters: [
                  {
                    fieldFilter: {
                      field: { fieldPath: 'userId' },
                      op: 'EQUAL',
                      value: { stringValue: userId }
                    }
                  },
                  {
                    fieldFilter: {
                      field: { fieldPath: 'date' },
                      op: 'EQUAL',
                      value: { stringValue: date }
                    }
                  }
                ]
              }
            }
          }
        };
        const results = await callFirestoreREST('POST', ':runQuery', query, token);
        if (Array.isArray(results)) {
          for (const item of results) {
            if (item.document) {
              const data = fromFirestoreFields(item.document);
              if (data) return data as DailySchedule;
            }
          }
        }
        return null;
      } catch (e: any) {
        console.warn("REST getScheduleByDate failed, falling back to local storage:", e.message || e);
        const data = this.read();
        return Object.values(data.schedules || {}).find(s => s.userId === userId && s.date === date) || null;
      }
    }
    if (firestoreDb) {
      try {
        const snapshot = await firestoreDb.collection('schedules')
          .where('userId', '==', userId)
          .where('date', '==', date)
          .get();
        if (!snapshot.empty) {
          return snapshot.docs[0].data() as DailySchedule;
        }
      } catch (e: any) {
        console.warn("Firestore getScheduleByDate failed, falling back to local file:", e.message || e);
      }
    }
    const data = this.read();
    return Object.values(data.schedules || {}).find(s => s.userId === userId && s.date === date) || null;
  }

  async saveSchedule(schedule: DailySchedule, token?: string): Promise<DailySchedule> {
    if (token) {
      try {
        const body = toFirestoreFields(schedule);
        await callFirestoreREST('PATCH', `schedules/${schedule.id}`, body, token);
      } catch (e: any) {
        console.warn("REST saveSchedule failed, falling back:", e.message || e);
      }
    } else if (firestoreDb) {
      try {
        await firestoreDb.collection('schedules').doc(schedule.id).set(schedule);
      } catch (e: any) {
        console.warn("Firestore saveSchedule failed, falling back to local file:", e.message || e);
      }
    }

    const db = this.read();
    if (!db.schedules) db.schedules = {};
    db.schedules[schedule.id] = schedule;
    this.write(db);
    return schedule;
  }

  async deleteSchedule(id: string, token?: string): Promise<boolean> {
    let success = false;
    if (token) {
      try {
        await callFirestoreREST('DELETE', `schedules/${id}`, null, token);
        success = true;
      } catch (e: any) {
        console.warn("REST deleteSchedule failed, falling back:", e.message || e);
      }
    } else if (firestoreDb) {
      try {
        await firestoreDb.collection('schedules').doc(id).delete();
        success = true;
      } catch (e: any) {
        console.warn("Firestore deleteSchedule failed:", e.message || e);
      }
    }

    const db = this.read();
    if (db.schedules && db.schedules[id]) {
      delete db.schedules[id];
      this.write(db);
      success = true;
    }
    return success;
  }

  // --- Coach Session Actions ---
  async getCoachSessions(userId: string, token?: string): Promise<CoachSession[]> {
    if (token) {
      try {
        const query = {
          structuredQuery: {
            from: [{ collectionId: 'coachingSessions' }],
            where: {
              fieldFilter: {
                field: { fieldPath: 'userId' },
                op: 'EQUAL',
                value: { stringValue: userId }
              }
            }
          }
        };
        const results = await callFirestoreREST('POST', ':runQuery', query, token);
        const sessions: CoachSession[] = [];
        if (Array.isArray(results)) {
          for (const item of results) {
            if (item.document) {
              const data = fromFirestoreFields(item.document);
              if (data) sessions.push(data as CoachSession);
            }
          }
        }
        return sessions;
      } catch (e: any) {
        console.warn("REST getCoachSessions failed, falling back:", e.message || e);
      }
    }
    if (firestoreDb) {
      try {
        const snapshot = await firestoreDb.collection('coachingSessions').where('userId', '==', userId).get();
        const sessions: CoachSession[] = [];
        snapshot.forEach((doc: any) => {
          sessions.push(doc.data() as CoachSession);
        });
        return sessions;
      } catch (e: any) {
        console.warn("Firestore getCoachSessions failed, falling back to local file:", e.message || e);
      }
    }
    const data = this.read();
    return Object.values(data.coachingSessions || {}).filter(s => s.userId === userId);
  }

  async saveCoachSession(session: CoachSession, token?: string): Promise<CoachSession> {
    if (token) {
      try {
        const body = toFirestoreFields(session);
        await callFirestoreREST('PATCH', `coachingSessions/${session.id}`, body, token);
      } catch (e: any) {
        console.warn("REST saveCoachSession failed, falling back:", e.message || e);
      }
    } else if (firestoreDb) {
      try {
        await firestoreDb.collection('coachingSessions').doc(session.id).set(session);
      } catch (e: any) {
        console.warn("Firestore saveCoachSession failed, falling back to local file:", e.message || e);
      }
    }

    const db = this.read();
    if (!db.coachingSessions) db.coachingSessions = {};
    db.coachingSessions[session.id] = session;
    this.write(db);
    return session;
  }

  async deleteCoachSession(id: string, token?: string): Promise<boolean> {
    let success = false;
    if (token) {
      try {
        await callFirestoreREST('DELETE', `coachingSessions/${id}`, null, token);
        success = true;
      } catch (e: any) {
        console.warn("REST deleteCoachSession failed, falling back:", e.message || e);
      }
    } else if (firestoreDb) {
      try {
        await firestoreDb.collection('coachingSessions').doc(id).delete();
        success = true;
      } catch (e: any) {
        console.warn("Firestore deleteCoachSession failed:", e.message || e);
      }
    }

    const db = this.read();
    if (db.coachingSessions && db.coachingSessions[id]) {
      delete db.coachingSessions[id];
      this.write(db);
      success = true;
    }
    return success;
  }
}

export const dbInstance = new LocalNoSQLDatabase();
