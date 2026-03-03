/**
 * [SEC-011] Email templates — workspace name, file names must be escaped.
 * All user-controlled strings are run through escapeHtml() before insertion
 * into HTML email templates.
 */
import { escapeHtml } from '../escape';

export function uploadSuccessEmail(params: {
  workspaceName: string;
  fileName: string;
  fileUrl: string;
  fileSize: number;
}): { subject: string; html: string } {
  // [SEC-011] Escape all user-controlled strings
  const safeName = escapeHtml(params.workspaceName);
  const safeFile = escapeHtml(params.fileName);
  const safeUrl = params.fileUrl.startsWith('https://') ? params.fileUrl : '#'; // Only allow https URLs
  const safeSize = escapeHtml(formatBytes(params.fileSize));

  return {
    subject: `File uploaded to ${params.workspaceName}`,
    html: `
      <!DOCTYPE html>
      <html>
        <head><meta charset="utf-8"></head>
        <body style="font-family:sans-serif;max-width:600px;margin:0 auto;padding:24px">
          <h2>File uploaded to <strong>${safeName}</strong></h2>
          <p>Your file has been successfully uploaded:</p>
          <table style="width:100%;border-collapse:collapse;border:1px solid #e2e8f0;border-radius:8px">
            <tr>
              <td style="padding:12px;color:#64748b;font-size:14px">File name</td>
              <td style="padding:12px;font-size:14px"><strong>${safeFile}</strong></td>
            </tr>
            <tr style="background:#f8fafc">
              <td style="padding:12px;color:#64748b;font-size:14px">Size</td>
              <td style="padding:12px;font-size:14px">${safeSize}</td>
            </tr>
          </table>
          <p style="margin-top:16px">
            <a href="${safeUrl}" style="background:#6366f1;color:white;padding:10px 20px;border-radius:6px;text-decoration:none;font-size:14px">
              View file
            </a>
          </p>
          <p style="color:#94a3b8;font-size:12px;margin-top:32px">
            UploadKit — File upload & CDN infrastructure
          </p>
        </body>
      </html>
    `,
  };
}

export function welcomeEmail(params: {
  userName: string;
  workspaceName: string;
}): { subject: string; html: string } {
  // [SEC-011] Escape all user-controlled strings
  const safeName = escapeHtml(params.userName);
  const safeWorkspace = escapeHtml(params.workspaceName);

  return {
    subject: `Welcome to UploadKit, ${params.userName}!`,
    html: `
      <!DOCTYPE html>
      <html>
        <head><meta charset="utf-8"></head>
        <body style="font-family:sans-serif;max-width:600px;margin:0 auto;padding:24px">
          <h2>Welcome, ${safeName}! 👋</h2>
          <p>Your workspace <strong>${safeWorkspace}</strong> is ready.</p>
          <p>Here's what you can do:</p>
          <ul>
            <li>Upload files via the API or widget</li>
            <li>Transform images on-the-fly (resize, WebP, AVIF)</li>
            <li>Serve files from our global CDN</li>
          </ul>
          <p style="color:#94a3b8;font-size:12px;margin-top:32px">
            UploadKit — File upload & CDN infrastructure
          </p>
        </body>
      </html>
    `,
  };
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}
