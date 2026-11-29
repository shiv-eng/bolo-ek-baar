// Dialogue state and types (PRD section 7).
import type { Beneficiary, DangerSign, Visit } from '../data/schema';
import type { Doubt } from '../nlp/extract';

export type AnswerField = 'name' | 'measurement' | 'bp' | 'bp_second' | 'weight' | 'pregnancy_month' | 'next_due_date';
export type ValueField = 'bp' | 'weight' | 'pregnancy_month';

export type Expectation =
  | { kind: 'report' }
  | { kind: 'answer'; field: AnswerField }
  | { kind: 'confirm' }
  | { kind: 'choice' }
  | { kind: 'confirm_value'; field: ValueField }
  | { kind: 'confirm_delete' };

export type ControlCommand = 'stop' | 'repeat' | 'cancel' | 'delete_last';

export type EngineInput =
  | { type: 'start' }
  | { type: 'transcript'; text: string; confidence: number | null }
  | { type: 'silence' }
  | { type: 'error'; code: 'not-allowed' | 'audio-capture' | 'network' | 'unsupported' | 'other' }
  | { type: 'command'; command: ControlCommand }
  | { type: 'resume'; draft: Visit }
  | { type: 'page_hidden' };

export type Action =
  | { type: 'say'; text: string; /** English caption for the screen; never spoken. */ en?: string }
  | { type: 'listen'; expect: Expectation }
  | { type: 'banner'; level: 'danger' | 'info'; text: string; en?: string }
  | { type: 'save'; visit: Visit }
  | { type: 'discard' }
  | { type: 'delete_last' }
  | { type: 'input_mode'; mode: 'voice' | 'type' }
  | { type: 'idle' };

export interface EngineCtx {
  today: string;
  /** Milliseconds clock, injected so the engine stays pure. */
  now: number;
  beneficiaries: Beneficiary[];
  lastVisit?: Visit;
}

export interface EngineState {
  phase: 'idle' | 'active';
  draft: Partial<Visit>;
  doubts: Doubt[];
  /** Pending name choice. */
  candidates: string[];
  candidateKind: 'ambiguous' | 'weak' | null;
  expectation: Expectation;
  /** Expectation to return to after a delete confirmation. */
  resumeExpectation: Expectation | null;
  typeStated: boolean;
  askedNextDate: boolean;
  announcedDanger: DangerSign[];
  /** She said "no" to the read-back without saying what; her next fields count as a correction. */
  correcting: boolean;
  oneAtATime: boolean;
  retries: { noise: number; silence: number; name: number; service: number; choice: number; answer: number };
  startedAt: number | null;
  turns: number;
  corrections: number;
  transcripts: string[];
  lastPrompt: string;
  lastPromptEn: string;
  lastHeard: string;
  draftId: string | null;
}

export function initialState(): EngineState {
  return {
    phase: 'idle',
    draft: {},
    doubts: [],
    candidates: [],
    candidateKind: null,
    expectation: { kind: 'report' },
    resumeExpectation: null,
    typeStated: false,
    askedNextDate: false,
    announcedDanger: [],
    correcting: false,
    oneAtATime: false,
    retries: { noise: 0, silence: 0, name: 0, service: 0, choice: 0, answer: 0 },
    startedAt: null,
    turns: 0,
    corrections: 0,
    transcripts: [],
    lastPrompt: '',
    lastPromptEn: '',
    lastHeard: '',
    draftId: null,
  };
}
