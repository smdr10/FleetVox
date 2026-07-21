import { Module } from '@nestjs/common';
import { DriverEventsController } from './driver-events.controller';
import { DriverEventsService } from './driver-events.service';

@Module({
  controllers: [DriverEventsController],
  providers: [DriverEventsService],
})
export class DriverEventsModule {}
