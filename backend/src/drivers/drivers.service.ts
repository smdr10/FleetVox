import {
  Injectable,
  NotFoundException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateDriverDto } from './dto/create-driver.dto';
import { UpdateDriverDto } from './dto/update-driver.dto';
import { Role } from '@prisma/client';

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
  licenseExpiresAt: true,
  licensePoints: true,
  hasAdr: true,
  hasFimo: true,
  hasFcos: true,
  status: true,
  employmentType: true,
  drivingScore: true,
  drivingProfile: true,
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
  constructor(private readonly prisma: PrismaService) {}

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
        ...driverData,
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
        ...driverData,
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
