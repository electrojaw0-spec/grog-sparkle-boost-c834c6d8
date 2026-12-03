import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';

const schema = z.object({
  deviceId: z.string().uuid(), secret: z.string().min(20).max(200),
  action: z.enum(['create', 'join', 'watch', 'read', 'ready', 'start', 'answer', 'leave']),
  id: z.string().uuid().optional(), code: z.string().trim().length(6).optional(),
  name: z.string().trim().min(1).max(40).optional(), avatar: z.number().int().min(1).max(40).optional(),
  category: z.enum(['Science', 'Arts', 'Commerce']).optional(), difficulty: z.enum(['Easy', 'Standard', 'Challenge']).optional(),
  match: z.number().int().min(0).max(6).optional(), round: z.number().int().min(0).max(10000).optional(),
  pick: z.number().int().min(0).max(3).optional(), ready: z.boolean().optional(),
});
export const tournamentFn = createServerFn({ method: 'POST' })
  .inputValidator((data: unknown) => schema.parse(data))
  .handler(async ({ data }) => (await import('./tournament.server')).tournamentAction(data));