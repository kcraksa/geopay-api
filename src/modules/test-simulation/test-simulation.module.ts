import { Module } from '@nestjs/common';
import { TestSimulationController } from './test-simulation.controller';
import { PaymentsModule } from '../payments/payments.module';

@Module({
  imports: [PaymentsModule],
  controllers: [TestSimulationController],
})
export class TestSimulationModule {}
