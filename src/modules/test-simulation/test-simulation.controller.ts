import { Controller, Post, Body, BadRequestException } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBody } from '@nestjs/swagger';
import { PaymentsService } from '../payments/payments.service';

interface SimulatePaymentDto {
  paymentIntentId: string;
}

@ApiTags('Test Simulation')
@Controller('api/v1/test')
export class TestSimulationController {
  constructor(private paymentsService: PaymentsService) {}

  /**
   * TEST ENDPOINT: Simulate payment success
   * Never enable in production
   */
  @Post('simulate-payment-success')
  @ApiOperation({ summary: 'Simulate successful Stripe payment' })
  @ApiBody({
    description: 'Payment intent ID',
    schema: {
      example: { paymentIntentId: 'pi_test123456' },
    },
  })
  @ApiResponse({ status: 200, description: 'Payment simulated successfully' })
  @ApiResponse({ status: 400, description: 'Test endpoints disabled in production or payment not found' })
  async simulatePaymentSuccess(@Body() dto: SimulatePaymentDto) {
    if (process.env.NODE_ENV === 'production') {
      throw new BadRequestException('Test endpoints disabled in production');
    }

    if (!dto || !dto.paymentIntentId) {
      throw new BadRequestException('paymentIntentId is required in request body');
    }

    try {
      const result = await this.paymentsService.simulatePaymentSuccess(dto.paymentIntentId);
      return { message: 'Payment marked as succeeded', data: result };
    } catch (error) {
      throw new BadRequestException(error.message);
    }
  }

  /**
   * TEST ENDPOINT: Simulate payment failure
   * Never enable in production
   */
  @Post('simulate-payment-failed')
  @ApiOperation({ summary: 'Simulate failed Stripe payment' })
  @ApiBody({
    description: 'Payment intent ID',
    schema: {
      example: { paymentIntentId: 'pi_test123456' },
    },
  })
  @ApiResponse({ status: 200, description: 'Payment simulated as failed' })
  @ApiResponse({ status: 400, description: 'Test endpoints disabled in production or payment not found' })
  async simulatePaymentFailed(@Body() dto: SimulatePaymentDto) {
    if (process.env.NODE_ENV === 'production') {
      throw new BadRequestException('Test endpoints disabled in production');
    }

    if (!dto || !dto.paymentIntentId) {
      throw new BadRequestException('paymentIntentId is required in request body');
    }

    try {
      const result = await this.paymentsService.simulatePaymentFailed(dto.paymentIntentId);
      return { message: 'Payment marked as failed', data: result };
    } catch (error) {
      throw new BadRequestException(error.message);
    }
  }
}
