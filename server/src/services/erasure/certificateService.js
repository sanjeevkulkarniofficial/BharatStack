import fs from 'node:fs';
import path from 'node:path';
import PDFDocument from 'pdfkit';
import { env } from '../../config/env.js';
import { CERTIFICATE_WORDING, GUIDANCE_DISCLAIMER } from '../../config/constants.js';
import { canonicalJson, generateId, sha256Hex } from '../../utils/crypto.js';

/**
 * Generates a real downloadable PDF Erasure Operation Verification Certificate.
 * Refuses to emit a "completed" success certificate for an unverified / failed erasure.
 */
export async function generateErasureCertificate(erasureReq) {
  if (erasureReq.status !== 'completed') {
    throw new Error(
      `Cannot generate a completion certificate for request '${erasureReq.requestId}' in status '${erasureReq.status}'. Verification must succeed first.`
    );
  }

  fs.mkdirSync(env.CERT_DIR, { recursive: true });
  const certificateId = erasureReq.certificateId || generateId('cert');
  const filePath = path.join(env.CERT_DIR, `${certificateId}.pdf`);

  const hashPayload = {
    certificateId,
    requestId: erasureReq.requestId,
    subjectPseudonym: erasureReq.pseudonym,
    requestType: erasureReq.requestType,
    requestedAt: erasureReq.requestedAt,
    completedAt: erasureReq.completedAt,
    trigger: erasureReq.trigger,
    storeResults: erasureReq.storeResults,
    verificationResults: erasureReq.verificationResults,
    failedLocations: erasureReq.failedLocations,
    auditEventId: erasureReq.auditEventId,
  };
  const certificateHash = sha256Hex(canonicalJson(hashPayload));

  await new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 48 });
    const stream = fs.createWriteStream(filePath);
    doc.pipe(stream);

    // Header band
    doc.rect(0, 0, doc.page.width, 96).fill('#071124');
    doc.fillColor('#22D3EE').fontSize(10).font('Helvetica-Bold').text('BHARATSTACK CONSENT PLATFORM · CODEBHARAT 2026', 48, 28);
    doc.fillColor('#FFFFFF').fontSize(20).font('Helvetica-Bold').text('Erasure Operation Verification Record', 48, 46);
    doc.fillColor('#94A3B8').fontSize(9).font('Helvetica').text(`Certificate ID: ${certificateId}   |   Request ID: ${erasureReq.requestId}`, 48, 72);

    doc.moveDown(3);
    doc.fillColor('#0F172A');

    // Mandatory disclaimer box
    doc.roundedRect(48, 114, doc.page.width - 96, 52, 6).fillAndStroke('#F1F5F9', '#CBD5E1');
    doc.fillColor('#0F172A').fontSize(8.5).font('Helvetica-Bold').text('IMPORTANT NOTICE', 60, 123);
    doc.fillColor('#334155').fontSize(8.2).font('Helvetica').text(CERTIFICATE_WORDING, 60, 135, { width: doc.page.width - 120 });

    // Metadata Grid
    let y = 186;
    const addRow = (label, value) => {
      doc.fillColor('#64748B').fontSize(8.5).font('Helvetica-Bold').text(label, 48, y, { width: 160 });
      doc.fillColor('#0F172A').fontSize(8.5).font('Helvetica').text(String(value ?? 'N/A'), 210, y, { width: 330 });
      y += 16;
    };

    addRow('Subject Pseudonym', erasureReq.pseudonym);
    addRow('Request Type', erasureReq.requestType === 'provider_only' ? 'Provider-Only Revocation' : 'Full Account Erasure');
    addRow('Trigger', erasureReq.trigger);
    addRow('Request Date (UTC)', new Date(erasureReq.requestedAt).toISOString());
    addRow('Completion Date (UTC)', new Date(erasureReq.completedAt).toISOString());
    addRow('Audit Event Reference', `${erasureReq.auditEventId || 'N/A'} (Block #${erasureReq.auditBlockIndex ?? 'N/A'})`);
    addRow('Certificate SHA-256 Hash', certificateHash);

    y += 12;
    doc.fillColor('#071124').fontSize(11).font('Helvetica-Bold').text('Per-Storage Layer Results', 48, y);
    y += 18;

    for (const sr of erasureReq.storeResults || []) {
      if (y > 700) {
        doc.addPage();
        y = 48;
      }
      doc.roundedRect(48, y, doc.page.width - 96, 36, 4).fillAndStroke('#F8FAFC', '#E2E8F0');
      doc.fillColor('#0F172A').fontSize(8.5).font('Helvetica-Bold').text(`${sr.store} — ${String(sr.verification || '').toUpperCase()}`, 58, y + 6);
      doc.fillColor('#475569').fontSize(7.8).font('Helvetica').text(
        `Op: ${sr.operation} | Records: ${sr.recordsAffected} | ${sr.details || ''}`,
        58,
        y + 19,
        { width: doc.page.width - 116 }
      );
      y += 42;
    }

    y += 10;
    if (y > 690) {
      doc.addPage();
      y = 48;
    }
    doc.fillColor('#071124').fontSize(11).font('Helvetica-Bold').text('Post-Erasure Verification Summary', 48, y);
    y += 16;
    const checks = erasureReq.verificationResults?.checks || [];
    for (const ck of checks) {
      doc.fillColor(ck.passed ? '#059669' : '#DC2626').fontSize(8.5).font('Helvetica-Bold').text(ck.passed ? 'PASS' : 'FAIL', 48, y, { width: 40 });
      doc.fillColor('#1E293B').fontSize(8.5).font('Helvetica').text(`${ck.name}: ${ck.detail}`, 92, y, { width: doc.page.width - 140 });
      y += 15;
    }

    if (erasureReq.failedLocations?.length) {
      y += 8;
      doc.fillColor('#DC2626').fontSize(9).font('Helvetica-Bold').text(`Unreachable / Failed Locations: ${erasureReq.failedLocations.join(', ')}`, 48, y);
      y += 16;
    }

    // Footer disclaimer
    doc.fillColor('#64748B').fontSize(7.8).font('Helvetica-Oblique').text(GUIDANCE_DISCLAIMER, 48, doc.page.height - 62, {
      width: doc.page.width - 96,
      align: 'center',
    });

    doc.end();
    stream.on('finish', resolve);
    stream.on('error', reject);
  });

  return { certificateId, certificateHash, filePath };
}
