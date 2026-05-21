import { Controller, Get, Post, Patch, Delete, Body, Param, Query, HttpCode, UseGuards } from '@nestjs/common';
import { FuelService } from './fuel.service';
import { CreateFuelDto } from './dto/create-fuel.dto';
import { UpdateFuelDto } from './dto/update-fuel.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';

@Controller('fuel')
@UseGuards(JwtAuthGuard, RolesGuard)
export class FuelController {
  constructor(private readonly fuelService: FuelService) {}

  @Get()
  findAll(@CurrentUser() user: any, @Query('vehicleId') vehicleId?: string) {
    return this.fuelService.findAll(user, vehicleId);
  }

  @Get('stats')
  getStats(@CurrentUser() user: any) {
    return this.fuelService.getStats(user);
  }

  @Get(':id')
  findOne(@Param('id') id: string, @CurrentUser() user: any) {
    return this.fuelService.findOne(id, user);
  }

  @Post()
  create(@Body() dto: CreateFuelDto, @CurrentUser() user: any) {
    return this.fuelService.create(dto, user);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() dto: UpdateFuelDto, @CurrentUser() user: any) {
    return this.fuelService.update(id, dto, user);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(@Param('id') id: string, @CurrentUser() user: any) {
    return this.fuelService.remove(id, user);
  }
}
