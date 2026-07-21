import { Injectable, NotFoundException, BadRequestException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateMaintenanceDto } from './dto/create-maintenance.dto';
import { UpdateMaintenanceDto } from './dto/update-maintenance.dto';
import { AlertSeverity, AlertStatus, MaintenanceStatus, Role } from '@prisma/client';

const MAINT_SELECT = {
  id: true,
  vehicleId: true,
  driverId: true,
  type: true,
  status: true,
  label: true,
  description: true,
  mileageAtService: true,
  garageName: true,
  garageAddress: true,
  scheduledAt: true,
  completedAt: true,
  laborCost: true,
  partsCost: true,
  totalCost: true,
  aiPredicted: true,
  aiRiskScore: true,
  aiPredictedPart: true,
  attachmentUrl: true,
  acknowledgedAt: true,
  acknowledgedBy: true,
  createdAt: true,
  updatedAt: true,
  vehicle: { select: { id: true, vehicleNumber: true, licensePlate: true, brand: true, model: true } },
  driver:  { select: { id: true, firstName: true, lastName: true } },
};

// Workflow autorisé : PLANNED → IN_PROGRESS → DONE
const ALLOWED_TRANSITIONS: Record<MaintenanceStatus, MaintenanceStatus[]> = {
  PLANNED:     [MaintenanceStatus.IN_PROGRESS],
  IN_PROGRESS: [MaintenanceStatus.DONE, MaintenanceStatus.PLANNED],
  DONE:        [],
};

@Injectable()
export class MaintenanceService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(requester: any, vehicleId?: string, status?: string) {
    const where: any = { vehicle: { is: { companyId: requester.companyId } } };
    if (vehicleId) where.vehicleId = vehicleId;
    if (status) where.status = status.toUpperCase();

    // DRIVER : uniquement la maintenance du véhicule qui lui est assigné
    if (requester.role === Role.DRIVER) {
      const driver = await this.prisma.driver.findFirst({
        where: { userId: requester.id, companyId: requester.companyId },
      });
      if (!driver) return [];
      where.vehicle = { is: { companyId: requester.companyId, driverId: driver.id } };
    }

    return this.prisma.maintenance.findMany({
      where,
      select: MAINT_SELECT,
      orderBy: [{ status: 'asc' }, { scheduledAt: 'asc' }],
    });
  }

  async findOne(id: string, requester: any) {
    const where: any = { id, vehicle: { is: { companyId: requester.companyId } } };

    if (requester.role === Role.DRIVER) {
      const driver = await this.prisma.driver.findFirst({
        where: { userId: requester.id, companyId: requester.companyId },
      });
      if (!driver) throw new ForbiddenException();
      where.vehicle = { is: { companyId: requester.companyId, driverId: driver.id } };
    }

    const m = await this.prisma.maintenance.findFirst({ where, select: MAINT_SELECT });
    if (!m) throw new NotFoundException('Ordre de réparation introuvable');
    return m;
  }

  async create(dto: CreateMaintenanceDto, requester: any) {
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

    const { scheduledAt, laborCost, partsCost, ...rest } = dto;
    const computed = (laborCost ?? 0) + (partsCost ?? 0);
    const total = dto.totalCost !== undefined ? dto.totalCost : (computed > 0 ? computed : null);

    return this.prisma.maintenance.create({
      data: {
        ...rest,
        laborCost:  laborCost  ?? null,
        partsCost:  partsCost  ?? null,
        totalCost:  total,
        scheduledAt: scheduledAt ? new Date(scheduledAt) : null,
      },
      select: MAINT_SELECT,
    });
  }

  async update(id: string, dto: UpdateMaintenanceDto, requester: any) {
    const current = await this.findOne(id, requester);

    // Valider la transition de statut
    if (dto.status && dto.status !== current.status) {
      const allowed = ALLOWED_TRANSITIONS[current.status] ?? [];
      if (!allowed.includes(dto.status)) {
        throw new BadRequestException(
          `Transition invalide : ${current.status} → ${dto.status}. Transitions autorisées : ${allowed.join(', ') || 'aucune'}`
        );
      }
    }

    const { scheduledAt, completedAt, laborCost, partsCost, ...rest } = dto;
    const autoCompletedAt = dto.status === MaintenanceStatus.DONE && !current.completedAt
      ? new Date()
      : undefined;

    let totalCost: number | undefined = dto.totalCost;
    if (totalCost === undefined && (laborCost !== undefined || partsCost !== undefined)) {
      totalCost = (laborCost ?? current.laborCost ?? 0) + (partsCost ?? current.partsCost ?? 0);
    }

    return this.prisma.maintenance.update({
      where: { id },
      data: {
        ...rest,
        ...(laborCost    !== undefined && { laborCost }),
        ...(partsCost    !== undefined && { partsCost }),
        ...(totalCost    !== undefined && { totalCost }),
        ...(scheduledAt         !== undefined && { scheduledAt: scheduledAt ? new Date(scheduledAt) : null }),
        ...(completedAt         !== undefined && { completedAt: completedAt ? new Date(completedAt) : null }),
        ...(dto.attachmentUrl   !== undefined && { attachmentUrl: dto.attachmentUrl }),
        ...(autoCompletedAt && { completedAt: autoCompletedAt }),
      },
      select: MAINT_SELECT,
    });
  }

  async acknowledge(id: string, requester: any) {
    const driver = await this.prisma.driver.findFirst({
      where: { userId: requester.id, companyId: requester.companyId },
    });
    if (!driver) throw new ForbiddenException();

    const m = await this.prisma.maintenance.findFirst({
      where: { id, driverId: driver.id },
      select: { id: true, label: true, acknowledgedAt: true, vehicle: { select: { id: true } } },
    });
    if (!m) throw new NotFoundException('Ordre de réparation introuvable');
    if (m.acknowledgedAt) return { message: 'Déjà acquitté' };

    await this.prisma.maintenance.update({
      where: { id },
      data: { acknowledgedAt: new Date(), acknowledgedBy: requester.id },
    });

    // Créer une alerte pour le FM
    await this.prisma.alert.create({
      data: {
        vehicleId: m.vehicle.id,
        driverId:  driver.id,
        severity:  AlertSeverity.WARNING,
        type:      'MAINTENANCE_ACKNOWLEDGED',
        title:     `Ordre de maintenance acquitté`,
        description: `${driver.firstName} ${driver.lastName} a pris connaissance de l'ordre : ${m.label}`,
        status:    AlertStatus.NEW,
      },
    });

    return { message: 'Ordre acquitté avec succès' };
  }

  async remove(id: string, requester: any) {
    await this.findOne(id, requester);
    await this.prisma.maintenance.delete({ where: { id } });
  }
}
