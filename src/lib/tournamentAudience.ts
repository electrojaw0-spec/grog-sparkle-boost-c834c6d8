export const CHAT_COOLDOWN_MS = 3000;
export const REACTIONS = ['👏', '🔥', '🙌', '😂'] as const;
export function moderateChat(text: string): string {
  const cleaned = text.trim().replace(/\s+/g, ' ');
  if (!cleaned || cleaned.length > 280) throw new Error('Chat messages must be 1–280 characters');
  if (/https?:\/\/|www\.|\b(?:fuck|shit|bitch|asshole|nigger)\b/i.test(cleaned)) throw new Error('Keep the chat respectful and free of links');
  if (/(.)\1{9,}/u.test(cleaned)) throw new Error('Please avoid repeated-character spam');
  return cleaned;
}
export interface AudienceView {
  chat: { id: string; device_id: string; name: string; avatar: number; content: string; created_at: string }[];
  reactions: { id: string; name: string; kind: string; content: string; player_id: string | null }[];
  leaders: { device_id: string; name: string; avatar: number; xp: number }[];
  votes: { player_id: string; votes: number }[];
  myVote: string | null; myPick: number | null; predictions: { pick: number; votes: number }[];
}