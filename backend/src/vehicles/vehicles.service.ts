import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  ConflictException,
} from '@nestjs/common';
import { Role, VehicleStatus, User, SubscriptionStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateVehicleDto } from './dto/create-vehicle.dto';
import { UpdateVehicleDto } from './dto/update-vehicle.dto';

type RequestingUser = Pick<User, 'id' | 'email' | 'role'> & { companyId: string };

// Champs renvoyés dans la liste et le détail
const VEHICLE_SELECT = {
  id: true,
  vehicleNumber: true,
  licensePlate: true,
  vin: true,
  brand: true,
  model: true,
  year: true,
  color: true,
  vehicleType: true,
  fuelType: true,
  status: true,
  acquisitionType: true,
  acquisitionDate: true,
  purchasePrice: true,
  residualValue: true,
  mileageCurrent: true,
  critAir: true,
  ctExpiry: true,
  insuranceExpiry: true,
  aiRiskScore: true,
  aiRiskPart: true,
  contractId: true,
  carteGriseUrl: true,
  controleTechniqueUrl: true,
  assuranceUrl: true,
  companyId: true,
  driverId: true,
  createdAt: true,
  updatedAt: true,
  driver: {
    select: { id: true, firstName: true, lastName: true, email: true },
  },
} as const;

