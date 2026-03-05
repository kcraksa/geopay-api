import { Injectable, BadRequestException } from '@nestjs/common';
import { PrismaService } from '@/shared/database/prisma.service';

@Injectable()
export class PricingService {
  constructor(private prisma: PrismaService) {}

  /**
   * Calculate price based on distance and applicable pricing tiers
   * NO HARDCODING - all pricing rules come from database
   * Priority: branch-specific tier > global tier (branchId = null)
   */
  async calculatePrice(distanceKm: number, branchId?: string): Promise<number> {
    // Step 1: Try to find branch-specific pricing tier
    let tier = null;
    if (branchId) {
      tier = await this.prisma.pricingTier.findFirst({
        where: {
          branchId: branchId,
          minDistanceKm: { lte: distanceKm },
          maxDistanceKm: { gte: distanceKm },
        },
      });
    }

    // Step 2: Fallback to global pricing tier if branch-specific not found
    if (!tier) {
      tier = await this.prisma.pricingTier.findFirst({
        where: {
          branchId: null, // global pricing
          minDistanceKm: { lte: distanceKm },
          maxDistanceKm: { gte: distanceKm },
        },
      });
    }

    if (!tier) {
      throw new BadRequestException(
        `No pricing tier found for distance ${distanceKm}km in branch ${branchId || 'global'}`,
      );
    }

    // Calculate price based on tier rules
    let price = tier.baseFee;

    if (tier.isProgressive) {
      // Progressive: add per-km fee for distance above minimum
      const additionalDistance = distanceKm - tier.minDistanceKm;
      price += Math.ceil(additionalDistance * tier.perKmFee);
    }

    return price;
  }

  /**
   * Get all active pricing tiers for a branch (or global)
   * Priority: branch-specific tiers > global tiers
   */
  async getPricingTiers(branchId?: string) {
    // Get branch-specific tiers or global tiers
    const tiers = await this.prisma.pricingTier.findMany({
      where: {
        branchId: branchId || null,
      },
      orderBy: { minDistanceKm: 'asc' },
    });

    // If branch-specific tiers not found and branchId provided, fallback to global
    if (tiers.length === 0 && branchId) {
      return this.prisma.pricingTier.findMany({
        where: {
          branchId: null,
        },
        orderBy: { minDistanceKm: 'asc' },
      });
    }

    return tiers;
  }
}
