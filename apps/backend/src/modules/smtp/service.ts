import type {
  ProviderSendNotificationDTO,
  ProviderSendNotificationResultsDTO,
} from "@medusajs/framework/types";
import { AbstractNotificationProviderService, MedusaError } from "@medusajs/framework/utils";
import { createTransport } from "nodemailer";

export type SmtpOptions = {
  host: string;
  port: number;
  secure: boolean;
  user?: string;
  password?: string;
  from?: string;
};

/** In the error when the mail server went silent, so nobody knows whether it took the email. */
export const UNCONFIRMED = "The mail server didn't confirm the email";

class SmtpNotificationProviderService extends AbstractNotificationProviderService {
  static identifier = "smtp";

  protected readonly transport_: ReturnType<typeof SmtpNotificationProviderService.connect>;

  constructor(_: unknown, options: SmtpOptions) {
    super();
    // Without them every email would be refused or link to localhost
    if (!options.from || !process.env.STOREFRONT_URL) {
      throw new MedusaError(
        MedusaError.Types.INVALID_ARGUMENT,
        "SMTP_HOST is set, so EMAIL_FROM and STOREFRONT_URL are needed as well"
      );
    }
    this.transport_ = SmtpNotificationProviderService.connect(options);
  }

  static connect({ host, port, secure, user, password, from }: SmtpOptions) {
    return createTransport(
      {
        host,
        port,
        secure,
        auth: user ? { user, pass: password } : undefined,
        connectionTimeout: 10_000,
        greetingTimeout: 10_000,
        socketTimeout: 20_000,
        disableFileAccess: true,
        disableUrlAccess: true,
      },
      { from }
    );
  }

  async send({
    to,
    content,
    provider_data,
  }: ProviderSendNotificationDTO): Promise<ProviderSendNotificationResultsDTO> {
    const replyTo = provider_data?.reply_to as string | undefined;
    const unsubscribeUrl = provider_data?.one_click_unsubscribe as string | undefined;
    const message = {
      // As objects, so a comma in an address can't add more recipients
      to: { name: "", address: to },
      replyTo: replyTo ? { name: "", address: replyTo } : undefined,
      subject: content?.subject,
      text: content?.text,
      html: content?.html,
      // Asks mail servers not to send out-of-office replies
      headers: {
        "Auto-Submitted": "auto-generated",
        ...(unsubscribeUrl && {
          "List-Unsubscribe": `<${unsubscribeUrl}>`,
          "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
        }),
      },
    };
    try {
      const { messageId } = await this.transport_.sendMail(message);
      return { id: messageId };
    } catch (error) {
      // Nodemailer's text for a silent server. A failed connection has another text.
      if ((error as Error).message !== "Timeout") throw error;
      throw new MedusaError(MedusaError.Types.UNEXPECTED_STATE, UNCONFIRMED);
    }
  }
}

export default SmtpNotificationProviderService;
