import { Controller, Get, Post, Delete, Body, Param, HttpCode, UseGuards } from '@nestjs/common';
import { DriverEventsService } from './driver-events.service';
import { CreateDriverEventDto } from './dto/create-driver-event.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Role } from '@prisma/client';

@Controller('driver-events')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN, Role.FLEET_MANAGER, Role.DRIVER)
export class DriverEventsController {
  constructor(private readonly driverEventsService: DriverEventsService) {}

  @Get()
  findAll(@CurrentUser() user: any) {
    return this.driverEventsService.findAll(user);
  }

  @Post()
  @Roles(Role.ADMIN, Role.FLEET_MANAGER)
  create(@Body() dto: CreateDriverEventDto, @CurrentUser() user: any) {
    return this.driverEventsService.create(dto, user);
  }

  @Delete(':id')
  @HttpCode(204)
  @Roles(Role.ADMIN, Role.FLEET_MANAGER)
  remove(@Param('id') id: string, @CurrentUser() user: any) {
    return this.driverEventsService.remove(id, user);
  }
}
