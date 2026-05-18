import {
  PrismaClient,
  Role,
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
  InvoiceStatus,
} from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  const ROUNDS = parseInt(process.env.BCRYPT_ROUNDS ?? '10');

  // ─── COMPANIES ────────────────────────────────────────────────────────────
  console.log('🏢  Seeding companies...');

  await prisma.company.upsert({
    where: { id: 'cmp-001' },
    update: {},
    create: {
      id: 'cmp-001',
      name: 'Transport Express SAS',
      siret: '12345678900123',
      vatNumber: 'FR 32 123456789',
      email: 'contact@transport-express.fr',
      phone: '+33 1 23 45 67 89',
      address: '12 Rue de la Logistique',
      city: 'Paris',
      country: 'France',
      currency: 'EUR',
      language: 'fr',
      contractId: 'CTR-2024-00042',
      plan: Plan.PRO,
      pricePerVehicle: 25,
      maxVehicles: 25,
      contractStart: new Date('2024-01-01'),
      contractEnd: new Date('2027-01-01'),
    },
  });

  console.log('✅  Companies done');

  // ─── USERS ────────────────────────────────────────────────────────────────
  console.log('👤  Seeding users...');

  const usersRaw = [
    { id: 'usr-001', firstName: 'Jean',   lastName: 'Dupont', email: 'admin@fleetos.fr',  password: 'Admin1234!',  role: Role.ADMIN,         companyId: 'cmp-001', avatar: 'JD' },
    { id: 'usr-002', firstName: 'Sophie', lastName: 'Martin', email: 'fleet@fleetos.fr',  password: 'Fleet1234!',  role: Role.FLEET_MANAGER, companyId: 'cmp-001', avatar: 'SM' },
    { id: 'usr-003', firstName: 'Paul',   lastName: 'Martin', email: 'driver@fleetos.fr', password: 'Driver123!', role: Role.DRIVER,        companyId: 'cmp-001', avatar: 'PM' },
  ];

  for (const u of usersRaw) {
    const hashed = await bcrypt.hash(u.password, ROUNDS);
    await prisma.user.upsert({
      where: { id: u.id },
      update: {},
      create: { ...u, password: hashed },
    });
    console.log(`   ✓ ${u.email} [${u.role}]`);
  }

  console.log('✅  Users done');

  // ─── DRIVERS — sans vehicle d'abord (résoudre la dépendance circulaire) ──
  console.log('🧑‍✈️  Seeding drivers...');

  const driversRaw = [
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
      id: 'drv-002', companyId: 'cmp-001',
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
      id: 'drv-003', companyId: 'cmp-001',
      firstName: 'Ibrahima', lastName: 'KONÉ',
      email: 'ibrahima.kone@transport-express.fr', phone: '+33 7 11 22 33 44',
      birthDate: new Date('1988-07-14'),
      licenseNumber: '45EF78901234', licenseCategory: 'B, CE',
      licenseIssuedAt: new Date('2008-09-01'), licenseExpiresAt: new Date('2028-08-31'),
      licensePoints: 12, hasAdr: true, hasFimo: true, hasFcos: true,
      status: 'active', employmentType: 'employee',
      drivingScore: 95, drivingProfile: 'economic',
    },
    {
      id: 'drv-004', companyId: 'cmp-001',
      firstName: 'Sekou', lastName: 'BAMBA',
      email: 'sekou.bamba@transport-express.fr', phone: '+33 6 55 44 33 22',
      birthDate: new Date('1992-02-28'),
      licenseNumber: '67GH12345678', licenseCategory: 'B',
      licenseIssuedAt: new Date('2012-05-10'), licenseExpiresAt: new Date('2027-05-10'),
      licensePoints: 11, hasAdr: false, hasFimo: false, hasFcos: false,
      status: 'active', employmentType: 'employee',
      drivingScore: 71, drivingProfile: 'normal',
    },
  ];

  for (const d of driversRaw) {
    await prisma.driver.upsert({
      where: { id: d.id },
      update: {},
      create: d,
    });
    console.log(`   ✓ ${d.firstName} ${d.lastName}`);
  }

  console.log('✅  Drivers done');

  // ─── VEHICLES — avec driverId pour établir la relation ───────────────────
  console.log('🚗  Seeding vehicles...');

  const vehiclesRaw = [
    {
      id: 'veh-001', vehicleNumber: 'VEH-2024-00001', contractId: 'CTR-2024-00042', companyId: 'cmp-001',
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
      id: 'veh-002', vehicleNumber: 'VEH-2024-00002', contractId: 'CTR-2024-00042', companyId: 'cmp-001',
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
      id: 'veh-003', vehicleNumber: 'VEH-2024-00003', contractId: 'CTR-2024-00042', companyId: 'cmp-001',
      licensePlate: 'EF-789-GH', vin: 'WF0XXXGBXF8A12345',
      brand: 'Ford', model: 'Transit', year: 2023, color: 'Blanc',
      vehicleType: VehicleType.VU, fuelType: FuelType.DIESEL,
      status: VehicleStatus.ACTIVE, acquisitionType: AcquisitionType.LLD,
      acquisitionDate: new Date('2023-01-10'), purchasePrice: 35000, residualValue: 18000,
      mileageCurrent: 42800, driverId: 'drv-003',
      critAir: '1', insuranceExpiry: new Date('2026-12-31'), ctExpiry: new Date('2027-01-10'),
      aiRiskScore: 12, aiRiskPart: null,
    },
    {
      id: 'veh-004', vehicleNumber: 'VEH-2024-00007', contractId: 'CTR-2024-00042', companyId: 'cmp-001',
      licensePlate: 'GH-321-IJ', vin: 'WF0XXXGBXF8B98765',
      brand: 'Ford', model: 'Transit', year: 2022, color: 'Blanc',
      vehicleType: VehicleType.VU, fuelType: FuelType.DIESEL,
      status: VehicleStatus.ALERT, acquisitionType: AcquisitionType.LEASING,
      acquisitionDate: new Date('2022-06-01'), purchasePrice: 33000, residualValue: 14000,
      mileageCurrent: 65200, driverId: null,
      critAir: '1', insuranceExpiry: new Date('2026-12-31'), ctExpiry: new Date('2026-11-01'),
      aiRiskScore: 61, aiRiskPart: 'Batterie 12V',
    },
    {
      id: 'veh-005', vehicleNumber: 'VEH-2024-00012', contractId: 'CTR-2024-00042', companyId: 'cmp-001',
      licensePlate: 'IJ-654-KL', vin: 'VF7JBHFWE58345678',
      brand: 'Citroën', model: 'Berlingo', year: 2023, color: 'Bleu',
      vehicleType: VehicleType.VU, fuelType: FuelType.ELECTRIC,
      status: VehicleStatus.SUSPENDED, acquisitionType: AcquisitionType.LOA,
      acquisitionDate: new Date('2023-04-20'), purchasePrice: 28000, residualValue: 16000,
      mileageCurrent: 28100, driverId: 'drv-004',
      critAir: 'E', insuranceExpiry: new Date('2026-12-31'), ctExpiry: new Date('2027-04-20'),
      aiRiskScore: 8, aiRiskPart: null,
    },
  ];

  for (const v of vehiclesRaw) {
    await prisma.vehicle.upsert({
      where: { id: v.id },
      update: {},
      create: v,
    });
    console.log(`   ✓ ${v.vehicleNumber} — ${v.brand} ${v.model}`);
  }

  console.log('✅  Vehicles done');

  // ─── MAINTENANCE ──────────────────────────────────────────────────────────
  console.log('🔧  Seeding maintenances...');

  const maintenancesRaw = [
    {
      id: 'mnt-001', vehicleId: 'veh-001',
      type: MaintenanceType.PREVENTIVE, status: MaintenanceStatus.IN_PROGRESS,
      label: 'Vidange + filtres',
      description: 'Vidange huile moteur + remplacement filtre à huile et air',
      mileageAtService: 87000,
      garageName: 'Garage Dupont', garageAddress: '8 Rue de la Mécanique, 75012 Paris',
      scheduledAt: new Date('2026-05-07T09:00:00Z'), completedAt: null,
      laborCost: 120, partsCost: 200, totalCost: 320, currency: 'EUR',
      aiPredicted: false, aiRiskScore: null, aiPredictedPart: null,
    },
    {
      id: 'mnt-002', vehicleId: 'veh-002',
      type: MaintenanceType.PREVENTIVE, status: MaintenanceStatus.PLANNED,
      label: 'Révision 100 000 km',
      description: 'Révision complète : courroie distribution, bougies, freins, pneus',
      mileageAtService: 124000,
      garageName: 'Peugeot Service Paris', garageAddress: '22 Av. de la Grande Armée, 75017 Paris',
      scheduledAt: new Date('2026-05-15T08:00:00Z'), completedAt: null,
      laborCost: 350, partsCost: 500, totalCost: 850, currency: 'EUR',
      aiPredicted: false, aiRiskScore: null, aiPredictedPart: null,
    },
    {
      id: 'mnt-003', vehicleId: 'veh-003',
      type: MaintenanceType.CURATIVE, status: MaintenanceStatus.DONE,
      label: 'Remplacement freins avant',
      description: 'Remplacement plaquettes et disques freins avant suite à usure',
      mileageAtService: 42500,
      garageName: 'AD Garage Vincennes', garageAddress: '5 Rue de l\'Industrie, 94300 Vincennes',
      scheduledAt: new Date('2026-04-29T10:00:00Z'), completedAt: new Date('2026-04-29T14:00:00Z'),
      laborCost: 220, partsCost: 420, totalCost: 640, currency: 'EUR',
      aiPredicted: true, aiRiskScore: 79, aiPredictedPart: 'Freins avant',
    },
    {
      id: 'mnt-004', vehicleId: 'veh-004',
      type: MaintenanceType.PREVENTIVE, status: MaintenanceStatus.PLANNED,
      label: 'Contrôle batterie 12V',
      description: 'Vérification et remplacement possible de la batterie auxiliaire',
      mileageAtService: 65000,
      garageName: 'Ford Service Paris', garageAddress: '14 Rue de la République, 75011 Paris',
      scheduledAt: new Date('2026-05-20T10:00:00Z'), completedAt: null,
      laborCost: 80, partsCost: 180, totalCost: 260, currency: 'EUR',
      aiPredicted: true, aiRiskScore: 61, aiPredictedPart: 'Batterie 12V',
    },
  ];

  for (const m of maintenancesRaw) {
    await prisma.maintenance.upsert({
      where: { id: m.id },
      update: {},
      create: m,
    });
    console.log(`   ✓ ${m.id} — ${m.label}`);
  }

  console.log('✅  Maintenances done');

  // ─── FUEL ─────────────────────────────────────────────────────────────────
  console.log('⛽  Seeding fuels...');

  const fuelsRaw = [
    {
      id: 'fuel-001', vehicleId: 'veh-001', driverId: 'drv-001',
      fueledAt: new Date('2026-05-07T08:14:00Z'), fuelType: FuelType.DIESEL,
      quantityLiters: 52.4, pricePerLiter: 1.84, totalCost: 96.42, mileageAtFuel: 87420,
      stationName: 'Total Paris 8e', stationAddress: '45 Av. des Champs-Élysées, 75008 Paris',
      isAnomaly: false, anomalyReason: null, anomalyScore: 5,
    },
    {
      id: 'fuel-002', vehicleId: 'veh-002', driverId: 'drv-002',
      fueledAt: new Date('2026-05-06T17:30:00Z'), fuelType: FuelType.DIESEL,
      quantityLiters: 74.1, pricePerLiter: 1.82, totalCost: 134.86, mileageAtFuel: 124310,
      stationName: 'Shell Vincennes', stationAddress: '2 Av. de Paris, 94300 Vincennes',
      isAnomaly: true, anomalyReason: 'Consommation +23% vs moyenne flotte', anomalyScore: 78,
    },
    {
      id: 'fuel-003', vehicleId: 'veh-003', driverId: 'drv-003',
      fueledAt: new Date('2026-05-05T11:45:00Z'), fuelType: FuelType.DIESEL,
      quantityLiters: 61.2, pricePerLiter: 1.91, totalCost: 116.89, mileageAtFuel: 42800,
      stationName: 'BP A6 Sud', stationAddress: 'Aire de repos A6 Sud, 91700 Ste-Geneviève',
      isAnomaly: false, anomalyReason: null, anomalyScore: 8,
    },
    {
      id: 'fuel-004', vehicleId: 'veh-001', driverId: 'drv-001',
      fueledAt: new Date('2026-04-28T09:00:00Z'), fuelType: FuelType.DIESEL,
      quantityLiters: 48.6, pricePerLiter: 1.79, totalCost: 87.00, mileageAtFuel: 85100,
      stationName: 'Total Paris 17e', stationAddress: '12 Bd Pereire, 75017 Paris',
      isAnomaly: false, anomalyReason: null, anomalyScore: 4,
    },
    {
      id: 'fuel-005', vehicleId: 'veh-004', driverId: null,
      fueledAt: new Date('2026-04-20T14:00:00Z'), fuelType: FuelType.DIESEL,
      quantityLiters: 55.0, pricePerLiter: 1.83, totalCost: 100.65, mileageAtFuel: 64800,
      stationName: 'Intermarché Montreuil', stationAddress: '8 Bd de Vincennes, 93100 Montreuil',
      isAnomaly: false, anomalyReason: null, anomalyScore: 3,
    },
  ];

  for (const f of fuelsRaw) {
    await prisma.fuel.upsert({
      where: { id: f.id },
      update: {},
      create: f,
    });
    console.log(`   ✓ ${f.id} — ${f.quantityLiters}L (${f.stationName})`);
  }

  console.log('✅  Fuels done');

  // ─── ALERTS ───────────────────────────────────────────────────────────────
  console.log('🚨  Seeding alerts...');

  const alertsRaw = [
    {
      id: 'alr-001', vehicleId: 'veh-004', driverId: null,
      severity: AlertSeverity.CRITICAL, type: 'gps_jamming',
      title: 'Brouillage GPS détecté',
      description: 'Signal GPS brouillé sur le boîtier. Tentative probable de désactivation du tracking.',
      status: AlertStatus.NEW, triggeredAt: new Date('2026-05-07T08:41:00Z'),
    },
    {
      id: 'alr-002', vehicleId: 'veh-005', driverId: null,
      severity: AlertSeverity.CRITICAL, type: 'unauthorized_start',
      title: 'Démarrage non autorisé',
      description: 'Véhicule en mouvement sans session conducteur active. Vol potentiel.',
      status: AlertStatus.NEW, triggeredAt: new Date('2026-05-07T08:22:00Z'),
    },
    {
      id: 'alr-003', vehicleId: 'veh-003', driverId: 'drv-003',
      severity: AlertSeverity.URGENT, type: 'speeding',
      title: 'Excès de vitesse — 142 km/h',
      description: 'Vitesse maximale dépassée (142 km/h détecté, limite 130 km/h) sur A6.',
      status: AlertStatus.READ, triggeredAt: new Date('2026-05-07T07:18:00Z'),
    },
    {
      id: 'alr-004', vehicleId: 'veh-002', driverId: 'drv-002',
      severity: AlertSeverity.URGENT, type: 'geofence_exit',
      title: 'Sortie de zone geofencing',
      description: 'Le véhicule a quitté la zone autorisée Île-de-France.',
      status: AlertStatus.READ, triggeredAt: new Date('2026-05-07T06:45:00Z'),
    },
    {
      id: 'alr-005', vehicleId: 'veh-002', driverId: null,
      severity: AlertSeverity.WARNING, type: 'ct_expiring',
      title: 'CT à renouveler dans 7 jours',
      description: 'Le CT de CD-456-EF expire le 14/05/2026.',
      status: AlertStatus.RESOLVED, triggeredAt: new Date('2026-05-06T09:00:00Z'),
    },
  ];

  for (const a of alertsRaw) {
    await prisma.alert.upsert({
      where: { id: a.id },
      update: {},
      create: a,
    });
    console.log(`   ✓ ${a.id} — [${a.severity}] ${a.title}`);
  }

  console.log('✅  Alerts done');

  // ─── VIOLATIONS ───────────────────────────────────────────────────────────
  console.log('⚠️   Seeding violations...');

  const violationsRaw = [
    {
      id: 'vio-001', vehicleId: 'veh-003', driverId: 'drv-001',
      violationDate: new Date('2026-05-02T14:30:00Z'), type: 'speeding',
      description: 'Excès de vitesse 148 km/h — A10 direction Bordeaux',
      location: 'A10, km 42, 91300 Massy',
      amount: 135, currency: 'EUR', pointsLost: 3,
      status: ViolationStatus.PENDING, paidAt: null, paidBy: null, drivingScoreImpact: -8,
    },
    {
      id: 'vio-002', vehicleId: 'veh-001', driverId: 'drv-002',
      violationDate: new Date('2026-04-28T16:00:00Z'), type: 'parking',
      description: 'Stationnement interdit — Zone rouge',
      location: '12 Rue de Rivoli, 75001 Paris',
      amount: 35, currency: 'EUR', pointsLost: 0,
      status: ViolationStatus.PAID, paidAt: new Date('2026-05-01T10:00:00Z'), paidBy: 'company', drivingScoreImpact: -2,
    },
  ];

  for (const v of violationsRaw) {
    await prisma.violation.upsert({
      where: { id: v.id },
      update: {},
      create: v,
    });
    console.log(`   ✓ ${v.id} — ${v.type} (${v.amount}€)`);
  }

  console.log('✅  Violations done');

  // ─── CLAIMS ───────────────────────────────────────────────────────────────
  console.log('🛡️   Seeding claims...');

  await prisma.claim.upsert({
    where: { id: 'clm-001' },
    update: {},
    create: {
      id: 'clm-001', vehicleId: 'veh-002', driverId: 'drv-002',
      claimDate: new Date('2026-03-15T10:00:00Z'), type: 'accident',
      description: 'Accrochage en parking — dommages légers aile arrière gauche',
      location: 'Parking Carrefour, Vincennes',
      isDriverResponsible: true, thirdPartyInvolved: false,
      policeReportNumber: null,
      insurerName: 'AXA Entreprises', claimReference: 'AXA-2026-789456',
      status: ClaimStatus.SETTLED,
      estimatedCost: 1200, settledAmount: 950, deductible: 250, currency: 'EUR',
    },
  });

  console.log('✅  Claims done');

  // ─── INVOICES ─────────────────────────────────────────────────────────────
  console.log('🧾  Seeding invoices...');

  const invoicesRaw = [
    {
      id: 'inv-001', invoiceNumber: 'FAC-2026-00042', companyId: 'cmp-001', contractId: 'CTR-2024-00042',
      periodStart: new Date('2026-04-01'), periodEnd: new Date('2026-04-30'),
      vehicleCount: 20, pricePerVehicle: 25, subtotal: 500, vatRate: 20, vatAmount: 100, total: 600,
      currency: 'EUR', status: InvoiceStatus.PAID,
      dueDate: new Date('2026-05-01'), paidAt: new Date('2026-04-29T10:00:00Z'), paymentMethod: 'Stripe',
    },
    {
      id: 'inv-002', invoiceNumber: 'FAC-2026-00031', companyId: 'cmp-001', contractId: 'CTR-2024-00042',
      periodStart: new Date('2026-03-01'), periodEnd: new Date('2026-03-31'),
      vehicleCount: 19, pricePerVehicle: 25, subtotal: 475, vatRate: 20, vatAmount: 95, total: 570,
      currency: 'EUR', status: InvoiceStatus.PAID,
      dueDate: new Date('2026-04-01'), paidAt: new Date('2026-03-30T09:00:00Z'), paymentMethod: 'Stripe',
    },
    {
      id: 'inv-003', invoiceNumber: 'FAC-2026-00020', companyId: 'cmp-001', contractId: 'CTR-2024-00042',
      periodStart: new Date('2026-02-01'), periodEnd: new Date('2026-02-28'),
      vehicleCount: 18, pricePerVehicle: 25, subtotal: 450, vatRate: 20, vatAmount: 90, total: 540,
      currency: 'EUR', status: InvoiceStatus.PAID,
      dueDate: new Date('2026-03-01'), paidAt: new Date('2026-02-28T11:00:00Z'), paymentMethod: 'Stripe',
    },
  ];

  for (const i of invoicesRaw) {
    await prisma.invoice.upsert({
      where: { id: i.id },
      update: {},
      create: i,
    });
    console.log(`   ✓ ${i.invoiceNumber} — ${i.total}€ [${i.status}]`);
  }

  console.log('✅  Invoices done');
  console.log('\n🎉  Seed completed — all data loaded into PostgreSQL');
}

main()
  .catch((e) => {
    console.error('❌  Seed failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
