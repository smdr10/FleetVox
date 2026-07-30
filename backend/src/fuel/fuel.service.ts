import { Injectable, NotFoundException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateFuelDto } from './dto/create-fuel.dto';
import { UpdateFuelDto } from './dto/update-fuel.dto';
import { Role } from '@prisma/client';

const FUEL_SELECT = {
  id: true,
  vehicleId: true,
  driverId: true,
  fueledAt: true,
  fuelType: true,
  quantityLiters: true,
  pricePerLiter: true,
  totalCost: true,
  mileageAtFuel: true,
  stationName: true,
  stationAddress: true,
  isAnomaly: true,
  anomalyReason: true,
  anomalyScore: true,
  createdAt: true,
  vehicle: { select: { id: true, vehicleNumber: true, licensePlate: true, brand: true, model: true } },
  driver:  { select: { id: true, firstName: true, lastName: true } },
};

@Injectable()
export class FuelService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(requester: any, vehicleId?: string) {
    const where: any = { vehicle: { is: { companyId: requester.companyId } } };
    if (vehicleId) where.vehicleId = vehicleId;

    if (requester.role === Role.DRIVER) {
      const driver = await this.prisma.driver.findFirst({
        where: { userId: requester.id, companyId: requester.companyId },
      });
      if (!driver) return [];
      where.driverId = driver.id;
    }

    return this.prisma.fuel.findMany({
      where,
      select: FUEL_SELECT,
      orderBy: { fueledAt: 'desc' },
    });
  }

  async getStats(requester: any) {
    // DRIVER : restreindre à son propre profil conducteur
    const driverFilter: any = {};
    if (requester.role === Role.DRIVER) {
      const driver = await this.prisma.driver.findFirst({
        where: { userId: requester.id, companyId: requester.companyId },
      });
      if (!driver) return { totalCost: 0, totalLiters: 0, anomalyCount: 0, avgPricePerLiter: 0, byVehicle: [] };
      driverFilter.driverId = driver.id;
    }

    const fuels = await this.prisma.fuel.findMany({
      where: { vehicle: { is: { companyId: requester.companyId } }, ...driverFilter },
      select: {
        vehicleId: true, quantityLiters: true, totalCost: true,
        pricePerLiter: true, mileageAtFuel: true, isAnomaly: true,
        fueledAt: true,
        vehicle: { select: { licensePlate: true, brand: true, model: true } },
      },
      orderBy: { mileageAtFuel: 'asc' },
    });

    const totalCost    = fuels.reduce((s, f) => s + f.totalCost, 0);
    const totalLiters  = fuels.reduce((s, f) => s + f.quantityLiters, 0);
    const anomalyCount = fuels.filter(f => f.isAnomaly).length;
    const avgPrice     = totalLiters > 0 ? totalCost / totalLiters : 0;

    // Consommation moyenne par véhicule (L/100 km)
    const byVehicleMap = new Map<string, typeof fuels>();
    for (const f of fuels) {
      if (!byVehicleMap.has(f.vehicleId)) byVehicleMap.set(f.vehicleId, []);
      byVehicleMap.get(f.vehicleId)!.push(f);
    }

    const byVehicle = Array.from(byVehicleMap.entries()).map(([vehicleId, records]) => {
      const sorted = [...records].sort((a, b) => a.mileageAtFuel - b.mileageAtFuel);
      const vCost   = sorted.reduce((s, f) => s + f.totalCost, 0);
      const vLiters = sorted.reduce((s, f) => s + f.quantityLiters, 0);

      // L/100km : total litres / (km_max - km_min) * 100
      const kmSpan = sorted.length >= 2
        ? sorted[sorted.length - 1].mileageAtFuel - sorted[0].mileageAtFuel
        : 0;
      const avgConsumption = kmSpan > 0 ? (vLiters / kmSpan) * 100 : null;

      return {
        vehicleId,
        licensePlate: sorted[0].vehicle.licensePlate,
        brand:  sorted[0].vehicle.brand,
        model:  sorted[0].vehicle.model,
        fillCount: sorted.length,
        totalLiters: vLiters,
        totalCost: vCost,
        avgConsumption: avgConsumption ? Math.round(avgConsumption * 10) / 10 : null,
      };
    });

    return { totalCost, totalLiters, anomalyCount, avgPricePerLiter: avgPrice, byVehicle };
  }

  async findOne(id: string, requester: any) {
    const where: any = { id, vehicle: { is: { companyId: requester.companyId } } };

    if (requester.role === Role.DRIVER) {
      const driver = await this.prisma.driver.findFirst({
        where: { userId: requester.id, companyId: requester.companyId },
      });
      if (!driver) throw new ForbiddenException();
      where.driverId = driver.id;
    }

    const fuel = await this.prisma.fuel.findFirst({ where, select: FUEL_SELECT });
    if (!fuel) throw new NotFoundException('Plein introuvable');
    return fuel;
  }

  async create(dto: CreateFuelDto, requester: any) {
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

    const total = dto.totalCost ?? Math.round(dto.quantityLiters * dto.pricePerLiter * 100) / 100;

    return this.prisma.fuel.create({
      data: {
        vehicleId:      dto.vehicleId,
        driverId:       dto.driverId ?? null,
        fueledAt:       new Date(dto.fueledAt),
        fuelType:       dto.fuelType as any,
        quantityLiters: dto.quantityLiters,
        pricePerLiter:  dto.pricePerLiter,
        totalCost:      total,
        mileageAtFuel:  dto.mileageAtFuel,
        stationName:    dto.stationName ?? null,
        stationAddress: dto.stationAddress ?? null,
      },
      select: FUEL_SELECT,
    });
  }

  async update(id: string, dto: UpdateFuelDto, requester: any) {
    if (requester.role === Role.DRIVER) throw new ForbiddenException();
    await this.findOne(id, requester);

    return this.prisma.fuel.update({
      where: { id },
      data: {
        ...(dto.fuelType        !== undefined && { fuelType:        dto.fuelType as any }),
        ...(dto.fueledAt        !== undefined && { fueledAt:        new Date(dto.fueledAt) }),
        ...(dto.quantityLiters  !== undefined && { quantityLiters:  dto.quantityLiters }),
        ...(dto.pricePerLiter   !== undefined && { pricePerLiter:   dto.pricePerLiter }),
        ...(dto.totalCost       !== undefined && { totalCost:       dto.totalCost }),
        ...(dto.mileageAtFuel   !== undefined && { mileageAtFuel:   dto.mileageAtFuel }),
        ...(dto.stationName     !== undefined && { stationName:     dto.stationName }),
        ...(dto.stationAddress  !== undefined && { stationAddress:  dto.stationAddress }),
        ...(dto.isAnomaly       !== undefined && { isAnomaly:       dto.isAnomaly }),
        ...(dto.anomalyReason   !== undefined && { anomalyReason:   dto.anomalyReason }),
        ...(dto.anomalyScore    !== undefined && { anomalyScore:    dto.anomalyScore }),
      },
      select: FUEL_SELECT,
    });
  }

  async remove(id: string, requester: any) {
    await this.findOne(id, requester);
    if (requester.role === Role.DRIVER) throw new ForbiddenException();
    await this.prisma.fuel.delete({ where: { id } });
  }
}
