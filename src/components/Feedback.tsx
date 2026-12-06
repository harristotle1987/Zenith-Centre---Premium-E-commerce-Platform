import React, { useState, useEffect } from 'react';
import { Star, Send, User, MessageSquare } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { toast } from 'sonner';
import { getApiUrl } from '../utils/api';

interface FeedbackItem {
  id: number;
  product_id: string;
  user_id: number | null;
  user_name: string | null;
  guest_name: string | null;
  rating: number;
  comment: string;
  created_at: string;
}

interface FeedbackProps {
  productId: string;
  user: any;
}

export function Feedback({ productId, user }: FeedbackProps) {
  const [feedbacks, setFeedbacks] = useState<FeedbackItem[]>([]);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [guestName, setGuestName] = useState('');
  const [websiteTrap, setWebsiteTrap] = useState('');
  const [formError, setFormError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    fetchFeedback();
  }, [productId]);

  const fetchFeedback = async () => {
    if (!productId || isNaN(Number(productId))) {
      setIsLoading(false);
      return;
    }
    
    setIsLoading(true);
    try {
      const url = getApiUrl(`/api/feedback/${productId}`);
      const res = await fetch(url);
      if (res.ok) {
        const data = await res.json();
        setFeedbacks(data);
      }
    } catch (err) {
      console.error('Failed to fetch feedback (Network Error):', err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (websiteTrap) return;

    if (!user && guestName.trim().length < 2) {
      const msg = 'Please provide your name (at least 2 characters) to submit feedback.';
      setFormError(msg);
      toast.error(msg);
      return;
    }
    if (comment.trim().length < 2) {
      const msg = 'Please enter a feedback comment.';
      setFormError(msg);
      toast.error(msg);
      return;
    }

    setIsSubmitting(true);
    const loadingToast = toast.loading('Submitting feedback...');
    try {
      const token = localStorage.getItem('token');
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (user && token) {
        headers['Authorization'] = `Bearer ${token}`;
      }

      const res = await fetch(getApiUrl('/api/feedback'), {
        method: 'POST',
        headers,
        body: JSON.stringify({
          product_id: productId,
          guest_name: user ? null : guestName.trim(),
          rating,
          comment: comment.trim(),
          website: websiteTrap,
        })
      });

      if (res.ok) {
        setComment('');
        setGuestName('');
        setRating(5);
        toast.success('Feedback submitted successfully!');
        fetchFeedback();
      } else {
        const data = await res.json().catch(() => ({}));
        const msg = data.error || 'Failed to submit feedback.';
        setFormError(msg);
        toast.error(msg);
      }
    } catch {
      toast.error('Connection error while submitting feedback.');
    } finally {
      setIsSubmitting(false);
      toast.dismiss(loadingToast);
    }
  };

  return (
    <div className="space-y-8">
      <div className="bg-white rounded-2xl p-6 border border-black/5 shadow-sm">
        <h3 className="text-xl font-serif font-bold text-[#1a1a1a] mb-6 flex items-center gap-2">
          <MessageSquare className="text-[#d35400]" size={20} />
          Customer Feedback
        </h3>

        <form onSubmit={handleSubmit} className="space-y-4">
          <input
            type="text"
            name="website"
            value={websiteTrap}
            onChange={(e) => setWebsiteTrap(e.target.value)}
            tabIndex={-1}
            autoComplete="off"
            aria-hidden="true"
            className="hidden"
          />

          {formError && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-red-700">
              {formError}
            </div>
          )}

          {!user && (
            <div>
              <label className="text-xs font-bold text-gray-600 uppercase tracking-widest mb-2 block">Your Name</label>
              <input
                type="text"
                value={guestName}
                onChange={(e) => setGuestName(e.target.value)}
                placeholder="Enter your name"
                className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-[#d35400] transition-all"
              />
            </div>
          )}

          <div>
            <label className="text-xs font-bold text-gray-600 uppercase tracking-widest mb-2 block">Rating</label>
            <div className="flex gap-2">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  aria-label={`Rate ${star} stars`}
                  onClick={() => setRating(star)}
                  className={`p-1 transition-all ${rating >= star ? 'text-yellow-500 scale-110' : 'text-gray-300 hover:text-yellow-300'}`}
                >
                  <Star size={24} fill={rating >= star ? 'currentColor' : 'none'} />
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="text-xs font-bold text-gray-600 uppercase tracking-widest mb-2 block">Your Comment</label>
            <textarea
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Share your experience with this product..."
              rows={3}
              className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-[#d35400] transition-all resize-none"
            />
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full bg-[#1a1a1a] text-white py-4 rounded-xl font-bold hover:bg-[#d35400] transition-all flex items-center justify-center gap-2 disabled:opacity-50"
          >
            {isSubmitting ? 'Submitting...' : <><Send size={18} /> Submit Feedback</>}
          </button>
        </form>
      </div>

      <div className="space-y-4">
        <h4 className="text-sm font-bold text-gray-600 uppercase tracking-widest">Recent Reviews</h4>
        
        {isLoading ? (
          <div className="flex justify-center py-8">
            <div className="w-8 h-8 border-4 border-[#d35400] border-t-transparent rounded-full animate-spin" />
          </div>
        ) : feedbacks.length === 0 ? (
          <div className="text-center py-12 bg-gray-50 rounded-2xl border border-dashed border-gray-200">
            <p className="text-gray-600 text-sm">No feedback yet. Be the first to review!</p>
          </div>
        ) : (
          <div className="grid gap-4">
            <AnimatePresence mode="popLayout">
              {feedbacks.map((item) => (
                <motion.div
                  key={item.id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="bg-white p-4 rounded-xl border border-black/5 shadow-sm"
                >
                  <div className="flex justify-between items-start mb-2">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 bg-gray-100 rounded-full flex items-center justify-center text-gray-600">
                        <User size={16} />
                      </div>
                      <div>
                        <p className="text-sm font-bold text-[#1a1a1a]">{item.user_name || item.guest_name || 'Anonymous'}</p>
                        <p className="text-[11px] text-gray-500">{new Date(item.created_at).toLocaleDateString()}</p>
                      </div>
                    </div>
                    <div className="flex gap-0.5">
                      {[...Array(5)].map((_, i) => (
                        <Star
                          key={i}
                          size={12}
                          className={i < item.rating ? 'text-yellow-500' : 'text-gray-300'}
                          fill={i < item.rating ? 'currentColor' : 'none'}
                        />
                      ))}
                    </div>
                  </div>
                  <p className="text-sm text-gray-700 leading-relaxed">{item.comment}</p>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        )}
      </div>
    </div>
  );
}

