import { Module } from '@nestjs/common';
import { BookingsController } from './bookings.controller';
import { BookingsService } from './bookings.service';
import { DatabaseModule } from '@/shared/database/database.module';
import { GoogleMapsModule } from '@/shared/google-maps/google-maps.module';
import { BranchesModule } from '../branches/branches.module';
import { PricingModule } from '../pricing/pricing.module';

@Module({
  imports: [DatabaseModule, GoogleMapsModule, BranchesModule, PricingModule],
  controllers: [BookingsController],
  providers: [BookingsService],
  exports: [BookingsService],
})
export class BookingsModule {}
