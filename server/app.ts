import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express, { Request, Response, NextFunction } from 'express';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import { inspectPublicNumbering } from './phoneDirectory.ts';
import {
  renderGeneratedSiteHtml,
  SiteTemplateType,
  StoredSite,
  StoreProductItem,
} from './siteRenderer.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ADMIN_BOOTSTRAP_EMAIL = 'princesabloxy123@gmail.com';
const ADMIN_WHATSAPP_NUMBER = '5596981153517';
const FREE_LINK_LIMIT = 3;
const FREE_SEARCH_LIMIT = 10;
const TASTING_DURATION_MS = 2 * 60 * 60 * 1000;
const MONTHLY_PLAN_BRL = 100;
const ADMIN_RECIPIENT_NAME = 'Raimundo Netto';
const ADMIN_PIX_CPF = '330.048.558.44';

function loadFirebaseConfig(): {
  apiKey: string;
  projectId: string;
  firestoreDatabaseId: string;
} {
  const candidates = [
    path.resolve(process.cwd(), 'firebase-applet-config.json'),
    path.resolve(__dirname, '..', 'firebase-applet-config.json'),
    path.resolve(__dirname, 'firebase-applet-config.json'),
  ];
  for (const cfgPath of candidates) {
    try {
      if (fs.existsSync(cfgPath)) {
        const raw = JSON.parse(fs.readFileSync(cfgPath, 'utf-8')) as {
          apiKey?: string;
          projectId?: string;
          firestoreDatabaseId?: string;
        };
        if (raw.apiKey) {
          return {
            apiKey: raw.apiKey,
            projectId: raw.projectId || '',
            firestoreDatabaseId: raw.firestoreDatabaseId || '(default)',
          };
        }
      }
    } catch {
      // Ignore malformed candidate
    }
  }
  return { apiKey: '', projectId: '', firestoreDatabaseId: '(default)' };
}

const {
  apiKey: firebaseApiKey,
  projectId: firebaseProjectId,
  firestoreDatabaseId,
} = loadFirebaseConfig();
const SESSION_SECRET =
  process.env.SESSION_SECRET?.trim() ||
  crypto
    .createHash('sha256')
    .update(
      `blubeck-neural:${process.env.GEMINI_API_KEY || ''}:${firebaseApiKey || 'default-seed-2026'}`
    )
    .digest('hex');

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('GEMINI_API_KEY_MISSING');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function signHmac(payload: string): string {
  return crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('hex');
}

function verifyHmac(payload: string, signature: string): boolean {
  const expected = signHmac(payload);
  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(signature, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password: string, stored: string): boolean {
  const [salt, hash] = stored.split(':');
  if (!salt || !hash) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const storedBuf = Buffer.from(hash, 'hex');
  if (derived.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derived, storedBuf);
}

function createSessionToken(payloadObj: Record<string, unknown>): string {
  const encoded = Buffer.from(JSON.stringify(payloadObj), 'utf8').toString('base64url');
  const sig = signHmac(encoded);
  return `${encoded}.${sig}`;
}

function verifySessionToken(token: string): Record<string, unknown> | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!verifyHmac(encoded, sig)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as Record<string, unknown>;
    if (typeof parsed.exp === 'number' && Date.now() > parsed.exp) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function generateSignedAdvancedCode(): string {
  const codeCore = crypto.randomBytes(3).toString('hex').toUpperCase();
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(`adv:${codeCore}`)
    .digest('hex')
    .slice(0, 6)
    .toUpperCase();
  return `ADV-${codeCore}-${sig}`;
}

function verifySignedAdvancedCode(rawPassword: string): boolean {
  const clean = rawPassword.trim().toUpperCase();
  const match = /^ADV-([A-F0-9]{6})-([A-F0-9]{6})$/.exec(clean);
  if (!match) return false;
  const [, codeCore, providedSig] = match;
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(`adv:${codeCore}`)
    .digest('hex')
    .slice(0, 6)
    .toUpperCase();
  const a = Buffer.from(providedSig, 'utf8');
  const b = Buffer.from(expectedSig, 'utf8');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function getClientIp(req: Request): string {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.trim().length > 0) {
    return fwd.split(',')[0].trim().slice(0, 64);
  }
  const realIp = req.headers['x-real-ip'];
  if (typeof realIp === 'string' && realIp.trim().length > 0) {
    return realIp.trim().slice(0, 64);
  }
  return (req.socket?.remoteAddress || '127.0.0.1').slice(0, 64);
}

function getGeoRegionFromHeaders(req: Request): string {
  const city = typeof req.headers['x-vercel-ip-city'] === 'string' ? decodeURIComponent(req.headers['x-vercel-ip-city']) : '';
  const region = typeof req.headers['x-vercel-ip-country-region'] === 'string' ? req.headers['x-vercel-ip-country-region'] : '';
  const country = typeof req.headers['x-vercel-ip-country'] === 'string' ? req.headers['x-vercel-ip-country'] : '';
  const parts = [city, region, country].filter(Boolean);
  if (parts.length > 0) return parts.join(', ').slice(0, 120);
  return 'Sessão Web Verificada';
}

function parseDeviceSummary(ua: string | undefined): string {
  if (!ua) return 'Navegador Web';
  let os = 'Sistema Desktop';
  if (/Android/i.test(ua)) os = 'Android';
  else if (/iPhone|iPad|iPod/i.test(ua)) os = 'iOS';
  else if (/Windows/i.test(ua)) os = 'Windows';
  else if (/Mac OS X/i.test(ua)) os = 'macOS';
  else if (/Linux/i.test(ua)) os = 'Linux';

  let browser = 'Navegador';
  if (/Edg\//i.test(ua)) browser = 'Edge';
  else if (/Chrome\//i.test(ua) && !/Chromium/i.test(ua)) browser = 'Chrome';
  else if (/Firefox\//i.test(ua)) browser = 'Firefox';
  else if (/Safari\//i.test(ua) && !/Chrome/i.test(ua)) browser = 'Safari';

  return `${browser} · ${os}`.slice(0, 200);
}

interface LocalUserRecord {
  uid: string;
  displayName: string;
  email: string;
  passwordHash: string | null;
  authProvider: 'google' | 'email';
  role: 'user' | 'admin';
  accountStatus: 'active' | 'pending_password';
  adminIssuedLogin?: boolean;
  captchaVerified: boolean;
  termsAccepted: boolean;
  termsAcceptedAt: string;
  deviceSummary: string;
  lastIp: string;
  lastRegion: string;
  lastLoginAt?: string;
  createdAt: string;
  updatedAt: string;
}

interface StoredLead {
  id: string;
  name: string;
  email: string;
  phone: string;
  extraField?: string;
  notes: string;
  createdAt: string;
}

interface StoredOrder {
  id: string;
  buyerName: string;
  buyerEmail: string;
  buyerPhone: string;
  deliveryNotes: string;
  items: Array<{ productId: string; name: string; qty: number; priceCents: number }>;
  totalCents: number;
  receiptCode: string;
  createdAt: string;
}

interface SiteMemberRecord {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  createdAt: string;
}

interface ClientApiCredentialRecord {
  tokenId: string;
  ownerId: string;
  clientName: string;
  siteSlug: string;
  apiKeyHash: string;
  accessTokenHash: string;
  apiPrefix: string;
  tokenPrefix: string;
  scopes: string;
  status: 'active' | 'revoked';
  usageCount: number;
  createdAt: string;
}

interface ManagementRecord {
  id: string;
  category: string;
  title: string;
  reference: string;
  amount: string;
  status: string;
  createdAt: string;
}

interface UserBillingRecord {
  uid: string;
  email: string;
  displayName: string;
  searchesUsed: number;
  linksUsed: number;
  basicUnlocked: boolean;
  advancedUnlocked: boolean;
  subscriptionStatus: 'free' | 'pending_payment' | 'active_basic' | 'active_advanced' | 'active_all';
  planExpiresAt: string | null;
  tastingUsed: boolean;
  tastingStartedAt: string | null;
  tastingExpiresAt: string | null;
  updatedAt: string;
}

interface ServerPaymentRequest {
  requestId: string;
  ownerId: string;
  userEmail: string;
  userName: string;
  requestedTier: 'basic' | 'advanced' | 'both';
  amountBrl: number;
  recipientCpf: string;
  paymentReference: string;
  status: 'pending' | 'approved' | 'rejected';
  reviewedBy?: string;
  createdAt: string;
  updatedAt: string;
}

interface IssuedAdvancedPasscode {
  codeId: string;
  codePreview: string;
  targetEmail: string;
  targetName: string;
  issuedBy: string;
  createdAt: string;
  redeemedByEmail?: string;
}

const localUsersByEmail = new Map<string, LocalUserRecord>();
const generatedSitesBySlug = new Map<string, StoredSite>();
const siteLeadsBySlug = new Map<string, StoredLead[]>();
const siteOrdersBySlug = new Map<string, StoredOrder[]>();
const siteMembersBySlug = new Map<string, Map<string, SiteMemberRecord>>();
const siteManagementRecordsBySlug = new Map<string, ManagementRecord[]>();
const clientApisById = new Map<string, ClientApiCredentialRecord>();
const userBillingByUid = new Map<string, UserBillingRecord>();
const paymentRequestsById = new Map<string, ServerPaymentRequest>();
const issuedAdvancedCodes = new Map<string, IssuedAdvancedPasscode>();
const publicRateLimit = new Map<string, { count: number; resetAt: number }>();
const adminAuthRateLimit = new Map<string, { count: number; resetAt: number }>();
const publicIpLinksUsed = new Map<string, number>();

let claimedAdminPasscodeHash: string | null = null;
let claimedMasterPasscodeHash: string | null = null;

const REGISTRY_DIR = process.env.VERCEL
  ? '/tmp/.blubeck-data'
  : path.resolve(process.cwd(), '.data');
const REGISTRY_FILE = path.join(REGISTRY_DIR, 'blubeck-registry.json');
let saveRegistryTimer: ReturnType<typeof setTimeout> | null = null;

interface PersistedRegistrySnapshot {
  users?: LocalUserRecord[];
  billings?: UserBillingRecord[];
  paymentRequests?: ServerPaymentRequest[];
  advancedCodes?: IssuedAdvancedPasscode[];
  sites?: StoredSite[];
  siteLeads?: Array<[string, StoredLead[]]>;
  siteOrders?: Array<[string, StoredOrder[]]>;
  siteManagementRecords?: Array<[string, ManagementRecord[]]>;
}

function saveRegistryNow(): void {
  try {
    fs.mkdirSync(REGISTRY_DIR, { recursive: true, mode: 0o700 });
    const snapshot: PersistedRegistrySnapshot = {
      users: Array.from(localUsersByEmail.values()),
      billings: Array.from(userBillingByUid.values()),
      paymentRequests: Array.from(paymentRequestsById.values()),
      advancedCodes: Array.from(issuedAdvancedCodes.values()),
      sites: Array.from(generatedSitesBySlug.values()),
      siteLeads: Array.from(siteLeadsBySlug.entries()),
      siteOrders: Array.from(siteOrdersBySlug.entries()),
      siteManagementRecords: Array.from(siteManagementRecordsBySlug.entries()),
    };
    const tmpFile = `${REGISTRY_FILE}.${process.pid}.tmp`;
    fs.writeFileSync(tmpFile, JSON.stringify(snapshot), { encoding: 'utf8', mode: 0o600 });
    fs.renameSync(tmpFile, REGISTRY_FILE);
  } catch {
    // Ignore persistence write errors in read-only sandboxes
  }
}

function scheduleSaveRegistry(): void {
  if (saveRegistryTimer) return;
  saveRegistryTimer = setTimeout(() => {
    saveRegistryTimer = null;
    saveRegistryNow();
  }, 400);
}

function loadRegistry(): void {
  try {
    if (!fs.existsSync(REGISTRY_FILE)) return;
    const raw = fs.readFileSync(REGISTRY_FILE, 'utf8');
    if (!raw.trim()) return;
    const parsed = JSON.parse(raw) as PersistedRegistrySnapshot;
    if (Array.isArray(parsed.users)) {
      for (const u of parsed.users) {
        if (u && typeof u.email === 'string' && typeof u.uid === 'string') {
          localUsersByEmail.set(u.email.toLowerCase(), u);
        }
      }
    }
    if (Array.isArray(parsed.billings)) {
      for (const b of parsed.billings) {
        if (b && typeof b.uid === 'string') {
          userBillingByUid.set(b.uid, b);
        }
      }
    }
    if (Array.isArray(parsed.paymentRequests)) {
      for (const r of parsed.paymentRequests) {
        if (r && typeof r.requestId === 'string') {
          paymentRequestsById.set(r.requestId, r);
        }
      }
    }
    if (Array.isArray(parsed.advancedCodes)) {
      for (const c of parsed.advancedCodes) {
        if (c && typeof c.codeId === 'string') {
          issuedAdvancedCodes.set(c.codeId, c);
        }
      }
    }
    if (Array.isArray(parsed.sites)) {
      for (const s of parsed.sites) {
        if (s && typeof s.slug === 'string') {
          generatedSitesBySlug.set(s.slug, s);
        }
      }
    }
    if (Array.isArray(parsed.siteLeads)) {
      for (const [slug, rows] of parsed.siteLeads) {
        if (typeof slug === 'string' && Array.isArray(rows)) siteLeadsBySlug.set(slug, rows);
      }
    }
    if (Array.isArray(parsed.siteOrders)) {
      for (const [slug, rows] of parsed.siteOrders) {
        if (typeof slug === 'string' && Array.isArray(rows)) siteOrdersBySlug.set(slug, rows);
      }
    }
    if (Array.isArray(parsed.siteManagementRecords)) {
      for (const [slug, rows] of parsed.siteManagementRecords) {
        if (typeof slug === 'string' && Array.isArray(rows)) siteManagementRecordsBySlug.set(slug, rows);
      }
    }
  } catch {
    // Ignore malformed registry snapshot
  }
}

loadRegistry();

function upsertTrackedUserFromAuth(req: Request, user: AuthenticatedUser): LocalUserRecord | null {
  if (!user.email || user.provider === 'admin_passcode') return null;
  const normEmail = user.email.trim().toLowerCase();
  const now = new Date().toISOString();
  const existing = localUsersByEmail.get(normEmail);
  const ip = getClientIp(req);
  const region = getGeoRegionFromHeaders(req);
  const device = parseDeviceSummary(req.headers['user-agent']);

  if (existing) {
    existing.uid = user.uid || existing.uid;
    if (user.displayName && user.displayName.trim()) {
      existing.displayName = user.displayName.trim().slice(0, 100);
    }
    if (user.provider === 'google') {
      existing.authProvider = 'google';
    }
    if (user.role === 'admin') {
      existing.role = 'admin';
    }
    existing.accountStatus = existing.accountStatus === 'pending_password' && existing.passwordHash === null && existing.authProvider === 'email'
      ? 'pending_password'
      : 'active';
    existing.deviceSummary = device;
    existing.lastIp = ip;
    existing.lastRegion = region;
    existing.lastLoginAt = now;
    existing.updatedAt = now;
    getOrCreateBilling(existing.uid, existing.email, existing.displayName);
    scheduleSaveRegistry();
    return existing;
  }

  const created: LocalUserRecord = {
    uid: user.uid,
    displayName: (user.displayName || normEmail.split('@')[0] || 'Usuário').trim().slice(0, 100),
    email: normEmail,
    passwordHash: null,
    authProvider: user.provider === 'google' ? 'google' : 'email',
    role: user.role,
    accountStatus: 'active',
    captchaVerified: true,
    termsAccepted: true,
    termsAcceptedAt: now,
    deviceSummary: device,
    lastIp: ip,
    lastRegion: region,
    lastLoginAt: now,
    createdAt: now,
    updatedAt: now,
  };
  localUsersByEmail.set(normEmail, created);
  getOrCreateBilling(created.uid, created.email, created.displayName);
  scheduleSaveRegistry();
  return created;
}

function checkAdminAuthRateLimit(req: Request): boolean {
  const ip = getClientIp(req);
  const now = Date.now();
  const entry = adminAuthRateLimit.get(ip);
  if (!entry || now > entry.resetAt) {
    adminAuthRateLimit.set(ip, { count: 1, resetAt: now + 5 * 60 * 1000 });
    return true;
  }
  if (entry.count >= 20) {
    return false;
  }
  entry.count += 1;
  return true;
}

function sha256Hex(raw: string): string {
  return crypto.createHash('sha256').update(raw, 'utf8').digest('hex');
}

function getOrCreateBilling(uid: string, email = '', displayName = 'Usuário'): UserBillingRecord {
  const existing = userBillingByUid.get(uid);
  if (existing) {
    if (email && !existing.email) existing.email = email;
    if (displayName && existing.displayName === 'Usuário') existing.displayName = displayName;
    return existing;
  }
  const created: UserBillingRecord = {
    uid,
    email: email.toLowerCase(),
    displayName,
    searchesUsed: 0,
    linksUsed: 0,
    basicUnlocked: false,
    advancedUnlocked: false,
    subscriptionStatus: 'free',
    planExpiresAt: null,
    tastingUsed: false,
    tastingStartedAt: null,
    tastingExpiresAt: null,
    updatedAt: new Date().toISOString(),
  };
  userBillingByUid.set(uid, created);
  return created;
}

async function syncFirestoreBillingIfGoogle(
  req: Request,
  user: AuthenticatedUser,
  billing: UserBillingRecord
): Promise<void> {
  if (user.provider !== 'google' || !firebaseProjectId || !firestoreDatabaseId) return;
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) return;
  const idToken = authHeader.slice(7).trim();
  if (!idToken) return;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 2000);
  try {
    const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
      firebaseProjectId
    )}/databases/${encodeURIComponent(firestoreDatabaseId)}/documents/users/${encodeURIComponent(user.uid)}`;
    const resp = await fetch(url, {
      headers: { Authorization: `Bearer ${idToken}` },
      signal: controller.signal,
    });
    if (!resp.ok) return;
    const docData = (await resp.json()) as {
      fields?: {
        basicUnlocked?: { booleanValue?: boolean };
        advancedUnlocked?: { booleanValue?: boolean };
        subscriptionStatus?: { stringValue?: string };
        planExpiresAt?: { stringValue?: string | null };
      };
    };
    const fields = docData.fields;
    if (!fields) return;

    const fsBasic = fields.basicUnlocked?.booleanValue === true;
    const fsAdvanced = fields.advancedUnlocked?.booleanValue === true;
    const fsStatus = fields.subscriptionStatus?.stringValue;
    const fsExpires = fields.planExpiresAt?.stringValue ?? null;

    if (fsBasic || fsAdvanced) {
      billing.basicUnlocked = billing.basicUnlocked || fsBasic;
      billing.advancedUnlocked = billing.advancedUnlocked || fsAdvanced;
      if (
        fsStatus === 'active_basic' ||
        fsStatus === 'active_advanced' ||
        fsStatus === 'active_all'
      ) {
        billing.subscriptionStatus = fsStatus;
      }
      if (fsExpires) {
        billing.planExpiresAt = fsExpires;
      }
    }
  } catch {
    // Ignore transient Firestore REST lookup errors
  } finally {
    clearTimeout(timer);
  }
}

function isPlanActiveAndNotExpired(billing: UserBillingRecord, tier: 'basic' | 'advanced'): boolean {
  if (billing.planExpiresAt && Date.now() > new Date(billing.planExpiresAt).getTime()) {
    return false;
  }
  return tier === 'basic' ? billing.basicUnlocked : billing.advancedUnlocked;
}

function hasValidAdvancedHeaderToken(req: Request, user: AuthenticatedUser): boolean {
  const raw = req.headers['x-blubeck-advanced-token'];
  if (typeof raw !== 'string' || !raw.trim()) return false;
  const parsed = verifySessionToken(raw.trim());
  if (!parsed) return false;
  return parsed.type === 'adv_unlock' && parsed.uid === user.uid;
}

function isAdvancedAuthorizedForUser(req: Request, user: AuthenticatedUser, billing: UserBillingRecord): boolean {
  if (user.role === 'admin') return true;
  if (isPlanActiveAndNotExpired(billing, 'advanced')) return true;
  return hasValidAdvancedHeaderToken(req, user);
}

function hasActivePaidSearchAccess(req: Request, user: AuthenticatedUser, billing: UserBillingRecord): boolean {
  if (user.role === 'admin') return true;
  if (isPlanActiveAndNotExpired(billing, 'basic')) return true;
  if (isPlanActiveAndNotExpired(billing, 'advanced')) return true;
  return hasValidAdvancedHeaderToken(req, user);
}

function isTastingActive(billing: UserBillingRecord): boolean {
  if (!billing.tastingUsed || !billing.tastingExpiresAt) return false;
  const expMs = new Date(billing.tastingExpiresAt).getTime();
  return Number.isFinite(expMs) && Date.now() < expMs;
}

function maybeActivateTasting(
  req: Request,
  user: AuthenticatedUser,
  billing: UserBillingRecord
): boolean {
  if (user.role === 'admin' || hasActivePaidSearchAccess(req, user, billing)) {
    return false;
  }
  if (billing.tastingUsed) {
    return isTastingActive(billing);
  }
  if (billing.searchesUsed >= FREE_SEARCH_LIMIT || billing.linksUsed >= FREE_LINK_LIMIT) {
    const nowMs = Date.now();
    billing.tastingUsed = true;
    billing.tastingStartedAt = new Date(nowMs).toISOString();
    billing.tastingExpiresAt = new Date(nowMs + TASTING_DURATION_MS).toISOString();
    billing.updatedAt = billing.tastingStartedAt;
    scheduleSaveRegistry();
    return true;
  }
  return false;
}

function isLinkDownloadBlocked(
  req: Request,
  user: AuthenticatedUser,
  billing: UserBillingRecord
): boolean {
  if (user.role === 'admin' || hasActivePaidSearchAccess(req, user, billing)) {
    return false;
  }
  if (isTastingActive(billing)) return true;
  if (billing.tastingUsed) return true;
  return false;
}

function isOwnerRestrictedForPublicLink(ownerUid: string): {
  restricted: boolean;
  tastingActive: boolean;
  tastingExpired: boolean;
} {
  if (!ownerUid || ownerUid === 'local_admin') {
    return { restricted: false, tastingActive: false, tastingExpired: false };
  }
  const billing = userBillingByUid.get(ownerUid);
  if (!billing) {
    return { restricted: false, tastingActive: false, tastingExpired: false };
  }
  const hasPaid =
    isPlanActiveAndNotExpired(billing, 'basic') || isPlanActiveAndNotExpired(billing, 'advanced');
  if (hasPaid) {
    return { restricted: false, tastingActive: false, tastingExpired: false };
  }
  const active = isTastingActive(billing);
  const expired = billing.tastingUsed && !active;
  return { restricted: active || expired, tastingActive: active, tastingExpired: expired };
}

function createSitePreviewToken(slug: string, ownerUid: string): string {
  return createSessionToken({
    type: 'site_preview',
    slug,
    uid: ownerUid,
    exp: Date.now() + 2 * 60 * 60 * 1000,
  });
}

function verifySitePreviewToken(token: unknown, slug: string): { uid: string } | null {
  if (typeof token !== 'string' || !token.trim()) return null;
  const parsed = verifySessionToken(token.trim());
  if (!parsed || parsed.type !== 'site_preview') return null;
  if (parsed.slug !== slug || typeof parsed.uid !== 'string') return null;
  return { uid: parsed.uid };
}

function buildSignedPreviewPath(site: Pick<StoredSite, 'slug' | 'subdomain' | 'ownerId'>): string {
  const token = createSitePreviewToken(site.slug, site.ownerId);
  return `/s/${site.subdomain || 'app'}/${site.slug}?previewToken=${encodeURIComponent(token)}`;
}

async function canUseSearchForUser(
  req: Request,
  user: AuthenticatedUser
): Promise<{
  allowed: boolean;
  billing: UserBillingRecord;
}> {
  const billing = getOrCreateBilling(user.uid, user.email, user.displayName);
  await syncFirestoreBillingIfGoogle(req, user, billing);
  if (hasActivePaidSearchAccess(req, user, billing)) {
    return { allowed: true, billing };
  }
  if (billing.searchesUsed < FREE_SEARCH_LIMIT) {
    return { allowed: true, billing };
  }
  if (maybeActivateTasting(req, user, billing)) {
    return { allowed: true, billing };
  }
  return { allowed: false, billing };
}

function canGenerateLinkForUser(
  req: Request,
  user: AuthenticatedUser,
  tier: 'basic' | 'advanced'
): {
  allowed: boolean;
  billing: UserBillingRecord;
} {
  const billing = getOrCreateBilling(user.uid, user.email, user.displayName);
  if (user.role === 'admin') {
    return { allowed: true, billing };
  }
  if (tier === 'advanced' ? isAdvancedAuthorizedForUser(req, user, billing) : isPlanActiveAndNotExpired(billing, 'basic')) {
    return { allowed: true, billing };
  }
  if (!billing.tastingUsed && billing.linksUsed < FREE_LINK_LIMIT) {
    return { allowed: true, billing };
  }
  if (maybeActivateTasting(req, user, billing)) {
    return { allowed: true, billing };
  }
  return { allowed: false, billing };
}

function buildBillingPayload(req: Request, user: AuthenticatedUser, billing: UserBillingRecord) {
  maybeActivateTasting(req, user, billing);
  const requests = Array.from(paymentRequestsById.values())
    .filter((r) => r.ownerId === user.uid)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const hasPaid = hasActivePaidSearchAccess(req, user, billing);
  const tastingActive = !hasPaid && isTastingActive(billing);
  const tastingRemainingSeconds =
    tastingActive && billing.tastingExpiresAt
      ? Math.max(0, Math.floor((new Date(billing.tastingExpiresAt).getTime() - Date.now()) / 1000))
      : 0;
  const linkDownloadBlocked = isLinkDownloadBlocked(req, user, billing);

  return {
    searchesUsed: billing.searchesUsed,
    freeSearchLimit: FREE_SEARCH_LIMIT,
    linksUsed: billing.linksUsed,
    freeLimit: FREE_LINK_LIMIT,
    unlimited: user.role === 'admin',
    basicUnlocked: user.role === 'admin' || isPlanActiveAndNotExpired(billing, 'basic'),
    advancedUnlocked: isAdvancedAuthorizedForUser(req, user, billing),
    subscriptionStatus: billing.subscriptionStatus,
    planExpiresAt: billing.planExpiresAt,
    tastingActive,
    tastingUsed: billing.tastingUsed,
    tastingStartedAt: billing.tastingStartedAt,
    tastingExpiresAt: billing.tastingExpiresAt,
    tastingRemainingSeconds,
    linkDownloadBlocked,
    monthlyPriceBrl: MONTHLY_PLAN_BRL,
    recipientName: ADMIN_RECIPIENT_NAME,
    pixCpf: ADMIN_PIX_CPF,
    adminWhatsApp: ADMIN_WHATSAPP_NUMBER,
    requests,
  };
}

function buildSearchPaymentRequiredBody(searchesUsed: number, tastingExpired = false) {
  return {
    error: tastingExpired
      ? `Suas ${FREE_SEARCH_LIMIT} pesquisas gratuitas e as 2 horas de degustação terminaram. Para continuar, compre o acesso (R$ ${MONTHLY_PLAN_BRL},00/mês via PIX CPF ${ADMIN_PIX_CPF} · ${ADMIN_RECIPIENT_NAME}) e entre em contato com o Administrador para liberar via Painel do Administrador.`
      : `Cota gratuita de ${FREE_SEARCH_LIMIT} pesquisas atingida (${searchesUsed}/${FREE_SEARCH_LIMIT}). Para continuar pesquisando, compre o acesso (R$ ${MONTHLY_PLAN_BRL},00/mês via PIX CPF ${ADMIN_PIX_CPF} · ${ADMIN_RECIPIENT_NAME}) e entre em contato com o Administrador para liberar via Painel do Administrador.`,
    paymentRequired: true,
    tastingExpired,
    quotaType: 'search',
    searchesUsed,
    freeSearchLimit: FREE_SEARCH_LIMIT,
    monthlyPriceBrl: MONTHLY_PLAN_BRL,
    recipientName: ADMIN_RECIPIENT_NAME,
    pixCpf: ADMIN_PIX_CPF,
    adminWhatsApp: ADMIN_WHATSAPP_NUMBER,
  };
}

function buildPaymentRequiredBody(linksUsed: number, tastingExpired = false) {
  return {
    error: tastingExpired
      ? `Seu período de 2 horas de degustação encerrou. Efetue o pagamento de R$ ${MONTHLY_PLAN_BRL},00/mês via PIX (CPF ${ADMIN_PIX_CPF} · ${ADMIN_RECIPIENT_NAME}) para liberar pelo Painel do Administrador.`
      : `Limite de ${FREE_LINK_LIMIT} links gratuitos atingido. Efetue o pagamento de R$ ${MONTHLY_PLAN_BRL},00/mês via PIX (CPF ${ADMIN_PIX_CPF} · ${ADMIN_RECIPIENT_NAME}) para liberar pelo Painel Master.`,
    paymentRequired: true,
    tastingExpired,
    quotaType: 'link',
    linksUsed,
    freeLimit: FREE_LINK_LIMIT,
    monthlyPriceBrl: MONTHLY_PLAN_BRL,
    recipientName: ADMIN_RECIPIENT_NAME,
    pixCpf: ADMIN_PIX_CPF,
    adminWhatsApp: ADMIN_WHATSAPP_NUMBER,
  };
}

function sanitizeSubdomain(raw: string | undefined, fallbackTitle: string): string {
  const source = (raw && raw.trim()) || fallbackTitle || 'app';
  const cleaned = source
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32);
  return cleaned.length >= 2 ? cleaned : `app-${crypto.randomBytes(2).toString('hex')}`;
}

const VALID_TEMPLATE_TYPES = new Set<SiteTemplateType>([
  'landing',
  'management_panel',
  'event_signup',
  'form_cadastro',
  'church_ministry',
  'clinic_form',
  'prescription_doc',
  'sales_receipt',
  'auth_portal',
  'ecommerce_store',
  'web_app',
]);

interface AuthenticatedUser {
  uid: string;
  email: string;
  displayName: string;
  role: 'user' | 'admin';
  provider: 'google' | 'email' | 'admin_passcode';
}

interface AuthedRequest extends Request {
  authUser?: AuthenticatedUser;
}

async function verifyFirebaseIdToken(idToken: string): Promise<AuthenticatedUser | null> {
  if (!firebaseApiKey) return null;
  try {
    const resp = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(firebaseApiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      }
    );
    if (!resp.ok) return null;
    const data = (await resp.json()) as {
      users?: Array<{
        localId: string;
        email?: string;
        emailVerified?: boolean;
        displayName?: string;
      }>;
    };
    const user = data.users?.[0];
    if (!user || !user.localId || !user.email || !user.emailVerified) return null;
    const isAdmin = user.email.toLowerCase() === ADMIN_BOOTSTRAP_EMAIL;
    return {
      uid: user.localId,
      email: user.email,
      displayName: user.displayName || user.email.split('@')[0],
      role: isAdmin ? 'admin' : 'user',
      provider: 'google',
    };
  } catch {
    return null;
  }
}

async function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Autenticação necessária. Faça login para continuar.' });
    return;
  }
  const token = authHeader.slice(7).trim();
  if (!token) {
    res.status(401).json({ error: 'Token de sessão inválido.' });
    return;
  }

  const session = verifySessionToken(token);
  if (session && typeof session.uid === 'string' && typeof session.email === 'string') {
    req.authUser = {
      uid: session.uid,
      email: session.email,
      displayName: typeof session.displayName === 'string' ? session.displayName : 'Usuário',
      role: session.role === 'admin' ? 'admin' : 'user',
      provider: session.provider === 'admin_passcode' ? 'admin_passcode' : 'email',
    };
    next();
    return;
  }

  const fbUser = await verifyFirebaseIdToken(token);
  if (fbUser) {
    req.authUser = fbUser;
    next();
    return;
  }

  res.status(401).json({ error: 'Sessão expirada ou inválida. Entre novamente.' });
}

function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction) {
  if (!req.authUser || req.authUser.role !== 'admin') {
    res.status(403).json({ error: 'Acesso restrito a administradores verificados.' });
    return;
  }
  next();
}

function validateCaptchaPayload(captcha: unknown): boolean {
  if (!captcha || typeof captcha !== 'object') return false;
  const c = captcha as Record<string, unknown>;
  if (
    typeof c.challengeId !== 'string' ||
    typeof c.answer !== 'string' ||
    typeof c.signature !== 'string' ||
    typeof c.expiresAt !== 'number'
  ) {
    return false;
  }
  if (Date.now() > c.expiresAt) return false;
  const cleanAnswer = c.answer.trim();
  if (!/^-?\d+$/.test(cleanAnswer)) return false;
  const payload = `${c.challengeId}:${cleanAnswer}:${c.expiresAt}`;
  return verifyHmac(payload, c.signature);
}

function mapGeminiError(err: unknown): { status: number; message: string } {
  const msg = err instanceof Error ? err.message : String(err);
  if (msg === 'GEMINI_API_KEY_MISSING') {
    return {
      status: 503,
      message:
        'A chave GEMINI_API_KEY não está configurada nas variáveis de ambiente do servidor (Settings > Environment Variables na Vercel ou Secrets no AI Studio).',
    };
  }
  if (msg === 'GEMINI_UPSTREAM_TIMEOUT') {
    return {
      status: 504,
      message:
        'A resposta da IA demorou mais do que o tempo máximo da requisição. Tente novamente ou use uma pergunta mais direta.',
    };
  }
  if (msg.includes('API_KEY_INVALID') || msg.includes('PERMISSION_DENIED') || msg.includes('403')) {
    return {
      status: 403,
      message: 'Chave da API Gemini inválida ou sem permissão. Verifique as variáveis de ambiente do servidor.',
    };
  }
  if (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('429')) {
    return {
      status: 429,
      message: 'Limite de requisições da API Gemini atingido no momento. Aguarde alguns instantes e tente novamente.',
    };
  }
  if (msg.includes('UNAVAILABLE') || msg.includes('503') || msg.includes('high demand')) {
    return {
      status: 503,
      message:
        'A inteligência Blubeck recebeu um pico momentâneo de acessos nos servidores da Google. Aguarde alguns segundos e clique em enviar novamente.',
    };
  }
  return {
    status: 500,
    message: `Erro ao consultar a inteligência Blubeck: ${msg}`,
  };
}

type FastCapableModel = 'gemini-3.1-flash-lite' | 'gemini-4-hydrogen';

async function generateResilientContent(params: {
  ai: GoogleGenAI;
  primaryModel: FastCapableModel;
  contents: Parameters<GoogleGenAI['models']['generateContent']>[0]['contents'];
  config?: Omit<NonNullable<Parameters<GoogleGenAI['models']['generateContent']>[0]['config']>, 'thinkingConfig'>;
  timeoutMs?: number;
}) {
  const fallbackModel: FastCapableModel =
    params.primaryModel === 'gemini-3.1-flash-lite' ? 'gemini-4-hydrogen' : 'gemini-3.1-flash-lite';
  const attempts: Array<{ model: FastCapableModel; ms: number; delayBeforeMs: number }> = process.env.VERCEL
    ? [
        { model: params.primaryModel, ms: params.timeoutMs ?? 5500, delayBeforeMs: 0 },
        { model: fallbackModel, ms: 5500, delayBeforeMs: 250 },
        { model: 'gemini-3.1-flash-lite', ms: 5000, delayBeforeMs: 450 },
      ]
    : [
        { model: params.primaryModel, ms: params.timeoutMs ?? 10000, delayBeforeMs: 0 },
        { model: fallbackModel, ms: 12000, delayBeforeMs: 400 },
        { model: 'gemini-3.1-flash-lite', ms: 12000, delayBeforeMs: 800 },
      ];

  let lastError: unknown;
  for (const attempt of attempts) {
    if (attempt.delayBeforeMs > 0) {
      await new Promise((r) => setTimeout(r, attempt.delayBeforeMs));
    }
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const callPromise = params.ai.models.generateContent({
        model: attempt.model,
        contents: params.contents,
        config: {
          ...(params.config ?? {}),
          ...(attempt.model === 'gemini-4-hydrogen'
            ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
            : {}),
        },
      });
      const timeoutPromise = new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error('GEMINI_UPSTREAM_TIMEOUT')), attempt.ms);
      });
      const response = await Promise.race([callPromise, timeoutPromise]);
      return { response, usedModel: attempt.model };
    } catch (err) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      if (msg === 'GEMINI_API_KEY_MISSING' || msg.includes('API_KEY_INVALID') || msg.includes('403')) {
        throw err;
      }
      // Retry with backoff and fallback model on 503 UNAVAILABLE, 429 rate-limit, or timeout
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  throw lastError instanceof Error ? lastError : new Error('GEMINI_UPSTREAM_TIMEOUT');
}

function buildWhatsAppAdminUrl(displayName: string, email: string, pendingPassword: boolean): string {
  const msg = pendingPassword
    ? `Olá Admin Blubeck! Novo cadastro aguardando geração de senha:\nNome: ${displayName}\nE-mail: ${email}\nAcesse o Painel Admin para gerar a senha e enviar por e-mail.`
    : `Olá Admin Blubeck! Novo usuário cadastrado na plataforma:\nNome: ${displayName}\nE-mail: ${email}`;
  return `https://wa.me/${ADMIN_WHATSAPP_NUMBER}?text=${encodeURIComponent(msg)}`;
}

const ALLOWED_MEDIA_MIME = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'video/mp4',
  'video/webm',
  'video/quicktime',
]);

