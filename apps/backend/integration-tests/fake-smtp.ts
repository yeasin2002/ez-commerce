import { createServer, Server } from "net";

export type ReceivedEmail = {
  /** From the SMTP envelope: who really gets it */
  to: string[];
  headers: string;
  subject: string;
  text: string;
  html: string;
};

const decodeQuotedPrintable = (value: string) =>
  Buffer.from(
    value
      .replace(/=\r\n/g, "")
      .replace(/=([0-9A-F]{2})/g, (_, hex) => String.fromCharCode(parseInt(hex, 16))),
    "latin1"
  ).toString("utf8");

const decodePart = (raw: string, type: string) => {
  const part = raw.split(/\r\n--[^\r\n]+/).find((p) => p.includes(`Content-Type: ${type}`)) ?? "";
  const [headers, ...body] = part.trimStart().split("\r\n\r\n");
  const content = body.join("\r\n\r\n");
  if (/base64/i.test(headers)) return Buffer.from(content, "base64").toString("utf8");
  return /quoted-printable/i.test(headers) ? decodeQuotedPrintable(content) : content;
};

const parse = (to: string[], raw: string): ReceivedEmail => {
  const headers = raw.slice(0, raw.indexOf("\r\n\r\n")).replace(/\r\n[ \t]/g, " ");
  return {
    to,
    headers,
    subject: headers.match(/^Subject: (.*)$/m)?.[1] ?? "",
    text: decodePart(raw, "text/plain"),
    html: decodePart(raw, "text/html"),
  };
};

/** A local mail server that keeps what it receives. Nothing leaves this computer. */
export class FakeSmtp {
  emails: ReceivedEmail[] = [];
  /** Recipients the server turns away, and how often it did */
  rejected = new Map<string, number>();
  /** Takes emails, but never confirms them */
  isSilent = false;
  private server: Server;

  start(port: number) {
    this.server = createServer((socket) => {
      let to: string[] = [];
      let data: string | null = null;
      let buffer = "";
      const reply = (line: string) => socket.write(`${line}\r\n`);

      socket.on("error", () => {});
      socket.on("data", (chunk) => {
        buffer += chunk.toString("latin1");
        let end: number;
        while ((end = buffer.indexOf("\r\n")) >= 0) {
          const line = buffer.slice(0, end);
          buffer = buffer.slice(end + 2);
          if (data !== null) {
            if (line === ".") {
              this.emails.push(parse(to, data));
              [to, data] = [[], null];
              if (!this.isSilent) reply("250 Saved");
            } else {
              data += `${line.replace(/^\./, "")}\r\n`;
            }
          } else if (/^EHLO/i.test(line)) {
            reply("250-localhost");
            reply("250 AUTH PLAIN");
          } else if (/^AUTH PLAIN/i.test(line)) {
            const [, user, password] = Buffer.from(line.slice(11), "base64").toString().split("\0");
            reply(user === "shop" && password === "secret" ? "235 Welcome" : "535 Wrong password");
          } else if (/^RCPT TO/i.test(line)) {
            const address = line.match(/<(.*)>/)![1];
            const failures = this.rejected.get(address);
            if (failures === undefined) {
              to.push(address);
              reply("250 Ok");
            } else {
              this.rejected.set(address, failures + 1);
              reply("451 Try again later");
            }
          } else if (/^DATA/i.test(line)) {
            data = "";
            reply("354 Go ahead");
          } else if (/^QUIT/i.test(line)) {
            reply("221 Bye");
            socket.end();
          } else {
            reply("250 Ok");
          }
        }
      });
      reply("220 localhost ready");
    });
    return new Promise<void>((resolve, reject) => {
      this.server.once("error", reject);
      this.server.listen(port, "127.0.0.1", resolve);
    });
  }

  stop() {
    return new Promise((resolve) => this.server.close(resolve));
  }

  to(address: string) {
    return this.emails.filter((email) => email.to.includes(address));
  }
}
