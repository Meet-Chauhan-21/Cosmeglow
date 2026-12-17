import React, { useState, useEffect } from 'react';
import { Star, CheckCircle } from 'lucide-react';
import { Container } from '../layout/Container';
import { SectionTitle } from '../layout/SectionTitle';
import { API_BASE_URL } from '../../config';
import UserAvatar from '../common/UserAvatar';

const REVIEWS_SHOWN = 3;

interface RecentReview {
  _id: string;
  userName?: string;
  userAvatar?: string;
  rating: number;
  title?: string;
  content?: string;
  images?: string[];
  productId?: { name?: string } | null;
}

/** The newest customer reviews. The section stays hidden while the store has none. */
export const Testimonials: React.FC = () => {
  const [reviews, setReviews] = useState<RecentReview[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch(`${API_BASE_URL}/products/reviews/recent`)
      .then((res) => (res.ok ? res.json() : { reviews: [] }))
      .then((data) => {
        if (!cancelled) setReviews((data.reviews || []).slice(0, REVIEWS_SHOWN));
      })
      .catch((err) => {
        console.error('Failed to load recent reviews:', err);
        if (!cancelled) setReviews([]);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (reviews?.length === 0) return null;

  return (
    <section id="testimonials" className="pt-16 pb-12 sm:pt-20 sm:pb-16 bg-light-gray/40 relative overflow-hidden">
      <Container>
        <SectionTitle
          badge="Customer Reviews"
          title="Loved by Real Clients & Skin Purists"
          description="Read genuine verified reviews and experiences from real customers using our organic botanical treatments."
        />

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5 lg:gap-7">
          {reviews === null
            ? Array.from({ length: REVIEWS_SHOWN }, (_, i) => (
                <div key={i} className="h-60 bg-white border border-border-gray/30 rounded-3xl animate-pulse" aria-hidden />
              ))
            : reviews.map((review) => (
                <article
                  key={review._id}
                  className="bg-white border border-border-gray/30 p-6 sm:p-7 rounded-3xl shadow-xs flex flex-col min-w-0"
                >
                  <div className="flex text-yellow-400 mb-3" role="img" aria-label={`${review.rating} out of 5 stars`}>
                    {Array.from({ length: Math.min(5, Math.round(review.rating)) }, (_, i) => (
                      <Star key={i} size={15} fill="currentColor" className="stroke-1" />
                    ))}
                  </div>

                  {review.title && (
                    <h4 className="font-display font-bold text-dark text-sm mb-2 break-words">{review.title}</h4>
                  )}
                  {review.content && (
                    <p className="text-gray-600 text-sm font-sans leading-relaxed mb-5 line-clamp-5 break-words">
                      {review.content}
                    </p>
                  )}

                  {!!review.images?.length && (
                    <div className="flex gap-2 mb-5">
                      {review.images.slice(0, 3).map((photo) => (
                        <img
                          key={photo}
                          src={photo}
                          alt={`Photo from ${review.userName || 'customer'}`}
                          className="w-14 h-14 rounded-xl object-cover border border-gray-100"
                          loading="lazy"
                        />
                      ))}
                    </div>
                  )}

                  <div className="flex items-center gap-3.5 border-t border-border-gray/40 pt-4 mt-auto">
                    <UserAvatar name={review.userName || 'Customer'} src={review.userAvatar} className="w-11 h-11 text-sm" />
                    <div className="min-w-0">
                      <p className="font-display font-bold text-sm text-dark flex items-center gap-1.5">
                        <span className="truncate">{review.userName || 'Customer'}</span>
                        <CheckCircle size={13} className="text-emerald-600 shrink-0" fill="#E6F4EA" />
                      </p>
                      {review.productId?.name && (
                        <p className="text-xs text-gray-500 font-sans truncate">{review.productId.name}</p>
                      )}
                    </div>
                  </div>
                </article>
              ))}
        </div>
      </Container>
    </section>
  );
};

export default Testimonials;
