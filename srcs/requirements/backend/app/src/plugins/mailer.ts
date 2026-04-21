// ./plugins/mailer.ts

import { google, gmail_v1 } from "googleapis";
import fp from "fastify-plugin";
import { FastifyInstance, FastifyError } from "fastify";

// Type definitions for OAuth2 and Gmail clients
type OAuth2Client = InstanceType<typeof google.auth.OAuth2>;

// Add support for attachments
type Attachment = {
  filename: string;
  contentType: string;
  content: Buffer | string; // Buffer or base64 encoded string
};

// Variables are already there thanks to the env_file of Docker Compose!
const refreshToken: string = process.env.GMAIL_REFRESH_TOKEN ?? "";
const clientId: string = process.env.GMAIL_CLIENT_ID ?? "";
const clientSecret: string = process.env.GMAIL_CLIENT_SECRET ?? "";


const gmailPlugin = async (app: FastifyInstance): Promise<void> => {
  // Direct initialization of the OAuth2 client
  const oauth2Client: OAuth2Client = new google.auth.OAuth2(clientId, clientSecret);
  oauth2Client.setCredentials({
    refresh_token: refreshToken
  });

  // Creation of the Gmail client
  const gmail: gmail_v1.Gmail = google.gmail({
    version: 'v1',
    auth: oauth2Client
  });

  const createBase64Mail = (
    to: string,
    subject: string,
    body: string,
    from: string,
    attachment?: Attachment
  ): string => {
    let message: string;
    if (!attachment) {
      // Simple message (text only)
      message = [
        `From: "ft_transcendence" <${from}>`,
        `To: ${to}`,
        `Subject: =?utf-8?B?${Buffer.from(subject).toString('base64')}?=`,
        'MIME-Version: 1.0',
        'Content-Type: text/plain; charset=utf-8',
        'Content-Transfer-Encoding: base64',
        '',
        Buffer.from(body).toString('base64')
      ].join('\n');
    }
    else {
      // Message with attachment (multipart/mixed)
      const boundary = '----=_Part_' + Math.random().toString(36).slice(2, 15);
      message = [
        `From: "ft_transcendence" <${from}>`,
        `To: ${to}`,
        `Subject: =?utf-8?B?${Buffer.from(subject).toString('base64')}?=`,
        'MIME-Version: 1.0',
        `Content-Type: multipart/mixed; boundary="${boundary}"`,
        '',
        `--${boundary}`,
        'Content-Type: text/plain; charset="utf-8"',
        'Content-Transfer-Encoding: base64',
        '',
        Buffer.from(body).toString('base64'),
        '',
        `--${boundary}`,
        `Content-Type: ${attachment.contentType}; name="${attachment.filename}"`,
        `Content-Disposition: attachment; filename="${attachment.filename}"`,
        'Content-Transfer-Encoding: base64',
        '',
        (Buffer.isBuffer(attachment.content)
          ? attachment.content.toString('base64')
          : attachment.content),
        '',
        `--${boundary}--`,
        ''
      ].join('\n');
    }
    return Buffer.from(message)
                 .toString('base64')
                 .replace(/\+/g, '-')
                 .replace(/\//g, '_')
                 .replace(/=+$/, '');
  };

  const sendMail = async (recipient: string, subject: string, text: string, from: string, attachment?: Attachment): Promise<void> => {
    const rawMail: string = createBase64Mail(recipient, subject, text, from, attachment);
    try {
      await gmail.users.messages.send({
        userId: 'me',
        requestBody: { raw: rawMail },
      });
    } catch (error: any) {
      app.log.error(error, `Failed to send email to ${recipient}`);
      throw error;
    }
  };
  app.decorate('sendMail', sendMail);
};

export default fp(gmailPlugin);