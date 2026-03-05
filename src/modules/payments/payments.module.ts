import { Module } from '@nestjs/common';
import { PaymentsService } from './payments.service';
import { DatabaseModule } from '@/shared/database/database.module';

@Module({
  imports: [DatabaseModule],
  providers: [PaymentsService],
  exports: [PaymentsService],
})
export class PaymentsModule {}
