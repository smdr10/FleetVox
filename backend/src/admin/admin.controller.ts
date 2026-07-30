import { Controller, Get, Patch, Param, Body, UseGuards } from '@nestjs/common';
import { AdminService } from './admin.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { Role } from '@prisma/client';

@Controller('admin')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN)
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  @Get('overview')
  getOverview() {
    return this.adminService.getOverview();
  }

  @Get('fleet-managers')
  getFleetManagers() {
    return this.adminService.getFleetManagers();
  }

  @Get('fleet-managers/:id')
  getFleetManagerDetail(@Param('id') id: string) {
    return this.adminService.getFleetManagerDetail(id);
  }

  @Patch('users/:id/status')
  updateUserStatus(@Param('id') id: string, @Body() body: { status: 'ACTIVE' | 'SUSPENDED' }) {
    return this.adminService.updateUserStatus(id, body.status);
  }

  // Compatibilité frontend existant
  @Get('stats')
  getStats() {
    return this.adminService.getStats();
  }

  @Get('companies')
  getCompanies() {
    return this.adminService.getCompanies();
  }
}
