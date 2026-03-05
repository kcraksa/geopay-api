import { Injectable, BadRequestException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@/shared/database/prisma.service';
import { GoogleMapsService } from '@/shared/google-maps/google-maps.service';
import { BranchesService } from '../branches/branches.service';
import { PricingService } from '../pricing/pricing.service';
import { CreateBookingDto } from './dtos';
import Stripe from 'stripe';

@Injectable()
export class BookingsService {
  private stripe: Stripe;

  constructor(
    private prisma: PrismaService,
    private googleMapsService: GoogleMapsService,
    private branchesService: BranchesService,
    private pricingService: PricingService,
  ) {
    this.stripe = new Stripe(process.env.STRIPE_SECRET_KEY!);
  }

  /**
   * Core booking flow
   * 1. Validate user (JWT) - handled by controller guard
   * 2. Fetch Google Place coordinates (cached if available)
   * 3. Find nearest valid branch within service radius
   * 4. Calculate dynamic price from DB
   * 5. Create Stripe PaymentIntent
   * 6. Create Booking + Payment in atomic transaction
   */
  async createBooking(userId: string, dto: CreateBookingDto) {
    // Step 1: Get place coordinates using Google Maps API or geocoding
    const placeCoords = await this.getPlaceCoordinates(dto);

    // Step 2: Find nearest branch
    const nearestBranch = await this.branchesService.findNearestBranch(
      placeCoords.lat,
      placeCoords.lng,
      50, // max search distance
    );

    if (!nearestBranch) {
      throw new BadRequestException('No service available for this location');
    }

    // Step 3: Calculate distance from branch to destination
    const distance = this.calculateDistance(
      nearestBranch.latitude,
      nearestBranch.longitude,
      placeCoords.lat,
      placeCoords.lng,
    );

    // Step 4: Calculate price from pricing tiers (NO HARDCODING)
    const price = await this.pricingService.calculatePrice(distance, nearestBranch.id);

    // Step 5: Create Stripe PaymentIntent
    const paymentIntent = await this.stripe.paymentIntents.create({
      amount: price,
      currency: 'usd',
      metadata: {
        userId,
        googlePlaceId: placeCoords.placeId,
        branchId: nearestBranch.id,
      },
    });

    // Step 6: Atomic transaction - create Booking + Payment
    const result = await this.prisma.$transaction(async (prisma: any) => {
      const booking = await prisma.booking.create({
        data: {
          userId,
          branchId: nearestBranch.id,
          googlePlaceId: placeCoords.placeId,
          destinationLat: placeCoords.lat,
          destinationLng: placeCoords.lng,
          distanceKm: distance,
          priceTotal: price,
          stripePaymentIntentId: paymentIntent.id,
          status: 'PENDING',
        },
      });

      const payment = await prisma.payment.create({
        data: {
          bookingId: booking.id,
          stripePaymentIntentId: paymentIntent.id,
          amount: price,
          currency: 'usd',
          status: 'PENDING',
          rawPayload: paymentIntent,
        },
      });

      return { booking, payment, paymentIntent };
    });

    return {
      bookingId: result.booking.id,
      clientSecret: result.paymentIntent.client_secret,
      amount: price,
      distance,
      branch: nearestBranch.name,
    };
  }

  async getBookingById(id: string, userId: string) {
    const booking = await this.prisma.booking.findFirst({
      where: {
        id,
        userId,
      },
      include: {
        payment: true,
      },
    });

    if (!booking) {
      throw new NotFoundException('Booking not found');
    }

    return booking;
  }

  async getBookingsByUser(userId: string) {
    return this.prisma.booking.findMany({
      where: { userId },
      include: { payment: true },
      orderBy: { createdAt: 'desc' },
    });
  }

  /**
   * Get place coordinates using Google Maps API
   * Supports both Google Place ID and address
   */
  private async getPlaceCoordinates(dto: CreateBookingDto) {
    if (dto.googlePlaceId) {
      // Use Google Place ID
      return this.googleMapsService.getPlaceCoordinates(dto.googlePlaceId);
    } else if (dto.address) {
      // Geocode the address
      return this.googleMapsService.geocodeAddress(dto.address);
    } else {
      // If coordinates are provided directly, use them (with validation)
      if (
        dto.destinationLat !== undefined &&
        dto.destinationLng !== undefined &&
        typeof dto.destinationLat === 'number' &&
        typeof dto.destinationLng === 'number'
      ) {
        return {
          lat: dto.destinationLat,
          lng: dto.destinationLng,
          placeId: 'direct-coordinates',
          formattedAddress: 'Direct coordinates',
        };
      }

      throw new BadRequestException(
        'Either googlePlaceId, address, or coordinates (destinationLat/destinationLng) must be provided',
      );
    }
  }

  /**
   * Simple distance calculation (same as branches)
   */
  private calculateDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
    const R = 6371;
    const dLat = this.toRad(lat2 - lat1);
    const dLon = this.toRad(lon2 - lon1);
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(this.toRad(lat1)) * Math.cos(this.toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  }

  private toRad(deg: number): number {
    return deg * (Math.PI / 180);
  }
}
