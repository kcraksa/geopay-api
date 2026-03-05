import { Controller, Get, Param, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiResponse } from '@nestjs/swagger';
import { BranchesService } from './branches.service';
import { AuthGuard } from '@nestjs/passport';

@ApiTags('Branches')
@Controller('api/v1/branches')
@UseGuards(AuthGuard('jwt'))
@ApiBearerAuth('JWT')
export class BranchesController {
  constructor(private branchesService: BranchesService) {}

  @Get()
  @ApiOperation({ summary: 'Get all active branches' })
  @ApiResponse({ status: 200, description: 'List of active branches retrieved' })
  async getActiveBranches() {
    return this.branchesService.getActiveBranches();
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get branch details by ID' })
  @ApiResponse({ status: 200, description: 'Branch details retrieved' })
  @ApiResponse({ status: 404, description: 'Branch not found' })
  async getBranch(@Param('id') id: string) {
    return this.branchesService.getBranchById(id);
  }
}
