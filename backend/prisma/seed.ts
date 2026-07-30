import {
  PrismaClient,
  Role,
  UserStatus,
  Plan,
  VehicleStatus,
  VehicleType,
  FuelType,
  AcquisitionType,
  MaintenanceType,
  MaintenanceStatus,
  AlertSeverity,
  AlertStatus,
  ViolationStatus,
  ClaimStatus,
  SubscriptionPlan,
  SubscriptionStatus,
} from '@prisma/client';
import { PLAN_CONFIG } from '../src/subscription/subscription.constants';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  const ROUNDS = parseInt(process.env.BCRYPT_ROUNDS ?? '10');
  const NOW    = new Date();

  // ═══════════════════════════════════════════════════
  // RESET — suppression propre dans l'ordre des FK
  // ═══════════════════════════════════════════════════
  console.log('🧹  Cleaning existing data...');

  // Casser les cycles FK avant de supprimer
  await prisma.company.updateMany({ data: { ownerId: null } });
  await prisma.vehicle.updateMany({ data: { driverId: null } });
  await prisma.user.updateMany({ data: { companyId: null, managedById: null } });
  await prisma.driver.updateMany({ data: { userId: null } });

  // Données opérationnelles
  await prisma.driverInvitation.deleteMany();
  await prisma.vehicleInspection.deleteMany();
  await prisma.invoiceLine.deleteMany();
  await prisma.invoice.deleteMany();
  await prisma.fuel.deleteMany();
  await prisma.alert.deleteMany();
  await prisma.violation.deleteMany();
  await prisma.claim.deleteMany();
  await prisma.maintenance.deleteMany();
  await prisma.contract.deleteMany();

  // Entités principales
  await prisma.vehicle.deleteMany();
  await prisma.driver.deleteMany();
  await prisma.user.deleteMany();
  await prisma.company.deleteMany();

  console.log('✅  Database clean');

  // ═══════════════════════════════════════════════════
  // COMPANIES — crées AVANT les users (pas d'ownerId encore)
  // ═══════════════════════════════════════════════════
  console.log('🏢  Seeding companies...');

  await prisma.company.create({
    data: {
      id:              'cmp-001',
      name:            'Transport Express SAS',
      siret:           '12345678900123',
      vatNumber:       'FR 32 123456789',
      email:           'contact@transport-express.fr',
      phone:           '+33 1 23 45 67 89',
      address:         '12 Rue de la Logistique',
      city:            'Paris',
      country:         'France',
      currency:        'EUR',
      language:        'fr',
      plan:            Plan.PRO,
      pricePerVehicle: 25,
      maxVehicles:     25,
      contractStart:   new Date('2024-01-01'),
      contractEnd:     new Date('2027-01-01'),
    },
  });

  await prisma.company.create({
    data: {
      id:              'cmp-002',
      name:            'Logistics Plus SARL',
      siret:           '98765432100042',
      vatNumber:       'FR 98 987654321',
      email:           'contact@logistics-plus.fr',
      phone:           '+33 1 98 76 54 32',
      address:         '8 Avenue de l\'Industrie',
      city:            'Lyon',
      country:         'France',
      currency:        'EUR',
      language:        'fr',
      plan:            Plan.STARTER,
      pricePerVehicle: 15,
      maxVehicles:     10,
    },
  });

  console.log('✅  Companies done');

  // ═══════════════════════════════════════════════════
  // USERS
  // ═══════════════════════════════════════════════════
  console.log('👤  Seeding users...');

  const usersRaw = [
    {
      id:        'usr-001',
      firstName: 'Jean',
      lastName:  'Dupont',
      email:     'admin@fleetos.fr',
      password:  'Admin1234!',
      role:      Role.ADMIN,
      status:    UserStatus.ACTIVE,
      avatar:    'JD',
      companyId: null,             // L'ADMIN n'appartient à aucune société
    },
    // ── Fleet Manager 1 (Transport Express) ────────────────────────
    {
      id:             'usr-002',
      firstName:      'Sophie',
      lastName:       'Martin',
      email:          'fleet@fleetos.fr',
      password:       'Fleet1234!',
      role:           Role.FLEET_MANAGER,
      status:         UserStatus.ACTIVE,
      avatar:         'SM',
      companyId:      'cmp-001',
      emailVerifiedAt: NOW,
    },
    // ── Driver FM1 — Paul Martin (a un compte) ──────────────────────
    {
      id:                  'usr-003',
      firstName:           'Paul',
      lastName:            'Martin',
      email:               'driver@fleetos.fr',
      password:            'Driver123!',
      role:                Role.DRIVER,
      status:              UserStatus.ACTIVE,
      avatar:              'PM',
      companyId:           'cmp-001',
      managedById:         'usr-002',
      invitationAcceptedAt: NOW,
    },
    // ── Fleet Manager 2 (Logistics Plus) ───────────────────────────
    {
      id:             'usr-004',
      firstName:      'Pierre',
      lastName:       'Durand',
      email:          'pierre@fleetos.fr',
      password:       'Fleet1234!',
      role:           Role.FLEET_MANAGER,
      status:         UserStatus.ACTIVE,
      avatar:         'PD',
      companyId:      'cmp-002',
      emailVerifiedAt: NOW,
    },
    // ── Driver FM2 — Marie Lefebvre ─────────────────────────────────
    {
      id:                  'usr-005',
      firstName:           'Marie',
      lastName:            'Lefebvre',
      email:               'marie@fleetos.fr',
      password:            'Driver123!',
      role:                Role.DRIVER,
      status:              UserStatus.ACTIVE,
      avatar:              'ML',
      companyId:           'cmp-002',
      managedById:         'usr-004',
      invitationAcceptedAt: NOW,
    },
    // ── Driver FM2 — Sekou Bamba ────────────────────────────────────
    {
      id:                  'usr-006',
      firstName:           'Sekou',
      lastName:            'Bamba',
      email:               'sekou@fleetos.fr',
      password:            'Driver123!',
      role:                Role.DRIVER,
      status:              UserStatus.ACTIVE,
      avatar:              'SB',
      companyId:           'cmp-002',
      managedById:         'usr-004',
      invitationAcceptedAt: NOW,
    },
  ];

  for (const u of usersRaw) {
    const { password, ...rest } = u;
    const hashed = await bcrypt.hash(password, ROUNDS);
    await prisma.user.create({ data: { ...rest, password: hashed } });
    console.log(`   ✓ ${u.email} [${u.role}]`);
  }

  // Maintenant qu'on a les users, on rattache les ownerId aux companies
  await prisma.company.update({ where: { id: 'cmp-001' }, data: { ownerId: 'usr-002' } });
  await prisma.company.update({ where: { id: 'cmp-002' }, data: { ownerId: 'usr-004' } });

  console.log('✅  Users done + Company.ownerId set');

  // ═══════════════════════════════════════════════════
  // SUBSCRIPTIONS
  // ═══════════════════════════════════════════════════
  console.log('💳  Seeding subscriptions...');

  // cmp-001 — Transport Express : PRO, ACTIVE (depuis 2024)
  await prisma.subscription.create({
    data: {
      id:              'sub-001',
      companyId:       'cmp-001',
      plan:            SubscriptionPlan.PRO,
      status:          SubscriptionStatus.ACTIVE,
      pricePerVehicle: PLAN_CONFIG[SubscriptionPlan.PRO].pricePerVehicle,
      vehicleLimit:    PLAN_CONFIG[SubscriptionPlan.PRO].vehicleLimit,
      startDate:       new Date('2024-01-01'),
    },
  });

  // cmp-002 — Logistics Plus : STARTER, TRIAL (essai 30 jours)
  await prisma.subscription.create({
    data: {
      id:              'sub-002',
      companyId:       'cmp-002',
      plan:            SubscriptionPlan.STARTER,
      status:          SubscriptionStatus.TRIAL,
      pricePerVehicle: PLAN_CONFIG[SubscriptionPlan.STARTER].pricePerVehicle,
      vehicleLimit:    PLAN_CONFIG[SubscriptionPlan.STARTER].vehicleLimit,
      startDate:       NOW,
      trialEndsAt:     new Date(NOW.getTime() + 30 * 24 * 60 * 60 * 1000),
    },
  });

  console.log('✅  Subscriptions done (cmp-001: PRO/ACTIVE, cmp-002: STARTER/TRIAL)');

  // ═══════════════════════════════════════════════════
  // DRIVERS (profils métier — sans vehicle d'abord)
  // ═══════════════════════════════════════════════════
  console.log('🧑‍✈️  Seeding drivers...');

  const driversRaw = [
    // ── Flotte cmp-001 ──────────────────────────────────────────────
    {
      id: 'drv-001', companyId: 'cmp-001', userId: 'usr-003',
      firstName: 'Paul', lastName: 'MARTIN',
      email: 'paul.martin@transport-express.fr', phone: '+33 6 12 34 56 78',
      birthDate: new Date('1985-04-22'),
      licenseNumber: '12AB34567890', licenseCategory: 'B, C',
      licenseIssuedAt: new Date('2005-06-15'), licenseExpiresAt: new Date('2026-12-15'),
      licensePoints: 9, hasAdr: false, hasFimo: true, hasFcos: false,
      status: 'active', employmentType: 'employee',
      drivingScore: 84, drivingProfile: 'cautious',
    },
    {
      id: 'drv-002', companyId: 'cmp-001', userId: null,
      firstName: 'Amara', lastName: 'DIALLO',
      email: 'amara.diallo@transport-express.fr', phone: '+33 6 98 76 54 32',
      birthDate: new Date('1990-11-08'),
      licenseNumber: '98CD65432109', licenseCategory: 'B',
      licenseIssuedAt: new Date('2010-03-20'), licenseExpiresAt: new Date('2025-03-20'),
      licensePoints: 4, hasAdr: false, hasFimo: false, hasFcos: false,
      status: 'active', employmentType: 'employee',
      drivingScore: 45, drivingProfile: 'aggressive',
    },
    {
      id: 'drv-003', companyId: 'cmp-001', userId: null,
      firstName: 'Ibrahima', lastName: 'KONÉ',
      email: 'ibrahima.kone@transport-express.fr', phone: '+33 7 11 22 33 44',
      birthDate: new Date('1988-07-14'),
      licenseNumber: '45EF78901234', licenseCategory: 'B, CE',
      licenseIssuedAt: new Date('2008-09-01'), licenseExpiresAt: new Date('2028-08-31'),
      licensePoints: 12, hasAdr: true, hasFimo: true, hasFcos: true,
      status: 'active', employmentType: 'employee',
      drivingScore: 95, drivingProfile: 'economic',
    },
    // ── Flotte cmp-002 ──────────────────────────────────────────────
    {
      id: 'drv-004', companyId: 'cmp-002', userId: 'usr-006',
      firstName: 'Sekou', lastName: 'BAMBA',
      email: 'sekou.bamba@logistics-plus.fr', phone: '+33 6 55 44 33 22',
      birthDate: new Date('1992-02-28'),
      licenseNumber: '67GH12345678', licenseCategory: 'B',
      licenseIssuedAt: new Date('2012-05-10'), licenseExpiresAt: new Date('2027-05-10'),
      licensePoints: 11, hasAdr: false, hasFimo: false, hasFcos: false,
      status: 'active', employmentType: 'employee',
      drivingScore: 71, drivingProfile: 'normal',
    },
    {
      id: 'drv-005', companyId: 'cmp-002', userId: 'usr-005',
      firstName: 'Marie', lastName: 'LEFEBVRE',
      email: 'marie.lefebvre@logistics-plus.fr', phone: '+33 6 22 33 44 55',
      birthDate: new Date('1994-06-15'),
      licenseNumber: '23IJ45678901', licenseCategory: 'B',
      licenseIssuedAt: new Date('2014-07-01'), licenseExpiresAt: new Date('2029-06-30'),
      licensePoints: 12, hasAdr: false, hasFimo: false, hasFcos: false,
      status: 'active', employmentType: 'employee',
      drivingScore: 88, drivingProfile: 'cautious',
    },
  ];

  for (const d of driversRaw) {
    await prisma.driver.create({ data: d });
    console.log(`   ✓ ${d.firstName} ${d.lastName} [${d.companyId}]`);
  }

  console.log('✅  Drivers done');

  // ═══════════════════════════════════════════════════
  // VEHICLES (avec driverId)
  // ═══════════════════════════════════════════════════
  console.log('🚗  Seeding vehicles...');

  const vehiclesRaw = [
    // ── cmp-001 — Transport Express ─────────────────────────────────
    {
      id: 'veh-001', vehicleNumber: 'VEH-2024-00001', companyId: 'cmp-001',
      licensePlate: 'AB-123-CD', vin: 'VF1KC0CEH48123456',
      brand: 'Renault', model: 'Kangoo', year: 2022, color: 'Blanc',
      vehicleType: VehicleType.VU, fuelType: FuelType.DIESEL,
      status: VehicleStatus.ACTIVE, acquisitionType: AcquisitionType.LEASING,
      acquisitionDate: new Date('2022-03-12'), purchasePrice: 22000, residualValue: 8000,
      mileageCurrent: 87420, driverId: 'drv-001',
      critAir: '2', insuranceExpiry: new Date('2026-12-31'), ctExpiry: new Date('2026-12-15'),
      aiRiskScore: 82, aiRiskPart: 'Freins avant',
    },
    {
      id: 'veh-002', vehicleNumber: 'VEH-2024-00002', companyId: 'cmp-001',
      licensePlate: 'CD-456-EF', vin: 'VF7JBHFWE58234567',
      brand: 'Peugeot', model: 'Partner', year: 2021, color: 'Gris',
      vehicleType: VehicleType.VU, fuelType: FuelType.DIESEL,
      status: VehicleStatus.ACTIVE, acquisitionType: AcquisitionType.PURCHASE,
      acquisitionDate: new Date('2021-06-01'), purchasePrice: 19500, residualValue: 5000,
      mileageCurrent: 124310, driverId: 'drv-002',
      critAir: '2', insuranceExpiry: new Date('2026-12-31'), ctExpiry: new Date('2026-05-14'),
      aiRiskScore: 45, aiRiskPart: null,
    },
    {
      id: 'veh-003', vehicleNumber: 'VEH-2024-00003', companyId: 'cmp-001',
      licensePlate: 'EF-789-GH', vin: 'WF0XXXGBXF8A12345',
      brand: 'Ford', model: 'Transit', year: 2023, color: 'Blanc',
      vehicleType: VehicleType.VU, fuelType: FuelType.DIESEL,
      status: VehicleStatus.ACTIVE, acquisitionType: AcquisitionType.LLD,
      acquisitionDate: new Date('2023-01-10'), purchasePrice: 35000, residualValue: 18000,
      mileageCurrent: 42800, driverId: 'drv-003',
      critAir: '1', insuranceExpiry: new Date('2026-12-31'), ctExpiry: new Date('2027-01-10'),
      aiRiskScore: 12, aiRiskPart: null,
    },
    // ── cmp-002 — Logistics Plus ────────────────────────────────────
    {
      id: 'veh-004', vehicleNumber: 'VEH-2024-00004', companyId: 'cmp-002',
      licensePlate: 'GH-321-IJ', vin: 'WF0XXXGBXF8B98765',
      brand: 'Ford', model: 'Transit', year: 2022, color: 'Blanc',
      vehicleType: VehicleType.VU, fuelType: FuelType.DIESEL,
      status: VehicleStatus.ACTIVE, acquisitionType: AcquisitionType.LEASING,
      acquisitionDate: new Date('2022-06-01'), purchasePrice: 33000, residualValue: 14000,
      mileageCurrent: 65200, driverId: 'drv-004',
      critAir: '1', insuranceExpiry: new Date('2026-12-31'), ctExpiry: new Date('2026-11-01'),
      aiRiskScore: 61, aiRiskPart: 'Batterie 12V',
    },
    {
      id: 'veh-005', vehicleNumber: 'VEH-2024-00005', companyId: 'cmp-002',
      licensePlate: 'IJ-654-KL', vin: 'VF7JBHFWE58345678',
      brand: 'Citroën', model: 'Berlingo', year: 2023, color: 'Bleu',
      vehicleType: VehicleType.VU, fuelType: FuelType.ELECTRIC,
      status: VehicleStatus.ACTIVE, acquisitionType: AcquisitionType.LOA,
      acquisitionDate: new Date('2023-04-20'), purchasePrice: 28000, residualValue: 16000,
      mileageCurrent: 28100, driverId: 'drv-005',
      critAir: 'E', insuranceExpiry: new Date('2026-12-31'), ctExpiry: new Date('2027-04-20'),
      aiRiskScore: 8, aiRiskPart: null,
    },
    {
      id: 'veh-006', vehicleNumber: 'VEH-2024-00006', companyId: 'cmp-002',
      licensePlate: 'KL-987-MN', vin: 'VF3AAHFVCFS012345',
      brand: 'Peugeot', model: 'Expert', year: 2022, color: 'Gris',
      vehicleType: VehicleType.VU, fuelType: FuelType.DIESEL,
      status: VehicleStatus.ALERT, acquisitionType: AcquisitionType.LEASING,
      acquisitionDate: new Date('2022-09-01'), purchasePrice: 31000, residualValue: 12000,
      mileageCurrent: 51400, driverId: null,
      critAir: '2', insuranceExpiry: new Date('2026-12-31'), ctExpiry: new Date('2026-09-01'),
      aiRiskScore: 74, aiRiskPart: 'Courroie distribution',
    },
  ];

  for (const v of vehiclesRaw) {
    await prisma.vehicle.create({ data: v });
    console.log(`   ✓ ${v.vehicleNumber} — ${v.brand} ${v.model} [${v.companyId}]`);
  }

  console.log('✅  Vehicles done');

  // ═══════════════════════════════════════════════════
  // MAINTENANCES
  // ═══════════════════════════════════════════════════
  console.log('🔧  Seeding maintenances...');

  const maintenancesRaw = [
    // cmp-001
    {
      id: 'mnt-001', vehicleId: 'veh-001',
      type: MaintenanceType.PREVENTIVE, status: MaintenanceStatus.IN_PROGRESS,
      label: 'Vidange + filtres',
      description: 'Vidange huile moteur + remplacement filtre à huile et air',
      mileageAtService: 87000,
      garageName: 'Garage Dupont', garageAddress: '8 Rue de la Mécanique, 75012 Paris',
      scheduledAt: new Date('2026-05-07T09:00:00Z'),
      laborCost: 120, partsCost: 200, totalCost: 320, currency: 'EUR',
      aiPredicted: false,
    },
    {
      id: 'mnt-002', vehicleId: 'veh-002',
      type: MaintenanceType.PREVENTIVE, status: MaintenanceStatus.PLANNED,
      label: 'Révision 100 000 km',
      description: 'Révision complète : courroie distribution, bougies, freins, pneus',
      mileageAtService: 124000,
      garageName: 'Peugeot Service Paris', garageAddress: '22 Av. de la Grande Armée, 75017 Paris',
      scheduledAt: new Date('2026-05-15T08:00:00Z'),
      laborCost: 350, partsCost: 500, totalCost: 850, currency: 'EUR',
      aiPredicted: false,
    },
    {
      id: 'mnt-003', vehicleId: 'veh-003',
      type: MaintenanceType.CURATIVE, status: MaintenanceStatus.DONE,
      label: 'Remplacement freins avant',
      description: 'Remplacement plaquettes et disques freins avant',
      mileageAtService: 42500,
      garageName: 'AD Garage Vincennes', garageAddress: '5 Rue de l\'Industrie, 94300 Vincennes',
      scheduledAt: new Date('2026-04-29T10:00:00Z'), completedAt: new Date('2026-04-29T14:00:00Z'),
      laborCost: 220, partsCost: 420, totalCost: 640, currency: 'EUR',
      aiPredicted: true, aiRiskScore: 79, aiPredictedPart: 'Freins avant',
    },
    // cmp-002
    {
      id: 'mnt-004', vehicleId: 'veh-004',
      type: MaintenanceType.PREVENTIVE, status: MaintenanceStatus.PLANNED,
      label: 'Contrôle batterie 12V',
      description: 'Vérification et remplacement possible de la batterie auxiliaire',
      mileageAtService: 65000,
      garageName: 'Ford Service Lyon', garageAddress: '14 Rue de la République, 69001 Lyon',
      scheduledAt: new Date('2026-05-20T10:00:00Z'),
      laborCost: 80, partsCost: 180, totalCost: 260, currency: 'EUR',
      aiPredicted: true, aiRiskScore: 61, aiPredictedPart: 'Batterie 12V',
    },
    {
      id: 'mnt-005', vehicleId: 'veh-006',
      type: MaintenanceType.CURATIVE, status: MaintenanceStatus.PLANNED,
      label: 'Remplacement courroie distribution',
      description: 'Courroie de distribution proche de la limite de kilométrage',
      mileageAtService: 51000,
      garageName: 'Peugeot Service Lyon', garageAddress: '10 Av. Berthelot, 69007 Lyon',
      scheduledAt: new Date('2026-07-25T08:00:00Z'),
      laborCost: 400, partsCost: 350, totalCost: 750, currency: 'EUR',
      aiPredicted: true, aiRiskScore: 74, aiPredictedPart: 'Courroie distribution',
    },
  ];

  for (const m of maintenancesRaw) {
    await prisma.maintenance.create({ data: m });
    console.log(`   ✓ ${m.id} — ${m.label}`);
  }

  console.log('✅  Maintenances done');

  // ═══════════════════════════════════════════════════
  // FUELS
  // ═══════════════════════════════════════════════════
  console.log('⛽  Seeding fuels...');

  const fuelsRaw = [
    // cmp-001
    { id: 'fuel-001', vehicleId: 'veh-001', driverId: 'drv-001', fueledAt: new Date('2026-05-07T08:14:00Z'), fuelType: FuelType.DIESEL, quantityLiters: 52.4, pricePerLiter: 1.84, totalCost: 96.42, mileageAtFuel: 87420, stationName: 'Total Paris 8e', isAnomaly: false, anomalyScore: 5 },
    { id: 'fuel-002', vehicleId: 'veh-002', driverId: 'drv-002', fueledAt: new Date('2026-05-06T17:30:00Z'), fuelType: FuelType.DIESEL, quantityLiters: 74.1, pricePerLiter: 1.82, totalCost: 134.86, mileageAtFuel: 124310, stationName: 'Shell Vincennes', isAnomaly: true, anomalyReason: 'Consommation +23% vs moyenne flotte', anomalyScore: 78 },
    { id: 'fuel-003', vehicleId: 'veh-003', driverId: 'drv-003', fueledAt: new Date('2026-05-05T11:45:00Z'), fuelType: FuelType.DIESEL, quantityLiters: 61.2, pricePerLiter: 1.91, totalCost: 116.89, mileageAtFuel: 42800, stationName: 'BP A6 Sud', isAnomaly: false, anomalyScore: 8 },
    { id: 'fuel-004', vehicleId: 'veh-001', driverId: 'drv-001', fueledAt: new Date('2026-04-28T09:00:00Z'), fuelType: FuelType.DIESEL, quantityLiters: 48.6, pricePerLiter: 1.79, totalCost: 87.00, mileageAtFuel: 85100, stationName: 'Total Paris 17e', isAnomaly: false, anomalyScore: 4 },
    // cmp-002
    { id: 'fuel-005', vehicleId: 'veh-004', driverId: 'drv-004', fueledAt: new Date('2026-05-08T10:00:00Z'), fuelType: FuelType.DIESEL, quantityLiters: 58.0, pricePerLiter: 1.85, totalCost: 107.30, mileageAtFuel: 65200, stationName: 'BP Lyon Sud', isAnomaly: false, anomalyScore: 6 },
    { id: 'fuel-006', vehicleId: 'veh-004', driverId: 'drv-004', fueledAt: new Date('2026-04-30T15:00:00Z'), fuelType: FuelType.DIESEL, quantityLiters: 62.4, pricePerLiter: 1.83, totalCost: 114.19, mileageAtFuel: 64100, stationName: 'Total Lyon Part-Dieu', isAnomaly: false, anomalyScore: 3 },
  ];

  for (const f of fuelsRaw) {
    await prisma.fuel.create({ data: f });
    console.log(`   ✓ ${f.id} — ${f.quantityLiters}L (${f.stationName})`);
  }

  console.log('✅  Fuels done');

  // ═══════════════════════════════════════════════════
  // ALERTS
  // ═══════════════════════════════════════════════════
  console.log('🚨  Seeding alerts...');

  const alertsRaw = [
    // cmp-001
    { id: 'alr-001', vehicleId: 'veh-003', driverId: 'drv-003', severity: AlertSeverity.URGENT, type: 'speeding', title: 'Excès de vitesse — 142 km/h', description: 'Vitesse maximale dépassée sur A6 (142 km/h, limite 130 km/h).', status: AlertStatus.READ, triggeredAt: new Date('2026-05-07T07:18:00Z') },
    { id: 'alr-002', vehicleId: 'veh-002', driverId: 'drv-002', severity: AlertSeverity.URGENT, type: 'geofence_exit', title: 'Sortie de zone geofencing', description: 'Le véhicule a quitté la zone autorisée Île-de-France.', status: AlertStatus.READ, triggeredAt: new Date('2026-05-07T06:45:00Z') },
    { id: 'alr-003', vehicleId: 'veh-002', driverId: null, severity: AlertSeverity.WARNING, type: 'ct_expiring', title: 'CT à renouveler dans 7 jours', description: 'Le CT de CD-456-EF expire le 14/05/2026.', status: AlertStatus.RESOLVED, triggeredAt: new Date('2026-05-06T09:00:00Z') },
    // cmp-002
    { id: 'alr-004', vehicleId: 'veh-006', driverId: null, severity: AlertSeverity.CRITICAL, type: 'maintenance_overdue', title: 'Entretien en retard — courroie', description: 'La courroie de distribution approche de sa limite. Risque de casse moteur.', status: AlertStatus.NEW, triggeredAt: new Date('2026-07-15T08:00:00Z') },
    { id: 'alr-005', vehicleId: 'veh-004', driverId: 'drv-004', severity: AlertSeverity.WARNING, type: 'ct_expiring', title: 'CT à renouveler dans 14 jours', description: 'Le CT de GH-321-IJ expire le 01/08/2026.', status: AlertStatus.NEW, triggeredAt: new Date('2026-07-18T09:00:00Z') },
  ];

  for (const a of alertsRaw) {
    await prisma.alert.create({ data: a });
    console.log(`   ✓ ${a.id} — [${a.severity}] ${a.title}`);
  }

  console.log('✅  Alerts done');

  // ═══════════════════════════════════════════════════
  // VIOLATIONS
  // ═══════════════════════════════════════════════════
  console.log('⚠️   Seeding violations...');

  const violationsRaw = [
    // cmp-001
    { id: 'vio-001', vehicleId: 'veh-003', driverId: 'drv-001', violationDate: new Date('2026-05-02T14:30:00Z'), type: 'speeding', description: 'Excès de vitesse 148 km/h — A10 direction Bordeaux', location: 'A10, km 42, 91300 Massy', amount: 135, currency: 'EUR', pointsLost: 3, status: ViolationStatus.PENDING, drivingScoreImpact: -8 },
    { id: 'vio-002', vehicleId: 'veh-001', driverId: 'drv-002', violationDate: new Date('2026-04-28T16:00:00Z'), type: 'parking', description: 'Stationnement interdit — Zone rouge', location: '12 Rue de Rivoli, 75001 Paris', amount: 35, currency: 'EUR', pointsLost: 0, status: ViolationStatus.PAID, paidAt: new Date('2026-05-01T10:00:00Z'), paidBy: 'company', drivingScoreImpact: -2 },
    // cmp-002
    { id: 'vio-003', vehicleId: 'veh-004', driverId: 'drv-004', violationDate: new Date('2026-06-10T09:00:00Z'), type: 'speeding', description: 'Excès de vitesse 112 km/h en agglomération', location: 'RN7, Lyon', amount: 90, currency: 'EUR', pointsLost: 2, status: ViolationStatus.PENDING, drivingScoreImpact: -5 },
  ];

  for (const v of violationsRaw) {
    await prisma.violation.create({ data: v });
    console.log(`   ✓ ${v.id} — ${v.type} (${v.status})`);
  }

  console.log('✅  Violations done');

  // ═══════════════════════════════════════════════════
  // CLAIMS
  // ═══════════════════════════════════════════════════
  console.log('🛡️   Seeding claims...');

  const claimsRaw = [
    // cmp-001
    { id: 'clm-001', vehicleId: 'veh-002', driverId: 'drv-002', claimDate: new Date('2026-03-15T10:00:00Z'), type: 'accident', description: 'Accrochage en parking — dommages légers aile arrière gauche', location: 'Parking Carrefour, Vincennes', isDriverResponsible: true, thirdPartyInvolved: false, insurerName: 'AXA Entreprises', claimReference: 'AXA-2026-789456', status: ClaimStatus.SETTLED, estimatedCost: 1200, settledAmount: 950, deductible: 250, currency: 'EUR' },
    // cmp-002
    { id: 'clm-002', vehicleId: 'veh-005', driverId: 'drv-005', claimDate: new Date('2026-05-20T14:00:00Z'), type: 'theft_attempt', description: 'Tentative d\'effraction sur le véhicule en stationnement', location: 'Parking Bellecour, Lyon', isDriverResponsible: false, thirdPartyInvolved: false, insurerName: 'Allianz Pro', claimReference: 'ALLZ-2026-112233', status: ClaimStatus.IN_PROGRESS, estimatedCost: 800, currency: 'EUR' },
  ];

  for (const c of claimsRaw) {
    await prisma.claim.create({ data: c });
    console.log(`   ✓ ${c.id} — ${c.type} (${c.status})`);
  }

  console.log('✅  Claims done');

  // ═══════════════════════════════════════════════════
  // RÉSUMÉ
  // ═══════════════════════════════════════════════════
  console.log('\n🎉  Seed terminé avec succès !');
  console.log('');
  console.log('╔════════════════════════════════════════════════════════╗');
  console.log('║              COMPTES DE DÉMONSTRATION                 ║');
  console.log('╠════════════════════════════════════════════════════════╣');
  console.log('║  👑 ADMIN        admin@fleetos.fr      Admin1234!      ║');
  console.log('╠════════════════════════════════════════════════════════╣');
  console.log('║  🚗 FM 1 (cmp-001) fleet@fleetos.fr   Fleet1234!      ║');
  console.log('║  👤 Driver FM1   driver@fleetos.fr     Driver123!      ║');
  console.log('╠════════════════════════════════════════════════════════╣');
  console.log('║  🚗 FM 2 (cmp-002) pierre@fleetos.fr  Fleet1234!      ║');
  console.log('║  👤 Driver FM2   marie@fleetos.fr      Driver123!      ║');
  console.log('║  👤 Driver FM2   sekou@fleetos.fr      Driver123!      ║');
  console.log('╚════════════════════════════════════════════════════════╝');
}

main()
  .catch(e => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());
