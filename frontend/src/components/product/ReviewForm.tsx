import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { useSubmitReview } from '@/hooks/useProductReviews';
import StarRating from './StarRating';
import { toast } from 'sonner';
import { Loader2, Send } from 'lucide-react';

interface ReviewFormProps {
  productId: string;
  onSuccess?: () => void;
}

const ReviewForm = ({ productId, onSuccess }: ReviewFormProps) => {
  const { mutate: submitReview, isPending } = useSubmitReview();
  
  const [rating, setRating] = useState(0);
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [reviewText, setReviewText] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (rating === 0) {
      toast.error('Please give a rating');
      return;
    }

    if (!customerName.trim()) {
      toast.error('Please enter your name');
      return;
    }

    submitReview(
      {
        product_id: productId,
        customer_name: customerName.trim(),
        customer_phone: customerPhone.trim() || undefined,
        rating,
        review_text: reviewText.trim() || undefined,
      },
      {
        onSuccess: () => {
          toast.success('Your review has been submitted! It will be displayed after approval.');
          setRating(0);
          setCustomerName('');
          setCustomerPhone('');
          setReviewText('');
          onSuccess?.();
        },
        onError: () => {
          toast.error('Failed to submit review');
        },
      }
    );
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {/* Rating */}
      <div className="space-y-2">
        <Label>Your Rating *</Label>
        <StarRating
          rating={rating}
          size="lg"
          interactive
          onRatingChange={setRating}
        />
      </div>

      {/* Name */}
      <div className="space-y-2">
        <Label htmlFor="customer-name">Your Name *</Label>
        <Input
          id="customer-name"
          value={customerName}
          onChange={(e) => setCustomerName(e.target.value)}
          placeholder="Enter your name"
          required
          maxLength={100}
        />
      </div>

      {/* Phone (Optional) */}
      <div className="space-y-2">
        <Label htmlFor="customer-phone">Phone Number (Optional)</Label>
        <Input
          id="customer-phone"
          type="tel"
          value={customerPhone}
          onChange={(e) => setCustomerPhone(e.target.value)}
          placeholder="01XXXXXXXXX"
          maxLength={15}
        />
      </div>

      {/* Review Text */}
      <div className="space-y-2">
        <Label htmlFor="review-text">Your Review</Label>
        <Textarea
          id="review-text"
          value={reviewText}
          onChange={(e) => setReviewText(e.target.value)}
          placeholder="Share your experience about this product..."
          rows={4}
          maxLength={1000}
        />
      </div>

      <Button type="submit" disabled={isPending} className="w-full sm:w-auto">
        {isPending ? (
          <>
            <Loader2 className="h-4 w-4 mr-2 animate-spin" />
            Submitting...
          </>
        ) : (
          <>
            <Send className="h-4 w-4 mr-2" />
            Submit Review
          </>
        )}
      </Button>
    </form>
  );
};

export default ReviewForm;
