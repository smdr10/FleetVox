import {
  Controller, Post, Get, Body, Param,
  HttpCode, HttpStatus, UseGuards,
} from '@nestjs/common';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import { AuthService } from './auth.service';
import { LoginDto } from './dto/login.dto';
import { AcceptInvitationDto } from './dto/accept-invitation.dto';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { CurrentUser } from './decorators/current-user.decorator';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  // ── Inscription Fleet Manager ────────────────────────────────────────────
  // Le rôle est TOUJOURS forcé à FLEET_MANAGER côté serveur.
  // Tout champ "role" dans le body est ignoré.
  @Post('register')
  register(@Body() dto: {
    email: string; password: string;
    firstName: string; lastName: string;
    companyName: string; siret?: string;
  }) {
    return this.authService.registerFleetManager(dto);
  }

  // ── Vérification email ───────────────────────────────────────────────────
  @Get('verify/:token')
  verifyEmail(@Param('token') token: string) {
    return this.authService.verifyEmail(token);
  }

  // ── Renvoi email de vérification (3 / minute par IP) ─────────────────────
  @Post('resend-verification')
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 3, ttl: 60_000 } })
  @HttpCode(HttpStatus.OK)
  resendVerification(@Body() body: { email: string }) {
    return this.authService.resendVerification(body.email ?? '');
  }

  // ── Login ─────────────────────────────────────────────────────────────────
  @Post('login')
  @HttpCode(HttpStatus.OK)
  login(@Body() dto: LoginDto) {
    return this.authService.login(dto);
  }

  // ── Profil connecté ──────────────────────────────────────────────────────
  @Get('me')
  @UseGuards(JwtAuthGuard)
  me(@CurrentUser() user: any) {
    return user;
  }

  // ── Invitation conducteur : lire les infos du lien (public) ──────────────
  @Get('invite/:token')
  getInvitation(@Param('token') token: string) {
    return this.authService.getInvitation(token);
  }

  // ── Invitation conducteur : accepter + définir le mot de passe (public) ───
  @Post('invite/:token/accept')
  @HttpCode(HttpStatus.CREATED)
  acceptInvitation(
    @Param('token') token: string,
    @Body() dto: AcceptInvitationDto,
  ) {
    return this.authService.acceptInvitation(token, dto);
  }
}