@Injectable()
export class VehiclesService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(requester: RequestingUser, status?: VehicleStatus) {
    if (requester.role === Role.DRIVER) {
      return this.findDriverVehicle(requester);
    }
    return this.prisma.vehicle.findMany({
      where: {
        companyId: requester.companyId,
        ...(status ? { status } : {}),
      },
      select: VEHICLE_SELECT,
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOne(id: string, requester: RequestingUser) {
    const vehicle = await this.prisma.vehicle.findFirst({
      where: { id, companyId: requester.companyId },
      select: VEHICLE_SELECT,
    });
    if (!vehicle) throw new NotFoundException('Véhicule introuvable');

    if (requester.role === Role.DRIVER) {
      await this.assertDriverOwnsVehicle(vehicle.driverId, requester);
    }
    return vehicle;
  }

  async create(dto: CreateVehicleDto, requester: RequestingUser) {
    // Vérification abonnement : limite de véhicules + statut
    const sub = await this.prisma.subscription.findUnique({
      where: { companyId: requester.companyId },
    });
    if (sub) {
      if (sub.status === SubscriptionStatus.SUSPENDED || sub.status === SubscriptionStatus.CANCELLED) {
        throw new ForbiddenException(
          'Votre abonnement est suspendu ou annulé. Contactez le support pour réactiver votre compte.',
        );
      }
      if (sub.vehicleLimit !== null) {
        const activeCount = await this.prisma.vehicle.count({
          where: { companyId: requester.companyId, status: VehicleStatus.ACTIVE },
        });
        if (activeCount >= sub.vehicleLimit) {
          const nextPlan = sub.plan === 'STARTER' ? 'PRO' : 'ENTERPRISE';
          throw new ForbiddenException(
            `Limite de ${sub.vehicleLimit} véhicules atteinte sur le plan ${sub.plan}. ` +
            `Passez au plan ${nextPlan} pour continuer.`,
          );
        }
      }
    }

    await this.checkLicensePlateUnique(dto.licensePlate);
    await this.checkVinUnique(dto.vin);

    if (dto.driverId) {
      await this.assertDriverAvailable(dto.driverId, requester.companyId);
    }

    const vehicleNumber = await this.generateVehicleNumber(requester.companyId);

    const { acquisitionDate, ctExpiry, insuranceExpiry, ...rest } = dto;
    return this.prisma.vehicle.create({
      data: {
        ...rest,
        vehicleNumber,
        companyId: requester.companyId,
        acquisitionDate: acquisitionDate ? new Date(acquisitionDate) : null,
        ctExpiry: ctExpiry ? new Date(ctExpiry) : null,
        insuranceExpiry: insuranceExpiry ? new Date(insuranceExpiry) : null,
      },
      select: VEHICLE_SELECT,
    });
  }

  async update(id: string, dto: UpdateVehicleDto, requester: RequestingUser) {
    const vehicle = await this.findOne(id, requester);

    if (dto.licensePlate && dto.licensePlate !== vehicle.licensePlate) {
      await this.checkLicensePlateUnique(dto.licensePlate, id);
    }
    if (dto.vin && dto.vin !== vehicle.vin) {
      await this.checkVinUnique(dto.vin, id);
    }

    // Gestion de l'assignation conducteur
    if (dto.driverId !== undefined) {
      if (dto.driverId === null) {
        // Désassignation explicite
      } else if (dto.driverId !== vehicle.driverId) {
        await this.assertDriverAvailable(dto.driverId, requester.companyId, id);
      }
    }

    const { acquisitionDate, ctExpiry, insuranceExpiry, ...rest } = dto;

    return this.prisma.vehicle.update({
      where: { id },
      data: {
        ...rest,
        ...(acquisitionDate !== undefined && { acquisitionDate: acquisitionDate ? new Date(acquisitionDate) : null }),
        ...(ctExpiry !== undefined && { ctExpiry: ctExpiry ? new Date(ctExpiry) : null }),
        ...(insuranceExpiry !== undefined && { insuranceExpiry: insuranceExpiry ? new Date(insuranceExpiry) : null }),
      },
      select: VEHICLE_SELECT,
    });
  }

  async remove(id: string, requester: RequestingUser) {
    await this.findOne(id, requester);
    await this.prisma.vehicle.delete({ where: { id } });
    return { message: 'Véhicule supprimé' };
  }

  // ── Helpers privés ────────────────────────────────────

  private async findDriverVehicle(requester: RequestingUser) {
    const driver = await this.prisma.driver.findFirst({
      where: { userId: requester.id, companyId: requester.companyId },
    });
    if (!driver) return [];
    return this.prisma.vehicle.findMany({
      where: { driverId: driver.id },
      select: VEHICLE_SELECT,
    });
  }

  private async assertDriverOwnsVehicle(
    vehicleDriverId: string | null,
    requester: RequestingUser,
  ) {
    const driver = await this.prisma.driver.findFirst({
      where: { userId: requester.id, companyId: requester.companyId },
    });
    if (!driver || driver.id !== vehicleDriverId) {
      throw new ForbiddenException('Accès refusé');
    }
  }

  private async assertDriverAvailable(
    driverId: string,
    companyId: string,
    excludeVehicleId?: string,
  ) {
    const driver = await this.prisma.driver.findFirst({
      where: { id: driverId, companyId },
    });
    if (!driver) throw new NotFoundException('Conducteur introuvable');

    const alreadyAssigned = await this.prisma.vehicle.findFirst({
      where: {
        driverId,
        ...(excludeVehicleId ? { NOT: { id: excludeVehicleId } } : {}),
      },
    });
    if (alreadyAssigned) {
      throw new ConflictException(
        `Ce conducteur est déjà assigné au véhicule ${alreadyAssigned.licensePlate}`,
      );
    }
  }

  private async checkLicensePlateUnique(plate: string, excludeId?: string) {
    const existing = await this.prisma.vehicle.findFirst({
      where: { licensePlate: plate, ...(excludeId ? { NOT: { id: excludeId } } : {}) },
    });
    if (existing) throw new ConflictException('Immatriculation déjà utilisée');
  }

  private async checkVinUnique(vin: string, excludeId?: string) {
    const existing = await this.prisma.vehicle.findFirst({
      where: { vin, ...(excludeId ? { NOT: { id: excludeId } } : {}) },
    });
    if (existing) throw new ConflictException('VIN déjà utilisé');
  }

  async updateDocumentUrls(
    id: string,
    requester: RequestingUser,
    urls: { carteGriseUrl?: string; controleTechniqueUrl?: string; assuranceUrl?: string },
  ) {
    await this.findOne(id, requester);
    const data: Record<string, string> = {};
    if (urls.carteGriseUrl)        data.carteGriseUrl        = urls.carteGriseUrl;
    if (urls.controleTechniqueUrl) data.controleTechniqueUrl = urls.controleTechniqueUrl;
    if (urls.assuranceUrl)         data.assuranceUrl         = urls.assuranceUrl;
    return this.prisma.vehicle.update({ where: { id }, data, select: VEHICLE_SELECT });
  }

  private async generateVehicleNumber(companyId: string): Promise<string> {
    const year = new Date().getFullYear();
    const count = await this.prisma.vehicle.count({ where: { companyId } });
    return `VEH-${year}-${String(count + 1).padStart(5, '0')}`;
  }
}
