import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { UpdateAlertDto } from './dto/update-alert.dto';
import { AlertStatus } from '@prisma/client';

const ALERT_SELECT = {
  id: true,
  vehicleId: true,
  driverId: true,
  severity: true,
  type: true,
  title: true,
  description: true,
  status: true,
  triggeredAt: true,
  resolvedAt: true,
  createdAt: true,
  vehicle: { select: { id: true, licensePlate: true, brand: true, model: true } },
  driver:  { select: { id: true, firstName: true, lastName: true } },
};

@Injectable()
export class AlertsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(requester: any, status?: string) {
    const where: any = { vehicle: { is: { companyId: requester.companyId } } };
    if (status) where.status = status.toUpperCase();

    return this.prisma.alert.findMany({
      where,
      select: ALERT_SELECT,
      orderBy: [{ status: 'asc' }, { triggeredAt: 'desc' }],
    });
  }

  async findOne(id: string, requester: any) {
    const a = await this.prisma.alert.findFirst({
      where: { id, vehicle: { is: { companyId: requester.companyId } } },
      select: ALERT_SELECT,
    });
    if (!a) throw new NotFoundException('Alerte introuvable');
    return a;
  }

  async update(id: string, dto: UpdateAlertDto, requester: any) {
    await this.findOne(id, requester);

    const autoResolvedAt =
      dto.status === AlertStatus.RESOLVED ? new Date() : undefined;

    return this.prisma.alert.update({
      where: { id },
      data: {
        ...(dto.status !== undefined && { status: dto.status as any }),
        ...(autoResolvedAt && { resolvedAt: autoResolvedAt }),
      },
      select: ALERT_SELECT,
    });
  }

  async remove(id: string, requester: any) {
    await this.findOne(id, requester);
    await this.prisma.alert.delete({ where: { id } });
  }
}
