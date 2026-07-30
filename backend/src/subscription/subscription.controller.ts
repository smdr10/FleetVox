import {
  Controller, Get, Patch, Body, UseGuards, HttpCode, HttpStatus,
} from '@nestjs/common';
import { SubscriptionService } from './subscription.service';
import { ChangePlanDto } from './dto/change-plan.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Role } from '@prisma/client';

@Controller('subscription')
@UseGuards(JwtAuthGuard, RolesGuard)
export class SubscriptionController {
  constructor(private readonly subscriptionService: SubscriptionService) {}

  @Get()
  @Roles(Role.FLEET_MANAGER)
  getSubscription(@CurrentUser() user: any) {
    return this.subscriptionService.getSubscription(user);
  }

  @Get('plans')
  getPlans() {
    return this.subscriptionService.getPlans();
  }

  @Patch()
  @Roles(Role.FLEET_MANAGER)
  @HttpCode(HttpStatus.OK)
  changePlan(@Body() dto: ChangePlanDto, @CurrentUser() user: any) {
    return this.subscriptionService.changePlan(dto, user);
  }
}
