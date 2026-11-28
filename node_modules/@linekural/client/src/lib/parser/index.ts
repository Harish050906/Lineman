import {
  checkSafetyGuard,
  detectVoiceCommand,
  evaluateSeverity,
  expandAcronymsForTts,
  parseUtterance,
  repairTranscript,
  SAFETY_NOTICE_MESSAGE,
  SAFETY_NOTICE_TAMIL,
  type ParsedUtterance,
  type Phase,
  type SafetyCheckResult,
  type TriageResult,
  type VoiceCommandIntent,
} from '@linekural/shared';

export {
  checkSafetyGuard,
  detectVoiceCommand,
  evaluateSeverity,
  expandAcronymsForTts,
  parseUtterance,
  repairTranscript,
  SAFETY_NOTICE_MESSAGE,
  SAFETY_NOTICE_TAMIL,
};

export type { ParsedUtterance, Phase, SafetyCheckResult, TriageResult, VoiceCommandIntent };

export function buildReadbackPrompt(draft: {
  location: string;
  equipment: string;
  phase: Phase;
  fault_type: string;
}): string {
  const parts: string[] = [];
  if (draft.location !== 'Unmentioned') parts.push(draft.location);
  if (draft.equipment !== 'Unmentioned') parts.push(draft.equipment);
  if (draft.phase !== 'Unmentioned') parts.push(`${draft.phase}-phase`);
  if (draft.fault_type !== 'Unmentioned') parts.push(draft.fault_type);

  return `${parts.join(', ')}. Sari-aa? Confirm sollunga.`;
}

export function buildSlotClarificationPrompt(draft: {
  location: string;
  fault_type: string;
}): { missingSlot: 'fault' | 'location' | null; prompt: string } {
  const hasLocation = draft.location !== 'Unmentioned';
  const hasFault = draft.fault_type !== 'Unmentioned';

  if (hasLocation && !hasFault) {
    return {
      missingSlot: 'fault',
      prompt: 'Enna fault - fuse, TC, illa line problem-aa?',
    };
  }

  if (!hasLocation && hasFault) {
    return {
      missingSlot: 'location',
      prompt: 'Entha idathula fault - street illa feeder name sollunga?',
    };
  }

  if (!hasLocation && !hasFault) {
    return {
      missingSlot: 'location',
      prompt: 'Location-um fault-um sollunga.',
    };
  }

  return { missingSlot: null, prompt: '' };
}
