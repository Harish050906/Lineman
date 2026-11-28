import { z } from 'zod';

export const RoleSchema = z.enum(['lineman', 'dispatcher', 'admin']);
export type Role = z.infer<typeof RoleSchema>;

export const PhaseSchema = z.enum(['R', 'Y', 'B', 'Unmentioned']);
export type Phase = z.infer<typeof PhaseSchema>;

export const TicketStatusSchema = z.enum([
  'pending',
  'acknowledged',
  'needs_review',
  'queued',
  'offline_synced',
  'closed',
]);
export type TicketStatus = z.infer<typeof TicketStatusSchema>;

export const SeveritySchema = z.enum(['P1', 'P2', 'P3']);
export type Severity = z.infer<typeof SeveritySchema>;

export const TicketSourceSchema = z.enum(['voice', 'offline_synced', 'text']);
export type TicketSource = z.infer<typeof TicketSourceSchema>;

export const UserSchema = z.object({
  id: z.string(),
  name: z.string(),
  lineman_id: z.string(),
  role: RoleSchema,
  section_office: z.string(),
});
export type User = z.infer<typeof UserSchema>;

export const TicketSchema = z.object({
  id: z.string().uuid(),
  short_id: z.string(),
  location: z.string(),
  asset_id: z.string().nullable(),
  equipment: z.string(),
  phase: PhaseSchema,
  fault_type: z.string(),
  status: TicketStatusSchema,
  confidence_score: z.number().min(0).max(100),
  raw_transcript: z.string(),
  normalized_transcript: z.string(),
  gps_lat: z.number().nullable(),
  gps_lng: z.number().nullable(),
  gps_label: z.string(),
  severity: SeveritySchema,
  severity_reason: z.string(),
  source: TicketSourceSchema,
  needs_review: z.boolean(),
  duplicate_of: z.string().nullable(),
  eta_minutes: z.number().int().positive().nullable().optional(),
  acknowledged_by: z.string().nullable().optional(),
  acknowledged_at: z.string().nullable().optional(),
  created_by: z.string(),
  created_at: z.string(),
  closed_at: z.string().nullable(),
});
export type Ticket = z.infer<typeof TicketSchema>;

export const CreateTicketInputSchema = z.object({
  id: z.string().uuid().optional(),
  short_id: z.string().optional(),
  location: z.string().min(1).default('Unmentioned'),
  asset_id: z.string().nullable().optional(),
  equipment: z.string().min(1).default('Unmentioned'),
  phase: PhaseSchema.default('Unmentioned'),
  fault_type: z.string().min(1).default('Unmentioned'),
  confidence_score: z.number().min(0).max(100),
  raw_transcript: z.string().min(1),
  normalized_transcript: z.string().optional(),
  gps_lat: z.number().nullable().optional(),
  gps_lng: z.number().nullable().optional(),
  gps_label: z.string().optional(),
  source: TicketSourceSchema.default('voice'),
  needs_review: z.boolean().optional(),
  created_at: z.string().optional(),
});
export type CreateTicketInput = z.infer<typeof CreateTicketInputSchema>;

export const BatchCreateTicketsSchema = z.object({
  tickets: z.array(CreateTicketInputSchema).min(1).max(100),
});

export const UpdateTicketInputSchema = z.object({
  location: z.string().min(1).optional(),
  asset_id: z.string().nullable().optional(),
  equipment: z.string().min(1).optional(),
  phase: PhaseSchema.optional(),
  fault_type: z.string().min(1).optional(),
  status: TicketStatusSchema.optional(),
  needs_review: z.boolean().optional(),
  glossary_correction: z
    .object({
      raw_phrase: z.string().min(1),
      normalized_phrase: z.string().min(1),
      region: z.string().default('Tamil Nadu'),
    })
    .optional(),
});
export type UpdateTicketInput = z.infer<typeof UpdateTicketInputSchema>;

export const AcknowledgeTicketInputSchema = z.object({
  eta_minutes: z.number().int().min(1).max(480).optional(),
});

