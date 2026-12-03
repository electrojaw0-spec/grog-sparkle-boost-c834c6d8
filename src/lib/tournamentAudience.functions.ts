import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
const schema = z.object({
  deviceId: z.string().uuid(), secret: z.string().min(20).max(200), id: z.string().uuid(),
  action: z.enum(['read', 'chat', 'reaction', 'cheer', 'vote', 'prediction', 'remove']),
  name: z.string().trim().min(1).max(40).optional(), avatar: z.number().int().min(1).max(40).optional(),
  content: z.string().max(280).optional(), player: z.string().uuid().optional(), event: z.string().uuid().optional(),
  match: z.number().int().min(0).max(6).optional(), round: z.number().int().min(0).max(10000).optional(), pick: z.number().int().min(0).max(3).optional(),
});
export const tournamentAudienceFn = createServerFn({ method: 'POST' })
  .inputValidator((data: unknown) => schema.parse(data))
  .handler(async ({ data }) => (await import('./tournamentAudience.server')).audienceAction(data));