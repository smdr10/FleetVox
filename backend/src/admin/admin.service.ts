import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Role, UserStatus, VehicleStatus } from '@prisma/client';

@Injectable()
export class AdminService {
  constructor(private readonly prisma: PrismaService) {}

  // ── Overview global (nouveaux KPIs Phase 5) ───────────────────────────────
  async getOverview() {
    const now = new Date();
    const twelveMonthsAgo = new Date(now);
    twelveMonthsAgo.setMonth(twelveMonthsAgo.getMonth() - 11);
    twelveMonthsAgo.setDate(1);
    twelveMonthsAgo.setHours(0, 0, 0, 0);

    const [
      fmTotal,
      fmActive,
      fmPendingVerification,
      fmSuspended,
      driverTotal,
      driverActive,
      driverPendingInvitation,
      vehiclesByStatus,
      subscriptionsByPlan,
      subscriptionsTrial,
      totalFMs,
    ] = await Promise.all([
      this.prisma.user.count({ where: { role: Role.FLEET_MANAGER } }),
      this.prisma.user.count({ where: { role: Role.FLEET_MANAGER, status: UserStatus.ACTIVE } }),
      this.prisma.user.count({ where: { role: Role.FLEET_MANAGER, status: UserStatus.PENDING_VERIFICATION } }),
      this.prisma.user.count({ where: { role: Role.FLEET_MANAGER, status: UserStatus.SUSPENDED } }),
      this.prisma.user.count({ where: { role: Role.DRIVER } }),
      this.prisma.user.count({ where: { role: Role.DRIVER, status: UserStatus.ACTIVE } }),
      this.prisma.user.count({ where: { role: Role.DRIVER, status: UserStatus.PENDING_INVITATION } }),
      this.prisma.vehicle.groupBy({ by: ['status'], _count: { id: true } }),
      this.prisma.subscription.groupBy({ by: ['plan'], _count: { id: true } }),
      this.prisma.subscription.count({ where: { status: 'TRIAL' } }),
      this.prisma.user.count({ where: { role: Role.FLEET_MANAGER } }),
    ]);

    // MRR = somme par company de (véhicules ACTIFS × pricePerVehicle de l'abonnement)
    const companiesForMrr = await this.prisma.company.findMany({
      include: {
        subscription: { select: { pricePerVehicle: true } },
        _count: { select: { vehicles: { where: { status: VehicleStatus.ACTIVE } } } },
      },
    });
    const mrr = +companiesForMrr
      .reduce((sum, c) => sum + ((c.subscription?.pricePerVehicle ?? 0) * c._count.vehicles), 0)
      .toFixed(2);

    // Inscriptions des 12 derniers mois (FM uniquement)
    const monthlyRegs: { month: string; count: number }[] = await this.prisma.$queryRaw`
      SELECT TO_CHAR(DATE_TRUNC('month', "createdAt"), 'YYYY-MM') AS month,
             COUNT(*)::int AS count
      FROM   users
      WHERE  "createdAt" >= ${twelveMonthsAgo}
        AND  role = 'FLEET_MANAGER'
      GROUP  BY DATE_TRUNC('month', "createdAt")
      ORDER  BY month ASC
    `;

    // Taux de conversion : FMs actifs / total FMs
    const conversionRate = fmTotal > 0 ? Math.round((fmActive / fmTotal) * 100) : 0;

    // Taux d'acceptation invitations conducteurs
    const totalInvited = driverActive + driverPendingInvitation;
    const acceptanceRate = totalInvited > 0 ? Math.round((driverActive / totalInvited) * 100) : 0;

    const vehicleMap: Record<string, number> = {};
    for (const row of vehiclesByStatus) vehicleMap[row.status] = row._count.id;

    const planMap: Record<string, number> = {};
    for (const row of subscriptionsByPlan) planMap[row.plan] = row._count.id;

    return {
      fleetManagers: {
        total:               fmTotal,
        active:              fmActive,
        pendingVerification: fmPendingVerification,
        suspended:           fmSuspended,
      },
      drivers: {
        total:             driverTotal,
        active:            driverActive,
        pendingInvitation: driverPendingInvitation,
        avgPerFM:          totalFMs > 0 ? +(driverTotal / totalFMs).toFixed(1) : 0,
      },
      vehicles: {
        total:      Object.values(vehicleMap).reduce((a, b) => a + b, 0),
        byStatus:   vehicleMap,
      },
      subscriptions: {
        byPlan:  planMap,
        trial:   subscriptionsTrial,
        mrr,
      },
      registrationsLast12Months: monthlyRegs,
      conversionRate,
      acceptanceRate,
    };
  }