function detectMediaEditIntent(
  actionMode: string | undefined,
  prompt: string,
  attachment?: { mimeType: string; data: string }
): string {
  if (actionMode && actionMode !== 'chat') return actionMode;
  if (!attachment) return 'chat';

  const editPattern =
    /(texto|escrev|desenh|por cima|em cima|sobre|legenda|t[íi]tulo|marca d.?[áa]gua|edit|efeito|filtro|corte|cortar|velocidade|slow|reels|9:16|16:9|1:1|gerar.*(imagem|foto|v[íi]deo|arquivo)|baixar|download|novo arquivo|moldura|brilho|contraste|cor|neon|preto e branco|afro|s[eé]pia|polaroid)/i;
  if (!editPattern.test(prompt)) return 'chat';

  if (attachment.mimeType.startsWith('image/')) return 'photo_edit';
  if (attachment.mimeType.startsWith('video/')) return 'video_edit';
  return 'chat';
}

async function executeAiWorkflow(params: {
  ownerId: string;
  messages: Array<{ role: 'user' | 'assistant'; content: string }>;
  model?: string;
  actionMode?: string;
  linkKind?: string;
  systemFocus?: string;
  attachment?: { mimeType: string; data: string };
}) {
  const ai = getGeminiClient();
  // Default to gemini-3.1-flash-lite on public / serverless fast paths to stay well below Vercel's 10s limit
  const selectedModel: FastCapableModel =
    params.model === 'gemini-4-hydrogen' && !process.env.VERCEL
      ? 'gemini-4-hydrogen'
      : 'gemini-3.1-flash-lite';

  const lastUserMsg = params.messages[params.messages.length - 1]?.content || 'Explique ou crie conteúdo.';
  const effectiveActionMode = detectMediaEditIntent(params.actionMode, lastUserMsg, params.attachment);

  // 1. Vector Art Generation
  if (effectiveActionMode === 'art') {
    const { response, usedModel } = await generateResilientContent({
      ai,
      primaryModel: 'gemini-3.1-flash-lite',
      contents: `Crie uma especificação de arte visual moderna e uma breve descrição em português para o seguinte pedido:\n\n"${lastUserMsg}"`,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            explanation: { type: Type.STRING },
            title: { type: Type.STRING },
            subtitle: { type: Type.STRING },
            bgStart: { type: Type.STRING },
            bgEnd: { type: Type.STRING },
            accentColor: { type: Type.STRING },
            secondaryColor: { type: Type.STRING },
            motif: { type: Type.STRING },
          },
        },
      },
    });
    const parsed = JSON.parse((response.text ?? '{}').trim()) as Record<string, string>;
    const validMotifs = new Set(['neural', 'geometric', 'waves', 'sunburst']);
    const hexOr = (val: string | undefined, fallback: string) =>
      val && /^#[0-9a-fA-F]{6}$/.test(val) ? val : fallback;

    return {
      text: parsed.explanation || 'Arte criada conforme sua solicitação.',
      model: usedModel,
      artSpec: {
        title: (parsed.title || 'Arte Blubeck').slice(0, 60),
        subtitle: (parsed.subtitle || lastUserMsg).slice(0, 100),
        bgStart: hexOr(parsed.bgStart, '#081226'),
        bgEnd: hexOr(parsed.bgEnd, '#0E1C36'),
        accentColor: hexOr(parsed.accentColor, '#22D3EE'),
        secondaryColor: hexOr(parsed.secondaryColor, '#3B82F6'),
        motif: (validMotifs.has(parsed.motif || '') ? parsed.motif : 'neural') as
          | 'neural'
          | 'geometric'
          | 'waves'
          | 'sunburst',
      },
    };
  }

  // 2. Modern Photo Effects, Text Drawing & Editing
  if (effectiveActionMode === 'photo_edit') {
    const parts: Array<{ text?: string; inlineData?: { mimeType: string; data: string } }> = [];
    if (params.attachment && params.attachment.mimeType.startsWith('image/')) {
      parts.push({
        inlineData: {
          mimeType: params.attachment.mimeType,
          data: params.attachment.data,
        },
      });
    }
    parts.push({
      text: `Você é a ferramenta de edição e desenho em foto da IA Blubeck. Analise a foto (se enviada) e o pedido do usuário: "${lastUserMsg}".
Se o usuário pedir para escrever, desenhar ou colocar qualquer texto por cima da foto, preencha "caption" com o texto exato desejado, "captionPosition" ("top" | "center" | "bottom"), "captionColor" (cor hex como "#FFFFFF", "#FACC15", "#22D3EE"), "captionBg" ("bar" | "pill" | "none") e "captionSize" (16 a 52).
Também retorne os parâmetros de cor/efeito modernos adequados para gerar o novo arquivo de imagem para download.`,
    });

    const { response, usedModel } = await generateResilientContent({
      ai,
      primaryModel: 'gemini-3.1-flash-lite',
      contents: { parts },
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            explanation: { type: Type.STRING },
            presetName: { type: Type.STRING },
            brightness: { type: Type.NUMBER },
            contrast: { type: Type.NUMBER },
            saturate: { type: Type.NUMBER },
            sepia: { type: Type.NUMBER },
            grayscale: { type: Type.NUMBER },
            hueRotate: { type: Type.NUMBER },
            blur: { type: Type.NUMBER },
            vignette: { type: Type.NUMBER },
            duotoneColor: { type: Type.STRING },
            duotoneOpacity: { type: Type.NUMBER },
            glow: { type: Type.NUMBER },
            frameStyle: { type: Type.STRING },
            caption: { type: Type.STRING },
            captionPosition: { type: Type.STRING },
            captionColor: { type: Type.STRING },
            captionBg: { type: Type.STRING },
            captionSize: { type: Type.NUMBER },
          },
        },
      },
    });
    const parsed = JSON.parse((response.text ?? '{}').trim()) as Record<string, unknown>;
    const clamp = (v: unknown, min: number, max: number, def: number) =>
      typeof v === 'number' && !Number.isNaN(v) ? Math.min(max, Math.max(min, v)) : def;
    const hexColor =
      typeof parsed.duotoneColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(parsed.duotoneColor)
        ? parsed.duotoneColor
        : '#06B6D4';
    const captionColor =
      typeof parsed.captionColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(parsed.captionColor)
        ? parsed.captionColor
        : '#FFFFFF';
    const validFrames = new Set(['none', 'editorial', 'neon-border', 'polaroid']);
    const frameStyle =
      typeof parsed.frameStyle === 'string' && validFrames.has(parsed.frameStyle)
        ? (parsed.frameStyle as 'none' | 'editorial' | 'neon-border' | 'polaroid')
        : 'none';
    const validPositions = new Set(['top', 'center', 'bottom']);
    const captionPosition =
      typeof parsed.captionPosition === 'string' && validPositions.has(parsed.captionPosition)
        ? (parsed.captionPosition as 'top' | 'center' | 'bottom')
        : 'bottom';
    const validBgs = new Set(['bar', 'pill', 'none']);
    const captionBg =
      typeof parsed.captionBg === 'string' && validBgs.has(parsed.captionBg)
        ? (parsed.captionBg as 'bar' | 'pill' | 'none')
        : 'bar';

    return {
      text: String(
        parsed.explanation || 'Nova imagem gerada com os textos e ajustes aplicados. Clique abaixo para baixar.'
      ),
      model: usedModel,
      photoEditSpec: {
        presetName: typeof parsed.presetName === 'string' ? parsed.presetName.slice(0, 40) : 'Studio HD',
        brightness: clamp(parsed.brightness, 50, 170, 106),
        contrast: clamp(parsed.contrast, 60, 170, 114),
        saturate: clamp(parsed.saturate, 0, 200, 118),
        sepia: clamp(parsed.sepia, 0, 100, 0),
        grayscale: clamp(parsed.grayscale, 0, 100, 0),
        hueRotate: clamp(parsed.hueRotate, -180, 180, 0),
        blur: clamp(parsed.blur, 0, 6, 0),
        vignette: clamp(parsed.vignette, 0, 0.85, 0.2),
        duotoneColor: hexColor,
        duotoneOpacity: clamp(parsed.duotoneOpacity, 0, 0.65, 0.1),
        glow: clamp(parsed.glow, 0, 0.7, 0.14),
        frameStyle,
        caption: typeof parsed.caption === 'string' ? parsed.caption.slice(0, 120) : '',
        captionPosition,
        captionColor,
        captionBg,
        captionSize: Math.round(clamp(parsed.captionSize, 16, 56, 28)),
      },
    };
  }

  // 2B. Video Editor Workflow
  if (effectiveActionMode === 'video_edit') {
    const parts: Array<{ text?: string; inlineData?: { mimeType: string; data: string } }> = [];
    if (params.attachment && params.attachment.mimeType.startsWith('video/')) {
      parts.push({
        inlineData: {
          mimeType: params.attachment.mimeType,
          data: params.attachment.data,
        },
      });
    }
    parts.push({
      text: `Você é a ferramenta de edição e desenho de texto em vídeo da IA Blubeck. Analise o vídeo (se enviado) e o pedido do usuário: "${lastUserMsg}".
Se o usuário pedir para escrever, desenhar ou sobrepor qualquer texto no vídeo, preencha "overlayTitle" com o texto exato, "overlayPosition" ("top" | "center" | "bottom"), "overlayColor" (hex como "#FFFFFF", "#FACC15", "#22D3EE"), "overlayBg" ("bar" | "pill" | "none") e "overlaySize" (14 a 48).
Retorne também playbackRate (0.5 a 2.0), aspectRatio ("original" | "9:16" | "16:9" | "1:1"), filtros de cor, cortes e muteAudio para gerar o novo arquivo de vídeo.`,
    });

    const { response, usedModel } = await generateResilientContent({
      ai,
      primaryModel: 'gemini-3.1-flash-lite',
      contents: { parts },
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            explanation: { type: Type.STRING },
            presetName: { type: Type.STRING },
            brightness: { type: Type.NUMBER },
            contrast: { type: Type.NUMBER },
            saturate: { type: Type.NUMBER },
            sepia: { type: Type.NUMBER },
            grayscale: { type: Type.NUMBER },
            hueRotate: { type: Type.NUMBER },
            playbackRate: { type: Type.NUMBER },
            trimStartSec: { type: Type.NUMBER },
            trimEndSec: { type: Type.NUMBER },
            muteAudio: { type: Type.BOOLEAN },
            aspectRatio: { type: Type.STRING },
            vignette: { type: Type.NUMBER },
            tintColor: { type: Type.STRING },
            tintOpacity: { type: Type.NUMBER },
            overlayTitle: { type: Type.STRING },
            overlayPosition: { type: Type.STRING },
            overlayColor: { type: Type.STRING },
            overlayBg: { type: Type.STRING },
            overlaySize: { type: Type.NUMBER },
          },
        },
      },
    });
    const parsed = JSON.parse((response.text ?? '{}').trim()) as Record<string, unknown>;
    const clamp = (v: unknown, min: number, max: number, def: number) =>
      typeof v === 'number' && !Number.isNaN(v) ? Math.min(max, Math.max(min, v)) : def;
    const validAspects = new Set(['original', '9:16', '16:9', '1:1']);
    const aspectRatio =
      typeof parsed.aspectRatio === 'string' && validAspects.has(parsed.aspectRatio)
        ? (parsed.aspectRatio as 'original' | '9:16' | '16:9' | '1:1')
        : 'original';
    const validPositions = new Set(['top', 'bottom', 'center']);
    const overlayPosition =
      typeof parsed.overlayPosition === 'string' && validPositions.has(parsed.overlayPosition)
        ? (parsed.overlayPosition as 'top' | 'bottom' | 'center')
        : 'bottom';
    const validBgs = new Set(['bar', 'pill', 'none']);
    const overlayBg =
      typeof parsed.overlayBg === 'string' && validBgs.has(parsed.overlayBg)
        ? (parsed.overlayBg as 'bar' | 'pill' | 'none')
        : 'bar';
    const tintColor =
      typeof parsed.tintColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(parsed.tintColor)
        ? parsed.tintColor
        : '#06B6D4';
    const overlayColor =
      typeof parsed.overlayColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(parsed.overlayColor)
        ? parsed.overlayColor
        : '#FFFFFF';

    const trimStart = clamp(parsed.trimStartSec, 0, 300, 0);
    const rawTrimEnd =
      typeof parsed.trimEndSec === 'number' && parsed.trimEndSec > trimStart ? parsed.trimEndSec : undefined;

    return {
      text: String(
        parsed.explanation || 'Novo vídeo configurado com os textos e ajustes aplicados. Clique abaixo para exportar e baixar.'
      ),
      model: usedModel,
      videoEditSpec: {
        presetName: typeof parsed.presetName === 'string' ? parsed.presetName.slice(0, 40) : 'Studio Vídeo HD',
        brightness: clamp(parsed.brightness, 50, 170, 106),
        contrast: clamp(parsed.contrast, 60, 170, 114),
        saturate: clamp(parsed.saturate, 0, 200, 118),
        sepia: clamp(parsed.sepia, 0, 100, 0),
        grayscale: clamp(parsed.grayscale, 0, 100, 0),
        hueRotate: clamp(parsed.hueRotate, -180, 180, 0),
        playbackRate: clamp(parsed.playbackRate, 0.5, 2, 1),
        trimStartSec: trimStart,
        trimEndSec: rawTrimEnd,
        muteAudio: Boolean(parsed.muteAudio),
        aspectRatio,
        vignette: clamp(parsed.vignette, 0, 0.85, 0.2),
        tintColor,
        tintOpacity: clamp(parsed.tintOpacity, 0, 0.5, 0.08),
        overlayTitle: typeof parsed.overlayTitle === 'string' ? parsed.overlayTitle.slice(0, 100) : '',
        overlayPosition,
        overlayColor,
        overlayBg,
        overlaySize: Math.round(clamp(parsed.overlaySize, 14, 48, 24)),
      },
    };
  }

  // 3. Generate Text + Shareable Subdomain Link in New Tab
  if (effectiveActionMode === 'generate_link') {
    const kindMap: Record<string, { label: string; templateType: SiteTemplateType; includeForm: boolean }> = {
      article: { label: 'Artigo & Texto Completo', templateType: 'landing', includeForm: false },
      signup: { label: 'Página com Cadastro', templateType: 'form_cadastro', includeForm: true },
      management_panel: { label: 'Painel de Gerenciamento + Login', templateType: 'management_panel', includeForm: true },
      portfolio: { label: 'Portfólio & Artes Visuais', templateType: 'landing', includeForm: true },
      therapy: { label: 'Guia de Psicologia & Terapia', templateType: 'clinic_form', includeForm: true },
      ecommerce_store: { label: 'Loja de Produtos (Compra & Venda)', templateType: 'ecommerce_store', includeForm: true },
      church_ministry: { label: 'Igreja & Ministério', templateType: 'church_ministry', includeForm: true },
      event_signup: { label: 'Cadastro para Evento', templateType: 'event_signup', includeForm: true },
      prescription_doc: { label: 'Documento de Receita', templateType: 'prescription_doc', includeForm: false },
      sales_receipt: { label: 'Recibo de Compra e Venda', templateType: 'sales_receipt', includeForm: false },
      auth_portal: { label: 'App com Registro e Login', templateType: 'auth_portal', includeForm: false },
    };
    const cfg = kindMap[params.linkKind || 'management_panel'] || kindMap.management_panel;

    const { response, usedModel } = await generateResilientContent({
      ai,
      primaryModel: 'gemini-3.1-flash-lite',
      contents: `Atendendo ao pedido "${lastUserMsg}" (tipo: ${cfg.label}), gere em português brasileiro:
1) Um texto explicativo claro em português para o chat (sem blocos de código);
2) A estrutura completa de uma página/app web com título, subtítulo, subdomínio curto (ex: gestao-blubeck), badge, cor hex, botão, 3 seções e rodapé;
3) initialOperations: uma lista com 3 a 4 operações reais iniciais para aparecerem na tela principal do gerenciamento de acordo com o pedido do usuário (ex: eventos, pagamentos, estoque, cadastros, agendamentos), cada uma com category, title, reference, amount e status;
4) Se for loja, inclua 3 produtos realistas com preço em centavos; se for documento/recibo/receita, inclua dados do emitente e instruções.`,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            chatResponse: { type: Type.STRING },
            title: { type: Type.STRING },
            subtitle: { type: Type.STRING },
            suggestedSubdomain: { type: Type.STRING },
            badgeLabel: { type: Type.STRING },
            accentColor: { type: Type.STRING },
            heroCta: { type: Type.STRING },
            sections: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  heading: { type: Type.STRING },
                  body: { type: Type.STRING },
                },
              },
            },
            initialOperations: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  category: { type: Type.STRING },
                  title: { type: Type.STRING },
                  reference: { type: Type.STRING },
                  amount: { type: Type.STRING },
                  status: { type: Type.STRING },
                },
              },
            },
            products: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  name: { type: Type.STRING },
                  description: { type: Type.STRING },
                  priceCents: { type: Type.NUMBER },
                  category: { type: Type.STRING },
                },
              },
            },
            issuerName: { type: Type.STRING },
            defaultInstructions: { type: Type.STRING },
            footerText: { type: Type.STRING },
          },
        },
      },
    });

    const parsed = JSON.parse((response.text ?? '{}').trim()) as {
      chatResponse?: string;
      title?: string;
      subtitle?: string;
      suggestedSubdomain?: string;
      badgeLabel?: string;
      accentColor?: string;
      heroCta?: string;
      sections?: Array<{ heading?: string; body?: string }>;
      initialOperations?: Array<{ category?: string; title?: string; reference?: string; amount?: string; status?: string }>;
      products?: Array<{ name?: string; description?: string; priceCents?: number; category?: string }>;
      issuerName?: string;
      defaultInstructions?: string;
      footerText?: string;
    };

    const rawTitle = (parsed.title || 'Conteúdo Blubeck').slice(0, 160);
    const subdomain = sanitizeSubdomain(parsed.suggestedSubdomain, rawTitle);
    const slugBase = sanitizeSubdomain(rawTitle, 'pagina');
    const slug = `${slugBase}-${crypto.randomBytes(3).toString('hex')}`;
    const colorOk =
      typeof parsed.accentColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(parsed.accentColor)
        ? parsed.accentColor
        : '#06b6d4';

    const products: StoreProductItem[] = Array.isArray(parsed.products)
      ? parsed.products.slice(0, 12).map((p, idx) => ({
          id: `prod_${idx + 1}_${crypto.randomBytes(2).toString('hex')}`,
          name: String(p.name || `Produto ${idx + 1}`).slice(0, 120),
          description: String(p.description || 'Item disponível para compra online.').slice(0, 300),
          priceCents:
            typeof p.priceCents === 'number' && p.priceCents >= 100
              ? Math.round(p.priceCents)
              : (idx + 1) * 4990,
          category: String(p.category || 'Catálogo').slice(0, 50),
        }))
      : [];

    const defaultManagerEmail = `gestao@${subdomain}.blubeck.app`;
    const generatedPasscode = crypto.randomBytes(4).toString('hex').toUpperCase();

    const site: StoredSite = {
      slug,
      subdomain,
      templateType: cfg.templateType,
      ownerId: params.ownerId,
      title: rawTitle,
      subtitle: (parsed.subtitle || 'Página gerada pela inteligência Blubeck.').slice(0, 500),
      badgeLabel: (parsed.badgeLabel || cfg.label).slice(0, 60),
      accentColor: colorOk,
      heroCta: (parsed.heroCta || 'Realizar Cadastro').slice(0, 60),
      sections: (Array.isArray(parsed.sections) ? parsed.sections : []).slice(0, 6).map((s) => ({
        heading: String(s.heading || 'Seção').slice(0, 140),
        body: String(s.body || '').slice(0, 1500),
      })),
      products,
      documentMeta: {
        issuerName: String(parsed.issuerName || rawTitle).slice(0, 120),
        issuerDocument: 'Blubeck Docs Verificado',
        referenceCode: slug.toUpperCase(),
        defaultInstructions: String(parsed.defaultInstructions || parsed.subtitle || '').slice(0, 1500),
      },
      includeSignupForm: cfg.includeForm,
      footerText: (parsed.footerText || 'Gerado na plataforma Blubeck.').slice(0, 200),
      defaultManagerEmail,
      createdAt: new Date().toISOString(),
    };

    const rawInitialOps = Array.isArray(parsed.initialOperations) && parsed.initialOperations.length > 0
      ? parsed.initialOperations.slice(0, 8)
      : [
          {
            category: 'Cadastros & Clientes',
            title: `Painel Principal: ${rawTitle.slice(0, 70)}`,
            reference: `Subdomínio ${subdomain}.blubeck.app`,
            amount: 'Ativo',
            status: 'Ativo',
          },
          {
            category: 'Pagamentos & Caixa',
            title: 'Controle de Recebimentos e Operações',
            reference: 'Pronto para lançamentos via formulário ou Robozinho',
            amount: 'R$ 0,00',
            status: 'Ativo',
          },
        ];

    const initialMgmtRecords: ManagementRecord[] = rawInitialOps.map((op) => ({
      id: `rec_${crypto.randomBytes(5).toString('hex')}`,
      category: String(op.category || 'Geral').slice(0, 60),
      title: String(op.title || rawTitle).slice(0, 160),
      reference: String(op.reference || '').slice(0, 120),
      amount: String(op.amount || '').slice(0, 60),
      status: String(op.status || 'Ativo').slice(0, 40),
      createdAt: new Date().toISOString(),
    }));

    const membersMap = new Map<string, SiteMemberRecord>();
    membersMap.set(defaultManagerEmail, {
      id: `mem_${crypto.randomBytes(5).toString('hex')}`,
      name: 'Gerente Padrão',
      email: defaultManagerEmail,
      passwordHash: hashPassword(generatedPasscode),
      createdAt: new Date().toISOString(),
    });

    generatedSitesBySlug.set(slug, site);
    siteLeadsBySlug.set(slug, []);
    siteOrdersBySlug.set(slug, []);
    siteManagementRecordsBySlug.set(slug, initialMgmtRecords);
    siteMembersBySlug.set(slug, membersMap);
    scheduleSaveRegistry();

    return {
      text: parsed.chatResponse || 'Página e painel de gerenciamento criados com sucesso! Abra em nova aba para ver tudo na tela principal e usar o Robozinho.',
      model: usedModel,
      generatedLink: {
        slug,
        subdomain,
        subdomainHostUrl: `https://${subdomain}.blubeck.app`,
        templateType: cfg.templateType,
        title: site.title,
        kindLabel: cfg.label,
        urlPath: `/s/${subdomain}/${slug}`,
        defaultManagerAccess: {
          email: defaultManagerEmail,
          passcode: generatedPasscode,
        },
      },
    };
  }

  // 4. Standard or Multimodal Chat
  const contents = params.messages.map((m, idx) => {
    const isLast = idx === params.messages.length - 1;
    const parts: Array<{ text?: string; inlineData?: { mimeType: string; data: string } }> = [];
    if (isLast && params.attachment) {
      parts.push({
        inlineData: {
          mimeType: params.attachment.mimeType,
          data: params.attachment.data,
        },
      });
    }
    parts.push({ text: m.content });
    return {
      role: m.role === 'assistant' ? 'model' : 'user',
      parts,
    };
  });

  const baseInstruction =
    params.systemFocus ||
    'Você é a inteligência artificial Blubeck, especialista em psicologia negra, terapias clínicas, psicologia avançada, análise de fotos e vídeos, redação de textos completos, programação e pesquisas gerais. Responda sempre em português brasileiro claro e preciso.';

  const { response, usedModel } = await generateResilientContent({
    ai,
    primaryModel: selectedModel,
    contents,
    config: {
      systemInstruction: baseInstruction,
    },
  });

  return {
    text: response.text ?? '',
    model: usedModel,
  };
}

