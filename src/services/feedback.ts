import { supabase } from '../lib/supabase';

export type Rating = 1 | -1;

/**
 * F7: store a thumbs up/down (+ optional reason) for one assistant message.
 * One row per (user, message); changing your mind updates the row.
 * This is feedback capture for later analysis. It does not change the model.
 */
export async function submitFeedback(params: {
  userId: string;
  conversationId: string;
  messageId: string;
  rating: Rating;
  reason?: string;
}): Promise<{ ok: boolean; error?: string }> {
  const { error } = await supabase.from('feedback').upsert(
    {
      user_id: params.userId,
      conversation_id: params.conversationId,
      message_id: params.messageId,
      rating: params.rating,
      reason: params.reason?.trim() ? params.reason.trim().slice(0, 500) : null,
    },
    { onConflict: 'user_id,message_id' },
  );
  return error ? { ok: false, error: error.message } : { ok: true };
}
