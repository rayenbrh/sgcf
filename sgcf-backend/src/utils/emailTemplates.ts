const FRENCH_MONTHS = [
  "janvier",
  "février",
  "mars",
  "avril",
  "mai",
  "juin",
  "juillet",
  "août",
  "septembre",
  "octobre",
  "novembre",
  "décembre"
] as const;

export function formatAmount(n: number): string {
  return `${n.toFixed(2)} DT`;
}

export function formatDate(d: Date): string {
  const day = d.getDate();
  const month = FRENCH_MONTHS[d.getMonth()];
  const year = d.getFullYear();
  return `${day} ${month} ${year}`;
}

function baseTemplate(title: string, body: string): string {
  const year = new Date().getFullYear();
  return `<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width">
  <title>${title}</title>
  <style>
    body { font-family: Arial, sans-serif; margin:0; background:#f4f4f4; color:#333; }
    .container { max-width:600px; margin:20px auto; background:white; border-radius:8px; overflow:hidden; box-shadow:0 2px 8px rgba(0,0,0,0.1); }
    .header { background:#1e3a5f; color:white; padding:24px; text-align:center; }
    .header h1 { margin:0; font-size:22px; }
    .header p { margin:4px 0 0; opacity:0.8; font-size:13px; }
    .body { padding:32px; }
    .body h2 { color:#1e3a5f; margin-top:0; }
    .highlight { background:#f0f4ff; border-left:4px solid #1e3a5f; padding:12px 16px; margin:16px 0; border-radius:0 4px 4px 0; }
    .amount { font-size:24px; font-weight:bold; color:#1e3a5f; }
    table { width:100%; border-collapse:collapse; margin:16px 0; }
    th { background:#1e3a5f; color:white; padding:8px 12px; text-align:left; }
    td { padding:8px 12px; border-bottom:1px solid #eee; }
    .footer { background:#f9f9f9; padding:16px 32px; font-size:12px; color:#888; border-top:1px solid #eee; text-align:center; }
    .btn { display:inline-block; background:#1e3a5f; color:white; padding:12px 24px; text-decoration:none; border-radius:4px; margin:16px 0; }
    .status-paid { color:#10B981; font-weight:bold; }
    .status-overdue { color:#EF4444; font-weight:bold; }
    .status-pending { color:#F59E0B; font-weight:bold; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>🏢 Cabinet SGCF</h1>
      <p>Système de Gestion Comptable et Financière</p>
    </div>
    <div class="body">${body}</div>
    <div class="footer">
      <p>Cet email a été envoyé automatiquement. Merci de ne pas répondre à ce message.</p>
      <p>© ${year} Cabinet SGCF. Tous droits réservés.</p>
    </div>
  </div>
</body>
</html>`;
}

export function welcomeEmail(name: string, email: string, temporaryPassword?: string): string {
  const pwdBlock =
    temporaryPassword !== undefined && temporaryPassword.length > 0
      ? `<strong>Mot de passe temporaire :</strong> ${temporaryPassword}<br><em>Veuillez changer votre mot de passe lors de votre première connexion.</em>`
      : "";
  const body = `
    <h2>Bienvenue sur SGCF, ${name} !</h2>
    <p>Votre compte a été créé avec succès.</p>
    <div class="highlight">
      <strong>Email :</strong> ${email}<br>
      ${pwdBlock}
    </div>
    <p>Vous pouvez maintenant accéder à la plateforme et gérer vos dossiers comptables.</p>
  `;
  return baseTemplate("Bienvenue", body);
}

export function invoiceSentEmail(data: {
  invoiceNumber: string;
  clientName: string;
  companyName: string;
  issuedAt: Date;
  dueAt: Date;
  total: number;
  items: Array<{ label: string; amount: number }>;
}): string {
  const rows = data.items
    .map(
      (i) =>
        `<tr><td>${escapeHtml(i.label)}</td><td>${formatAmount(i.amount)}</td></tr>`
    )
    .join("");
  const body = `
    <h2>Nouvelle facture disponible</h2>
    <p>Bonjour ${escapeHtml(data.clientName)},</p>
    <p>Veuillez trouver ci-dessous le détail de votre facture pour <strong>${escapeHtml(data.companyName)}</strong>.</p>
    <div class="highlight">
      <strong>N° Facture :</strong> ${escapeHtml(data.invoiceNumber)}<br>
      <strong>Date d'émission :</strong> ${formatDate(data.issuedAt)}<br>
      <strong>Date d'échéance :</strong> ${formatDate(data.dueAt)}
    </div>
    <table>
      <tr><th>Description</th><th>Montant</th></tr>
      ${rows}
      <tr>
        <td><strong>TOTAL</strong></td>
        <td><strong class="amount">${formatAmount(data.total)}</strong></td>
      </tr>
    </table>
    <p>Merci de procéder au règlement avant le ${formatDate(data.dueAt)}.</p>
  `;
  return baseTemplate(`Facture ${data.invoiceNumber}`, body);
}

