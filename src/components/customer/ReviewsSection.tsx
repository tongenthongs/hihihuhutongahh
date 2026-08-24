import React, { useState, useEffect } from 'react';
import { db } from '../../lib/firebase';
import { collection, onSnapshot, query, orderBy, doc, updateDoc, increment } from 'firebase/firestore';
import { ReviewItem } from '../../types';
import { Star, ThumbsUp, MessageSquare, Filter, ShieldCheck } from 'lucide-react';
import { maskCustomerName as maskNameUtil } from '../../utils/leaderboardUtils';

export const formatReviewDate = (dateVal: any): string => {
  if (!dateVal) return 'Baru saja';
  try {
    if (typeof dateVal?.toDate === 'function') {
      return dateVal.toDate().toLocaleDateString('id-ID', {
        day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit'
      });
    }
    if (dateVal?.seconds) {
      return new Date(dateVal.seconds * 1000).toLocaleDateString('id-ID', {
        day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit'
      });
    }
    const parsed = new Date(dateVal);
    if (!isNaN(parsed.getTime())) {
      return parsed.toLocaleDateString('id-ID', {
        day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit'
      });
    }
  } catch (e) {
    console.error("Date Format Error:", e);
  }
  return 'Baru saja';
};

export const ReviewsSection: React.FC = () => {
  const [reviews, setReviews] = useState<ReviewItem[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [helpfulClicked, setHelpfulClicked] = useState<string[]>([]);
  const [sortOrder, setSortOrder] = useState<'newest' | 'oldest'>('newest');

  useEffect(() => {
    const q = query(
      collection(db, 'reviews'),
      orderBy('createdAt', 'desc')
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const list = snapshot.docs.map(docSnap => {
        const data = docSnap.data();
        return {
          id: docSnap.id,
          ...data,
          helpfulCount: data.helpfulCount || 0
        } as ReviewItem;
      });
      // Filter di Client-side: Hanya simpan dan render ulasan bintang 4 dan bintang 5
      const filteredReviews = list.filter(review => (Number(review.rating) || 5) >= 4);
      setReviews(filteredReviews);
      setIsLoading(false);
    }, (err) => {
      console.error("Error listening reviews:", err);
      setIsLoading(false);
    });

    const saved = localStorage.getItem('helpful_reviews');
    if (saved) {
      try {
        setHelpfulClicked(JSON.parse(saved));
      } catch (e) {
        console.error(e);
      }
    }

    return () => unsubscribe();
  }, []);

  const handleHelpful = async (reviewId: string) => {
    if (helpfulClicked.includes(reviewId)) return;

    try {
      const reviewRef = doc(db, 'reviews', reviewId);
      await updateDoc(reviewRef, {
        helpfulCount: increment(1)
      });
      const newList = [...helpfulClicked, reviewId];
      setHelpfulClicked(newList);
      localStorage.setItem('helpful_reviews', JSON.stringify(newList));
    } catch (err) {
      console.error('Gagal menambah helpful:', err);
    }
  };

  const getParseableTime = (ts: any): number => {
    if (!ts) return 0;
    if (typeof ts?.toDate === 'function') return ts.toDate().getTime();
    if (ts?.seconds) return ts.seconds * 1000;
    const d = new Date(ts);
    return isNaN(d.getTime()) ? 0 : d.getTime();
  };

  const sortedReviews = [...reviews].sort((a, b) => {
    const timeA = getParseableTime(a.createdAt);
    const timeB = getParseableTime(b.createdAt);
    if (sortOrder === 'newest') {
      return timeB - timeA;
    } else {
      return timeA - timeB;
    }
  });

  const getAvatarInitial = (name: string) => {
    if (!name) return 'U';
    const cleanName = name.replace(/[*]/g, '').trim();
    return (cleanName[0] || name[0] || 'U').toUpperCase();
  };

  const totalRating = reviews.length > 0
    ? (reviews.reduce((acc, r) => acc + (r.rating || 5), 0) / reviews.length).toFixed(1)
    : '5.0';

  return (
    <div className="space-y-6 pt-2 pb-16 max-w-6xl mx-auto px-2 sm:px-4 animate-fade-in text-slate-100">
      {/* HEADER & SUMMARY */}
      <div className="bg-slate-900/90 border border-slate-800/90 rounded-3xl p-6 sm:p-8 shadow-2xl flex flex-col md:flex-row md:items-center justify-between gap-5">
        <div>
          <div className="flex items-center gap-2 mb-2">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
            <span className="text-[10px] text-emerald-400 font-extrabold uppercase tracking-wider">
              Ulasan Realtime Pelanggan
            </span>
          </div>
          <h2 className="text-xl sm:text-2xl font-black text-white flex items-center gap-2">
            ⭐ Ulasan & Testimoni <span className="text-slate-400 text-xs font-normal">({reviews.length} Ulasan)</span>
          </h2>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">
            Pengalaman nyata dan kepuasan berbelanja dari para pelanggan Entong Store.
          </p>
        </div>

        {/* SUMMARY BADGE & FILTER */}
        <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
          {/* SORT DROPDOWN */}
          <div className="flex items-center gap-1.5 bg-slate-950/80 border border-slate-800 p-2.5 rounded-2xl">
            <Filter className="w-3.5 h-3.5 text-slate-400 ml-1" />
            <select
              value={sortOrder}
              onChange={(e) => setSortOrder(e.target.value as 'newest' | 'oldest')}
              className="bg-transparent text-xs font-bold text-slate-200 focus:outline-none cursor-pointer pr-2"
            >
              <option value="newest" className="bg-slate-900 text-slate-100">📌 Terbaru</option>
              <option value="oldest" className="bg-slate-900 text-slate-100">⌛ Terlama</option>
            </select>
          </div>

          <div className="bg-slate-950/80 border border-slate-800 p-3 rounded-2xl flex items-center gap-4 flex-1 md:flex-none">
            <div className="text-center">
              <div className="text-2xl font-black text-amber-400">{totalRating}</div>
              <div className="text-[9px] text-slate-400 uppercase font-bold tracking-wider">Rating Toko</div>
            </div>
            <div className="h-8 w-px bg-slate-800" />
            <div className="space-y-1">
              <div className="flex items-center gap-1">
                {[...Array(5)].map((_, i) => (
                  <Star key={i} className="w-3.5 h-3.5 fill-[#FFD700] text-[#FFD700]" />
                ))}
              </div>
              <span className="text-[10px] text-slate-400 font-semibold block">100% Terpercaya</span>
            </div>
          </div>
        </div>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="bg-slate-900/90 border border-slate-800/80 rounded-2xl p-5 animate-pulse space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-slate-800" />
                  <div className="space-y-2">
                    <div className="w-28 h-3 bg-slate-800 rounded" />
                    <div className="w-20 h-2 bg-slate-800 rounded" />
                  </div>
                </div>
                <div className="w-16 h-6 bg-slate-800 rounded-xl" />
              </div>
              <div className="h-16 bg-slate-800/60 rounded-xl" />
            </div>
          ))}
        </div>
      ) : sortedReviews.length === 0 ? (
        <div className="text-center py-16 bg-slate-900/90 rounded-3xl border border-slate-800 p-8 space-y-3">
          <MessageSquare className="w-12 h-12 text-slate-600 mx-auto" />
          <h3 className="text-base font-bold text-slate-300">Belum ada ulasan untuk saat ini.</h3>
          <p className="text-xs text-slate-500 max-w-sm mx-auto">
            Ulasan pelanggan yang telah menyelesaikan transaksi di Entong Store akan otomatis tampil di sini.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {sortedReviews.map((rev, rIdx) => {
            const hasLiked = helpfulClicked.includes(rev.id);
            const isAnon = (rev as any).isAnonymous === true;
            const displayName = isAnon 
              ? maskNameUtil(rev.userName || rev.customerName || 'Pelanggan')
              : (rev.userName || rev.customerName || 'Pelanggan Entong');

            return (
              <div 
                key={rev.id ? `rev-${rev.id}-${rIdx}` : `rev-${rIdx}`} 
                className="bg-slate-900/90 hover:bg-slate-800/90 border border-slate-800/90 rounded-3xl p-5 shadow-lg flex flex-col justify-between transition-all group duration-200"
              >
                <div>
                  {/* CARD HEADER */}
                  <div className="flex items-start justify-between gap-3 mb-4">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-blue-600 to-blue-400 border border-blue-500/30 flex items-center justify-center text-sm font-black text-white shadow-md shrink-0 uppercase">
                        {getAvatarInitial(displayName)}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <h4 className="text-xs sm:text-sm font-bold text-slate-100 truncate">{displayName}</h4>
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 bg-emerald-500/10 border border-emerald-500/20 rounded-md text-[9px] font-extrabold text-emerald-400 uppercase">
                            <ShieldCheck className="w-3 h-3" /> VERIFIED
                          </span>
                        </div>
                        <p className="text-[10px] text-slate-400 mt-0.5">
                          {formatReviewDate(rev.createdAt)}
                        </p>
                      </div>
                    </div>

                    {/* Star Rating */}
                    <div className="flex items-center gap-0.5 shrink-0 bg-slate-950/80 px-2 py-1 rounded-xl border border-slate-800">
                      {[...Array(5)].map((_, i) => (
                        <Star 
                          key={i} 
                          className={`w-3.5 h-3.5 ${i < rev.rating ? 'fill-[#FFD700] text-[#FFD700]' : 'text-slate-700'}`} 
                        />
                      ))}
                    </div>
                  </div>

                  {/* Comment Body */}
                  <div className="bg-slate-950/80 p-3.5 rounded-2xl border border-slate-800/80 mb-4">
                    <p className="text-xs sm:text-sm text-slate-200 leading-relaxed font-medium italic break-words">
                      "{rev.comment}"
                    </p>
                  </div>
                </div>

                {/* CARD FOOTER */}
                <div className="flex items-center justify-between gap-3 pt-3 border-t border-slate-800/80 mt-auto">
                  <div className="flex items-center gap-1.5 min-w-0 flex-1">
                    <span className="px-2.5 py-1 bg-slate-950/80 border border-slate-800 text-slate-300 text-[10px] font-bold rounded-xl truncate uppercase flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-blue-500" />
                      {rev.productName || 'Layanan Game'} <span className="text-slate-500 font-normal">({rev.gameTitle || 'Entong Store'})</span>
                    </span>
                  </div>

                  {/* Helpful Button */}
                  <button
                    onClick={() => handleHelpful(rev.id)}
                    disabled={hasLiked}
                    className={`px-3 py-1.5 rounded-xl text-[10px] font-bold flex items-center gap-1.5 transition-all shadow shrink-0 border cursor-pointer ${
                      hasLiked 
                        ? 'bg-blue-500/10 border-blue-500/30 text-blue-400 cursor-not-allowed'
                        : 'bg-slate-950/80 hover:bg-slate-800 border-slate-800 text-slate-400 hover:text-slate-200 active:scale-95'
                    }`}
                  >
                    <ThumbsUp className={`w-3 h-3 ${hasLiked ? 'fill-blue-400 text-blue-400' : ''}`} />
                    <span>Membantu?</span>
                    {rev.helpfulCount > 0 && (
                      <span className="bg-slate-800 px-1.5 py-0.5 rounded-md font-extrabold text-[9px] text-blue-400">
                        {rev.helpfulCount}
                      </span>
                    )}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export const Testimoni = ReviewsSection;
