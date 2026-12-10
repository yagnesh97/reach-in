// Mail client URL builders for compose drafts
const MAIL_CLIENTS = Object.freeze({
  gmail: "gmail",
  outlook: "outlook",
  mailto: "mailto",
});

const MAIL_CLIENT_LABELS = {
  gmail: "Gmail",
  outlook: "Outlook",
  mailto: "System Default Mail App",
};

function buildMailDraftUrl(client, { bcc, subject, body }) {
  const bccParam = Array.isArray(bcc) ? bcc.join(",") : bcc || "";
  const encodedBcc = encodeURIComponent(bccParam);
  const encodedSubject = encodeURIComponent(subject || "");
  const encodedBody = encodeURIComponent(body || "");

  switch (client) {
    case MAIL_CLIENTS.outlook:
      return (
        "https://outlook.office.com/mail/deeplink/compose" +
        "?bcc=" +
        encodedBcc +
        "&subject=" +
        encodedSubject +
        "&body=" +
        encodedBody
      );
    case MAIL_CLIENTS.mailto:
      return (
        "mailto:" +
        "?bcc=" +
        encodedBcc +
        "&subject=" +
        encodedSubject +
        "&body=" +
        encodedBody
      );
    case MAIL_CLIENTS.gmail:
    default:
      return (
        "https://mail.google.com/mail/?view=cm" +
        "&bcc=" +
        encodedBcc +
        "&su=" +
        encodedSubject +
        "&body=" +
        encodedBody
      );
  }
}

const MAX_DRAFT_URL_LENGTH = 7000;

// Builds a draft URL, dropping trailing recipients if the link would be too long.
function buildMailDraftUrlLimited(client, { bcc, subject, body }) {
  let list = Array.isArray(bcc) ? bcc.slice() : [];
  let url = buildMailDraftUrl(client, { bcc: list, subject, body });
  while (url.length > MAX_DRAFT_URL_LENGTH && list.length > 1) {
    list = list.slice(0, Math.max(1, Math.floor(list.length * 0.9)));
    url = buildMailDraftUrl(client, { bcc: list, subject, body });
  }
  return { url, included: list.length, total: Array.isArray(bcc) ? bcc.length : 0 };
}

function getMailClientDraftLabel(client) {
  const name = MAIL_CLIENT_LABELS[client] || MAIL_CLIENT_LABELS.gmail;
  return `Open ${name} Draft`;
}
