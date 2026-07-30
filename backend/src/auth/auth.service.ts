import {
  Injectable,
  ConflictException,
  UnauthorizedException,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../prisma/prisma.service';
import { MailService } from '../mail/mail.service';
import { LoginDto } from './dto/login.dto';
import { AcceptInvitationDto } from './dto/accept-invitation.dto';
import { Role, UserStatus, SubscriptionPlan, SubscriptionStatus } from '@prisma/client';
import { PLAN_CONFIG } from '../subscription/subscription.constants';

type TokenUser = {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: string;
  companyId: string | null;
};

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma:  PrismaService,
    private readonly jwt:     JwtService,
    private readonly config:  ConfigService,
    private readonly mail:    MailService,
  ) {}

  // ── Inscription Fleet Manager (publique) ─────────────────────────────────
  async registerFleetManager(dto: {
    email: string; password: string;
    firstName: string; lastName: string;
    companyName: string; siret?: string;
  }) {
    const existing = await this.prisma.user.findUnique({ where: { email: dto.email } });
    if (existing) throw new ConflictException('Email déjà utilisé');

    if (dto.siret) {
      const existingCompany = await this.prisma.company.findUnique({ where: { siret: dto.siret } });
      if (existingCompany) throw new ConflictException('Ce numéro SIRET est déjà utilisé');
    }

    const rounds = Number(this.config.get('BCRYPT_ROUNDS', 10));
    const hashed = await bcrypt.hash(dto.password, rounds);
    const verificationToken  = crypto.randomUUID();
    const verificationExpiry = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 h

    const { user } = await this.prisma.$transaction(async tx => {
      const company = await tx.company.create({
        data: {
          name:  dto.companyName,
          siret: dto.siret || `SIRET-${Date.now()}`,
          email: dto.email,
        },
      });

      // AUTO_ACTIVATE_ACCOUNTS=true (défaut) → compte activé sans email de vérification
      const autoActivate = this.config.get('AUTO_ACTIVATE_ACCOUNTS', 'true') === 'true';
      const user = await tx.user.create({
        data: {
          email:               dto.email,
          password:            hashed,
          firstName:           dto.firstName,
          lastName:            dto.lastName,
          role:                Role.FLEET_MANAGER,
          status:              autoActivate ? UserStatus.ACTIVE : UserStatus.PENDING_VERIFICATION,
          companyId:           company.id,
          emailVerifiedAt:     autoActivate ? new Date() : null,
          verificationToken:   autoActivate ? null : verificationToken,
          verificationExpiry:  autoActivate ? null : verificationExpiry,
        },
      });

      // Lie la Company à son propriétaire
      await tx.company.update({
        where: { id: company.id },
        data:  { ownerId: user.id },
      });

      // Crée l'abonnement TRIAL STARTER (30 jours)
      await tx.subscription.create({
        data: {
          companyId:       company.id,
          plan:            SubscriptionPlan.STARTER,
          status:          SubscriptionStatus.TRIAL,
          pricePerVehicle: PLAN_CONFIG[SubscriptionPlan.STARTER].pricePerVehicle,
          vehicleLimit:    PLAN_CONFIG[SubscriptionPlan.STARTER].vehicleLimit,
          startDate:       new Date(),
          trialEndsAt:     new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
        },
      });

      return { company, user };
    });

    if (!autoActivate) {
      await this.mail.sendVerificationEmail(user.email, user.firstName, verificationToken);
    }

    return {
      message: autoActivate
        ? 'Compte créé et activé. Vous pouvez vous connecter.'
        : 'Un email de vérification a été envoyé. Vérifiez votre boîte mail pour activer votre compte.',
    };
  }

  // ── Vérification email (publique) ─────────────────────────────────────────
  async verifyEmail(token: string) {
    const user = await this.prisma.user.findUnique({
      where: { verificationToken: token },
      select: { id: true, status: true, verificationExpiry: true },
    });

    if (!user || user.status !== UserStatus.PENDING_VERIFICATION) {
      throw new BadRequestException('Lien de vérification invalide');
    }
    if (user.verificationExpiry && new Date() > user.verificationExpiry) {
      throw new BadRequestException('Lien expiré — demandez un nouveau lien via le formulaire de renvoi');
    }

    await this.prisma.user.update({
      where: { id: user.id },
      data: {
        status:            UserStatus.ACTIVE,
        emailVerifiedAt:   new Date(),
        verificationToken: null,
        verificationExpiry: null,
      },
    });

    return { message: 'Adresse email confirmée. Vous pouvez maintenant vous connecter.' };
  }

  // ── Renvoi email de vérification (publique, rate-limitée) ─────────────────
  async resendVerification(email: string) {
    // Message générique — ne révèle pas si l'email existe
    const generic = {
      message: 'Si un compte en attente de vérification existe pour cet email, un nouveau lien vient d\'être envoyé.',
    };

    const user = await this.prisma.user.findUnique({
      where: { email },
      select: { id: true, status: true, firstName: true },
    });
    if (!user || user.status !== UserStatus.PENDING_VERIFICATION) return generic;

    const token  = crypto.randomUUID();
    const expiry = new Date(Date.now() + 24 * 60 * 60 * 1000);

    await this.prisma.user.update({
      where: { id: user.id },
      data:  { verificationToken: token, verificationExpiry: expiry },
    });

    await this.mail.sendVerificationEmail(email, user.firstName, token);
    return generic;
  }

  // ── Login ─────────────────────────────────────────────────────────────────
  async login(dto: LoginDto) {
    const user = await this.prisma.user.findUnique({ where: { email: dto.email } });
    if (!user) throw new UnauthorizedException('Identifiants invalides');

    // Vérifier le statut AVANT bcrypt pour donner un message clair
    if (user.status !== UserStatus.ACTIVE) {
      const messages: Record<string, string> = {
        [UserStatus.PENDING_VERIFICATION]:
          'Veuillez confirmer votre adresse email avant de vous connecter.',
        [UserStatus.PENDING_INVITATION]:
          'Vous devez d\'abord définir votre mot de passe via le lien d\'invitation reçu par email.',
        [UserStatus.SUSPENDED]:
          'Votre compte a été suspendu. Contactez votre administrateur.',
      };
      throw new UnauthorizedException(messages[user.status] ?? 'Compte non actif');
    }

    if (!user.password) throw new UnauthorizedException('Identifiants invalides');

    const valid = await bcrypt.compare(dto.password, user.password);
    if (!valid) throw new UnauthorizedException('Identifiants invalides');

    // Horodatage de la dernière connexion
    await this.prisma.user.update({
      where: { id: user.id },
      data:  { lastLoginAt: new Date() },
    });

    const payload: TokenUser = {
      id: user.id, email: user.email,
      firstName: user.firstName, lastName: user.lastName,
      role: user.role, companyId: user.companyId,
    };
    return { user: payload, access_token: this.signToken(payload) };
  }

  // ── Invitation : lire les infos (public) ─────────────────────────────────
  async getInvitation(token: string) {
    const user = await this.prisma.user.findUnique({
      where: { invitationToken: token },
      select: {
        id: true, status: true,
        firstName: true, lastName: true, email: true,
        invitationExpiry: true,
        company: { select: { name: true } },
      },
    });

    if (!user || user.status !== UserStatus.PENDING_INVITATION) {
      throw new NotFoundException('Invitation introuvable');
    }
    if (user.invitationExpiry && new Date() > user.invitationExpiry) {
      throw new BadRequestException('Cette invitation a expiré. Demandez un renvoi à votre gestionnaire de flotte.');
    }

    return {
      email:       user.email,
      firstName:   user.firstName,
      lastName:    user.lastName,
      companyName: user.company?.name ?? '',
    };
  }

  // ── Invitation : définir le mot de passe et activer le compte (public) ───
  async acceptInvitation(token: string, dto: AcceptInvitationDto) {
    const user = await this.prisma.user.findUnique({
      where:   { invitationToken: token },
      include: { company: { select: { name: true } } },
    });

    if (!user || user.status !== UserStatus.PENDING_INVITATION) {
      throw new NotFoundException('Invitation introuvable ou déjà utilisée');
    }
    if (user.invitationExpiry && new Date() > user.invitationExpiry) {
      throw new BadRequestException('Invitation expirée — demandez un renvoi d\'invitation à votre gestionnaire');
    }
    if (dto.password.length < 8) {
      throw new BadRequestException('Mot de passe trop court (min. 8 caractères)');
    }

    const rounds = Number(this.config.get('BCRYPT_ROUNDS', 10));
    const hashed = await bcrypt.hash(dto.password, rounds);

    const updated = await this.prisma.user.update({
      where: { id: user.id },
      data: {
        password:             hashed,
        status:               UserStatus.ACTIVE,
        invitationAcceptedAt: new Date(),
        invitationToken:      null,
        invitationExpiry:     null,
        lastLoginAt:          new Date(),
        ...(dto.firstName && { firstName: dto.firstName }),
        ...(dto.lastName  && { lastName:  dto.lastName }),
      },
      select: { id: true, email: true, firstName: true, lastName: true, role: true, companyId: true },
    });

    // Mise à jour du nom dans le profil Driver si le conducteur a changé son nom
    if (dto.firstName || dto.lastName) {
      await this.prisma.driver.updateMany({
        where: { userId: user.id },
        data: {
          ...(dto.firstName && { firstName: dto.firstName }),
          ...(dto.lastName  && { lastName:  dto.lastName }),
        },
      });
    }

    await this.mail.sendWelcomeEmail(updated.email, updated.firstName, user.company?.name ?? '');

    return { user: updated, access_token: this.signToken(updated) };
  }

  // ── Token JWT ─────────────────────────────────────────────────────────────
  private signToken(user: TokenUser) {
    return this.jwt.sign({
      sub:       user.id,
      email:     user.email,
      role:      user.role,
      companyId: user.companyId,
    });
  }
}
