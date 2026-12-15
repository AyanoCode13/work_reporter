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

export function buildRawMessage(input: {
  fromName: string | null | undefined;
  fromEmail: string;
  to: string;
  subject: string;
  text: string;
  html: string;
}): string {
  const boundary = "work-report-boundary";
  const lines = [
    `From: ${address(input.fromName, input.fromEmail)}`,
    `To: ${input.to}`,
    `Subject: ${encodeHeader(input.subject)}`,
    "MIME-Version: 1.0",
    `Content-Type: multipart/alternative; boundary="${boundary}"`,
    "",
    `--${boundary}`,
    "Content-Type: text/plain; charset=UTF-8",
    "Content-Transfer-Encoding: 8bit",
    "",
    input.text,
    "",
    `--${boundary}`,
    "Content-Type: text/html; charset=UTF-8",
    "Content-Transfer-Encoding: 8bit",
    "",
    input.html,
    "",
    `--${boundary}--`,
    "",
  ];
  return lines.join("\r\n");
}
