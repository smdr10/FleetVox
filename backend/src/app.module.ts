import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ThrottlerModule } from '@nestjs/throttler';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { PrismaModule } from './prisma/prisma.module';
import { AuthModule } from './auth/auth.module';
import { UsersModule } from './users/users.module';
import { VehiclesModule } from './vehicles/vehicles.module';
import { DriversModule } from './drivers/drivers.module';
import { FuelModule } from './fuel/fuel.module';
import { MaintenanceModule } from './maintenance/maintenance.module';
import { ViolationsModule } from './violations/violations.module';
import { ClaimsModule } from './claims/claims.module';
import { AlertsModule } from './alerts/alerts.module';
import { ContractsModule } from './contracts/contracts.module';
import { InvoicesModule } from './invoices/invoices.module';
import { AdminModule } from './admin/admin.module';
import { MailModule } from './mail/mail.module';
import { SubscriptionModule } from './subscription/subscription.module';
import { DriverEventsModule } from './driver-events/driver-events.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 10 }]),
    PrismaModule,
    AuthModule,
    UsersModule,
    VehiclesModule,
    DriversModule,
    FuelModule,
    MaintenanceModule,
    ViolationsModule,
    ClaimsModule,
    AlertsModule,
    ContractsModule,
    InvoicesModule,
    AdminModule,
    MailModule,
    SubscriptionModule,
    DriverEventsModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
