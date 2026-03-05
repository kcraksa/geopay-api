import { Injectable, BadRequestException } from '@nestjs/common';
import { PrismaService } from '@/shared/database/prisma.service';

/**
 * CRITICAL: Payment Synchronization Service
 *
 * This service implements idempotent payment synchronization with three layers:
 * 1. Stripe Event Deduplication (prevent duplicate webhook processing)
 * 2. Atomic DB Transactions (all-or-nothing state updates)
 * 3. Unique Constraints (prevent duplicate charges)
 */
@Injectable()
export class PaymentsService {
  constructor(private prisma: PrismaService) {}

  /**
   * Process Stripe webhook event - IDEMPOTENT
   *
   * Key invariants:
   * - stripe_event_id is unique → prevents duplicate processing
   * - Transaction ensures booking + payment update together
   * - If webhook is retried, idempotency check short-circuits early
   */
  async processStripeEvent(eventId: string, eventData: any) {
    // 1. Check if event already processed (IDEMPOTENCY)
    const existingEvent = await this.prisma.stripeEvent.findUnique({
      where: { stripeEventId: eventId },
    });

    if (existingEvent) {
      // Already processed - safe to return success
      console.log(`✅ Event ${eventId} already processed, skipping...`);
      return { success: true, message: 'Event already processed' };
    }

    // 2. Determine status based on event type
    const eventType = eventData.type;
    let paymentStatus: 'SUCCEEDED' | 'FAILED' | null = null;

    if (eventType === 'payment_intent.succeeded') {
      paymentStatus = 'SUCCEEDED';
    } else if (eventType === 'payment_intent.payment_failed') {
      paymentStatus = 'FAILED';
    } else {
      return { success: false, message: `Unhandled event type: ${eventType}` };
    }

    // 3. Atomic transaction: Record event + Update payment + Update booking
    try {
      const result = await this.prisma.$transaction(async (prisma) => {
        // Step 1: Record event FIRST (prevent duplicate processing if transaction fails later)
        const stripeEvent = await prisma.stripeEvent.create({
          data: {
            stripeEventId: eventId,
            eventType,
            payload: eventData,
          },
        });

        // Step 2: Get payment by stripe_payment_intent_id
        const paymentIntentId = eventData.data.object.id;
        const payment = await prisma.payment.findUnique({
          where: { stripePaymentIntentId: paymentIntentId },
        });

        if (!payment) {
          throw new BadRequestException(`Payment intent ${paymentIntentId} not found`);
        }

        // Step 3: Update payment status
        const updatedPayment = await prisma.payment.update({
          where: { id: payment.id },
          data: {
            status: paymentStatus,
            rawPayload: eventData.data.object,
          },
        });

        // Step 4: Update booking status to match
        const bookingStatus = paymentStatus === 'SUCCEEDED' ? 'PAID' : 'FAILED';
        const updatedBooking = await prisma.booking.update({
          where: { id: payment.bookingId },
          data: { status: bookingStatus },
        });

        return { stripeEvent, payment: updatedPayment, booking: updatedBooking };
      });

      console.log(`✅ Event ${eventId} processed successfully - ${paymentStatus}`);
      return { success: true, message: 'Event processed', data: result };
    } catch (error) {
      console.error(`❌ Error processing event ${eventId}:`, error);
      throw error;
    }
  }

  /**
   * Get payment status by booking ID
   */
  async getPaymentByBookingId(bookingId: string) {
    return this.prisma.payment.findUnique({
      where: { bookingId },
    });
  }

  /**
   * Get payment status by Stripe PaymentIntent ID
   */
  async getPaymentByPaymentIntentId(paymentIntentId: string) {
    return this.prisma.payment.findUnique({
      where: { stripePaymentIntentId: paymentIntentId },
    });
  }

  /**
   * Manual simulation: Mark payment as succeeded
   * (used for testing without Stripe webhook)
   */
  async simulatePaymentSuccess(paymentIntentId: string) {
    const payment = await this.getPaymentByPaymentIntentId(paymentIntentId);
    if (!payment) {
      throw new BadRequestException('Payment not found');
    }

    return this.prisma.$transaction(async (prisma) => {
      const updatedPayment = await prisma.payment.update({
        where: { id: payment.id },
        data: { status: 'SUCCEEDED' },
      });

      const updatedBooking = await prisma.booking.update({
        where: { id: payment.bookingId },
        data: { status: 'PAID' },
      });

      return { payment: updatedPayment, booking: updatedBooking };
    });
  }

  /**
   * Manual simulation: Mark payment as failed
   */
  async simulatePaymentFailed(paymentIntentId: string) {
    const payment = await this.getPaymentByPaymentIntentId(paymentIntentId);
    if (!payment) {
      throw new BadRequestException('Payment not found');
    }

    return this.prisma.$transaction(async (prisma) => {
      const updatedPayment = await prisma.payment.update({
        where: { id: payment.id },
        data: { status: 'FAILED' },
      });

      const updatedBooking = await prisma.booking.update({
        where: { id: payment.bookingId },
        data: { status: 'FAILED' },
      });

      return { payment: updatedPayment, booking: updatedBooking };
    });
  }
}
