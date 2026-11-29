import { useState } from 'react';
import { useProductReviews, useReviewStats } from '@/hooks/useProductReviews';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Progress } from '@/components/ui/progress';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import StarRating from './StarRating';
import ReviewForm from './ReviewForm';
import { formatDistanceToNow } from '@/lib/bdDate';
import { enUS } from 'date-fns/locale';
import { MessageSquarePlus, User } from 'lucide-react';

interface ProductReviewsProps {
  productId: string;
}

const ProductReviews = ({ productId }: ProductReviewsProps) => {
  const { data: reviews, isLoading: reviewsLoading } = useProductReviews(productId);
  const { data: stats, isLoading: statsLoading } = useReviewStats(productId);
  const [isDialogOpen, setIsDialogOpen] = useState(false);

  const isLoading = reviewsLoading || statsLoading;

  if (isLoading) {
    return (
      <div className="mt-8 md:mt-12">
        <Skeleton className="h-8 w-48 mb-4" />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <Skeleton className="h-40" />
          <Skeleton className="h-40 md:col-span-2" />
        </div>
      </div>
    );
  }

  return (
    <section className="mt-8 md:mt-12">
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-xl md:text-2xl font-bold">
          Customer Reviews
        </h2>
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogTrigger asChild>
            <Button variant="outline" size="sm">
              <MessageSquarePlus className="h-4 w-4 mr-2" />
              Write Review
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>
                Write Your Review
              </DialogTitle>
            </DialogHeader>
            <ReviewForm 
              productId={productId} 
              onSuccess={() => setIsDialogOpen(false)} 
            />
          </DialogContent>
        </Dialog>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Rating Summary */}
        <Card>
          <CardContent className="p-6">
            <div className="text-center mb-4">
              <div className="text-4xl font-bold text-foreground">
                {stats?.averageRating.toFixed(1) || '0.0'}
              </div>
              <StarRating rating={stats?.averageRating || 0} size="md" />
              <p className="text-sm text-muted-foreground mt-2">
                {stats?.totalReviews || 0} reviews
              </p>
            </div>

            {/* Rating Distribution */}
            <div className="space-y-2">
              {[5, 4, 3, 2, 1].map((star) => {
                const count = stats?.ratingDistribution[star] || 0;
                const percentage = stats?.totalReviews
                  ? (count / stats.totalReviews) * 100
                  : 0;
                return (
                  <div key={star} className="flex items-center gap-2 text-sm">
                    <span className="w-3">{star}</span>
                    <StarRating rating={1} maxRating={1} size="sm" />
                    <Progress
                      value={percentage}
                      aria-label={`${star}-star reviews`}
                      aria-valuetext={`${count} of ${stats?.totalReviews || 0} reviews`}
                      className="flex-1 h-2"
                    />
                    <span className="w-8 text-right text-muted-foreground">
                      {count}
                    </span>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>

        {/* Reviews List */}
        <div className="md:col-span-2 space-y-4">
          {reviews && reviews.length > 0 ? (
            reviews.map((review) => (
              <Card key={review.id}>
                <CardContent className="p-4">
                  <div className="flex items-start gap-3">
                    <div className="h-10 w-10 rounded-full bg-muted flex items-center justify-center flex-shrink-0">
                      <User className="h-5 w-5 text-muted-foreground" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <h4 className="font-semibold text-foreground">
                          {review.customer_name}
                        </h4>
                        <span className="text-xs text-muted-foreground">
                          {formatDistanceToNow(new Date(review.created_at), {
                            addSuffix: true,
                            locale: enUS,
                          })}
                        </span>
                      </div>
                      <StarRating rating={review.rating} size="sm" />
                      {review.review_text && (
                        <p className="mt-2 text-sm text-muted-foreground">
                          {review.review_text}
                        </p>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))
          ) : (
            <Card>
              <CardContent className="p-8 text-center">
                <MessageSquarePlus className="h-12 w-12 mx-auto text-muted-foreground/50 mb-3" />
                <p className="text-muted-foreground">
                  No reviews yet. Be the first to review!
                </p>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </section>
  );
};

export default ProductReviews;