export function invoicePaidEmail(data: {
  invoiceNumber: string;
  clientName: string;
  companyName: string;
  total: number;
  paidAt: Date;
  method: string;
}): string {
  const body = `
    <h2>Paiement confirmé ✓</h2>
    <p>Bonjour ${escapeHtml(data.clientName)},</p>
    <p>Nous confirmons la réception de votre paiement pour <strong>${escapeHtml(data.companyName)}</strong>.</p>
    <div class="highlight">
      <strong>Facture :</strong> ${escapeHtml(data.invoiceNumber)}<br>
      <strong>Montant réglé :</strong> <span class="status-paid">${formatAmount(data.total)}</span><br>
      <strong>Date de paiement :</strong> ${formatDate(data.paidAt)}<br>
      <strong>Mode de règlement :</strong> ${escapeHtml(data.method)}
    </div>
    <p>Merci pour votre confiance.</p>
  `;
  return baseTemplate("Paiement confirmé", body);
}

export function invoiceOverdueEmail(data: {
  invoiceNumber: string;
  clientName: string;
  companyName: string;
  total: number;
  dueAt: Date;
}): string {
  const body = `
    <h2>⚠️ Facture en retard de paiement</h2>
    <p>Bonjour ${escapeHtml(data.clientName)},</p>
    <p>Nous vous informons que la facture suivante est en retard de paiement :</p>
    <div class="highlight">
      <strong>Facture :</strong> ${escapeHtml(data.invoiceNumber)}<br>
      <strong>Société :</strong> ${escapeHtml(data.companyName)}<br>
      <strong>Montant dû :</strong> <span class="status-overdue">${formatAmount(data.total)}</span><br>
      <strong>Échéance dépassée :</strong> <span class="status-overdue">${formatDate(data.dueAt)}</span>
    </div>
    <p>Merci de régulariser votre situation dans les meilleurs délais.</p>
  `;
  return baseTemplate("Facture en retard", body);
}

export function dueItemOverdueEmail(data: {
  clientName: string;
  companyName: string;
  items: Array<{ label: string; amount: number; dueDate: Date }>;
}): string {
  const rows = data.items
    .map(
      (i) =>
        `<tr><td>${escapeHtml(i.label)}</td><td class="status-overdue">${formatDate(i.dueDate)}</td><td>${formatAmount(i.amount)}</td></tr>`
    )
    .join("");
  const body = `
    <h2>⚠️ Échéances fiscales en retard</h2>
    <p>Bonjour ${escapeHtml(data.clientName)},</p>
    <p>Les échéances suivantes pour <strong>${escapeHtml(data.companyName)}</strong> nécessitent votre attention :</p>
    <table>
      <tr><th>Description</th><th>Échéance</th><th>Montant</th></tr>
      ${rows}
    </table>
    <p>Veuillez contacter votre comptable pour régulariser ces échéances.</p>
  `;
  return baseTemplate("Échéances en retard", body);
}

export function taskAssignedEmail(data: {
  assigneeName: string;
  taskTitle: string;
  priority: string;
  dueDate?: Date;
  companyName?: string;
}): string {
  const dueLine =
    data.dueDate !== undefined ? `<strong>Échéance :</strong> ${formatDate(data.dueDate)}<br>` : "";
  const companyLine =
    data.companyName !== undefined && data.companyName.length > 0
      ? `<strong>Société :</strong> ${escapeHtml(data.companyName)}`
      : "";
  const body = `
    <h2>📋 Nouvelle tâche assignée</h2>
    <p>Bonjour ${escapeHtml(data.assigneeName)},</p>
    <p>Une tâche vous a été assignée :</p>
    <div class="highlight">
      <strong>Tâche :</strong> ${escapeHtml(data.taskTitle)}<br>
      <strong>Priorité :</strong> ${escapeHtml(data.priority)}<br>
      ${dueLine}
      ${companyLine}
    </div>
  `;
  return baseTemplate("Nouvelle tâche", body);
}

export function passwordResetEmail(name: string, resetLink: string): string {
  const body = `
    <h2>Réinitialisation de mot de passe</h2>
    <p>Bonjour ${escapeHtml(name)},</p>
    <p>Vous avez demandé la réinitialisation de votre mot de passe.</p>
    <p>Cliquez sur le bouton ci-dessous pour définir un nouveau mot de passe :</p>
    <a href="${escapeHtml(resetLink)}" class="btn">Réinitialiser mon mot de passe</a>
    <p><small>Ce lien est valable 1 heure. Si vous n'avez pas demandé cette réinitialisation, ignorez cet email.</small></p>
  `;
  return baseTemplate("Réinitialisation", body);
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