  // ── Liste Fleet Managers enrichie ────────────────────────────────────────
  async getFleetManagers() {
    const users = await this.prisma.user.findMany({
      where:   { role: Role.FLEET_MANAGER },
      include: {
        company: {
          include: {
            subscription: { select: { plan: true, status: true, pricePerVehicle: true, vehicleLimit: true } },
            _count: { select: { vehicles: true, drivers: true } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return users.map(u => {
      const co  = u.company;
      const sub = co?.subscription;
      const vehicleCount = co?._count.vehicles ?? 0;
      return {
        id:            u.id,
        firstName:     u.firstName,
        lastName:      u.lastName,
        email:         u.email,
        status:        u.status,
        createdAt:     u.createdAt,
        lastLoginAt:   u.lastLoginAt,
        company: co ? {
          id:          co.id,
          name:        co.name,
          siret:       co.siret,
        } : null,
        driverCount:   co?._count.drivers ?? 0,
        vehicleCount,
        subscription:  sub ?? null,
        mrr:           sub ? +(sub.pricePerVehicle * vehicleCount).toFixed(2) : 0,
      };
    });
  }

  // ── Détail d'une organisation ─────────────────────────────────────────────
  async getFleetManagerDetail(userId: string) {
    const user = await this.prisma.user.findFirst({
      where:   { id: userId, role: Role.FLEET_MANAGER },
      include: {
        company: {
          include: {
            subscription: true,
            vehicles: {
              select: { id: true, vehicleNumber: true, licensePlate: true, brand: true, model: true, status: true },
              orderBy: { createdAt: 'desc' },
            },
            drivers: {
              select: { id: true, firstName: true, lastName: true, email: true, status: true },
              orderBy: { lastName: 'asc' },
            },
          },
        },
      },
    });
    if (!user) throw new NotFoundException('Fleet Manager introuvable');

    const co  = user.company;
    const sub = co?.subscription;
    const activeVehicles = co?.vehicles.filter(v => v.status === 'ACTIVE').length ?? 0;

    return {
      id:          user.id,
      firstName:   user.firstName,
      lastName:    user.lastName,
      email:       user.email,
      status:      user.status,
      createdAt:   user.createdAt,
      lastLoginAt: user.lastLoginAt,
      company: co ? {
        id:      co.id,
        name:    co.name,
        siret:   co.siret,
        email:   co.email,
        phone:   co.phone,
        address: co.address,
        city:    co.city,
        country: co.country,
      } : null,
      subscription: sub ?? null,
      vehicles:     co?.vehicles ?? [],
      drivers:      co?.drivers  ?? [],
      mrr:          sub ? +(sub.pricePerVehicle * activeVehicles).toFixed(2) : 0,
    };
  }

  // ── Suspendre / Réactiver un compte ──────────────────────────────────────
  async updateUserStatus(userId: string, status: 'ACTIVE' | 'SUSPENDED') {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundException('Utilisateur introuvable');
    if (user.role === Role.ADMIN) throw new BadRequestException('Impossible de modifier le statut d\'un administrateur');
    if (!['ACTIVE', 'SUSPENDED'].includes(status)) throw new BadRequestException('Statut invalide (ACTIVE | SUSPENDED)');

    const updated = await this.prisma.user.update({
      where: { id: userId },
      data:  { status: status as UserStatus },
      select: { id: true, email: true, status: true, role: true },
    });
    return updated;
  }

  // ── Anciens endpoints (compatibilité frontend existant) ───────────────────
  async getStats() {
    const [totalCompanies, totalFleetManagers, totalDrivers, totalVehicles, totalInvoices] =
      await Promise.all([
        this.prisma.company.count(),
        this.prisma.user.count({ where: { role: Role.FLEET_MANAGER } }),
        this.prisma.driver.count(),
        this.prisma.vehicle.count(),
        this.prisma.invoice.count(),
      ]);

    const companiesForRev = await this.prisma.company.findMany({
      include: {
        subscription: { select: { pricePerVehicle: true } },
        _count: { select: { vehicles: { where: { status: VehicleStatus.ACTIVE } } } },
      },
    });
    const monthlyRevenue = +companiesForRev
      .reduce((sum, c) => sum + ((c.subscription?.pricePerVehicle ?? c.pricePerVehicle) * c._count.vehicles), 0)
      .toFixed(2);

    return { totalCompanies, totalFleetManagers, totalDrivers, totalVehicles, totalInvoices, monthlyRevenue };
  }

  async getCompanies() {
    const companies = await this.prisma.company.findMany({
      include: {
        subscription: { select: { plan: true, pricePerVehicle: true } },
        _count: { select: { vehicles: true, drivers: true } },
        users:  {
          where:  { role: Role.FLEET_MANAGER },
          select: { id: true, firstName: true, lastName: true, email: true, createdAt: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return companies.map(c => ({
      id:              c.id,
      name:            c.name,
      siret:           c.siret,
      email:           c.email,
      plan:            c.subscription?.plan ?? c.plan,
      pricePerVehicle: c.subscription?.pricePerVehicle ?? c.pricePerVehicle,
      maxVehicles:     c.maxVehicles,
      createdAt:       c.createdAt,
      fleetManagers:   c.users,
      vehicleCount:    c._count.vehicles,
      driverCount:     c._count.drivers,
      monthlyRevenue:  +((c.subscription?.pricePerVehicle ?? c.pricePerVehicle) * c._count.vehicles).toFixed(2),
    }));
  }
}
