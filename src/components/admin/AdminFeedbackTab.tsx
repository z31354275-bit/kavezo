import { Star } from 'lucide-react';
import { useState } from 'react';
import type { Reservation, Review, ReviewModerationStatus, StaffRole } from '../../types/kavezo';
import { hasRolePermission } from '../../utils/cafeLogic';

interface AdminFeedbackTabProps {
  reservations: Reservation[];
  reviews: Review[];
  userRole: StaffRole;
  onUpdateFeedback: (
    id: string,
    payload: { feedbackStatus?: Reservation['feedbackStatus']; staffReply?: string }
  ) => Promise<void>;
  onModerateReview: (
    id: string,
    payload: { moderationStatus?: ReviewModerationStatus; staffReply?: string }
  ) => Promise<void>;
}

export function AdminFeedbackTab({
  reservations,
  reviews,
  userRole,
  onUpdateFeedback,
  onModerateReview,
}: AdminFeedbackTabProps) {
  const [subTab, setSubTab] = useState<'messages' | 'reviews'>('messages');
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});

  const canModerate = hasRolePermission(userRole, ['Super Admin', 'Manager', 'Cashier']);
  const messages = reservations.filter((r) => r.type === 'Feedback');

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2 rounded-3xl border border-[#E5DACB] bg-white p-4">
        <button
          type="button"
          onClick={() => setSubTab('messages')}
          className={`h-9 rounded-full px-4 text-xs font-bold cursor-pointer ${
            subTab === 'messages' ? 'bg-[#361C11] text-white' : 'bg-[#FAF6F0] text-[#5A463B]'
          }`}
        >
          Guest Messages ({messages.length})
        </button>
        <button
          type="button"
          onClick={() => setSubTab('reviews')}
          className={`h-9 rounded-full px-4 text-xs font-bold cursor-pointer ${
            subTab === 'reviews' ? 'bg-[#361C11] text-white' : 'bg-[#FAF6F0] text-[#5A463B]'
          }`}
        >
          Guest Reviews Moderation ({reviews.length})
        </button>
      </div>

      {subTab === 'messages' ? (
        <div className="space-y-3">
          {messages.map((msg) => (
            <div key={msg.id} className="rounded-3xl border border-[#E5DACB] bg-white p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-display text-sm font-extrabold text-[#361C11]">
                    {msg.id} · {msg.customerName}
                  </span>
                  <p className="text-xs text-[#8A7668]">
                    {msg.phone} {msg.email ? `· ${msg.email}` : ''} · {msg.createdAt.slice(0, 10)}
                  </p>
                </div>
                <span className="rounded-full bg-[#FAF6F0] px-3 py-1 text-xs font-bold text-[#B83B14]">
                  {msg.feedbackStatus ?? 'Pending'}
                </span>
              </div>

              <p className="text-sm text-[#361C11]">“{msg.notes}”</p>
              {msg.staffReply && (
                <p className="rounded-xl bg-[#FAF6F0] px-3 py-2 text-xs text-[#5A463B]">
                  <strong>Staff Reply:</strong> {msg.staffReply}
                </p>
              )}

              {canModerate && (
                <div className="flex flex-wrap items-center gap-2 border-t border-[#EFE7DC] pt-3">
                  <input
                    type="text"
                    value={replyDrafts[msg.id] ?? ''}
                    onChange={(e) =>
                      setReplyDrafts((prev) => ({ ...prev, [msg.id]: e.target.value }))
                    }
                    placeholder="Write a staff reply..."
                    className="h-9 flex-1 min-w-[200px] rounded-full border border-[#DFD3C3] bg-[#FAF6F0] px-3.5 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const text = (replyDrafts[msg.id] ?? '').trim();
                      if (!text) return;
                      void onUpdateFeedback(msg.id, { staffReply: text, feedbackStatus: 'Responded' });
                      setReplyDrafts((prev) => ({ ...prev, [msg.id]: '' }));
                    }}
                    className="h-9 rounded-full bg-[#B83B14] px-4 text-xs font-bold text-white cursor-pointer"
                  >
                    Save Reply
                  </button>
                  <button
                    type="button"
                    onClick={() => void onUpdateFeedback(msg.id, { feedbackStatus: 'Reviewed' })}
                    className="h-9 rounded-full border border-[#DFD3C3] px-3.5 text-xs font-bold text-[#361C11] cursor-pointer"
                  >
                    Mark Reviewed
                  </button>
                  <button
                    type="button"
                    onClick={() => void onUpdateFeedback(msg.id, { feedbackStatus: 'Archived' })}
                    className="h-9 rounded-full border border-[#DFD3C3] px-3.5 text-xs font-bold text-[#8A7668] cursor-pointer"
                  >
                    Archive
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      ) : (
        <div className="space-y-3">
          {reviews.map((rev) => (
            <div key={rev.id} className="rounded-3xl border border-[#E5DACB] bg-white p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-display text-sm font-extrabold text-[#361C11]">
                    {rev.author}
                  </span>
                  <span className="ml-2 text-xs text-[#8A7668]">
                    Tried {rev.triedItem} · {rev.isDemoSample ? 'Sample Highlight' : 'Live Review'}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-[#361C11]">
                    <Star className="h-3.5 w-3.5 fill-[#F2A922] text-[#F2A922]" />
                    {rev.rating}/5
                  </span>
                  <span className="rounded-full bg-[#FAF6F0] px-2.5 py-0.5 text-[11px] font-bold text-[#5A463B]">
                    {rev.moderationStatus ?? 'Published'}
                  </span>
                </div>
              </div>

              <p className="text-sm text-[#361C11]">“{rev.comment}”</p>
              {rev.staffReply && (
                <p className="rounded-xl bg-[#FAF6F0] px-3 py-2 text-xs text-[#5A463B]">
                  <strong>Barista Reply:</strong> {rev.staffReply}
                </p>
              )}

              {canModerate && (
                <div className="flex flex-wrap items-center gap-2 border-t border-[#EFE7DC] pt-3">
                  <input
                    type="text"
                    value={replyDrafts[rev.id] ?? ''}
                    onChange={(e) =>
                      setReplyDrafts((prev) => ({ ...prev, [rev.id]: e.target.value }))
                    }
                    placeholder="Public barista reply..."
                    className="h-9 flex-1 min-w-[200px] rounded-full border border-[#DFD3C3] bg-[#FAF6F0] px-3.5 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const text = (replyDrafts[rev.id] ?? '').trim();
                      if (!text) return;
                      void onModerateReview(rev.id, { staffReply: text });
                      setReplyDrafts((prev) => ({ ...prev, [rev.id]: '' }));
                    }}
                    className="h-9 rounded-full bg-[#361C11] px-4 text-xs font-bold text-white cursor-pointer"
                  >
                    Post Reply
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      void onModerateReview(rev.id, {
                        moderationStatus:
                          rev.moderationStatus === 'Archived' ? 'Published' : 'Archived',
                      })
                    }
                    className="h-9 rounded-full border border-[#DFD3C3] px-3.5 text-xs font-bold text-[#5A463B] cursor-pointer"
                  >
                    {rev.moderationStatus === 'Archived' ? 'Republish' : 'Archive'}
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
