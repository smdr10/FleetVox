import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateViolationDto } from './dto/create-violation.dto';
import { UpdateViolationDto } from './dto/update-violation.dto';

const VIO_SELECT = {
  id: true,
  vehicleId: true,
  driverId: true,
  violationDate: true,
  type: true,
  description: true,
  location: true,
  amount: true,
  currency: true,
  pointsLost: true,
  status: true,
  paidAt: true,
  paidBy: true,
  drivingScoreImpact: true,
  createdAt: true,
  vehicle: { select: { id: true, licensePlate: true, brand: true, model: true } },
  driver:  { select: { id: true, firstName: true, lastName: true } },
};

@Injectable()
export class ViolationsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(requester: any, vehicleId?: string, driverId?: string, status?: string) {
    const where: any = { vehicle: { companyId: requester.companyId } };
    if (vehicleId) where.vehicleId = vehicleId;
    if (driverId)  where.driverId  = driverId;
    if (status)    where.status    = status.toUpperCase();

    return this.prisma.violation.findMany({
      where,
      select: VIO_SELECT,
      orderBy: { violationDate: 'desc' },
    });
  }

  async findOne(id: string, requester: any) {
    const v = await this.prisma.violation.findFirst({
      where: { id, vehicle: { companyId: requester.companyId } },
      select: VIO_SELECT,
    });
    if (!v) throw new NotFoundException('Infraction introuvable');
    return v;
  }

  async create(dto: CreateViolationDto, requester: any) {
    const vehicle = await this.prisma.vehicle.findFirst({
      where: { id: dto.vehicleId, companyId: requester.companyId },
    });
    if (!vehicle) throw new NotFoundException('Véhicule introuvable');

    if (dto.driverId) {
      const driver = await this.prisma.driver.findFirst({
        where: { id: dto.driverId, companyId: requester.companyId },
      });
      if (!driver) throw new NotFoundException('Conducteur introuvable');
    }

    const { violationDate, ...rest } = dto;
    return this.prisma.violation.create({
      data: { ...rest, violationDate: new Date(violationDate) },
      select: VIO_SELECT,
    });
  }

  async update(id: string, dto: UpdateViolationDto, requester: any) {
    await this.findOne(id, requester);

    const autoPaidAt = dto.status === 'PAID' ? new Date() : undefined;

    return this.prisma.violation.update({
      where: { id },
      data: {
        ...(dto.status             !== undefined && { status:             dto.status as any }),
        ...(dto.amount             !== undefined && { amount:             dto.amount }),
        ...(dto.description        !== undefined && { description:        dto.description }),
        ...(dto.location           !== undefined && { location:           dto.location }),
        ...(dto.pointsLost         !== undefined && { pointsLost:         dto.pointsLost }),
        ...(dto.paidBy             !== undefined && { paidBy:             dto.paidBy }),
        ...(dto.drivingScoreImpact !== undefined && { drivingScoreImpact: dto.drivingScoreImpact }),
        ...(dto.paidAt             !== undefined && { paidAt: dto.paidAt ? new Date(dto.paidAt) : null }),
        ...(autoPaidAt !== undefined && dto.paidAt === undefined && { paidAt: autoPaidAt }),
      },
      select: VIO_SELECT,
    });
  }

  async remove(id: string, requester: any) {
    await this.findOne(id, requester);
    await this.prisma.violation.delete({ where: { id } });
  }
}
