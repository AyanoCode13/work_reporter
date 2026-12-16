function encodeHeader(value: string): string {
  if (/^[\x20-\x7E]*$/.test(value)) return value;
  return `=?UTF-8?B?${Buffer.from(value, "utf8").toString("base64")}?=`;
}

function address(name: string | null | undefined, email: string): string {
  const trimmed = name?.trim();
  if (!trimmed) return email;
  const safe = trimmed.replaceAll('"', "'");
  return `${encodeHeader(`"${safe}"`)} <${email}>`;
}

export type MailImage = {
  cid: string;
  contentType: string;
  filename: string;
  data: Uint8Array;
};

function wrapBase64(data: Uint8Array): string {
  const encoded = Buffer.from(data).toString("base64");
  return encoded.replace(/.{1,76}/g, (line) => `${line}\r\n`).trimEnd();
}

function safeFilename(filename: string): string {
  const cleaned = filename.replace(/[^\w.\- ]+/g, "").trim();
  return cleaned || "error.jpg";
}

export function buildRawMessage(input: {
  fromName: string | null | undefined;
  fromEmail: string;
  to: string;
  subject: string;
  text: string;
  html: string;
  images?: MailImage[];
}): string {
  const alternative = "work-report-boundary";
  const body = [
    `--${alternative}`,
    "Content-Type: text/plain; charset=UTF-8",
    "Content-Transfer-Encoding: 8bit",
    "",
    input.text,
    "",
    `--${alternative}`,
    "Content-Type: text/html; charset=UTF-8",
    "Content-Transfer-Encoding: 8bit",
    "",
    input.html,
    "",
    `--${alternative}--`,
  ];
  const images = input.images ?? [];
  const mixed = "work-report-mixed";
  const contentType =
    images.length === 0
      ? `multipart/alternative; boundary="${alternative}"`
      : `multipart/mixed; boundary="${mixed}"`;
  const parts =
    images.length === 0
      ? body
      : [
          `--${mixed}`,
          `Content-Type: multipart/alternative; boundary="${alternative}"`,
          "",
          ...body,
          "",
          ...images.flatMap((image) => [
            `--${mixed}`,
            `Content-Type: ${image.contentType}`,
            "Content-Transfer-Encoding: base64",
            `Content-ID: <${image.cid}>`,
            `Content-Disposition: inline; filename="${safeFilename(image.filename)}"`,
            "",
            wrapBase64(image.data),
            "",
          ]),
          `--${mixed}--`,
        ];
  const lines = [
    `From: ${address(input.fromName, input.fromEmail)}`,
    `To: ${input.to}`,
    `Subject: ${encodeHeader(input.subject)}`,
    "MIME-Version: 1.0",
    `Content-Type: ${contentType}`,
    "",
    ...parts,
    "",
  ];
  return lines.join("\r\n");
}
