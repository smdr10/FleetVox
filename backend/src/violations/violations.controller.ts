import { Controller, Get, Post, Patch, Delete, Body, Param, Query, HttpCode, UseGuards } from '@nestjs/common';
import { ViolationsService } from './violations.service';
import { CreateViolationDto } from './dto/create-violation.dto';
import { UpdateViolationDto } from './dto/update-violation.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Role } from '@prisma/client';

@Controller('violations')
@UseGuards(JwtAuthGuard, RolesGuard)
export class ViolationsController {
  constructor(private readonly violationsService: ViolationsService) {}

  @Get()
  findAll(
    @CurrentUser() user: any,
    @Query('vehicleId') vehicleId?: string,
    @Query('driverId')  driverId?: string,
    @Query('status')    status?: string,
  ) {
    return this.violationsService.findAll(user, vehicleId, driverId, status);
  }

  @Get(':id')
  findOne(@Param('id') id: string, @CurrentUser() user: any) {
    return this.violationsService.findOne(id, user);
  }

  @Post()
  @Roles(Role.ADMIN, Role.FLEET_MANAGER)
  create(@Body() dto: CreateViolationDto, @CurrentUser() user: any) {
    return this.violationsService.create(dto, user);
  }

  @Patch(':id')
  @Roles(Role.ADMIN, Role.FLEET_MANAGER)
  update(@Param('id') id: string, @Body() dto: UpdateViolationDto, @CurrentUser() user: any) {
    return this.violationsService.update(id, dto, user);
  }

  @Delete(':id')
  @HttpCode(204)
  @Roles(Role.ADMIN, Role.FLEET_MANAGER)
  remove(@Param('id') id: string, @CurrentUser() user: any) {
    return this.violationsService.remove(id, user);
  }
}
