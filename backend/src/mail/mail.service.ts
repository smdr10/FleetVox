import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as nodemailer from 'nodemailer';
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
  private readonly logger     = new Logger(MailService.name);
  private readonly devMode:   boolean;
  private readonly from:      string;
  private readonly appUrl:    string;
  private transporter: nodemailer.Transporter | null = null;
  private readonly cache = new Map<string, string>();

  constructor(private readonly config: ConfigService) {
    const host = config.get<string>('MAIL_HOST');
    this.from   = config.get<string>('MAIL_FROM', 'FleetOS <noreply@fleetos.fr>');
    this.appUrl = config.get<string>('APP_URL', 'http://127.0.0.1:5500/fleetos');
    this.devMode = !host;

    if (!this.devMode) {
      const port   = config.get<number>('MAIL_PORT', 587);
      const secure = port === 465;
      this.transporter = nodemailer.createTransport({
        host,
        port,
        secure,
        auth: {
          user: config.get<string>('MAIL_USER'),
          pass: config.get<string>('MAIL_PASS'),
        },
      });
      this.logger.log(`SMTP configuré — ${host}:${port}`);
    } else {
      this.logger.warn('MAIL_HOST absent — les emails seront loggués en console (mode dev)');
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
      await this.transporter!.sendMail({
        from:    this.from,
        to:      opts.to,
        subject: opts.subject,
        html:    opts.html,
      });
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
