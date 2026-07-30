import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { User, VehicleStatus, SubscriptionPlan, SubscriptionStatus } from '@prisma/client';
import { ChangePlanDto } from './dto/change-plan.dto';
import { PLAN_CONFIG, PLAN_LABELS } from './subscription.constants';

type RequestingUser = Pick<User, 'id' | 'role'> & { companyId: string };

@Injectable()
export class SubscriptionService {
  constructor(private readonly prisma: PrismaService) {}

  async getSubscription(requester: RequestingUser) {
    const sub = await this.prisma.subscription.findUnique({
      where: { companyId: requester.companyId },
    });
    if (!sub) throw new NotFoundException('Aucun abonnement trouvé pour cette entreprise');

    const vehiclesUsed = await this.prisma.vehicle.count({
      where: { companyId: requester.companyId, status: VehicleStatus.ACTIVE },
    });

    const vehicleLimit   = sub.vehicleLimit;
    const usagePercent   = vehicleLimit ? Math.round((vehiclesUsed / vehicleLimit) * 100) : null;
    const monthlyEstimate = Math.round(vehiclesUsed * sub.pricePerVehicle * 100) / 100;

    let trialDaysLeft: number | null = null;
    if (sub.status === SubscriptionStatus.TRIAL && sub.trialEndsAt) {
      const diff = sub.trialEndsAt.getTime() - Date.now();
      trialDaysLeft = Math.max(0, Math.ceil(diff / 86400000));
    }

    return {
      id:              sub.id,
      plan:            sub.plan,
      planLabel:       PLAN_LABELS[sub.plan],
      status:          sub.status,
      pricePerVehicle: sub.pricePerVehicle,
      vehicleLimit,
      vehiclesUsed,
      usagePercent,
      trialEndsAt:     sub.trialEndsAt,
      trialDaysLeft,
      startDate:       sub.startDate,
      endDate:         sub.endDate,
      monthlyEstimate,
    };
  }

  getPlans() {
    return Object.entries(PLAN_CONFIG).map(([plan, config]) => ({
      plan:            plan as SubscriptionPlan,
      label:           PLAN_LABELS[plan as SubscriptionPlan],
      pricePerVehicle: config.pricePerVehicle,
      vehicleLimit:    config.vehicleLimit,
      priceLabel:      config.pricePerVehicle > 0
                         ? `${config.pricePerVehicle} €/véhicule/mois`
                         : 'Sur devis',
      limitLabel:      config.vehicleLimit ? `${config.vehicleLimit} véhicules max` : 'Illimité',
    }));
  }

  async changePlan(dto: ChangePlanDto, requester: RequestingUser) {
    const sub = await this.prisma.subscription.findUnique({
      where: { companyId: requester.companyId },
    });
    if (!sub) throw new NotFoundException('Aucun abonnement trouvé');

    const targetConfig = PLAN_CONFIG[dto.plan];
    if (!targetConfig) throw new BadRequestException('Plan inconnu');

    // Vérification downgrade : compte les véhicules actifs
    if (targetConfig.vehicleLimit !== null) {
      const vehiclesUsed = await this.prisma.vehicle.count({
        where: { companyId: requester.companyId, status: VehicleStatus.ACTIVE },
      });
      if (vehiclesUsed > targetConfig.vehicleLimit) {
        const excess = vehiclesUsed - targetConfig.vehicleLimit;
        throw new ForbiddenException(
          `Downgrade impossible : vous avez ${vehiclesUsed} véhicules actifs, ` +
          `le plan ${PLAN_LABELS[dto.plan]} en limite ${targetConfig.vehicleLimit}. ` +
          `Retirez au moins ${excess} véhicule${excess > 1 ? 's' : ''} avant de changer de plan.`,
        );
      }
    }

    const updated = await this.prisma.subscription.update({
      where: { companyId: requester.companyId },
      data: {
        plan:            dto.plan,
        status:          SubscriptionStatus.ACTIVE,
        pricePerVehicle: targetConfig.pricePerVehicle,
        vehicleLimit:    targetConfig.vehicleLimit,
        trialEndsAt:     null,
      },
    });

    return {
      message:         `Plan changé vers ${PLAN_LABELS[dto.plan]}`,
      plan:            updated.plan,
      pricePerVehicle: updated.pricePerVehicle,
      vehicleLimit:    updated.vehicleLimit,
    };
  }
}
