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
    const { messageId } = await this.transport_.sendMail({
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
    });
    return { id: messageId };
  }
}

export default SmtpNotificationProviderService;