export const SafetyEventSchema = z.object({
  id: z.string(),
  raw_transcript: z.string(),
  matched_keyword: z.string(),
  match_type: z.enum(['exact', 'fuzzy']),
  confidence_score: z.number().min(0).max(100),
  lineman_id: z.string(),
  section_office: z.string(),
  gps_lat: z.number().nullable(),
  gps_lng: z.number().nullable(),
  created_at: z.string(),
});
export type SafetyEvent = z.infer<typeof SafetyEventSchema>;

export const CreateSafetyEventInputSchema = z.object({
  raw_transcript: z.string().min(1),
  matched_keyword: z.string().min(1),
  match_type: z.enum(['exact', 'fuzzy']).default('exact'),
  confidence_score: z.number().min(0).max(100).default(100),
  gps_lat: z.number().nullable().optional(),
  gps_lng: z.number().nullable().optional(),
});

export const CheckInStatusSchema = z.enum(['ok', 'due', 'missed', 'sos']);
export type CheckInStatus = z.infer<typeof CheckInStatusSchema>;

export const CheckInTriggerSchema = z.enum([
  'periodic',
  'manual_sos',
  'fall_detected',
  'missed_timeout',
]);

export const CheckInSchema = z.object({
  id: z.string(),
  lineman_id: z.string(),
  lineman_name: z.string(),
  section_office: z.string(),
  status: CheckInStatusSchema,
  trigger_type: CheckInTriggerSchema,
  location: z.string(),
  gps_lat: z.number().nullable(),
  gps_lng: z.number().nullable(),
  notes: z.string().nullable().optional(),
  created_at: z.string(),
});
export type CheckIn = z.infer<typeof CheckInSchema>;

export const CreateCheckInInputSchema = z.object({
  location: z.string().default('Section Field'),
  gps_lat: z.number().nullable().optional(),
  gps_lng: z.number().nullable().optional(),
  notes: z.string().optional(),
  trigger_type: CheckInTriggerSchema.optional(),
});

export const AssetSchema = z.object({
  id: z.string(),
  code: z.string(),
  name: z.string(),
  asset_type: z.enum(['DT', 'Feeder']),
  voltage: z.enum(['LT', '11kV', 'HT']),
  section: z.string(),
  district: z.string(),
  lat: z.number(),
  lng: z.number(),
  keywords: z.array(z.string()),
});
export type Asset = z.infer<typeof AssetSchema>;

export const GlossaryStatusSchema = z.enum(['pending', 'approved', 'rejected']);
export type GlossaryStatus = z.infer<typeof GlossaryStatusSchema>;

export const GlossaryEntrySchema = z.object({
  id: z.string(),
  raw_phrase: z.string(),
  normalized_phrase: z.string(),
  region: z.string(),
  added_by: z.string(),
  status: GlossaryStatusSchema,
  created_at: z.string(),
});
export type GlossaryEntry = z.infer<typeof GlossaryEntrySchema>;

export const CreateGlossaryInputSchema = z.object({
  raw_phrase: z.string().min(1),
  normalized_phrase: z.string().min(1),
  region: z.string().default('Tamil Nadu'),
});

export const UpdateGlossaryInputSchema = z.object({
  status: z.enum(['approved', 'rejected']),
});

export const AuditLogEntrySchema = z.object({
  id: z.number().int(),
  entity: z.string(),
  entity_id: z.string(),
  action: z.string(),
  actor: z.string(),
  payload: z.string(),
  prev_hash: z.string(),
  hash: z.string(),
  created_at: z.string(),
});
export type AuditLogEntry = z.infer<typeof AuditLogEntrySchema>;

export const KpiSummarySchema = z.object({
  total: z.number().int(),
  pending: z.number().int(),
  needs_review: z.number().int(),
  offline_synced: z.number().int(),
  closed: z.number().int(),
  trend_7d: z.array(
    z.object({
      date: z.string(),
      total: z.number().int(),
      p1: z.number().int(),
    })
  ),
});
export type KpiSummary = z.infer<typeof KpiSummarySchema>;

export const LoginInputSchema = z.object({
  user_id: z.string().min(1),
  pin: z.string().min(1),
});
