import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@/shared/database/prisma.service';

@Injectable()
export class BranchesService {
  constructor(private prisma: PrismaService) {}

  async getActiveBranches() {
    return this.prisma.branch.findMany({
      where: { isActive: true },
    });
  }

  async getBranchById(id: string) {
    const branch = await this.prisma.branch.findUnique({
      where: { id },
    });

    if (!branch) {
      throw new NotFoundException('Branch not found');
    }

    return branch;
  }

  async findNearestBranch(latitude: number, longitude: number, maxDistance: number) {
    const branches = await this.getActiveBranches();

    const branchesWithDistance = branches.map((branch) => ({
      ...branch,
      distance: this.haversineDistance(latitude, longitude, branch.latitude, branch.longitude),
    }));

    // Filter by service radius
    const validBranches = branchesWithDistance.filter((b) => b.distance <= b.serviceRadiusKm);

    if (validBranches.length === 0) {
      return null;
    }

    // Return nearest
    return validBranches.reduce((nearest, current) =>
      current.distance < nearest.distance ? current : nearest,
    );
  }

  /**
   * Haversine formula to calculate distance between two coordinates
   */
  private haversineDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
    const R = 6371; // Earth radius in km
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
