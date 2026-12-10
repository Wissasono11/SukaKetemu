import crypto from 'crypto';
import {
  ItemCategory,
  NotificationType,
  ReportStatus,
  ReportType,
} from '@prisma/client';
import { prisma } from '../lib/prisma';
import { redis, REDIS_KEYS } from '../lib/redis';
import { decryptSecretFeature } from '../utils/encryption';

export const OTP_TTL_SEC = 5 * 60; // 5 menit (FR-05.3)

export interface StoredOtpTicket {
  otp: string;
  qrTicketToken: string;
  reportId: string;
  claimantId: string;
}

export function safeCompareOtp(expected: string, provided: string): boolean {
  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(provided, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function generateHandoverTicketValues() {
  return {
    qrTicketToken: `SKT-TKT-${crypto.randomBytes(16).toString('base64url')}`,
    otp: String(crypto.randomInt(100000, 1000000)),
  };
}

export async function storeHandoverTicket(
  claimId: string,
  reportId: string,
  claimantId: string,
  ticket = generateHandoverTicketValues()
) {
  const payload: StoredOtpTicket = {
    otp: ticket.otp,
    qrTicketToken: ticket.qrTicketToken,
    reportId,
    claimantId,
  };

  await redis.set(REDIS_KEYS.otp(claimId), payload, { ex: OTP_TTL_SEC });
  await redis.del(REDIS_KEYS.otpFail(claimId));
  return { ...ticket, expiresInSeconds: OTP_TTL_SEC };
}

export async function createNotificationBestEffort(data: {
  userId: string;
  type: NotificationType;
  title: string;
  message: string;
  reportId?: string;
  claimId?: string;
}): Promise<void> {
  try {
    await prisma.notification.create({ data });
  } catch (error) {
    console.error('[notifications:create] Best-effort notification failed:', error);
  }
}

export function normalizeMatchText(text: string): string {
  return text.trim().toLowerCase().replace(/\s+/g, ' ');
}

export function extractMatchTokens(text: string): Set<string> {
  const matches = normalizeMatchText(text).match(/[a-z0-9]+/g) ?? [];
  return new Set(matches.filter((token) => token.length >= 3));
}

export function isSecretFeatureMatch(challengeAnswer: string, decryptedSecret: string): boolean {
  const normalizedAnswer = normalizeMatchText(challengeAnswer);
  const normalizedSecret = normalizeMatchText(decryptedSecret);

  if (!normalizedAnswer || !normalizedSecret) return false;
  if (normalizedAnswer === normalizedSecret) return true;

  const shorterLength = Math.min(normalizedAnswer.length, normalizedSecret.length);
  if (
    shorterLength >= 4 &&
    (normalizedAnswer.includes(normalizedSecret) || normalizedSecret.includes(normalizedAnswer))
  ) {
    return true;
  }

  const answerTokens = extractMatchTokens(normalizedAnswer);
  const secretTokens = extractMatchTokens(normalizedSecret);
  if (answerTokens.size === 0 || secretTokens.size === 0) return false;

  let overlapCount = 0;
  let hasLongOverlap = false;
  for (const token of secretTokens) {
    if (answerTokens.has(token)) {
      overlapCount += 1;
      if (token.length >= 4) hasLongOverlap = true;
    }
  }

  if (overlapCount >= 2) return true;
  const minTokens = Math.min(answerTokens.size, secretTokens.size);
  return overlapCount >= 1 && hasLongOverlap && overlapCount / minTokens >= 0.5;
}

export async function computeSecretFeatureMatch(
  claimantId: string,
  reportCategory: ItemCategory,
  challengeAnswer: string
): Promise<boolean | null> {
  try {
    const lostReports = await prisma.report.findMany({
      where: {
        userId: claimantId,
        type: ReportType.LOST,
        category: reportCategory,
        status: { not: ReportStatus.SELESAI },
        secretFeatureEncrypted: { not: null },
      },
      select: { secretFeatureEncrypted: true },
      take: 10,
    });

    if (lostReports.length === 0) {
      return null;
    }

    for (const lostReport of lostReports) {
      if (!lostReport.secretFeatureEncrypted) continue;
      try {
        const decrypted = decryptSecretFeature(lostReport.secretFeatureEncrypted);
        if (isSecretFeatureMatch(challengeAnswer, decrypted)) {
          return true;
        }
      } catch {
        // Abaikan payload terenkripsi yang tidak valid agar verifikasi tetap berjalan
      }
    }

    return false;
  } catch (error) {
    console.error('[claims:secretMatch] Error:', error);
    return null;
  }
}
