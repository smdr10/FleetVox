import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { PrismaService } from '../../prisma/prisma.service';
import { UserStatus } from '@prisma/client';

export interface JwtPayload {
  sub:       string;
  email:     string;
  role:      string;
  companyId: string | null;
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    config: ConfigService,
    private readonly prisma: PrismaService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      secretOrKey:    config.getOrThrow<string>('JWT_SECRET'),
    });
  }

  async validate(payload: JwtPayload) {
    const user = await this.prisma.user.findUnique({
      where:  { id: payload.sub },
      select: {
        id:        true,
        email:     true,
        firstName: true,
        lastName:  true,
        role:      true,
        status:    true,
        companyId: true,
      },
    });

    if (!user) throw new UnauthorizedException('Compte introuvable');

    // Bloquer tout accès si le compte n'est pas ACTIVE
    if (user.status !== UserStatus.ACTIVE) {
      const messages: Record<string, string> = {
        [UserStatus.PENDING_VERIFICATION]: 'Veuillez confirmer votre adresse email avant de vous connecter.',
        [UserStatus.PENDING_INVITATION]:   'Vous devez d\'abord définir votre mot de passe via le lien d\'invitation.',
        [UserStatus.SUSPENDED]:            'Votre compte a été suspendu. Contactez l\'administrateur.',
      };
      throw new UnauthorizedException(messages[user.status] ?? 'Compte non actif');
    }

    return user;
  }
}
