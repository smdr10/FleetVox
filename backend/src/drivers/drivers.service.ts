import {
  Injectable,
  NotFoundException,
  ConflictException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { ConfigService } from '@nestjs/config';
import { MailService } from '../mail/mail.service';
import { CreateDriverDto } from './dto/create-driver.dto';
import { UpdateDriverDto } from './dto/update-driver.dto';
import { InviteDriverDto } from './dto/invite-driver.dto';
import { Role, UserStatus } from '@prisma/client';

const DRIVER_SELECT = {
  id: true,
  firstName: true,
  lastName: true,
  email: true,
  phone: true,
  birthDate: true,
  licenseNumber: true,
  licenseCategory: true,
  licenseIssuedAt: true,
  licenseIssuedCountry: true,
  licenseExpiresAt: true,
  licensePoints: true,
  hasAdr: true,
  hasFimo: true,
  hasFcos: true,
  status: true,
  employmentType: true,
  drivingScore: true,
  drivingProfile: true,
  identityDocUrl: true,
  licenseDocUrl: true,
  userId: true,
  companyId: true,
  createdAt: true,
  updatedAt: true,
  assignedVehicle: {
    select: { id: true, vehicleNumber: true, licensePlate: true, brand: true, model: true },
  },
  user: {
    select: { id: true, email: true, firstName: true, lastName: true, role: true },
  },
};

@Injectable()
export class DriversService {
  constructor(
    private readonly prisma:  PrismaService,
    private readonly config:  ConfigService,
    private readonly mail:    MailService,
  ) {}

  async findAll(requester: any, status?: string) {
    const where: any = { companyId: requester.companyId };
    if (status) where.status = status;

    // DRIVER can only see themselves
    if (requester.role === Role.DRIVER) {
      const driver = await this.prisma.driver.findFirst({
        where: { userId: requester.id, companyId: requester.companyId },
      });
      if (!driver) return [];
      return this.prisma.driver.findMany({
        where: { id: driver.id },
        select: DRIVER_SELECT,
      });
    }

    return this.prisma.driver.findMany({ where, select: DRIVER_SELECT, orderBy: { lastName: 'asc' } });
  }

  async findOne(id: string, requester: any) {
    const driver = await this.prisma.driver.findFirst({
      where: { id, companyId: requester.companyId },
      select: DRIVER_SELECT,
    });
    if (!driver) throw new NotFoundException('Conducteur introuvable');

    if (requester.role === Role.DRIVER) {
      const me = await this.prisma.driver.findFirst({
        where: { userId: requester.id, companyId: requester.companyId },
      });
      if (!me || me.id !== id) throw new ForbiddenException();
    }

    return driver;
  }

  async create(dto: CreateDriverDto, requester: any) {
    // Email uniqueness
    const existing = await this.prisma.driver.findUnique({ where: { email: dto.email } });
    if (existing) throw new ConflictException('Cet email est déjà utilisé.');

    // License uniqueness
    const existingLic = await this.prisma.driver.findUnique({ where: { licenseNumber: dto.licenseNumber } });
    if (existingLic) throw new ConflictException('Ce numéro de permis est déjà utilisé.');

    // Validate vehicleId if provided
    if (dto.vehicleId) {
      await this.assertVehicleAvailable(dto.vehicleId, requester.companyId, null);
    }

    const { vehicleId, birthDate, licenseIssuedAt, licenseExpiresAt, ...driverData } = dto;

    const driver = await this.prisma.driver.create({
      data: {
        ...(driverData as any),
        companyId: requester.companyId,
        birthDate:        birthDate        ? new Date(birthDate)        : null,
        licenseIssuedAt:  licenseIssuedAt  ? new Date(licenseIssuedAt)  : null,
        licenseExpiresAt: licenseExpiresAt ? new Date(licenseExpiresAt) : null,
      },
      select: DRIVER_SELECT,
    });

    // Assign vehicle after driver creation
    if (vehicleId) {
      await this.prisma.vehicle.update({
        where: { id: vehicleId },
        data: { driverId: driver.id },
      });
      return this.prisma.driver.findUnique({ where: { id: driver.id }, select: DRIVER_SELECT });
    }

    return driver;
  }

  async update(id: string, dto: UpdateDriverDto, requester: any) {
    const driver = await this.prisma.driver.findFirst({
      where: { id, companyId: requester.companyId },
    });
    if (!driver) throw new NotFoundException('Conducteur introuvable');

    // Email uniqueness check (excluding self)
    if (dto.email && dto.email !== driver.email) {
      const dup = await this.prisma.driver.findFirst({
        where: { email: dto.email, id: { not: id } },
      });
      if (dup) throw new ConflictException('Cet email est déjà utilisé.');
    }

    // License uniqueness check (excluding self)
    if (dto.licenseNumber && dto.licenseNumber !== driver.licenseNumber) {
      const dup = await this.prisma.driver.findFirst({
        where: { licenseNumber: dto.licenseNumber, id: { not: id } },
      });
      if (dup) throw new ConflictException('Ce numéro de permis est déjà utilisé.');
    }

    const { vehicleId, birthDate, licenseIssuedAt, licenseExpiresAt, ...driverData } = dto;

    // Handle vehicle assignment change
    if (vehicleId !== undefined) {
      await this.prisma.vehicle.updateMany({
        where: { driverId: id },
        data: { driverId: null },
      });
      if (vehicleId) {
        await this.assertVehicleAvailable(vehicleId, requester.companyId, id);
        await this.prisma.vehicle.update({
          where: { id: vehicleId },
          data: { driverId: id },
        });
      }
    }

    return this.prisma.driver.update({
      where: { id },
      data: {
        ...(driverData as any),
        ...(birthDate        !== undefined && { birthDate:        birthDate        ? new Date(birthDate)        : null }),
        ...(licenseIssuedAt  !== undefined && { licenseIssuedAt:  licenseIssuedAt  ? new Date(licenseIssuedAt)  : null }),
        ...(licenseExpiresAt !== undefined && { licenseExpiresAt: licenseExpiresAt ? new Date(licenseExpiresAt) : null }),
      },
      select: DRIVER_SELECT,
    });
  }

  async remove(id: string, requester: any) {
    const driver = await this.prisma.driver.findFirst({
      where: { id, companyId: requester.companyId },
    });
    if (!driver) throw new NotFoundException('Conducteur introuvable');

    // Unassign from vehicle before deletion
    await this.prisma.vehicle.updateMany({
      where: { driverId: id },
      data: { driverId: null },
    });

    await this.prisma.driver.delete({ where: { id } });
  }

  async updateDocumentUrls(
    id: string,
    requester: any,
    urls: { identityDocUrl?: string; licenseDocUrl?: string },
  ) {
    const driver = await this.prisma.driver.findFirst({
      where: { id, companyId: requester.companyId },
    });
    if (!driver) throw new NotFoundException('Conducteur introuvable');

    return this.prisma.driver.update({
      where: { id },
      data: { ...urls },
      select: DRIVER_SELECT,
    });
  }

  async inviteDriver(driverId: string, requester: any) {
    const driver = await this.prisma.driver.findFirst({
      where:   { id: driverId, companyId: requester.companyId },
      include: { user: { select: { id: true, status: true } } },
    });
    if (!driver) throw new NotFoundException('Conducteur introuvable');

    if (driver.userId && driver.user?.status === UserStatus.ACTIVE) {
      throw new BadRequestException('Ce conducteur a déjà un compte actif.');
    }

    const token  = crypto.randomUUID();
    const expiry = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 jours

    if (driver.userId) {
      // User déjà créé (PENDING_INVITATION) — on renouvelle juste le token
      await this.prisma.user.update({
        where: { id: driver.userId },
        data:  { invitationToken: token, invitationExpiry: expiry },
      });
    } else {
      // Vérifier si un User existe déjà avec cet email (tentative précédente)
      const existingUser = await this.prisma.user.findUnique({ where: { email: driver.email } });

      let userId: string;
      if (existingUser) {
        await this.prisma.user.update({
          where: { id: existingUser.id },
          data:  { invitationToken: token, invitationExpiry: expiry },
        });
        userId = existingUser.id;
      } else {
        const user = await this.prisma.user.create({
          data: {
            email:            driver.email,
            firstName:        driver.firstName,
            lastName:         driver.lastName,
            role:             Role.DRIVER,
            status:           UserStatus.PENDING_INVITATION,
            companyId:        requester.companyId,
            managedById:      requester.id,
            invitationToken:  token,
            invitationExpiry: expiry,
            invitedAt:        new Date(),
          },
        });
        userId = user.id;
      }
      await this.prisma.driver.update({
        where: { id: driverId },
        data:  { userId },
      });
    }

    const company = await this.prisma.company.findUnique({
      where:  { id: requester.companyId },
      select: { name: true },
    });

    const appUrl    = this.config.get<string>('APP_URL', 'http://127.0.0.1:5500/fleetos');
    const inviteUrl = `${appUrl}/index.html?invite=${token}`;

    let emailSent = false;
    try {
      await this.mail.sendInvitationEmail(driver.email, driver.firstName, company?.name ?? '', token);
      emailSent = true;
    } catch (_) {
      // Email non envoyé (domaine non vérifié) — le FM peut partager le lien manuellement
    }

    return {
      message:   emailSent ? `Invitation envoyée à ${driver.email}` : `Lien généré — partagez-le manuellement à ${driver.email}`,
      inviteUrl,
      email:     driver.email,
      expiresAt: expiry,
      emailSent,
    };
  }

  // ── Nouveau flux Phase 3 : invitation par email ──────────────────────────

  async inviteByEmail(dto: InviteDriverDto, requester: any) {
    // Email non utilisé côté User ET côté Driver
    const existingUser = await this.prisma.user.findUnique({ where: { email: dto.email } });
    if (existingUser) throw new ConflictException('Un compte utilisateur existe déjà avec cet email');

    const existingDriver = await this.prisma.driver.findUnique({ where: { email: dto.email } });
    if (existingDriver) throw new ConflictException('Un profil conducteur existe déjà avec cet email');

    const token  = crypto.randomUUID();
    const expiry = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 jours

    const { firstName, lastName, email, birthDate, licenseIssuedAt, licenseExpiresAt, ...rest } = dto;

    const { driver } = await this.prisma.$transaction(async tx => {
      const user = await tx.user.create({
        data: {
          email,
          firstName,
          lastName,
          role:             Role.DRIVER,
          status:           UserStatus.PENDING_INVITATION,
          companyId:        requester.companyId,
          managedById:      requester.id,
          invitationToken:  token,
          invitationExpiry: expiry,
          invitedAt:        new Date(),
        },
      });

      const driver = await tx.driver.create({
        data: {
          firstName,
          lastName,
          email,
          companyId: requester.companyId,
          userId:    user.id,
          ...(rest as any),
          ...(birthDate        && { birthDate:        new Date(birthDate) }),
          ...(licenseIssuedAt  && { licenseIssuedAt:  new Date(licenseIssuedAt) }),
          ...(licenseExpiresAt && { licenseExpiresAt: new Date(licenseExpiresAt) }),
        },
        select: DRIVER_SELECT,
      });

      return { user, driver };
    });

    const company = await this.prisma.company.findUnique({
      where:  { id: requester.companyId },
      select: { name: true },
    });

    const appUrl    = this.config.get<string>('APP_URL', 'http://127.0.0.1:5500/fleetos');
    const inviteUrl = `${appUrl}/index.html?invite=${token}`;

    let emailSent = false;
    try {
      await this.mail.sendInvitationEmail(email, firstName, company?.name ?? '', token);
      emailSent = true;
    } catch (_) {
      // Email non envoyé (domaine non vérifié) — le FM peut partager le lien manuellement
    }

    return {
      message:   emailSent ? `Invitation envoyée à ${email}` : `Lien généré — partagez-le manuellement à ${email}`,
      driverId:  driver.id,
      inviteUrl,
      expiresAt: expiry,
      emailSent,
    };
  }

  // ── Renvoi invitation (FLEET_MANAGER) ─────────────────────────────────────

  async resendInvitation(driverId: string, requester: any) {
    const driver = await this.prisma.driver.findFirst({
      where:   { id: driverId, companyId: requester.companyId },
      include: { user: { select: { id: true, email: true, firstName: true, status: true } } },
    });
    if (!driver) throw new NotFoundException('Conducteur introuvable');
    if (!driver.user) throw new BadRequestException('Ce conducteur n\'a pas encore de compte utilisateur');
    if (driver.user.status !== UserStatus.PENDING_INVITATION) {
      throw new BadRequestException('Ce conducteur a déjà activé son compte — invitation inutile');
    }

    const token  = crypto.randomUUID();
    const expiry = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

    await this.prisma.user.update({
      where: { id: driver.user.id },
      data:  { invitationToken: token, invitationExpiry: expiry },
    });

    const company = await this.prisma.company.findUnique({
      where:  { id: requester.companyId },
      select: { name: true },
    });

    const appUrl    = this.config.get<string>('APP_URL', 'http://127.0.0.1:5500/fleetos');
    const inviteUrl = `${appUrl}/index.html?invite=${token}`;

    let emailSent = false;
    try {
      await this.mail.sendInvitationEmail(
        driver.user.email, driver.user.firstName, company?.name ?? '', token,
      );
      emailSent = true;
    } catch (_) {
      // Email non envoyé (domaine non vérifié) — le FM peut partager le lien manuellement
    }

    return {
      message:   emailSent ? `Invitation renvoyée à ${driver.user.email}` : `Lien généré — partagez-le manuellement`,
      inviteUrl,
      expiresAt: expiry,
      emailSent,
    };
  }

  // ── Dashboard conducteur (données personnelles uniquement) ──────────────
  async getMyDashboard(requester: any) {
    const driver = await this.prisma.driver.findFirst({
      where: { userId: requester.id, companyId: requester.companyId },
      include: {
        assignedVehicle: {
          select: {
            id: true, vehicleNumber: true, licensePlate: true,
            brand: true, model: true, year: true,
            mileageCurrent: true, ctExpiry: true, insuranceExpiry: true,
            carteGriseUrl: true, controleTechniqueUrl: true, assuranceUrl: true,
          },
        },
      },
    });
    if (!driver) throw new NotFoundException('Profil conducteur introuvable');

    const vehicleId = driver.assignedVehicle?.id;

    const [recentFuels, maintenances, violations, activeClaims, driverEvents] = await Promise.all([
      this.prisma.fuel.findMany({
        where:   { driverId: driver.id },
        orderBy: { fueledAt: 'desc' },
        take:    5,
        select: {
          id: true, fueledAt: true, fuelType: true,
          quantityLiters: true, pricePerLiter: true, totalCost: true,
          mileageAtFuel: true, stationName: true, isAnomaly: true,
        },
      }),
      this.prisma.maintenance.findMany({
        where: {
          status: { not: 'DONE' as any },
          OR: [
            ...(vehicleId ? [{ vehicleId }] : []),
            { driverId: driver.id },
          ],
        },
        orderBy: { scheduledAt: 'asc' },
        select: {
          id: true, label: true, type: true, status: true,
          scheduledAt: true, totalCost: true, garageName: true, garageAddress: true,
          description: true, driverId: true, acknowledgedAt: true,
        },
      }),
      this.prisma.violation.findMany({
        where:   { driverId: driver.id },
        orderBy: { violationDate: 'desc' },
        select: {
          id: true, type: true, violationDate: true, amount: true,
          status: true, pointsLost: true, description: true,
        },
      }),
      this.prisma.claim.findMany({
        where:   { driverId: driver.id, status: { in: ['OPEN', 'IN_PROGRESS'] as any } },
        orderBy: { claimDate: 'desc' },
        select: {
          id: true, type: true, claimDate: true, status: true,
          description: true, estimatedCost: true, insurerName: true, claimReference: true,
        },
      }),
      this.prisma.driverEvent.findMany({
        where:   { driverId: driver.id, startAt: { gte: new Date() } },
        orderBy: { startAt: 'asc' },
        take:    10,
        select: {
          id: true, title: true, description: true,
          startAt: true, endAt: true, location: true,
        },
      }),
    ]);

    // Consommation moyenne (L/100km) sur les 10 derniers pleins
    const allFuels = await this.prisma.fuel.findMany({
      where:   { driverId: driver.id },
      orderBy: { mileageAtFuel: 'asc' },
      take:    10,
      select:  { quantityLiters: true, mileageAtFuel: true },
    });
    let avgConsumption: number | null = null;
    if (allFuels.length >= 2) {
      const kmDriven  = allFuels[allFuels.length - 1].mileageAtFuel - allFuels[0].mileageAtFuel;
      const totalFuel = allFuels.reduce((s, f) => s + f.quantityLiters, 0);
      if (kmDriven > 0) avgConsumption = Math.round((totalFuel / kmDriven) * 10000) / 100;
    }

    // Alertes documents (CT et assurance expirantes dans 30j)
    const alerts: string[] = [];
    const thirtyDays = new Date(Date.now() + 30 * 86400000);
    const vehicle = driver.assignedVehicle;
    if (vehicle?.ctExpiry && new Date(vehicle.ctExpiry) <= thirtyDays) {
      alerts.push(`Contrôle technique expire le ${new Date(vehicle.ctExpiry).toLocaleDateString('fr-FR')}`);
    }
    if (vehicle?.insuranceExpiry && new Date(vehicle.insuranceExpiry) <= thirtyDays) {
      alerts.push(`Assurance expire le ${new Date(vehicle.insuranceExpiry).toLocaleDateString('fr-FR')}`);
    }
    if (driver.licenseExpiresAt && new Date(driver.licenseExpiresAt) <= thirtyDays) {
      alerts.push(`Permis de conduire expire le ${new Date(driver.licenseExpiresAt).toLocaleDateString('fr-FR')}`);
    }

    const totalViolationAmount = violations.reduce((s, v) => s + v.amount, 0);
    const pendingViolations    = violations.filter(v => v.status === 'PENDING').length;

    return {
      driver: {
        id:                driver.id,
        firstName:         driver.firstName,
        lastName:          driver.lastName,
        email:             driver.email,
        licenseNumber:     driver.licenseNumber,
        licenseCategory:   driver.licenseCategory,
        licenseExpiresAt:  driver.licenseExpiresAt,
        licensePoints:     driver.licensePoints,
        drivingScore:      driver.drivingScore,
        drivingProfile:    driver.drivingProfile,
        identityDocUrl:    driver.identityDocUrl,
        licenseDocUrl:     driver.licenseDocUrl,
      },
      vehicle:               driver.assignedVehicle ?? null,
      recentFuels,
      avgConsumption,
      maintenances,
      violations: {
        list:              violations,
        total:             violations.length,
        pendingCount:      pendingViolations,
        totalAmount:       Math.round(totalViolationAmount * 100) / 100,
      },
      activeClaims,
      driverEvents,
      documentAlerts:        alerts,
    };
  }

  private async assertVehicleAvailable(vehicleId: string, companyId: string, excludeDriverId: string | null) {
    const vehicle = await this.prisma.vehicle.findFirst({
      where: { id: vehicleId, companyId },
    });
    if (!vehicle) throw new NotFoundException('Véhicule introuvable');

    if (vehicle.driverId && vehicle.driverId !== excludeDriverId) {
      throw new ConflictException('Ce véhicule est déjà assigné à un autre conducteur.');
    }
  }
}
