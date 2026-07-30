import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Resend } from 'resend';
import * as fs from 'fs';
import * as path from 'path';

interface SendOptions {
  to:      string;
  subject: string;
  html:    string;
  devLink?: string;
}

@Injectable()
export class MailService {
  private readonly logger   = new Logger(MailService.name);
  private readonly devMode: boolean;
  private readonly from:    string;
  private readonly appUrl:  string;
  private readonly resend:  Resend | null = null;
  private readonly cache = new Map<string, string>();

  constructor(config: ConfigService) {
    const apiKey  = config.get<string>('RESEND_API_KEY');
    this.from     = config.get<string>('MAIL_FROM', 'FleetOS <onboarding@resend.dev>');
    this.appUrl   = config.get<string>('APP_URL', 'http://127.0.0.1:5500/fleetos');
    this.devMode  = !apiKey;

    if (!this.devMode) {
      this.resend = new Resend(apiKey);
      this.logger.log('Resend configuré');
    } else {
      this.logger.warn('RESEND_API_KEY absent — emails loggués en console (mode dev)');
    }
  }

  isDevMode(): boolean { return this.devMode; }

  // ── API publique ─────────────────────────────────────────────────────────

  async sendVerificationEmail(to: string, firstName: string, token: string) {
    const verifyUrl = `${this.appUrl}/index.html?verify=${token}`;
    await this.send({
      to,
      subject: 'FleetOS — Confirmez votre adresse email',
      html:    this.render('verification.html', { FIRST_NAME: firstName, VERIFY_URL: verifyUrl }),
      devLink: verifyUrl,
    });
  }

  async sendInvitationEmail(
    to: string,
    firstName: string,
    companyName: string,
    token: string,
  ) {
    const inviteUrl = `${this.appUrl}/index.html?invite=${token}`;
    await this.send({
      to,
      subject: `FleetOS — Vous avez été invité à rejoindre ${companyName}`,
      html:    this.render('invitation.html', {
        FIRST_NAME:   firstName,
        COMPANY_NAME: companyName,
        INVITE_URL:   inviteUrl,
      }),
      devLink: inviteUrl,
    });
  }

  async sendWelcomeEmail(to: string, firstName: string, companyName: string) {
    const loginUrl = `${this.appUrl}/index.html`;
    await this.send({
      to,
      subject: 'Bienvenue sur FleetOS !',
      html:    this.render('welcome.html', {
        FIRST_NAME:   firstName,
        COMPANY_NAME: companyName,
        LOGIN_URL:    loginUrl,
      }),
      devLink: loginUrl,
    });
  }

  // ── Privé ────────────────────────────────────────────────────────────────

  private async send(opts: SendOptions) {
    if (this.devMode) {
      this.logger.log(
        `\n╔══════════════════════════════════════════════════════╗\n` +
        `║  [MAIL DEV]  ${opts.subject.padEnd(38)}║\n` +
        `╠══════════════════════════════════════════════════════╣\n` +
        `║  To:   ${opts.to.padEnd(46)}║\n` +
        `╚══════════════════════════════════════════════════════╝` +
        (opts.devLink ? `\n🔗 LIEN : ${opts.devLink}` : ''),
      );
      return;
    }

    try {
      const { error } = await this.resend!.emails.send({
        from:    this.from,
        to:      opts.to,
        subject: opts.subject,
        html:    opts.html,
      });
      if (error) {
        this.logger.error(`Resend error pour ${opts.to} — ${error.message}`);
        throw new Error(error.message);
      }
    } catch (err) {
      this.logger.error(`Échec d'envoi à ${opts.to} — ${(err as Error).message}`);
      throw err;
    }
  }

  private render(templateFile: string, vars: Record<string, string>): string {
    if (!this.cache.has(templateFile)) {
      const tplPath = path.join(__dirname, 'templates', templateFile);
      this.cache.set(templateFile, fs.readFileSync(tplPath, 'utf8'));
    }
    let html = this.cache.get(templateFile)!;
    for (const [key, value] of Object.entries(vars)) {
      html = html.replaceAll(`{{${key}}}`, value);
    }
    return html;
  }
}
