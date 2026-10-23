import { Injectable, Logger } from '@nestjs/common';

/**
 * No SMTP/email provider is configured for this project (no such
 * credentials exist in scope). This service exists so the rest of the app
 * (password reset, in particular) can depend on a stable "send an email"
 * interface — in a real deployment, `sendPasswordResetEmail` would call an
 * actual provider (Nodemailer + SMTP, SendGrid, Resend, ...). For now it
 * logs the content, which is enough to fully exercise and demonstrate the
 * reset flow end-to-end without real email infrastructure.
 */
@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);

  async sendPasswordResetEmail(to: string, resetUrl: string): Promise<void> {
    this.logger.log(
      `[DEV EMAIL] Password reset requested for ${to}. Reset link: ${resetUrl}`,
    );
  }
}
