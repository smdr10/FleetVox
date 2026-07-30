import { SubscriptionPlan } from '@prisma/client';

export const PLAN_CONFIG: Record<SubscriptionPlan, { pricePerVehicle: number; vehicleLimit: number | null }> = {
  [SubscriptionPlan.STARTER]:    { pricePerVehicle: 15, vehicleLimit: 10   },
  [SubscriptionPlan.PRO]:        { pricePerVehicle: 25, vehicleLimit: 50   },
  [SubscriptionPlan.ENTERPRISE]: { pricePerVehicle: 0,  vehicleLimit: null },
};

export const PLAN_LABELS: Record<SubscriptionPlan, string> = {
  [SubscriptionPlan.STARTER]:    'Starter',
  [SubscriptionPlan.PRO]:        'Pro',
  [SubscriptionPlan.ENTERPRISE]: 'Enterprise',
};
