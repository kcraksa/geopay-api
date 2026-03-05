import { Controller, Post, Req, BadRequestException } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { PaymentsService } from '../payments/payments.service';
import Stripe from 'stripe';

@ApiTags('Webhooks')
@Controller('api/v1/webhooks')
export class WebhooksController {
  private stripe: Stripe;

  constructor(private paymentsService: PaymentsService) {
    this.stripe = new Stripe(process.env.STRIPE_SECRET_KEY || '');
  }

  /**
   * Stripe Webhook Endpoint - IDEMPOTENT
   *
   * This endpoint:
   * 1. Verifies Stripe signature
   * 2. Checks for duplicate event processing
   * 3. Updates payment + booking atomically
   * 4. Auto-retries handled by Stripe (no manual retry needed)
   *
   * Key: Stripe will retry webhook if we don't return 200 OK
   */
  @Post('stripe')
  @ApiOperation({ summary: 'Handle Stripe webhook events' })
  @ApiResponse({ status: 200, description: 'Webhook processed successfully' })
  @ApiResponse({ status: 400, description: 'Invalid webhook signature or data' })
  async handleStripeWebhook(@Req() req: any) {
    const sig = req.headers['stripe-signature'];

    if (!sig) {
      throw new BadRequestException('Missing Stripe signature');
    }

    let event: any;

    try {
      // 1. Verify webhook signature
      event = this.stripe.webhooks.constructEvent(
        req.body,
        sig,
        process.env.STRIPE_WEBHOOK_SECRET,
      );
    } catch (error: any) {
      console.error('⚠️ Webhook signature verification failed:', error.message);
      throw new BadRequestException(`Webhook Error: ${error.message}`);
    }

    // 2. Process event (with idempotency protection)
    try {
      await this.paymentsService.processStripeEvent(event.id, event);

      // 3. Return 200 OK to acknowledge to Stripe
      return { received: true };
    } catch (error) {
      console.error('❌ Error processing webhook:', error);
      // Return error - Stripe will retry
      throw error;
    }
  }
}