export function createApp() {
  const app = express();
  app.set('trust proxy', true);
  const jsonBodyParser = express.json({ limit: '18mb' });
  app.use((req, res, next) => {
    const r = req as Request & { _body?: boolean; body?: unknown; readableEnded?: boolean };
    if (r._body) {
      next();
      return;
    }
    if (typeof r.body === 'string') {
      try {
        r.body = r.body.trim() ? JSON.parse(r.body) : {};
        r._body = true;
        next();
        return;
      } catch {
        res.status(400).json({ error: 'Corpo JSON inválido na requisição.' });
        return;
      }
    }
    if (r.body !== undefined && r.body !== null) {
      r._body = true;
      next();
      return;
    }
    if (r.readableEnded) {
      r.body = {};
      r._body = true;
      next();
      return;
    }
    jsonBodyParser(req, res, next);
  });

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      service: 'Blubeck Neural AI',
      geminiConfigured: Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY'),
      runtime: process.env.VERCEL ? 'vercel-serverless' : 'node-server',
    });
  });

  // Require registration/login before ANY AI search on the platform
  app.post('/api/public-chat', async (req: AuthedRequest, res) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      res.status(401).json({
        error: 'Cadastro obrigatório: faça seu cadastro ou login para realizar qualquer pesquisa na plataforma Blubeck.',
        authRequired: true,
      });
      return;
    }

    const token = authHeader.slice(7).trim();
    const session = verifySessionToken(token);
    let authedUser: AuthenticatedUser | null = null;
    if (session && typeof session.uid === 'string' && typeof session.email === 'string') {
      authedUser = {
        uid: session.uid,
        email: session.email,
        displayName: typeof session.displayName === 'string' ? session.displayName : 'Usuário',
        role: session.role === 'admin' ? 'admin' : 'user',
        provider: session.provider === 'admin_passcode' ? 'admin_passcode' : 'email',
      };
    } else {
      authedUser = await verifyFirebaseIdToken(token);
    }

    if (!authedUser) {
      res.status(401).json({
        error: 'Cadastro obrigatório: faça seu cadastro ou entre na sua conta para pesquisar.',
        authRequired: true,
      });
      return;
    }

    try {
      const searchQuota = await canUseSearchForUser(req, authedUser);
      if (!searchQuota.allowed) {
        res
          .status(402)
          .json(buildSearchPaymentRequiredBody(searchQuota.billing.searchesUsed, searchQuota.billing.tastingUsed));
        return;
      }

      const { messages, actionMode, linkKind, attachment } = req.body ?? {};
      if (!Array.isArray(messages) || messages.length === 0 || messages.length > 20) {
        res.status(400).json({ error: 'Histórico de mensagens inválido.' });
        return;
      }

      const cleanMessages = messages.filter(
        (m): m is { role: 'user' | 'assistant'; content: string } =>
          Boolean(m) &&
          (m.role === 'user' || m.role === 'assistant') &&
          typeof m.content === 'string' &&
          m.content.trim().length > 0 &&
          m.content.length <= 6000
      );

      if (cleanMessages.length === 0) {
        res.status(400).json({ error: 'Digite uma pergunta válida.' });
        return;
      }

      let validAttachment: { mimeType: string; data: string } | undefined;
      if (attachment && typeof attachment === 'object') {
        const mime = typeof attachment.mimeType === 'string' ? attachment.mimeType.split(';')[0].trim() : '';
        const data = typeof attachment.data === 'string' ? attachment.data : '';
        if (!ALLOWED_MEDIA_MIME.has(mime) || data.length < 16 || data.length > 14_000_000) {
          res.status(400).json({ error: 'Arquivo de foto ou vídeo inválido ou acima do limite (10MB).' });
          return;
        }
        validAttachment = { mimeType: mime, data };
      }

      if (actionMode === 'generate_link') {
        const linkQuota = canGenerateLinkForUser(req, authedUser, 'basic');
        if (!linkQuota.allowed) {
          res
            .status(402)
            .json(buildPaymentRequiredBody(linkQuota.billing.linksUsed, linkQuota.billing.tastingUsed));
          return;
        }
      }

      const result = await executeAiWorkflow({
        ownerId: authedUser.uid,
        messages: cleanMessages,
        actionMode,
        linkKind,
        attachment: validAttachment,
      });

      searchQuota.billing.searchesUsed += 1;
      if (actionMode === 'generate_link' && result.generatedLink) {
        searchQuota.billing.linksUsed += 1;
      }
      searchQuota.billing.updatedAt = new Date().toISOString();
      maybeActivateTasting(req, authedUser, searchQuota.billing);

      const billingPayload = buildBillingPayload(req, authedUser, searchQuota.billing);
      const enrichedLink = result.generatedLink
        ? {
            ...result.generatedLink,
            previewPath: `/s/${result.generatedLink.subdomain || 'app'}/${result.generatedLink.slug}?previewToken=${encodeURIComponent(
              createSitePreviewToken(result.generatedLink.slug, authedUser.uid)
            )}`,
            downloadBlocked: billingPayload.linkDownloadBlocked,
          }
        : undefined;

      res.json({
        ...result,
        ...(enrichedLink ? { generatedLink: enrichedLink } : {}),
        billing: billingPayload,
      });
    } catch (err) {
      const mapped = mapGeminiError(err);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  // 1. Server-signed Math CAPTCHA Challenge
  app.get('/api/auth/captcha', (_req, res) => {
    const a = crypto.randomInt(2, 19);
    const b = crypto.randomInt(1, 15);
    const answer = String(a + b);
    const challengeId = crypto.randomBytes(8).toString('hex');
    const expiresAt = Date.now() + 10 * 60 * 1000;
    const signature = signHmac(`${challengeId}:${answer}:${expiresAt}`);
    res.json({
      challengeId,
      question: `Quanto é ${a} + ${b}?`,
      expiresAt,
      signature,
    });
  });

  app.post('/api/auth/verify-captcha', (req, res) => {
    const { captcha, termsAccepted } = req.body ?? {};
    if (termsAccepted !== true) {
      res.status(400).json({ error: 'Você precisa aceitar os Termos de Uso visíveis para continuar.' });
      return;
    }
    if (!validateCaptchaPayload(captcha)) {
      res.status(400).json({ error: 'Verificação CAPTCHA incorreta ou expirada. Tente novamente.' });
      return;
    }
    res.json({ verified: true });
  });

  // 2. Email Registration
  app.post('/api/auth/register', (req, res) => {
    const { displayName, email, password, requestAdminPassword, termsAccepted, captcha } = req.body ?? {};
    if (termsAccepted !== true) {
      res.status(400).json({ error: 'Aceite explícito dos Termos de Uso é obrigatório.' });
      return;
    }
    if (!validateCaptchaPayload(captcha)) {
      res.status(400).json({ error: 'CAPTCHA inválido ou expirado. Atualize o desafio e tente novamente.' });
      return;
    }
    if (typeof displayName !== 'string' || displayName.trim().length < 2 || displayName.trim().length > 100) {
      res.status(400).json({ error: 'Informe um nome válido (2 a 100 caracteres).' });
      return;
    }
    if (typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) || email.length > 180) {
      res.status(400).json({ error: 'Informe um endereço de e-mail válido.' });
      return;
    }

    const wantsAdminPassword = Boolean(requestAdminPassword) || !password || String(password).trim().length === 0;
    if (!wantsAdminPassword) {
      if (typeof password !== 'string' || password.length < 6 || password.length > 128) {
        res.status(400).json({ error: 'A senha deve ter entre 6 e 128 caracteres.' });
        return;
      }
    }

    const normEmail = email.trim().toLowerCase();
    if (localUsersByEmail.has(normEmail)) {
      res.status(409).json({ error: 'Este e-mail já está cadastrado. Utilize a caixa de Login.' });
      return;
    }

    const now = new Date().toISOString();
    const uid = `usr_${crypto.randomBytes(10).toString('hex')}`;
    const record: LocalUserRecord = {
      uid,
      displayName: displayName.trim(),
      email: normEmail,
      passwordHash: wantsAdminPassword ? null : hashPassword(String(password)),
      authProvider: 'email',
      role: 'user',
      accountStatus: wantsAdminPassword ? 'pending_password' : 'active',
      adminIssuedLogin: false,
      captchaVerified: true,
      termsAccepted: true,
      termsAcceptedAt: now,
      deviceSummary: parseDeviceSummary(req.headers['user-agent']),
      lastIp: getClientIp(req),
      lastRegion: getGeoRegionFromHeaders(req),
      lastLoginAt: wantsAdminPassword ? undefined : now,
      createdAt: now,
      updatedAt: now,
    };
    localUsersByEmail.set(normEmail, record);
    getOrCreateBilling(record.uid, record.email, record.displayName);
    saveRegistryNow();

    const adminWhatsAppUrl = buildWhatsAppAdminUrl(record.displayName, record.email, wantsAdminPassword);
    const { passwordHash: _ignored, ...safeProfile } = record;

    if (wantsAdminPassword) {
      res.status(201).json({
        pendingApproval: true,
        user: safeProfile,
        adminWhatsAppUrl,
        message:
          'Cadastro registrado no painel do administrador! Notifique o WhatsApp (96) 98115-3517 para receber sua senha por e-mail.',
      });
      return;
    }

    const token = createSessionToken({
      uid: record.uid,
      email: record.email,
      displayName: record.displayName,
      role: record.role,
      provider: 'email',
      exp: Date.now() + 24 * 60 * 60 * 1000,
    });

    res.status(201).json({
      pendingApproval: false,
      token,
      user: safeProfile,
      adminWhatsAppUrl,
    });
  });

  // Sync any Google / verified session into the Master Admin registry
  app.post('/api/auth/sync-session', requireAuth, (req: AuthedRequest, res) => {
    const tracked = upsertTrackedUserFromAuth(req, req.authUser!);
    saveRegistryNow();
    if (!tracked) {
      res.json({ ok: true });
      return;
    }
    const { passwordHash: _ignored, ...safe } = tracked;
    res.json({ ok: true, user: safe });
  });

  // 3. Email/Password Login
  app.post('/api/auth/login', (req, res) => {
    const { email, password, termsAccepted, captcha } = req.body ?? {};
    if (termsAccepted !== true) {
      res.status(400).json({ error: 'Confirme os Termos de Uso para entrar.' });
      return;
    }
    if (!validateCaptchaPayload(captcha)) {
      res.status(400).json({ error: 'CAPTCHA inválido ou expirado.' });
      return;
    }
    if (typeof email !== 'string' || typeof password !== 'string') {
      res.status(400).json({ error: 'Informe e-mail e senha.' });
      return;
    }
    const normEmail = email.trim().toLowerCase();
    const record = localUsersByEmail.get(normEmail);
    if (!record) {
      res.status(401).json({ error: 'E-mail ou senha incorretos.' });
      return;
    }
    if (record.accountStatus === 'pending_password' || !record.passwordHash) {
      res.status(403).json({
        error: 'Seu cadastro aguarda geração de senha pelo Administrador. Notifique o WhatsApp (96) 98115-3517.',
      });
      return;
    }
    if (!verifyPassword(password, record.passwordHash)) {
      res.status(401).json({ error: 'E-mail ou senha incorretos.' });
      return;
    }

    record.deviceSummary = parseDeviceSummary(req.headers['user-agent']);
    record.lastIp = getClientIp(req);
    record.lastRegion = getGeoRegionFromHeaders(req);
    record.lastLoginAt = new Date().toISOString();
    record.updatedAt = record.lastLoginAt;
    getOrCreateBilling(record.uid, record.email, record.displayName);
    saveRegistryNow();

    const token = createSessionToken({
      uid: record.uid,
      email: record.email,
      displayName: record.displayName,
      role: record.role,
      provider: 'email',
      exp: Date.now() + 24 * 60 * 60 * 1000,
    });

    const { passwordHash: _ignored, ...safeProfile } = record;
    res.json({ token, user: safeProfile });
  });

  // Unlock Modo Avançado using Admin-Released Password
  app.post('/api/auth/unlock-advanced', requireAuth, (req: AuthedRequest, res) => {
    const { password } = req.body ?? {};
    if (typeof password !== 'string' || password.trim().length < 6) {
      res.status(400).json({ error: 'Informe a senha de liberação do Modo Avançado fornecida pelo administrador.' });
      return;
    }
    const trimmed = password.trim();
    const user = req.authUser!;

    let valid = user.role === 'admin';
    if (!valid && verifySignedAdvancedCode(trimmed)) {
      valid = true;
      const cleanUpper = trimmed.toUpperCase();
      for (const item of issuedAdvancedCodes.values()) {
        if (item.codePreview === cleanUpper) {
          item.redeemedByEmail = user.email;
        }
      }
    }

    if (!valid) {
      const localRec = localUsersByEmail.get(user.email.toLowerCase());
      if (localRec?.adminIssuedLogin && localRec.passwordHash && verifyPassword(trimmed, localRec.passwordHash)) {
        valid = true;
      }
    }

    if (!valid) {
      const envAdmin = process.env.ADMIN_PASSCODE?.trim();
      const envMaster = process.env.ADMIN_MASTER_PASSCODE?.trim();
      if (envAdmin) {
        const a = Buffer.from(trimmed, 'utf8');
        const b = Buffer.from(envAdmin, 'utf8');
        if (a.length === b.length && crypto.timingSafeEqual(a, b)) valid = true;
      } else if (claimedAdminPasscodeHash && verifyPassword(trimmed, claimedAdminPasscodeHash)) {
        valid = true;
      }
      if (!valid && envMaster) {
        const a = Buffer.from(trimmed, 'utf8');
        const b = Buffer.from(envMaster, 'utf8');
        if (a.length === b.length && crypto.timingSafeEqual(a, b)) valid = true;
      } else if (!valid && claimedMasterPasscodeHash && verifyPassword(trimmed, claimedMasterPasscodeHash)) {
        valid = true;
      }
    }

    if (!valid) {
      res.status(401).json({
        error: 'Senha inválida para o Modo Avançado. Solicite a senha de liberação ao Administrador no Painel Master.',
      });
      return;
    }

    const billing = getOrCreateBilling(user.uid, user.email, user.displayName);
    billing.advancedUnlocked = true;
    billing.subscriptionStatus = billing.basicUnlocked ? 'active_all' : 'active_advanced';
    billing.planExpiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
    billing.updatedAt = new Date().toISOString();

    const advancedUnlockToken = createSessionToken({
      type: 'adv_unlock',
      uid: user.uid,
      email: user.email,
      exp: Date.now() + 30 * 24 * 60 * 60 * 1000,
    });

    res.json({
      ok: true,
      advancedUnlockToken,
      billing: {
        ...buildBillingPayload(req, user, billing),
        advancedUnlocked: true,
      },
    });
  });

  app.get('/api/network/self', requireAuth, (req: AuthedRequest, res) => {
    res.json({
      observedIp: getClientIp(req),
      deviceSummary: parseDeviceSummary(req.headers['user-agent']),
      region: getGeoRegionFromHeaders(req),
      acceptLanguage: typeof req.headers['accept-language'] === 'string' ? req.headers['accept-language'].split(',')[0] : 'pt-BR',
      timestamp: new Date().toISOString(),
    });
  });

  app.post('/api/diagnostics/phone-prefix', requireAuth, async (req: AuthedRequest, res) => {
    const searchQuota = await canUseSearchForUser(req, req.authUser!);
    if (!searchQuota.allowed) {
      res
        .status(402)
        .json(buildSearchPaymentRequiredBody(searchQuota.billing.searchesUsed, searchQuota.billing.tastingUsed));
      return;
    }
    const { phoneNumber } = req.body ?? {};
    if (typeof phoneNumber !== 'string' || phoneNumber.trim().length < 8 || phoneNumber.length > 32) {
      res.status(400).json({ error: 'Informe um número de telefone válido para análise de prefixo público (DDI/DDD).' });
      return;
    }
    const result = inspectPublicNumbering(phoneNumber);
    if (!result.valid) {
      res.status(400).json({ error: result.error });
      return;
    }
    searchQuota.billing.searchesUsed += 1;
    searchQuota.billing.updatedAt = new Date().toISOString();
    maybeActivateTasting(req, req.authUser!, searchQuota.billing);
    res.json({ ...result, billing: buildBillingPayload(req, req.authUser!, searchQuota.billing) });
  });

  // 4. Authenticated Blubeck AI Chat (10-search free quota enforced)
  app.post('/api/chat', requireAuth, async (req: AuthedRequest, res) => {
    try {
      const { messages, model, actionMode, linkKind, modeTier, systemFocus, attachment } = req.body ?? {};
      if (!Array.isArray(messages) || messages.length === 0 || messages.length > 40) {
        res.status(400).json({ error: 'Histórico de mensagens inválido.' });
        return;
      }

      const resolvedTier: 'basic' | 'advanced' = modeTier === 'basic' ? 'basic' : 'advanced';
      const searchQuota = await canUseSearchForUser(req, req.authUser!);
      const billing = searchQuota.billing;

      if (resolvedTier === 'advanced' && !isAdvancedAuthorizedForUser(req, req.authUser!, billing)) {
        res.status(403).json({
          error: 'Modo Avançado bloqueado. Informe a senha liberada pelo Administrador no Painel para acessar os 70% avançados.',
          advancedLocked: true,
        });
        return;
      }

      if (!searchQuota.allowed) {
        res.status(402).json(buildSearchPaymentRequiredBody(billing.searchesUsed, billing.tastingUsed));
        return;
      }

      if (actionMode === 'generate_link') {
        const quota = canGenerateLinkForUser(req, req.authUser!, resolvedTier);
        if (!quota.allowed) {
          res.status(402).json(buildPaymentRequiredBody(quota.billing.linksUsed, quota.billing.tastingUsed));
          return;
        }
      }

      const cleanMessages = messages.filter(
        (m): m is { role: 'user' | 'assistant'; content: string } =>
          Boolean(m) &&
          (m.role === 'user' || m.role === 'assistant') &&
          typeof m.content === 'string' &&
          m.content.trim().length > 0 &&
          m.content.length <= 16000
      );

      if (cleanMessages.length === 0) {
        res.status(400).json({ error: 'Envie uma mensagem válida para a inteligência Blubeck.' });
        return;
      }

      let validAttachment: { mimeType: string; data: string } | undefined;
      if (attachment && typeof attachment === 'object') {
        const mime = typeof attachment.mimeType === 'string' ? attachment.mimeType.split(';')[0].trim() : '';
        const data = typeof attachment.data === 'string' ? attachment.data : '';
        if (!ALLOWED_MEDIA_MIME.has(mime) || data.length < 16 || data.length > 14_000_000) {
          res.status(400).json({ error: 'Arquivo de foto ou vídeo inválido ou acima do limite (10MB).' });
          return;
        }
        validAttachment = { mimeType: mime, data };
      }

      const result = await executeAiWorkflow({
        ownerId: req.authUser!.uid,
        messages: cleanMessages,
        model,
        actionMode,
        linkKind,
        systemFocus: typeof systemFocus === 'string' ? systemFocus.slice(0, 600) : undefined,
        attachment: validAttachment,
      });

      billing.searchesUsed += 1;
      if (actionMode === 'generate_link' && result.generatedLink) {
        billing.linksUsed += 1;
      }
      billing.updatedAt = new Date().toISOString();
      maybeActivateTasting(req, req.authUser!, billing);

      const billingPayload = buildBillingPayload(req, req.authUser!, billing);
      const enrichedLink = result.generatedLink
        ? {
            ...result.generatedLink,
            previewPath: `/s/${result.generatedLink.subdomain || 'app'}/${result.generatedLink.slug}?previewToken=${encodeURIComponent(
              createSitePreviewToken(result.generatedLink.slug, req.authUser!.uid)
            )}`,
            downloadBlocked: billingPayload.linkDownloadBlocked,
          }
        : undefined;

      res.json({
        ...result,
        ...(enrichedLink ? { generatedLink: enrichedLink } : {}),
        billing: billingPayload,
      });
    } catch (err) {
      const mapped = mapGeminiError(err);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  app.post('/api/psychology/recommend', requireAuth, async (req: AuthedRequest, res) => {
    try {
      const searchQuota = await canUseSearchForUser(req, req.authUser!);
      if (!searchQuota.allowed) {
        res
          .status(402)
          .json(buildSearchPaymentRequiredBody(searchQuota.billing.searchesUsed, searchQuota.billing.tastingUsed));
        return;
      }

      const { clientNeed } = req.body ?? {};
      if (typeof clientNeed !== 'string' || clientNeed.trim().length < 3 || clientNeed.length > 1000) {
        res.status(400).json({ error: 'Descreva o objetivo ou necessidade do cliente (mínimo 3 caracteres).' });
        return;
      }

      const ai = getGeminiClient();
      const { response } = await generateResilientContent({
        ai,
        primaryModel: 'gemini-3.1-flash-lite',
        contents: `Analise o pedido/perfil do cliente e sugira as melhores opções de pesquisa terapêutica/psicológica (incluindo psicologia negra/afrocentrada e psicologia convencional avançada quando aplicável) e uma ideia de página web para gerar para ele:\n\nDemanda do cliente: ${clientNeed.trim()}`,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              summary: { type: Type.STRING },
              recommendedOptions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    track: { type: Type.STRING },
                    prompt: { type: Type.STRING },
                  },
                },
              },
              recommendedSitePrompt: { type: Type.STRING },
            },
          },
        },
      });

      searchQuota.billing.searchesUsed += 1;
      searchQuota.billing.updatedAt = new Date().toISOString();
      maybeActivateTasting(req, req.authUser!, searchQuota.billing);
      const parsed = JSON.parse((response.text ?? '{}').trim()) as Record<string, unknown>;
      res.json({ ...parsed, billing: buildBillingPayload(req, req.authUser!, searchQuota.billing) });
    } catch (err) {
      const mapped = mapGeminiError(err);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  app.post('/api/transcribe', requireAuth, async (req: AuthedRequest, res) => {
    try {
      const { audioBase64, mimeType } = req.body ?? {};
      if (typeof audioBase64 !== 'string' || audioBase64.length < 16 || audioBase64.length > 8_000_000) {
        res.status(400).json({ error: 'Áudio inválido ou muito grande para transcrição.' });
        return;
      }
      const allowedMime = ['audio/webm', 'audio/ogg', 'audio/mp4', 'audio/wav', 'audio/mpeg'];
      const cleanMime = typeof mimeType === 'string' ? mimeType.split(';')[0].trim() : 'audio/webm';
      if (!allowedMime.includes(cleanMime)) {
        res.status(400).json({ error: `Formato de áudio não suportado: ${cleanMime}` });
        return;
      }

      const ai = getGeminiClient();
      const response = await ai.models.generateContent({
        model: 'gemini-3.5-transcribe',
        contents: {
          parts: [
            { inlineData: { mimeType: cleanMime, data: audioBase64 } },
            { text: 'Transcreva exatamente o que foi falado neste áudio. Retorne apenas a transcrição limpa.' },
          ],
        },
      });

      res.json({ text: (response.text ?? '').trim() });
    } catch (err) {
      const mapped = mapGeminiError(err);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  app.post('/api/diagnostics/explain', requireAuth, async (req: AuthedRequest, res) => {
    try {
      const searchQuota = await canUseSearchForUser(req, req.authUser!);
      if (!searchQuota.allowed) {
        res
          .status(402)
          .json(buildSearchPaymentRequiredBody(searchQuota.billing.searchesUsed, searchQuota.billing.tastingUsed));
        return;
      }

      const { moduleTitle, moduleCategory, commandInput } = req.body ?? {};
      if (typeof moduleTitle !== 'string' || moduleTitle.trim().length < 2 || moduleTitle.length > 240) {
        res.status(400).json({ error: 'Selecione um módulo ou comando válido para explicação.' });
        return;
      }

      const ai = getGeminiClient();
      const { response } = await generateResilientContent({
        ai,
        primaryModel: 'gemini-3.1-flash-lite',
        contents: `Explique no estilo de um terminal técnico objetivo (em português brasileiro, 4 a 7 linhas) o funcionamento legítimo, defensivo e educacional do seguinte módulo/comando de diagnóstico:
Título: ${moduleTitle}
Categoria: ${typeof moduleCategory === 'string' ? moduleCategory : 'Diagnóstico de Rede'}
Entrada: ${typeof commandInput === 'string' ? commandInput : 'N/A'}`,
      });

      searchQuota.billing.searchesUsed += 1;
      searchQuota.billing.updatedAt = new Date().toISOString();
      maybeActivateTasting(req, req.authUser!, searchQuota.billing);
      res.json({
        explanation: response.text ?? '',
        billing: buildBillingPayload(req, req.authUser!, searchQuota.billing),
      });
    } catch (err) {
      const mapped = mapGeminiError(err);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  // Site, App, Store, Church, Clinic, Event, Management Panel, Document & Subdomain Builder
  app.post('/api/sites/generate', requireAuth, async (req: AuthedRequest, res) => {
    try {
      const { prompt, includeSignupForm, templateType, subdomain: requestedSubdomain, modeTier } = req.body ?? {};
      if (typeof prompt !== 'string' || prompt.trim().length < 5 || prompt.length > 2500) {
        res.status(400).json({ error: 'Descreva o site ou app que deseja construir (mínimo 5 caracteres).' });
        return;
      }

      const resolvedTier: 'basic' | 'advanced' = modeTier === 'basic' ? 'basic' : 'advanced';
      const searchQuota = await canUseSearchForUser(req, req.authUser!);
      const billingCheck = searchQuota.billing;
      if (resolvedTier === 'advanced' && !isAdvancedAuthorizedForUser(req, req.authUser!, billingCheck)) {
        res.status(403).json({
          error: 'Modo Avançado bloqueado. Informe a senha liberada pelo Administrador no Painel.',
          advancedLocked: true,
        });
        return;
      }

      if (!searchQuota.allowed) {
        res.status(402).json(buildSearchPaymentRequiredBody(billingCheck.searchesUsed, billingCheck.tastingUsed));
        return;
      }

      const quota = canGenerateLinkForUser(req, req.authUser!, resolvedTier);
      if (!quota.allowed) {
        res.status(402).json(buildPaymentRequiredBody(quota.billing.linksUsed, quota.billing.tastingUsed));
        return;
      }

      const resolvedTemplate: SiteTemplateType =
        typeof templateType === 'string' && VALID_TEMPLATE_TYPES.has(templateType as SiteTemplateType)
          ? (templateType as SiteTemplateType)
          : 'landing';

      const ai = getGeminiClient();
      const { response } = await generateResilientContent({
        ai,
        primaryModel: 'gemini-3.1-flash-lite',
        contents: `Crie a estrutura completa em português brasileiro para o seguinte projeto do tipo "${resolvedTemplate}":\n\n"${prompt.trim()}"\n\nInclua:\n- 3 módulos operacionais objetivos nas seções;\n- initialOperations: 3 a 4 operações reais iniciais já populadas para aparecerem na tela principal do painel de gerenciamento conforme o pedido do usuário (cada uma com category, title, reference, amount e status);\n- Se for loja (ecommerce_store), crie de 3 a 6 produtos realistas com preço em centavos (priceCents);\n- Se for documento de receita (prescription_doc) ou recibo de compra e venda (sales_receipt), preencha issuerName e defaultInstructions detalhadas.`,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              subtitle: { type: Type.STRING },
              suggestedSubdomain: { type: Type.STRING },
              badgeLabel: { type: Type.STRING },
              accentColor: { type: Type.STRING },
              heroCta: { type: Type.STRING },
              sections: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    heading: { type: Type.STRING },
                    body: { type: Type.STRING },
                  },
                },
              },
              initialOperations: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    category: { type: Type.STRING },
                    title: { type: Type.STRING },
                    reference: { type: Type.STRING },
                    amount: { type: Type.STRING },
                    status: { type: Type.STRING },
                  },
                },
              },
              products: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    name: { type: Type.STRING },
                    description: { type: Type.STRING },
                    priceCents: { type: Type.NUMBER },
                    category: { type: Type.STRING },
                  },
                },
              },
              issuerName: { type: Type.STRING },
              issuerDocument: { type: Type.STRING },
              defaultInstructions: { type: Type.STRING },
              footerText: { type: Type.STRING },
            },
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim()) as {
        title?: string;
        subtitle?: string;
        suggestedSubdomain?: string;
        badgeLabel?: string;
        accentColor?: string;
        heroCta?: string;
        sections?: Array<{ heading?: string; body?: string }>;
        initialOperations?: Array<{ category?: string; title?: string; reference?: string; amount?: string; status?: string }>;
        products?: Array<{ name?: string; description?: string; priceCents?: number; category?: string }>;
        issuerName?: string;
        issuerDocument?: string;
        defaultInstructions?: string;
        footerText?: string;
      };

      const rawTitle = (parsed.title || 'Projeto Blubeck').slice(0, 160);
      const subdomain = sanitizeSubdomain(
        typeof requestedSubdomain === 'string' ? requestedSubdomain : parsed.suggestedSubdomain,
        rawTitle
      );
      const slugBase = sanitizeSubdomain(rawTitle, 'pagina');
      const slug = `${slugBase}-${crypto.randomBytes(3).toString('hex')}`;
      const colorOk =
        typeof parsed.accentColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(parsed.accentColor)
          ? parsed.accentColor
          : '#06b6d4';

      const products: StoreProductItem[] = Array.isArray(parsed.products)
        ? parsed.products.slice(0, 12).map((p, idx) => ({
            id: `prod_${idx + 1}_${crypto.randomBytes(2).toString('hex')}`,
            name: String(p.name || `Produto ${idx + 1}`).slice(0, 120),
            description: String(p.description || 'Produto disponível no catálogo online.').slice(0, 300),
            priceCents:
              typeof p.priceCents === 'number' && p.priceCents >= 100
                ? Math.round(p.priceCents)
                : (idx + 1) * 5990,
            category: String(p.category || 'Loja').slice(0, 50),
          }))
        : [];

      const defaultManagerEmail = `gestao@${subdomain}.blubeck.app`;
      const generatedPasscode = crypto.randomBytes(4).toString('hex').toUpperCase();

      const site: StoredSite = {
        slug,
        subdomain,
        templateType: resolvedTemplate,
        ownerId: req.authUser!.uid,
        title: rawTitle,
        subtitle: (parsed.subtitle || 'Atendimento, cadastro e soluções personalizadas.').slice(0, 500),
        badgeLabel: (parsed.badgeLabel || 'Blubeck Studio').slice(0, 60),
        accentColor: colorOk,
        heroCta: (parsed.heroCta || 'Realizar Cadastro').slice(0, 60),
        sections: (Array.isArray(parsed.sections) ? parsed.sections : []).slice(0, 6).map((s) => ({
          heading: String(s.heading || 'Destaque').slice(0, 140),
          body: String(s.body || '').slice(0, 1200),
        })),
        products,
        documentMeta: {
          issuerName: String(parsed.issuerName || rawTitle).slice(0, 120),
          issuerDocument: String(parsed.issuerDocument || 'Registro Blubeck').slice(0, 80),
          referenceCode: slug.toUpperCase(),
          defaultInstructions: String(parsed.defaultInstructions || parsed.subtitle || '').slice(0, 1500),
        },
        includeSignupForm:
          resolvedTemplate === 'prescription_doc' ||
          resolvedTemplate === 'sales_receipt' ||
          resolvedTemplate === 'auth_portal'
            ? Boolean(includeSignupForm === true)
            : includeSignupForm !== false,
        footerText: (parsed.footerText || 'Desenvolvido na plataforma Blubeck.').slice(0, 200),
        defaultManagerEmail,
        createdAt: new Date().toISOString(),
      };

      const rawInitialOps = Array.isArray(parsed.initialOperations) && parsed.initialOperations.length > 0
        ? parsed.initialOperations.slice(0, 8)
        : [
            {
              category: 'Cadastros & Clientes',
              title: `Operação Inicial: ${rawTitle.slice(0, 70)}`,
              reference: `Subdomínio ${subdomain}.blubeck.app`,
              amount: 'Ativo',
              status: 'Ativo',
            },
            {
              category: 'Pagamentos & Caixa',
              title: 'Controle Financeiro e Recebimentos',
              reference: 'Pronto para lançamentos',
              amount: 'R$ 0,00',
              status: 'Ativo',
            },
          ];

      const initialMgmtRecords: ManagementRecord[] = rawInitialOps.map((op) => ({
        id: `rec_${crypto.randomBytes(5).toString('hex')}`,
        category: String(op.category || 'Geral').slice(0, 60),
        title: String(op.title || rawTitle).slice(0, 160),
        reference: String(op.reference || '').slice(0, 120),
        amount: String(op.amount || '').slice(0, 60),
        status: String(op.status || 'Ativo').slice(0, 40),
        createdAt: new Date().toISOString(),
      }));

      const membersMap = new Map<string, SiteMemberRecord>();
      membersMap.set(defaultManagerEmail, {
        id: `mem_${crypto.randomBytes(5).toString('hex')}`,
        name: 'Gerente Padrão',
        email: defaultManagerEmail,
        passwordHash: hashPassword(generatedPasscode),
        createdAt: new Date().toISOString(),
      });

      generatedSitesBySlug.set(slug, site);
      siteLeadsBySlug.set(slug, []);
      siteOrdersBySlug.set(slug, []);
      siteManagementRecordsBySlug.set(slug, initialMgmtRecords);
      siteMembersBySlug.set(slug, membersMap);

      quota.billing.searchesUsed += 1;
      quota.billing.linksUsed += 1;
      quota.billing.updatedAt = new Date().toISOString();
      maybeActivateTasting(req, req.authUser!, quota.billing);
      scheduleSaveRegistry();
      const billingPayload = buildBillingPayload(req, req.authUser!, quota.billing);

      res.status(201).json({
        site: {
          ...site,
          recordsCount: initialMgmtRecords.length,
          leadsCount: 0,
          ordersCount: 0,
          previewPath: buildSignedPreviewPath(site),
          downloadBlocked: billingPayload.linkDownloadBlocked,
          defaultManagerAccess: {
            email: defaultManagerEmail,
            passcode: generatedPasscode,
          },
        },
        billing: billingPayload,
      });
    } catch (err) {
      const mapped = mapGeminiError(err);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  app.get('/api/sites', requireAuth, async (req: AuthedRequest, res) => {
    const isAdmin = req.authUser!.role === 'admin';
    const billing = getOrCreateBilling(req.authUser!.uid, req.authUser!.email, req.authUser!.displayName);
    await syncFirestoreBillingIfGoogle(req, req.authUser!, billing);
    maybeActivateTasting(req, req.authUser!, billing);
    const downloadBlocked = isLinkDownloadBlocked(req, req.authUser!, billing);
    const list = Array.from(generatedSitesBySlug.values())
      .filter((s) => isAdmin || s.ownerId === req.authUser!.uid)
      .map((s) => ({
        ...s,
        leadsCount: (siteLeadsBySlug.get(s.slug) || []).length,
        ordersCount: (siteOrdersBySlug.get(s.slug) || []).length,
        recordsCount: (siteManagementRecordsBySlug.get(s.slug) || []).length,
        previewPath: buildSignedPreviewPath(s),
        downloadBlocked,
      }))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    res.json({ sites: list });
  });

  app.get('/api/sites/:slug/leads', requireAuth, (req: AuthedRequest, res) => {
    const slug = String(req.params.slug || '');
    const site = generatedSitesBySlug.get(slug);
    if (!site) {
      res.status(404).json({ error: 'Site não encontrado.' });
      return;
    }
    if (site.ownerId !== req.authUser!.uid && req.authUser!.role !== 'admin') {
      res.status(403).json({ error: 'Acesso negado aos cadastros deste site.' });
      return;
    }
    res.json({
      leads: siteLeadsBySlug.get(slug) || [],
      orders: siteOrdersBySlug.get(slug) || [],
      records: siteManagementRecordsBySlug.get(slug) || [],
      defaultManagerEmail: site.defaultManagerEmail || `gestao@${site.subdomain || 'app'}.blubeck.app`,
    });
  });

  app.post('/api/sites/:slug/leads', (req, res) => {
    const slug = String(req.params.slug || '');
    const site = generatedSitesBySlug.get(slug);
    if (!site) {
      res.status(404).json({ error: 'Página não encontrada.' });
      return;
    }
    const { name, email, phone, extraField, notes } = req.body ?? {};
    if (typeof name !== 'string' || name.trim().length < 2 || name.length > 100) {
      res.status(400).json({ error: 'Informe um nome válido.' });
      return;
    }
    if (typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) || email.length > 180) {
      res.status(400).json({ error: 'Informe um e-mail válido.' });
      return;
    }
    const lead: StoredLead = {
      id: `lead_${crypto.randomBytes(6).toString('hex')}`,
      name: name.trim(),
      email: email.trim().toLowerCase(),
      phone: typeof phone === 'string' ? phone.trim().slice(0, 40) : '',
      extraField: typeof extraField === 'string' ? extraField.trim().slice(0, 120) : '',
      notes: typeof notes === 'string' ? notes.trim().slice(0, 600) : '',
      createdAt: new Date().toISOString(),
    };
    const existing = siteLeadsBySlug.get(slug) || [];
    existing.unshift(lead);
    siteLeadsBySlug.set(slug, existing.slice(0, 500));
    res.status(201).json({ ok: true, leadId: lead.id });
  });

  app.post('/api/sites/:slug/orders', (req, res) => {
    const slug = String(req.params.slug || '');
    const site = generatedSitesBySlug.get(slug);
    if (!site) {
      res.status(404).json({ error: 'Loja não encontrada.' });
      return;
    }
    const { buyerName, buyerEmail, buyerPhone, deliveryNotes, items } = req.body ?? {};
    if (typeof buyerName !== 'string' || buyerName.trim().length < 2 || buyerName.length > 100) {
      res.status(400).json({ error: 'Informe o nome completo do comprador.' });
      return;
    }
    if (typeof buyerEmail !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(buyerEmail.trim())) {
      res.status(400).json({ error: 'Informe um e-mail válido.' });
      return;
    }
    if (!Array.isArray(items) || items.length === 0 || items.length > 30) {
      res.status(400).json({ error: 'Carrinho vazio ou inválido.' });
      return;
    }

    const catalogById = new Map((site.products || []).map((p) => [p.id, p]));
    const cleanItems: StoredOrder['items'] = [];
    let totalCents = 0;

    for (const rawItem of items) {
      if (!rawItem || typeof rawItem !== 'object') continue;
      const itemId = String((rawItem as { productId?: string }).productId || '');
      const qty = Math.max(1, Math.min(50, Math.round(Number((rawItem as { qty?: number }).qty || 1))));
      const product = catalogById.get(itemId);
      if (!product) continue;
      cleanItems.push({
        productId: product.id,
        name: product.name,
        qty,
        priceCents: product.priceCents,
      });
      totalCents += product.priceCents * qty;
    }

    if (cleanItems.length === 0) {
      res.status(400).json({ error: 'Nenhum produto válido selecionado.' });
      return;
    }

    const order: StoredOrder = {
      id: `ord_${crypto.randomBytes(6).toString('hex')}`,
      buyerName: buyerName.trim(),
      buyerEmail: buyerEmail.trim().toLowerCase(),
      buyerPhone: typeof buyerPhone === 'string' ? buyerPhone.trim().slice(0, 40) : '',
      deliveryNotes: typeof deliveryNotes === 'string' ? deliveryNotes.trim().slice(0, 300) : '',
      items: cleanItems,
      totalCents,
      receiptCode: `REC-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
      createdAt: new Date().toISOString(),
    };

    const existing = siteOrdersBySlug.get(slug) || [];
    existing.unshift(order);
    siteOrdersBySlug.set(slug, existing.slice(0, 500));
    res.status(201).json({ ok: true, order });
  });

  app.post('/api/sites/:slug/member-register', (req, res) => {
    const slug = String(req.params.slug || '');
    const site = generatedSitesBySlug.get(slug);
    if (!site) {
      res.status(404).json({ error: 'App não encontrado.' });
      return;
    }
    const { name, email, password } = req.body ?? {};
    if (typeof name !== 'string' || name.trim().length < 2 || name.length > 100) {
      res.status(400).json({ error: 'Informe um nome válido.' });
      return;
    }
    if (typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      res.status(400).json({ error: 'Informe um e-mail válido.' });
      return;
    }
    if (typeof password !== 'string' || password.length < 6 || password.length > 128) {
      res.status(400).json({ error: 'A senha deve ter no mínimo 6 caracteres.' });
      return;
    }

    const normEmail = email.trim().toLowerCase();
    const members = siteMembersBySlug.get(slug) || new Map<string, SiteMemberRecord>();
    if (members.has(normEmail)) {
      res.status(409).json({ error: 'Este e-mail já está cadastrado neste portal.' });
      return;
    }

    const member: SiteMemberRecord = {
      id: `mem_${crypto.randomBytes(5).toString('hex')}`,
      name: name.trim(),
      email: normEmail,
      passwordHash: hashPassword(password),
      createdAt: new Date().toISOString(),
    };
    members.set(normEmail, member);
    siteMembersBySlug.set(slug, members);

    const leads = siteLeadsBySlug.get(slug) || [];
    leads.unshift({
      id: member.id,
      name: member.name,
      email: member.email,
      phone: '',
      extraField: 'Cadastro via Portal Login/Registro',
      notes: 'Conta criada no app gerado',
      createdAt: member.createdAt,
    });
    siteLeadsBySlug.set(slug, leads.slice(0, 500));

    res.status(201).json({ ok: true, member: { id: member.id, name: member.name, email: member.email } });
  });

  function maskEmailShort(email: string): string {
    const parts = email.split('@');
    if (parts.length !== 2) return '***';
    const local = parts[0];
    const shown = local.slice(0, Math.min(2, local.length));
    return `${shown}***@${parts[1]}`;
  }

  async function isCallerSiteManager(req: Request, site: StoredSite): Promise<boolean> {
    const siteToken = req.headers['x-blubeck-site-token'];
    if (typeof siteToken === 'string' && siteToken.trim()) {
      const parsed = verifySessionToken(siteToken.trim());
      if (parsed && parsed.type === 'site_manager' && parsed.slug === site.slug) {
        return true;
      }
    }
    const authHeader = req.headers.authorization;
    if (authHeader?.startsWith('Bearer ')) {
      const bearer = authHeader.slice(7).trim();
      const parsed = verifySessionToken(bearer);
      if (parsed) {
        if (parsed.type === 'site_manager' && parsed.slug === site.slug) return true;
        if (parsed.role === 'admin' || parsed.uid === site.ownerId) return true;
      }
      const fb = await verifyFirebaseIdToken(bearer);
      if (fb && (fb.role === 'admin' || fb.uid === site.ownerId)) {
        return true;
      }
    }
    return false;
  }

  function buildSiteOverviewPayload(site: StoredSite, isManager: boolean) {
    const rawLeads = siteLeadsBySlug.get(site.slug) || [];
    const rawOrders = siteOrdersBySlug.get(site.slug) || [];
    const records = siteManagementRecordsBySlug.get(site.slug) || [];

    const leads = rawLeads.map((l) => ({
      id: l.id,
      name: l.name,
      email: isManager ? l.email : maskEmailShort(l.email),
      phone: isManager ? l.phone : l.phone ? '••••-' + l.phone.slice(-4) : '',
      extraField: l.extraField || '',
      notes: l.notes || '',
      createdAt: l.createdAt,
    }));

    const orders = rawOrders.map((o) => ({
      id: o.id,
      buyerName: o.buyerName,
      buyerEmail: isManager ? o.buyerEmail : maskEmailShort(o.buyerEmail),
      buyerPhone: isManager ? o.buyerPhone : '',
      deliveryNotes: isManager ? o.deliveryNotes : '',
      items: o.items,
      totalCents: o.totalCents,
      receiptCode: o.receiptCode,
      createdAt: o.createdAt,
    }));

    return {
      isManager,
      site: {
        slug: site.slug,
        subdomain: site.subdomain,
        templateType: site.templateType,
        title: site.title,
        subtitle: site.subtitle,
        sections: site.sections,
        defaultManagerEmail: site.defaultManagerEmail || `gestao@${site.subdomain || 'app'}.blubeck.app`,
      },
      records,
      leads,
      orders,
    };
  }

  app.get('/api/sites/:slug/overview', async (req, res) => {
    const slug = String(req.params.slug || '');
    const site = generatedSitesBySlug.get(slug);
    if (!site) {
      res.status(404).json({ error: 'Página não encontrada.' });
      return;
    }
    const isManager = await isCallerSiteManager(req, site);
    res.json(buildSiteOverviewPayload(site, isManager));
  });

  app.post('/api/sites/:slug/reset-manager', requireAuth, (req: AuthedRequest, res) => {
    const slug = String(req.params.slug || '');
    const site = generatedSitesBySlug.get(slug);
    if (!site) {
      res.status(404).json({ error: 'Página não encontrada.' });
      return;
    }
    if (site.ownerId !== req.authUser!.uid && req.authUser!.role !== 'admin') {
      res.status(403).json({ error: 'Acesso negado para gerenciar credenciais deste link.' });
      return;
    }
    const managerEmail = site.defaultManagerEmail || `gestao@${site.subdomain || 'app'}.blubeck.app`;
    site.defaultManagerEmail = managerEmail;
    const newPasscode = crypto.randomBytes(4).toString('hex').toUpperCase();
    const members = siteMembersBySlug.get(slug) || new Map<string, SiteMemberRecord>();
    members.set(managerEmail, {
      id: `mem_${crypto.randomBytes(5).toString('hex')}`,
      name: 'Gerente Padrão',
      email: managerEmail,
      passwordHash: hashPassword(newPasscode),
      createdAt: new Date().toISOString(),
    });
    siteMembersBySlug.set(slug, members);
    res.json({ ok: true, email: managerEmail, passcode: newPasscode });
  });

  app.post('/api/sites/:slug/member-login', (req, res) => {
    if (!checkAdminAuthRateLimit(req)) {
      res.status(429).json({ error: 'Muitas tentativas. Aguarde alguns instantes.' });
      return;
    }
    const slug = String(req.params.slug || '');
    const site = generatedSitesBySlug.get(slug);
    if (!site) {
      res.status(404).json({ error: 'App não encontrado.' });
      return;
    }
    const { email, password } = req.body ?? {};
    if (typeof email !== 'string' || typeof password !== 'string' || !password.trim()) {
      res.status(400).json({ error: 'Informe login/e-mail e senha.' });
      return;
    }
    const cleanEmail = email.trim().toLowerCase();
    const cleanPass = password.trim();

    let authedMember: { id: string; name: string; email: string } | null = null;
    const members = siteMembersBySlug.get(slug);
    const member = members?.get(cleanEmail);
    if (member && verifyPassword(cleanPass, member.passwordHash)) {
      authedMember = { id: member.id, name: member.name, email: member.email };
    }

    // Also allow server Master/Admin passcode to manage any generated site
    if (!authedMember) {
      const envMaster = process.env.ADMIN_MASTER_PASSCODE?.trim();
      const envAdmin = process.env.ADMIN_PASSCODE?.trim();
      let masterOk = false;
      if (envMaster) {
        const a = Buffer.from(cleanPass, 'utf8');
        const b = Buffer.from(envMaster, 'utf8');
        masterOk = a.length === b.length && crypto.timingSafeEqual(a, b);
      } else if (claimedMasterPasscodeHash) {
        masterOk = verifyPassword(cleanPass, claimedMasterPasscodeHash);
      }
      if (!masterOk) {
        if (envAdmin) {
          const a = Buffer.from(cleanPass, 'utf8');
          const b = Buffer.from(envAdmin, 'utf8');
          masterOk = a.length === b.length && crypto.timingSafeEqual(a, b);
        } else if (claimedAdminPasscodeHash) {
          masterOk = verifyPassword(cleanPass, claimedAdminPasscodeHash);
        }
      }
      if (masterOk) {
        authedMember = {
          id: 'master_admin',
          name: 'Administrador Master',
          email: cleanEmail === 'master' ? ADMIN_BOOTSTRAP_EMAIL : cleanEmail,
        };
      }
    }

    if (!authedMember) {
      res.status(401).json({ error: 'Login ou senha inválidos para este painel.' });
      return;
    }

    const token = createSessionToken({
      type: 'site_manager',
      slug,
      uid: authedMember.id,
      name: authedMember.name,
      email: authedMember.email,
      exp: Date.now() + 12 * 60 * 60 * 1000,
    });

    res.json({ ok: true, token, member: authedMember });
  });

  app.get('/api/sites/:slug/management-records', (req, res) => {
    const slug = String(req.params.slug || '');
    const site = generatedSitesBySlug.get(slug);
    if (!site) {
      res.status(404).json({ error: 'Painel não encontrado.' });
      return;
    }
    res.json({ records: siteManagementRecordsBySlug.get(slug) || [] });
  });

  app.post('/api/sites/:slug/management-records', (req, res) => {
    const slug = String(req.params.slug || '');
    const site = generatedSitesBySlug.get(slug);
    if (!site) {
      res.status(404).json({ error: 'Painel não encontrado.' });
      return;
    }
    const { category, title, reference, amount, status } = req.body ?? {};
    if (typeof title !== 'string' || title.trim().length < 2 || title.length > 160) {
      res.status(400).json({ error: 'Informe a descrição do lançamento (mín. 2 caracteres).' });
      return;
    }
    const allowedStatuses = new Set(['Ativo', 'Pago', 'Pendente', 'Concluído', 'Solicitado']);
    const cleanStatus =
      typeof status === 'string' && allowedStatuses.has(status.trim()) ? status.trim() : 'Ativo';
    const rec: ManagementRecord = {
      id: `rec_${crypto.randomBytes(5).toString('hex')}`,
      category: typeof category === 'string' && category.trim() ? category.trim().slice(0, 60) : 'Geral',
      title: title.trim(),
      reference: typeof reference === 'string' ? reference.trim().slice(0, 120) : '',
      amount: typeof amount === 'string' ? amount.trim().slice(0, 60) : '',
      status: cleanStatus,
      createdAt: new Date().toISOString(),
    };
    const list = siteManagementRecordsBySlug.get(slug) || [];
    list.unshift(rec);
    siteManagementRecordsBySlug.set(slug, list.slice(0, 500));
    res.status(201).json({ ok: true, record: rec });
  });

  app.patch('/api/sites/:slug/management-records/:id', async (req, res) => {
    const slug = String(req.params.slug || '');
    const id = String(req.params.id || '');
    const site = generatedSitesBySlug.get(slug);
    if (!site) {
      res.status(404).json({ error: 'Painel não encontrado.' });
      return;
    }
    if (!(await isCallerSiteManager(req, site))) {
      res.status(403).json({ error: 'Faça login no Gerenciamento ou Master para editar lançamentos.' });
      return;
    }
    const list = siteManagementRecordsBySlug.get(slug) || [];
    const target = list.find((r) => r.id === id);
    if (!target) {
      res.status(404).json({ error: 'Registro não encontrado.' });
      return;
    }
    const { status, title, reference, amount } = req.body ?? {};
    if (typeof status === 'string' && status.trim()) target.status = status.trim().slice(0, 40);
    if (typeof title === 'string' && title.trim().length >= 2) target.title = title.trim().slice(0, 160);
    if (typeof reference === 'string') target.reference = reference.trim().slice(0, 120);
    if (typeof amount === 'string') target.amount = amount.trim().slice(0, 60);
    res.json({ ok: true, record: target });
  });

  app.delete('/api/sites/:slug/management-records/:id', async (req, res) => {
    const slug = String(req.params.slug || '');
    const id = String(req.params.id || '');
    const site = generatedSitesBySlug.get(slug);
    if (!site) {
      res.status(404).json({ error: 'Painel não encontrado.' });
      return;
    }
    if (!(await isCallerSiteManager(req, site))) {
      res.status(403).json({ error: 'Faça login no Gerenciamento ou Master para remover lançamentos.' });
      return;
    }
    const list = siteManagementRecordsBySlug.get(slug) || [];
    siteManagementRecordsBySlug.set(
      slug,
      list.filter((r) => r.id !== id)
    );
    res.json({ ok: true });
  });

  app.patch('/api/sites/:slug/site-meta', async (req, res) => {
    const slug = String(req.params.slug || '');
    const site = generatedSitesBySlug.get(slug);
    if (!site) {
      res.status(404).json({ error: 'Página não encontrada.' });
      return;
    }
    if (!(await isCallerSiteManager(req, site))) {
      res.status(403).json({ error: 'Faça login no Gerenciamento ou Master para editar o cabeçalho.' });
      return;
    }
    const { title, subtitle } = req.body ?? {};
    if (typeof title === 'string' && title.trim().length >= 2) {
      site.title = title.trim().slice(0, 120);
    }
    if (typeof subtitle === 'string' && subtitle.trim().length >= 2) {
      site.subtitle = subtitle.trim().slice(0, 360);
    }
    res.json({ ok: true, overview: buildSiteOverviewPayload(site, true) });
  });

  app.delete('/api/sites/:slug/leads/:id', async (req, res) => {
    const slug = String(req.params.slug || '');
    const id = String(req.params.id || '');
    const site = generatedSitesBySlug.get(slug);
    if (!site) {
      res.status(404).json({ error: 'Página não encontrada.' });
      return;
    }
    if (!(await isCallerSiteManager(req, site))) {
      res.status(403).json({ error: 'Faça login no Gerenciamento ou Master para remover cadastros.' });
      return;
    }
    const leads = siteLeadsBySlug.get(slug) || [];
    siteLeadsBySlug.set(
      slug,
      leads.filter((l) => l.id !== id)
    );
    res.json({ ok: true });
  });

  // Embedded Robozinho AI Assistant inside every generated link
  app.post('/api/sites/:slug/ai-assist', async (req, res) => {
    try {
      const ip = getClientIp(req);
      const now = Date.now();
      const rl = publicRateLimit.get(`robo:${ip}`);
      if (!rl || now > rl.resetAt) {
        publicRateLimit.set(`robo:${ip}`, { count: 1, resetAt: now + 5 * 60 * 1000 });
      } else if (rl.count >= 25) {
        res.status(429).json({ error: 'Muitos pedidos seguidos ao Robozinho. Aguarde alguns minutos.' });
        return;
      } else {
        rl.count += 1;
      }

      const slug = String(req.params.slug || '');
      const site = generatedSitesBySlug.get(slug);
      if (!site) {
        res.status(404).json({ error: 'Link não encontrado.' });
        return;
      }

      const { message } = req.body ?? {};
      if (typeof message !== 'string' || message.trim().length < 2 || message.length > 1500) {
        res.status(400).json({ error: 'Descreva o que deseja que o Robozinho execute ou responda.' });
        return;
      }

      const isManager = await isCallerSiteManager(req, site);
      const currentRecords = siteManagementRecordsBySlug.get(slug) || [];
      const currentLeads = siteLeadsBySlug.get(slug) || [];

      const contextSnapshot = {
        title: site.title,
        templateType: site.templateType,
        isManager,
        recordsCount: currentRecords.length,
        recentRecords: currentRecords.slice(0, 12).map((r) => ({
          id: r.id,
          category: r.category,
          title: r.title,
          amount: r.amount,
          status: r.status,
        })),
        leadsCount: currentLeads.length,
        recentLeadNames: currentLeads.slice(0, 12).map((l) => l.name),
      };

      const ai = getGeminiClient();
      const { response } = await generateResilientContent({
        ai,
        primaryModel: 'gemini-3.1-flash-lite',
        contents: `Você é o Robozinho Inteligente Blubeck dentro do sistema "${site.title}" (${site.templateType}).
O usuário descreveu o seguinte pedido em linguagem natural (NUNCA responda com código de programação!):
"${message.trim()}"

Contexto atual do painel:
${JSON.stringify(contextSnapshot)}

Interprete o pedido e devolva JSON com:
- reply: explicação clara e simpática em português brasileiro do que foi feito ou orientação útil;
- actions: lista de ações concretas para executar no painel agora (use "add_lead" para cadastrar pessoas/participantes/clientes; use "add_management" para lançar pagamentos, ingressos, estoque, agenda, eventos, tarefas ou registros; use "update_management" para atualizar status/valor de item existente; use "delete_management" para excluir um item existente; use "add_section" para adicionar um novo módulo/bloco informativo na página; use "update_header" para atualizar título/subtítulo; use "info_only" se for apenas pergunta ou resumo).`,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              reply: { type: Type.STRING },
              actions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    type: { type: Type.STRING },
                    category: { type: Type.STRING },
                    title: { type: Type.STRING },
                    reference: { type: Type.STRING },
                    amount: { type: Type.STRING },
                    status: { type: Type.STRING },
                    name: { type: Type.STRING },
                    email: { type: Type.STRING },
                    phone: { type: Type.STRING },
                    extraField: { type: Type.STRING },
                    notes: { type: Type.STRING },
                    targetTitle: { type: Type.STRING },
                    heading: { type: Type.STRING },
                    body: { type: Type.STRING },
                  },
                },
              },
            },
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim()) as {
        reply?: string;
        actions?: Array<{
          type?: string;
          category?: string;
          title?: string;
          reference?: string;
          amount?: string;
          status?: string;
          name?: string;
          email?: string;
          phone?: string;
          extraField?: string;
          notes?: string;
          targetTitle?: string;
          heading?: string;
          body?: string;
        }>;
      };

      const executedActions: string[] = [];
      let managerRequiredNotice = false;
      const actions = Array.isArray(parsed.actions) ? parsed.actions.slice(0, 6) : [];

      for (const act of actions) {
        const kind = String(act.type || 'info_only').trim();
        if (kind === 'add_lead' && typeof act.name === 'string' && act.name.trim().length >= 2) {
          const cleanName = act.name.trim().slice(0, 100);
          const cleanEmail =
            typeof act.email === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(act.email.trim())
              ? act.email.trim().toLowerCase()
              : `${sanitizeSubdomain(cleanName, 'cadastro')}@registro.local`;
          const lead: StoredLead = {
            id: `lead_${crypto.randomBytes(6).toString('hex')}`,
            name: cleanName,
            email: cleanEmail,
            phone: typeof act.phone === 'string' ? act.phone.trim().slice(0, 40) : '',
            extraField: typeof act.extraField === 'string' ? act.extraField.trim().slice(0, 120) : 'Via Robozinho IA',
            notes: typeof act.notes === 'string' ? act.notes.trim().slice(0, 600) : '',
            createdAt: new Date().toISOString(),
          };
          const leadsList = siteLeadsBySlug.get(slug) || [];
          leadsList.unshift(lead);
          siteLeadsBySlug.set(slug, leadsList.slice(0, 500));
          executedActions.push(`+ Pessoa cadastrada: ${cleanName}`);
        } else if (kind === 'add_management' && typeof act.title === 'string' && act.title.trim().length >= 2) {
          const rec: ManagementRecord = {
            id: `rec_${crypto.randomBytes(5).toString('hex')}`,
            category: typeof act.category === 'string' && act.category.trim() ? act.category.trim().slice(0, 60) : 'Gerenciamento IA',
            title: act.title.trim().slice(0, 160),
            reference: typeof act.reference === 'string' ? act.reference.trim().slice(0, 120) : 'Inserido pelo Robozinho IA',
            amount: typeof act.amount === 'string' ? act.amount.trim().slice(0, 60) : '',
            status: typeof act.status === 'string' && act.status.trim() ? act.status.trim().slice(0, 40) : isManager ? 'Ativo' : 'Solicitado',
            createdAt: new Date().toISOString(),
          };
          const list = siteManagementRecordsBySlug.get(slug) || [];
          list.unshift(rec);
          siteManagementRecordsBySlug.set(slug, list.slice(0, 500));
          executedActions.push(`+ Operação registrada: ${rec.title}`);
        } else if (kind === 'update_management') {
          if (!isManager) {
            managerRequiredNotice = true;
            continue;
          }
          const needle = String(act.targetTitle || act.title || '').trim().toLowerCase();
          const list = siteManagementRecordsBySlug.get(slug) || [];
          const found = list.find((r) => r.title.toLowerCase().includes(needle) || r.id === needle);
          if (found) {
            if (typeof act.status === 'string' && act.status.trim()) found.status = act.status.trim().slice(0, 40);
            if (typeof act.amount === 'string' && act.amount.trim()) found.amount = act.amount.trim().slice(0, 60);
            if (typeof act.reference === 'string' && act.reference.trim()) found.reference = act.reference.trim().slice(0, 120);
            executedActions.push(`✓ Atualizado: ${found.title} (${found.status})`);
          }
        } else if (kind === 'delete_management') {
          if (!isManager) {
            managerRequiredNotice = true;
            continue;
          }
          const needle = String(act.targetTitle || act.title || '').trim().toLowerCase();
          const list = siteManagementRecordsBySlug.get(slug) || [];
          const filtered = list.filter((r) => !r.title.toLowerCase().includes(needle) && r.id !== needle);
          if (filtered.length !== list.length) {
            siteManagementRecordsBySlug.set(slug, filtered);
            executedActions.push(`✓ Removido item correspondente a "${act.targetTitle || act.title}"`);
          }
        } else if (kind === 'add_section' && typeof act.heading === 'string' && act.heading.trim()) {
          if (!isManager) {
            managerRequiredNotice = true;
            continue;
          }
          site.sections.push({
            heading: act.heading.trim().slice(0, 140),
            body: String(act.body || '').trim().slice(0, 1200),
          });
          if (site.sections.length > 10) site.sections = site.sections.slice(-10);
          executedActions.push(`+ Seção adicionada: ${act.heading.trim().slice(0, 40)}`);
        } else if (kind === 'update_header') {
          if (!isManager) {
            managerRequiredNotice = true;
            continue;
          }
          if (typeof act.title === 'string' && act.title.trim()) site.title = act.title.trim().slice(0, 160);
          if (typeof act.body === 'string' && act.body.trim()) site.subtitle = act.body.trim().slice(0, 500);
          executedActions.push('✓ Cabeçalho atualizado');
        }
      }

      let finalReply = (parsed.reply || 'Pronto! Operação processada e atualizada na tela principal.').trim();
      if (managerRequiredNotice) {
        finalReply += ' (Obs.: Para alterar ou excluir itens já existentes ou editar seções, entre primeiro no Login Padrão de Gerenciamento logo abaixo.)';
      }

      res.json({
        reply: finalReply,
        executedActions,
        isManager,
        overview: buildSiteOverviewPayload(site, isManager),
      });
    } catch (err) {
      const mapped = mapGeminiError(err);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  // Billing, 10-Search / 3-Link Quota & R$100/mo PIX Payment Unlock Requests
  app.get('/api/billing/status', requireAuth, async (req: AuthedRequest, res) => {
    upsertTrackedUserFromAuth(req, req.authUser!);
    const billing = getOrCreateBilling(req.authUser!.uid, req.authUser!.email, req.authUser!.displayName);
    await syncFirestoreBillingIfGoogle(req, req.authUser!, billing);
    res.json(buildBillingPayload(req, req.authUser!, billing));
  });

  app.post('/api/billing/request-unlock', requireAuth, (req: AuthedRequest, res) => {
    const { requestedTier, paymentReference } = req.body ?? {};
    const tier: 'basic' | 'advanced' | 'both' =
      requestedTier === 'basic' || requestedTier === 'advanced' || requestedTier === 'both'
        ? requestedTier
        : 'both';
    const refText = typeof paymentReference === 'string' ? paymentReference.trim().slice(0, 160) : '';
    if (refText.length < 3) {
      res.status(400).json({ error: 'Informe o código/comprovante PIX ou observação do pagamento (mín. 3 caracteres).' });
      return;
    }

    const now = new Date().toISOString();
    const requestId = `pay_${crypto.randomBytes(6).toString('hex')}`;
    const paymentReq: ServerPaymentRequest = {
      requestId,
      ownerId: req.authUser!.uid,
      userEmail: req.authUser!.email,
      userName: req.authUser!.displayName,
      requestedTier: tier,
      amountBrl: MONTHLY_PLAN_BRL,
      recipientCpf: ADMIN_PIX_CPF,
      paymentReference: refText,
      status: 'pending',
      createdAt: now,
      updatedAt: now,
    };
    paymentRequestsById.set(requestId, paymentReq);

    const billing = getOrCreateBilling(req.authUser!.uid, req.authUser!.email, req.authUser!.displayName);
    if (!billing.basicUnlocked && !billing.advancedUnlocked) {
      billing.subscriptionStatus = 'pending_payment';
    }
    billing.updatedAt = now;
    saveRegistryNow();

    const tierLabel = tier === 'basic' ? 'Área Básica (30%)' : tier === 'advanced' ? 'Modo Avançado (100%)' : 'Básico + Avançado';
    const whatsMsg = `Olá ${ADMIN_RECIPIENT_NAME}! Solicitação de liberação Blubeck (R$ ${MONTHLY_PLAN_BRL}/mês via PIX CPF ${ADMIN_PIX_CPF}):\nUsuário: ${req.authUser!.displayName}\nE-mail: ${req.authUser!.email}\nPlano: ${tierLabel}\nComprovante/Ref: ${refText}`;
    const adminWhatsAppUrl = `https://wa.me/${ADMIN_WHATSAPP_NUMBER}?text=${encodeURIComponent(whatsMsg)}`;

    res.status(201).json({
      request: paymentReq,
      adminWhatsAppUrl,
      billing: buildBillingPayload(req, req.authUser!, billing),
    });
  });

  // Serve generated sites/apps on /s/:subdomain/:slug and /site/:slug
  function serveGeneratedSite(req: Request, res: Response) {
    const slug = String(req.params.slug || '');
    const site = generatedSitesBySlug.get(slug);
    if (!site) {
      res.status(404).send('<!doctype html><html lang="pt-BR"><body style="font-family:sans-serif;background:#07090e;color:#f1f5f9;display:flex;align-items:center;justify-content:center;min-height:100vh;"><p>Subdomínio ou página não encontrada nesta sessão.</p></body></html>');
      return;
    }

    const restriction = isOwnerRestrictedForPublicLink(site.ownerId);
    const previewAuth = verifySitePreviewToken(req.query.previewToken, site.slug);

    if (restriction.restricted) {
      if (restriction.tastingExpired || !previewAuth || previewAuth.uid !== site.ownerId) {
        const titleMsg = restriction.tastingExpired
          ? 'Período de degustação de 2 horas encerrado'
          : 'Modo Degustação (2h) — Somente Prévia no App';
        const bodyMsg = restriction.tastingExpired
          ? 'Suas 10 pesquisas gratuitas e as 2 horas de degustação terminaram. Compre o acesso (R$ 100,00/mês via PIX CPF 330.048.558.44 · Raimundo Netto) e solicite liberação ao Administrador para abrir e baixar este link.'
          : 'Você está no período de degustação de 2 horas: o site pode ser visualizado normalmente na Prévia dentro do aplicativo Blubeck, mas baixar, copiar ou abrir o link externo fica bloqueado até o pagamento e liberação no Painel do Administrador.';
        res.status(402).type('html').send(`<!doctype html><html lang="pt-BR"><head><meta charset="UTF-8"/><meta name="viewport" content="width=device-width,initial-scale=1.0"/><title>${titleMsg}</title></head><body style="margin:0;font-family:system-ui,-apple-system,sans-serif;background:#07090e;color:#f1f5f9;display:flex;align-items:center;justify-content:center;min-height:100vh;padding:24px;"><div style="max-width:520px;background:#0e131d;border:1px solid #f59e0b;border-radius:16px;padding:28px;text-align:center;"><div style="font-size:12px;font-family:monospace;color:#fbbf24;text-transform:uppercase;margin-bottom:8px;">Blubeck · Acesso Restrito na Degustação</div><h1 style="margin:0 0 12px 0;font-size:20px;color:#ffffff;">${titleMsg}</h1><p style="margin:0 0 18px 0;font-size:14px;line-height:1.6;color:#cbd5e1;">${bodyMsg}</p><div style="font-size:12px;font-family:monospace;color:#67e8f9;background:#07090e;border:1px solid #1e293b;border-radius:10px;padding:12px;">PIX CPF: 330.048.558.44 · Raimundo Netto · WhatsApp (96) 98115-3517</div></div></body></html>`);
        return;
      }
      res.type('html').send(renderGeneratedSiteHtml(site, { previewOnly: true }));
      return;
    }

    res.type('html').send(renderGeneratedSiteHtml(site, { previewOnly: false }));
  }

  app.get('/s/:subdomain/:slug', serveGeneratedSite);

  app.get('/site/:slug', serveGeneratedSite);

  // Client API & Access Token Issuance
  app.post('/api/client-apis/issue', requireAuth, (req: AuthedRequest, res) => {
    const { clientName, siteSlug, scopes } = req.body ?? {};
    if (typeof clientName !== 'string' || clientName.trim().length < 2 || clientName.length > 120) {
      res.status(400).json({ error: 'Informe o nome do cliente ou aplicativo (mín. 2 caracteres).' });
      return;
    }
    const cleanSlug = typeof siteSlug === 'string' && siteSlug.trim() ? siteSlug.trim().slice(0, 120) : 'geral';
    if (cleanSlug !== 'geral') {
      const site = generatedSitesBySlug.get(cleanSlug);
      if (site && site.ownerId !== req.authUser!.uid && req.authUser!.role !== 'admin') {
        res.status(403).json({ error: 'Você não possui permissão neste site/app.' });
        return;
      }
    }

    const tokenId = `tok_${crypto.randomBytes(8).toString('hex')}`;
    const rawApiKey = `blb_api_${crypto.randomBytes(18).toString('hex')}`;
    const rawAccessToken = `blb_tok_${crypto.randomBytes(20).toString('hex')}`;

    const record: ClientApiCredentialRecord = {
      tokenId,
      ownerId: req.authUser!.uid,
      clientName: clientName.trim(),
      siteSlug: cleanSlug,
      apiKeyHash: sha256Hex(rawApiKey),
      accessTokenHash: sha256Hex(rawAccessToken),
      apiPrefix: rawApiKey.slice(0, 14),
      tokenPrefix: rawAccessToken.slice(0, 14),
      scopes:
        typeof scopes === 'string' && scopes.trim()
          ? scopes.trim().slice(0, 200)
          : 'ai:hydrogen,sites:read,orders:read',
      status: 'active',
      usageCount: 0,
      createdAt: new Date().toISOString(),
    };

    clientApisById.set(tokenId, record);

    const { apiKeyHash: _k, accessTokenHash: _t, ...publicRecord } = record;
    res.status(201).json({
      record: publicRecord,
      clientApiKey: rawApiKey,
      accessToken: rawAccessToken,
      endpointAiUrl: '/api/v1/client/ai',
      endpointDataUrl: '/api/v1/client/data',
    });
  });

  app.get('/api/client-apis', requireAuth, (req: AuthedRequest, res) => {
    const isAdmin = req.authUser!.role === 'admin';
    const list = Array.from(clientApisById.values())
      .filter((item) => isAdmin || item.ownerId === req.authUser!.uid)
      .map(({ apiKeyHash: _k, accessTokenHash: _t, ...pub }) => pub)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    res.json({ apis: list });
  });

  app.post('/api/client-apis/revoke', requireAuth, (req: AuthedRequest, res) => {
    const { tokenId } = req.body ?? {};
    if (typeof tokenId !== 'string' || !clientApisById.has(tokenId)) {
      res.status(404).json({ error: 'Token não encontrado.' });
      return;
    }
    const rec = clientApisById.get(tokenId)!;
    if (rec.ownerId !== req.authUser!.uid && req.authUser!.role !== 'admin') {
      res.status(403).json({ error: 'Acesso negado.' });
      return;
    }
    rec.status = 'revoked';
    res.json({ ok: true, tokenId });
  });

  function authenticateClientApi(req: Request): ClientApiCredentialRecord | null {
    const rawKey = typeof req.headers['x-blubeck-api-key'] === 'string' ? req.headers['x-blubeck-api-key'].trim() : '';
    const authHeader = typeof req.headers.authorization === 'string' ? req.headers.authorization : '';
    const rawToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    if (!rawKey || !rawToken) return null;

    const keyHash = sha256Hex(rawKey);
    const tokHash = sha256Hex(rawToken);
    for (const rec of clientApisById.values()) {
      if (rec.status !== 'active') continue;
      const kOk = crypto.timingSafeEqual(Buffer.from(keyHash), Buffer.from(rec.apiKeyHash));
      const tOk = crypto.timingSafeEqual(Buffer.from(tokHash), Buffer.from(rec.accessTokenHash));
      if (kOk && tOk) return rec;
    }
    return null;
  }

  app.post('/api/v1/client/ai', async (req, res) => {
    const clientCred = authenticateClientApi(req);
    if (!clientCred) {
      res.status(401).json({ error: 'API Key ou Access Token do cliente inválido ou revogado.' });
      return;
    }
    try {
      const { prompt, model } = req.body ?? {};
      if (typeof prompt !== 'string' || prompt.trim().length < 2 || prompt.length > 8000) {
        res.status(400).json({ error: 'Envie um prompt válido (2 a 8000 caracteres).' });
        return;
      }
      clientCred.usageCount += 1;
      const result = await executeAiWorkflow({
        ownerId: clientCred.ownerId,
        messages: [{ role: 'user', content: prompt.trim() }],
        model: typeof model === 'string' ? model : 'gemini-4-hydrogen',
      });
      res.json({
        ok: true,
        clientName: clientCred.clientName,
        model: result.model,
        text: result.text,
      });
    } catch (err) {
      const mapped = mapGeminiError(err);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  app.get('/api/v1/client/data', (req, res) => {
    const clientCred = authenticateClientApi(req);
    if (!clientCred) {
      res.status(401).json({ error: 'API Key ou Access Token do cliente inválido ou revogado.' });
      return;
    }
    clientCred.usageCount += 1;
    const site = clientCred.siteSlug !== 'geral' ? generatedSitesBySlug.get(clientCred.siteSlug) : undefined;
    res.json({
      ok: true,
      clientName: clientCred.clientName,
      site: site || null,
      leads: site ? siteLeadsBySlug.get(site.slug) || [] : [],
      orders: site ? siteOrdersBySlug.get(site.slug) || [] : [],
    });
  });

  // Full Backup Export & Restore
  app.get('/api/backup/export', requireAuth, async (req: AuthedRequest, res) => {
    const uid = req.authUser!.uid;
    const isAdmin = req.authUser!.role === 'admin';
    const billing = getOrCreateBilling(uid, req.authUser!.email, req.authUser!.displayName);
    await syncFirestoreBillingIfGoogle(req, req.authUser!, billing);
    maybeActivateTasting(req, req.authUser!, billing);

    if (isLinkDownloadBlocked(req, req.authUser!, billing)) {
      res.status(402).json({
        error:
          'Durante as 2 horas de degustação (ou após encerrar a cota) você pode visualizar os sites no Preview, mas não pode baixar links nem exportar backups. Compre o acesso e solicite liberação ao Administrador.',
        paymentRequired: true,
        linkDownloadBlocked: true,
        tastingActive: isTastingActive(billing),
        tastingExpired: billing.tastingUsed && !isTastingActive(billing),
      });
      return;
    }

    const userSites = Array.from(generatedSitesBySlug.values()).filter(
      (s) => isAdmin || s.ownerId === uid
    );
    const leadsBySlug: Record<string, StoredLead[]> = {};
    const ordersBySlug: Record<string, StoredOrder[]> = {};
    let totalLeads = 0;
    let totalOrders = 0;

    for (const s of userSites) {
      const l = siteLeadsBySlug.get(s.slug) || [];
      const o = siteOrdersBySlug.get(s.slug) || [];
      leadsBySlug[s.slug] = l;
      ordersBySlug[s.slug] = o;
      totalLeads += l.length;
      totalOrders += o.length;
    }

    const userApis = Array.from(clientApisById.values())
      .filter((a) => isAdmin || a.ownerId === uid)
      .map(({ apiKeyHash: _k, accessTokenHash: _t, ...pub }) => pub);

    res.json({
      version: '1.0',
      exportedAt: new Date().toISOString(),
      ownerId: uid,
      counts: {
        sites: userSites.length,
        leads: totalLeads,
        orders: totalOrders,
        apis: userApis.length,
      },
      sites: userSites,
      leadsBySlug,
      ordersBySlug,
      clientApis: userApis,
    });
  });

  app.post('/api/backup/restore', requireAuth, (req: AuthedRequest, res) => {
    const { sites, leadsBySlug, ordersBySlug } = req.body ?? {};
    if (!Array.isArray(sites) || sites.length > 200) {
      res.status(400).json({ error: 'Arquivo de backup inválido (lista de sites ausente ou acima de 200 itens).' });
      return;
    }

    let restoredSites = 0;
    for (const raw of sites) {
      if (!raw || typeof raw !== 'object') continue;
      const r = raw as Record<string, unknown>;
      const slug = typeof r.slug === 'string' ? sanitizeSubdomain(r.slug, 'restaurado') : '';
      const title = typeof r.title === 'string' ? r.title.slice(0, 160) : '';
      if (!slug || !title) continue;

      const templateType: SiteTemplateType =
        typeof r.templateType === 'string' && VALID_TEMPLATE_TYPES.has(r.templateType as SiteTemplateType)
          ? (r.templateType as SiteTemplateType)
          : 'landing';

      const restored: StoredSite = {
        slug,
        subdomain: sanitizeSubdomain(typeof r.subdomain === 'string' ? r.subdomain : slug, title),
        templateType,
        ownerId: req.authUser!.uid,
        title,
        subtitle: typeof r.subtitle === 'string' ? r.subtitle.slice(0, 500) : '',
        accentColor:
          typeof r.accentColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(r.accentColor)
            ? r.accentColor
            : '#06b6d4',
        badgeLabel: typeof r.badgeLabel === 'string' ? r.badgeLabel.slice(0, 60) : 'Restaurado',
        heroCta: typeof r.heroCta === 'string' ? r.heroCta.slice(0, 60) : 'Acessar',
        sections: Array.isArray(r.sections)
          ? r.sections.slice(0, 6).map((s) => ({
              heading: String((s as { heading?: string })?.heading || 'Seção').slice(0, 140),
              body: String((s as { body?: string })?.body || '').slice(0, 1500),
            }))
          : [],
        products: Array.isArray(r.products)
          ? r.products.slice(0, 12).map((p, idx) => ({
              id: String((p as { id?: string })?.id || `prod_${idx}`),
              name: String((p as { name?: string })?.name || 'Produto').slice(0, 120),
              description: String((p as { description?: string })?.description || '').slice(0, 300),
              priceCents: Math.max(100, Math.round(Number((p as { priceCents?: number })?.priceCents || 4990))),
              category: String((p as { category?: string })?.category || 'Loja').slice(0, 50),
            }))
          : [],
        includeSignupForm: Boolean(r.includeSignupForm !== false),
        footerText: typeof r.footerText === 'string' ? r.footerText.slice(0, 200) : 'Blubeck Backup',
        createdAt: typeof r.createdAt === 'string' ? r.createdAt : new Date().toISOString(),
      };
      generatedSitesBySlug.set(slug, restored);
      restoredSites += 1;

      if (leadsBySlug && typeof leadsBySlug === 'object' && Array.isArray((leadsBySlug as Record<string, unknown>)[slug])) {
        const rawLeads = (leadsBySlug as Record<string, unknown[]>)[slug].slice(0, 500);
        siteLeadsBySlug.set(
          slug,
          rawLeads
            .filter((l): l is StoredLead => Boolean(l) && typeof l === 'object' && typeof (l as StoredLead).email === 'string')
            .map((l) => ({
              id: String(l.id || `lead_${crypto.randomBytes(4).toString('hex')}`),
              name: String(l.name || 'Cliente').slice(0, 100),
              email: String(l.email).slice(0, 180),
              phone: String(l.phone || '').slice(0, 40),
              extraField: String(l.extraField || '').slice(0, 120),
              notes: String(l.notes || '').slice(0, 600),
              createdAt: String(l.createdAt || new Date().toISOString()),
            }))
        );
      }

      if (ordersBySlug && typeof ordersBySlug === 'object' && Array.isArray((ordersBySlug as Record<string, unknown>)[slug])) {
        const rawOrders = (ordersBySlug as Record<string, unknown[]>)[slug].slice(0, 500);
        siteOrdersBySlug.set(slug, rawOrders as StoredOrder[]);
      }
    }

    saveRegistryNow();
    res.json({ ok: true, restoredSites });
  });

  // Admin Authentication
  app.get('/api/admin/status', async (req: AuthedRequest, res) => {
    const envAdmin = Boolean(process.env.ADMIN_PASSCODE && process.env.ADMIN_PASSCODE.trim().length > 0);
    const envMaster = Boolean(process.env.ADMIN_MASTER_PASSCODE && process.env.ADMIN_MASTER_PASSCODE.trim().length > 0);
    const hasAdminSecret = envAdmin || claimedAdminPasscodeHash !== null;
    const hasMasterSecret = envMaster || claimedMasterPasscodeHash !== null;

    let isAdminCaller = false;
    const authHeader = req.headers.authorization;
    if (authHeader?.startsWith('Bearer ')) {
      const token = authHeader.slice(7).trim();
      const session = verifySessionToken(token);
      if (session?.role === 'admin') isAdminCaller = true;
      else {
        const fb = await verifyFirebaseIdToken(token);
        if (fb?.role === 'admin') isAdminCaller = true;
      }
    }

    res.json({
      hasAdminSecret,
      hasMasterSecret,
      isAdminCaller,
      bootstrapAdminEmail: ADMIN_BOOTSTRAP_EMAIL,
      adminWhatsApp: ADMIN_WHATSAPP_NUMBER,
    });
  });

  app.post('/api/admin/claim', (req, res) => {
    if (!checkAdminAuthRateLimit(req)) {
      res.status(429).json({ error: 'Muitas tentativas seguidas. Aguarde alguns minutos.' });
      return;
    }

    const envAdmin = process.env.ADMIN_PASSCODE?.trim();
    const envMaster = process.env.ADMIN_MASTER_PASSCODE?.trim();
    const hasAdmin = Boolean(envAdmin || claimedAdminPasscodeHash);
    const hasMaster = Boolean(envMaster || claimedMasterPasscodeHash);

    if (hasAdmin && hasMaster) {
      res.status(409).json({ error: 'As senhas administrativas já foram configuradas.' });
      return;
    }

    const { passcode, masterPasscode } = req.body ?? {};
    const wantsPrimary = typeof passcode === 'string' && passcode.trim().length > 0;
    const wantsMaster = typeof masterPasscode === 'string' && masterPasscode.trim().length > 0;

    if (!wantsPrimary && !wantsMaster) {
      res.status(400).json({ error: 'Informe pelo menos uma senha administrativa (mín. 6 caracteres).' });
      return;
    }
    if (wantsPrimary && !wantsMaster && hasAdmin) {
      res.status(409).json({ error: 'A senha do administrador já foi configurada. Use o login.' });
      return;
    }
    if (wantsMaster && !wantsPrimary && hasMaster) {
      res.status(409).json({ error: 'A senha Master já foi configurada. Use o login Master.' });
      return;
    }

    const cleanPrimary = wantsPrimary ? passcode.trim() : '';
    const cleanMaster = wantsMaster ? masterPasscode.trim() : '';

    if (wantsPrimary && (cleanPrimary.length < 6 || cleanPrimary.length > 128)) {
      res.status(400).json({ error: 'A senha do administrador deve ter entre 6 e 128 caracteres.' });
      return;
    }
    if (wantsMaster && (cleanMaster.length < 6 || cleanMaster.length > 128)) {
      res.status(400).json({ error: 'A senha Master deve ter entre 6 e 128 caracteres.' });
      return;
    }

    let claimedAny = false;
    if (wantsPrimary && !hasAdmin) {
      claimedAdminPasscodeHash = hashPassword(cleanPrimary);
      claimedAny = true;
    }
    if (wantsMaster && !hasMaster) {
      claimedMasterPasscodeHash = hashPassword(cleanMaster);
      claimedAny = true;
    }

    if (!claimedAny) {
      res.status(409).json({ error: 'A opção selecionada já está configurada neste servidor.' });
      return;
    }

    const displayName = wantsMaster ? 'Administrador Master' : 'Administrador Blubeck';
    const adminUser = {
      uid: 'local_admin',
      email: ADMIN_BOOTSTRAP_EMAIL,
      displayName,
      role: 'admin' as const,
      provider: 'admin_passcode' as const,
    };
    const adminToken = createSessionToken({
      ...adminUser,
      exp: Date.now() + 12 * 60 * 60 * 1000,
    });
    res.json({ token: adminToken, user: adminUser });
  });

  app.post('/api/admin/login', (req, res) => {
    if (!checkAdminAuthRateLimit(req)) {
      res.status(429).json({ error: 'Muitas tentativas de login administrativo. Aguarde alguns minutos.' });
      return;
    }

    const { passcode, authOption } = req.body ?? {};
    if (typeof passcode !== 'string' || passcode.trim().length === 0) {
      res.status(400).json({ error: 'Informe a senha selecionada.' });
      return;
    }
    const cleanPasscode = passcode.trim();

    let valid = false;
    if (authOption === 'master') {
      const envMaster = process.env.ADMIN_MASTER_PASSCODE?.trim();
      if (envMaster) {
        const a = Buffer.from(cleanPasscode, 'utf8');
        const b = Buffer.from(envMaster, 'utf8');
        valid = a.length === b.length && crypto.timingSafeEqual(a, b);
      } else if (claimedMasterPasscodeHash) {
        valid = verifyPassword(cleanPasscode, claimedMasterPasscodeHash);
      }
    } else {
      const envAdmin = process.env.ADMIN_PASSCODE?.trim();
      if (envAdmin) {
        const a = Buffer.from(cleanPasscode, 'utf8');
        const b = Buffer.from(envAdmin, 'utf8');
        valid = a.length === b.length && crypto.timingSafeEqual(a, b);
      } else if (claimedAdminPasscodeHash) {
        valid = verifyPassword(cleanPasscode, claimedAdminPasscodeHash);
      }
    }

    if (!valid) {
      res.status(401).json({
        error:
          authOption === 'master'
            ? 'Senha Master inválida ou ainda não configurada.'
            : 'Credencial administrativa inválida.',
      });
      return;
    }

    const displayName = authOption === 'master' ? 'Administrador Master' : 'Administrador Blubeck';
    const adminUser = {
      uid: 'local_admin',
      email: ADMIN_BOOTSTRAP_EMAIL,
      displayName,
      role: 'admin' as const,
      provider: 'admin_passcode' as const,
    };
    const adminToken = createSessionToken({
      ...adminUser,
      exp: Date.now() + 12 * 60 * 60 * 1000,
    });
    res.json({ token: adminToken, user: adminUser });
  });

  app.get('/api/admin/users', requireAuth, requireAdmin, (_req: AuthedRequest, res) => {
    const siteCountsByOwner = new Map<string, number>();
    for (const s of generatedSitesBySlug.values()) {
      siteCountsByOwner.set(s.ownerId, (siteCountsByOwner.get(s.ownerId) ?? 0) + 1);
    }

    const usersByUid = new Map<string, Record<string, unknown>>();
    for (const { passwordHash: _ignored, ...safe } of localUsersByEmail.values()) {
      const b = userBillingByUid.get(safe.uid);
      usersByUid.set(safe.uid, {
        ...safe,
        sitesCount: siteCountsByOwner.get(safe.uid) ?? 0,
        searchesUsed: b?.searchesUsed ?? 0,
        linksUsed: b?.linksUsed ?? 0,
        basicUnlocked: b?.basicUnlocked ?? false,
        advancedUnlocked: b?.advancedUnlocked ?? false,
        subscriptionStatus: b?.subscriptionStatus ?? 'free',
        planExpiresAt: b?.planExpiresAt ?? null,
        tastingUsed: b?.tastingUsed ?? false,
        tastingStartedAt: b?.tastingStartedAt ?? null,
        tastingExpiresAt: b?.tastingExpiresAt ?? null,
        tastingActive: b ? isTastingActive(b) : false,
      });
    }

    for (const b of userBillingByUid.values()) {
      if (!b.uid || b.uid === 'local_admin' || usersByUid.has(b.uid)) continue;
      usersByUid.set(b.uid, {
        uid: b.uid,
        displayName: b.displayName || 'Usuário',
        email: b.email || '',
        authProvider: 'google',
        role: b.email.toLowerCase() === ADMIN_BOOTSTRAP_EMAIL ? 'admin' : 'user',
        accountStatus: 'active',
        captchaVerified: true,
        termsAccepted: true,
        termsAcceptedAt: b.updatedAt,
        deviceSummary: 'Sessão Ativa',
        lastIp: '-',
        lastRegion: '-',
        sitesCount: siteCountsByOwner.get(b.uid) ?? 0,
        searchesUsed: b.searchesUsed,
        linksUsed: b.linksUsed,
        basicUnlocked: b.basicUnlocked,
        advancedUnlocked: b.advancedUnlocked,
        subscriptionStatus: b.subscriptionStatus,
        planExpiresAt: b.planExpiresAt,
        tastingUsed: b.tastingUsed,
        tastingStartedAt: b.tastingStartedAt,
        tastingExpiresAt: b.tastingExpiresAt,
        tastingActive: isTastingActive(b),
        lastLoginAt: b.updatedAt,
        createdAt: b.updatedAt,
        updatedAt: b.updatedAt,
      });
    }

    const list = Array.from(usersByUid.values()).sort((a, b) =>
      String(b.lastLoginAt || b.updatedAt || b.createdAt || '').localeCompare(
        String(a.lastLoginAt || a.updatedAt || a.createdAt || '')
      )
    );
    res.json({ users: list });
  });

  app.get('/api/admin/billing', requireAuth, requireAdmin, (_req: AuthedRequest, res) => {
    const requests = Array.from(paymentRequestsById.values()).sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt)
    );
    const billings = Array.from(userBillingByUid.values()).map((b) => ({
      ...b,
      tastingActive: isTastingActive(b),
    }));
    const advancedCodes = Array.from(issuedAdvancedCodes.values()).sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt)
    );
    res.json({ requests, billings, advancedCodes });
  });

  app.post('/api/admin/set-user-access', requireAuth, requireAdmin, (req: AuthedRequest, res) => {
    const { targetUid, targetEmail, targetName, accessTier, requestId, action } = req.body ?? {};
    if (typeof targetUid !== 'string' || !targetUid.trim()) {
      res.status(400).json({ error: 'Identificador do usuário (targetUid) inválido.' });
      return;
    }
    const cleanUid = targetUid.trim();
    const billing = getOrCreateBilling(
      cleanUid,
      typeof targetEmail === 'string' ? targetEmail : '',
      typeof targetName === 'string' ? targetName : 'Usuário'
    );
    const now = new Date().toISOString();

    if (action === 'reset_quota') {
      billing.searchesUsed = 0;
      billing.linksUsed = 0;
      billing.tastingUsed = false;
      billing.tastingStartedAt = null;
      billing.tastingExpiresAt = null;
      billing.updatedAt = now;
      saveRegistryNow();
      res.json({ ok: true, billing });
      return;
    }

    if (action === 'reject') {
      if (typeof requestId === 'string' && paymentRequestsById.has(requestId)) {
        const reqRec = paymentRequestsById.get(requestId)!;
        reqRec.status = 'rejected';
        reqRec.reviewedBy = req.authUser!.email;
        reqRec.updatedAt = now;
      }
      if (!billing.basicUnlocked && !billing.advancedUnlocked) {
        billing.subscriptionStatus = 'free';
      }
      billing.updatedAt = now;
      saveRegistryNow();
      res.json({ ok: true, billing });
      return;
    }

    const tier: 'basic' | 'advanced' | 'both' | 'none' =
      accessTier === 'basic' || accessTier === 'advanced' || accessTier === 'both' || accessTier === 'none'
        ? accessTier
        : 'both';

    const nextExpiry = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();

    if (tier === 'none') {
      billing.basicUnlocked = false;
      billing.advancedUnlocked = false;
      billing.subscriptionStatus = 'free';
      billing.planExpiresAt = null;
    } else if (tier === 'basic') {
      billing.basicUnlocked = true;
      billing.advancedUnlocked = false;
      billing.subscriptionStatus = 'active_basic';
      billing.planExpiresAt = nextExpiry;
    } else if (tier === 'advanced') {
      billing.basicUnlocked = false;
      billing.advancedUnlocked = true;
      billing.subscriptionStatus = 'active_advanced';
      billing.planExpiresAt = nextExpiry;
    } else {
      billing.basicUnlocked = true;
      billing.advancedUnlocked = true;
      billing.subscriptionStatus = 'active_all';
      billing.planExpiresAt = nextExpiry;
    }
    billing.updatedAt = now;

    if (typeof targetEmail === 'string' && targetEmail.includes('@')) {
      const localRec = localUsersByEmail.get(targetEmail.trim().toLowerCase());
      if (localRec && tier !== 'none') {
        localRec.accountStatus = 'active';
        localRec.updatedAt = now;
      }
    }

    if (typeof requestId === 'string' && paymentRequestsById.has(requestId)) {
      const reqRec = paymentRequestsById.get(requestId)!;
      reqRec.status = 'approved';
      reqRec.reviewedBy = req.authUser!.email;
      reqRec.updatedAt = now;
    }

    saveRegistryNow();
    res.json({ ok: true, billing });
  });

  app.post('/api/admin/generate-advanced-password', requireAuth, requireAdmin, (req: AuthedRequest, res) => {
    const { targetEmail, targetName } = req.body ?? {};
    const cleanName =
      typeof targetName === 'string' && targetName.trim() ? targetName.trim().slice(0, 100) : 'Cliente';
    const cleanEmail =
      typeof targetEmail === 'string' && targetEmail.includes('@') ? targetEmail.trim().toLowerCase() : '';

    const advancedPassword = generateSignedAdvancedCode();
    const codeId = `adv_${crypto.randomBytes(4).toString('hex')}`;
    const record: IssuedAdvancedPasscode = {
      codeId,
      codePreview: advancedPassword,
      targetEmail: cleanEmail || 'Uso Individual',
      targetName: cleanName,
      issuedBy: req.authUser!.email,
      createdAt: new Date().toISOString(),
    };
    issuedAdvancedCodes.set(codeId, record);
    saveRegistryNow();

    const subject = 'Sua senha de liberação do Modo Avançado · Blubeck Neural AI';
    const body = `Olá ${cleanName},\n\nSua senha de liberação para o Modo Avançado (10.000 opções de gerenciamento + 2M de opções) na plataforma Blubeck Neural AI foi liberada pelo Administrador:\n\nSenha do Modo Avançado: ${advancedPassword}\n\nClique em "Modo Avançado" dentro da plataforma e informe esta senha.`;
    const mailtoUrl = cleanEmail
      ? `mailto:${encodeURIComponent(cleanEmail)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`
      : '';
    const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(body)}`;

    res.status(201).json({
      codeId,
      advancedPassword,
      targetEmail: cleanEmail,
      targetName: cleanName,
      mailtoUrl,
      whatsappUrl,
    });
  });

  app.post('/api/admin/generate-password', requireAuth, requireAdmin, (req: AuthedRequest, res) => {
    const { email, displayName, targetUid } = req.body ?? {};
    if (typeof email !== 'string' || !email.includes('@')) {
      res.status(400).json({ error: 'Informe um e-mail de usuário válido.' });
      return;
    }
    const normEmail = email.trim().toLowerCase();
    const generatedPassword = `Blu@${crypto.randomBytes(4).toString('hex')}!`;
    const now = new Date().toISOString();

    let record = localUsersByEmail.get(normEmail);
    if (record) {
      record.passwordHash = hashPassword(generatedPassword);
      record.accountStatus = 'active';
      record.adminIssuedLogin = true;
      record.updatedAt = now;
    } else {
      const resolvedUid =
        typeof targetUid === 'string' && targetUid.trim()
          ? targetUid.trim()
          : `usr_${crypto.randomBytes(10).toString('hex')}`;
      record = {
        uid: resolvedUid,
        displayName:
          typeof displayName === 'string' && displayName.trim()
            ? displayName.trim().slice(0, 100)
            : normEmail.split('@')[0],
        email: normEmail,
        passwordHash: hashPassword(generatedPassword),
        authProvider: 'email',
        role: 'user',
        accountStatus: 'active',
        adminIssuedLogin: true,
        captchaVerified: true,
        termsAccepted: true,
        termsAcceptedAt: now,
        deviceSummary: 'Senha emitida pelo Admin',
        lastIp: '-',
        lastRegion: '-',
        createdAt: now,
        updatedAt: now,
      };
      localUsersByEmail.set(normEmail, record);
      getOrCreateBilling(record.uid, record.email, record.displayName);
    }
    saveRegistryNow();

    const subject = 'Seu acesso e senha na plataforma Blubeck Neural AI';
    const body = `Olá ${record.displayName},\n\nSeu acesso na plataforma Blubeck Neural AI foi liberado!\n\nE-mail: ${record.email}\nSenha gerada: ${generatedPassword}\n\nAcesse a plataforma e utilize estes dados na aba de Login.`;
    const mailtoUrl = `mailto:${encodeURIComponent(record.email)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

    res.json({
      email: record.email,
      displayName: record.displayName,
      generatedPassword,
      mailtoUrl,
      accountStatus: record.accountStatus,
    });
  });

  app.post('/api/admin/analyze-alerts', requireAuth, requireAdmin, async (req: AuthedRequest, res) => {
    try {
      const { usersSnapshot } = req.body ?? {};
      const safeUsers = Array.isArray(usersSnapshot) ? usersSnapshot.slice(0, 50) : [];
      const summaryStats = {
        totalUsers: safeUsers.length,
        pendingPasswords: safeUsers.filter((u) => u?.accountStatus === 'pending_password').length,
        googleCount: safeUsers.filter((u) => u?.authProvider === 'google').length,
        emailCount: safeUsers.filter((u) => u?.authProvider === 'email').length,
        allCaptchaVerified: safeUsers.every((u) => u?.captchaVerified === true),
        allTermsAccepted: safeUsers.every((u) => u?.termsAccepted === true),
        uniqueRegions: Array.from(new Set(safeUsers.map((u) => String(u?.lastRegion || 'Desconhecida')))).slice(0, 10),
        uniqueDevices: Array.from(new Set(safeUsers.map((u) => String(u?.deviceSummary || 'Navegador')))).slice(0, 10),
      };

      const ai = getGeminiClient();
      const { response } = await generateResilientContent({
        ai,
        primaryModel: 'gemini-3.1-flash-lite',
        contents: `Analise estas métricas reais de cadastros e sessões consentidas do painel administrativo Blubeck e gere um resumo conciso em português brasileiro com 3 alertas/recomendações operacionais em tempo real:\n${JSON.stringify(summaryStats, null, 2)}`,
      });

      res.json({
        analysis: response.text ?? '',
        stats: summaryStats,
        generatedAt: new Date().toISOString(),
      });
    } catch (err) {
      const mapped = mapGeminiError(err);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  app.all('/api/*', (_req, res) => {
    res.status(404).json({ error: 'Rota da API Blubeck não encontrada.' });
  });

  app.use((err: unknown, req: Request, res: Response, _next: NextFunction) => {
    const msg = err instanceof Error ? err.message : 'Erro interno no servidor Blubeck.';
    if (req.path.startsWith('/api')) {
      res.status(500).json({ error: msg });
      return;
    }
    res.status(500).send(msg);
  });

  return app;
}
