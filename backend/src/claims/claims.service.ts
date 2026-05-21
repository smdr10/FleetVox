import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateClaimDto } from './dto/create-claim.dto';
import { UpdateClaimDto } from './dto/update-claim.dto';

const CLAIM_SELECT = {
  id: true,
  vehicleId: true,
  driverId: true,
  claimDate: true,
  type: true,
  description: true,
  location: true,
  isDriverResponsible: true,
  thirdPartyInvolved: true,
  policeReportNumber: true,
  insurerName: true,
  claimReference: true,
  status: true,
  estimatedCost: true,
  settledAmount: true,
  deductible: true,
  currency: true,
  createdAt: true,
  vehicle: { select: { id: true, licensePlate: true, brand: true, model: true } },
  driver:  { select: { id: true, firstName: true, lastName: true } },
};

@Injectable()
export class ClaimsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(requester: any, vehicleId?: string, status?: string) {
    const where: any = { vehicle: { companyId: requester.companyId } };
    if (vehicleId) where.vehicleId = vehicleId;
    if (status)    where.status    = status.toUpperCase();

    return this.prisma.claim.findMany({
      where,
      select: CLAIM_SELECT,
      orderBy: { claimDate: 'desc' },
    });
  }

  async findOne(id: string, requester: any) {
    const c = await this.prisma.claim.findFirst({
      where: { id, vehicle: { companyId: requester.companyId } },
      select: CLAIM_SELECT,
    });
    if (!c) throw new NotFoundException('Sinistre introuvable');
    return c;
  }

  async create(dto: CreateClaimDto, requester: any) {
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

    const { claimDate, ...rest } = dto;
    return this.prisma.claim.create({
      data: { ...rest, claimDate: new Date(claimDate) },
      select: CLAIM_SELECT,
    });
  }

  async update(id: string, dto: UpdateClaimDto, requester: any) {
    await this.findOne(id, requester);

    return this.prisma.claim.update({
      where: { id },
      data: {
        ...(dto.status               !== undefined && { status:               dto.status as any }),
        ...(dto.description          !== undefined && { description:          dto.description }),
        ...(dto.location             !== undefined && { location:             dto.location }),
        ...(dto.insurerName          !== undefined && { insurerName:          dto.insurerName }),
        ...(dto.claimReference       !== undefined && { claimReference:       dto.claimReference }),
        ...(dto.estimatedCost        !== undefined && { estimatedCost:        dto.estimatedCost }),
        ...(dto.settledAmount        !== undefined && { settledAmount:        dto.settledAmount }),
        ...(dto.deductible           !== undefined && { deductible:           dto.deductible }),
        ...(dto.isDriverResponsible  !== undefined && { isDriverResponsible:  dto.isDriverResponsible }),
        ...(dto.thirdPartyInvolved   !== undefined && { thirdPartyInvolved:   dto.thirdPartyInvolved }),
        ...(dto.policeReportNumber   !== undefined && { policeReportNumber:   dto.policeReportNumber }),
      },
      select: CLAIM_SELECT,
    });
  }

  async remove(id: string, requester: any) {
    await this.findOne(id, requester);
    await this.prisma.claim.delete({ where: { id } });
  }
}
