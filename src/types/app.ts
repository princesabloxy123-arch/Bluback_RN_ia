export interface AuthUser {
  uid: string;
  displayName: string;
  email: string;
  role: 'user' | 'admin';
  provider: 'google' | 'email' | 'admin_passcode';
  token: string;
}

export interface UserProfileRecord {
  uid: string;
  displayName: string;
  email: string;
  authProvider: 'google' | 'email';
  role: 'user' | 'admin';
  accountStatus?: 'active' | 'pending_password';
  captchaVerified: boolean;
  termsAccepted: boolean;
  termsAcceptedAt: string;
  deviceSummary: string;
  lastIp: string;
  lastRegion: string;
  searchesUsed?: number;
  linksUsed?: number;
  basicUnlocked?: boolean;
  advancedUnlocked?: boolean;
  subscriptionStatus?: 'free' | 'pending_payment' | 'active_basic' | 'active_advanced' | 'active_all';
  planExpiresAt?: string | null;
  tastingUsed?: boolean;
  tastingStartedAt?: string | null;
  tastingExpiresAt?: string | null;
  tastingActive?: boolean;
  lastLoginAt?: string;
  sitesCount?: number;
  createdAt: string;
  updatedAt: string;
}

export interface CaptchaChallenge {
  challengeId: string;
  question: string;
  expiresAt: number;
  signature: string;
}

export interface VectorArtSpec {
  title: string;
  subtitle: string;
  bgStart: string;
  bgEnd: string;
  accentColor: string;
  secondaryColor: string;
  motif: 'neural' | 'geometric' | 'waves' | 'sunburst';
}

export type PhotoFrameStyle = 'none' | 'editorial' | 'neon-border' | 'polaroid';
export type TextOverlayPosition = 'top' | 'bottom' | 'center';
export type TextOverlayBgStyle = 'bar' | 'pill' | 'none';

export interface PhotoEditSpec {
  brightness: number;
  contrast: number;
  saturate: number;
  sepia: number;
  grayscale: number;
  hueRotate: number;
  blur: number;
  vignette?: number;
  duotoneColor?: string;
  duotoneOpacity?: number;
  glow?: number;
  presetName?: string;
  frameStyle?: PhotoFrameStyle;
  caption?: string;
  captionPosition?: TextOverlayPosition;
  captionColor?: string;
  captionBg?: TextOverlayBgStyle;
  captionSize?: number;
}

export type VideoAspectRatio = 'original' | '9:16' | '16:9' | '1:1';
export type VideoOverlayPosition = TextOverlayPosition;

export interface VideoEditSpec {
  presetName?: string;
  brightness: number;
  contrast: number;
  saturate: number;
  sepia: number;
  grayscale: number;
  hueRotate: number;
  playbackRate: number;
  trimStartSec: number;
  trimEndSec?: number;
  muteAudio?: boolean;
  aspectRatio: VideoAspectRatio;
  vignette?: number;
  tintColor?: string;
  tintOpacity?: number;
  overlayTitle?: string;
  overlayPosition?: VideoOverlayPosition;
  overlayColor?: string;
  overlayBg?: TextOverlayBgStyle;
  overlaySize?: number;
}

export type SiteTemplateType =
  | 'landing'
  | 'management_panel'
  | 'event_signup'
  | 'form_cadastro'
  | 'church_ministry'
  | 'clinic_form'
  | 'prescription_doc'
  | 'sales_receipt'
  | 'auth_portal'
  | 'ecommerce_store'
  | 'web_app';

export interface ManagerAccessCredential {
  email: string;
  passcode: string;
}

export interface SiteManagementRecord {
  id: string;
  category: string;
  title: string;
  reference: string;
  amount: string;
  status: string;
  createdAt: string;
}

export interface GeneratedLinkInfo {
  slug: string;
  subdomain?: string;
  subdomainHostUrl?: string;
  templateType?: SiteTemplateType;
  title: string;
  kindLabel: string;
  urlPath: string;
  previewPath?: string;
  downloadBlocked?: boolean;
  defaultManagerAccess?: ManagerAccessCredential;
}

export interface ChatMessageItem {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  model: string;
  createdAt: string;
  attachmentPreview?: {
    kind: 'image' | 'video';
    name: string;
    dataUrl: string;
  };
  artSpec?: VectorArtSpec;
  photoEdit?: {
    sourceDataUrl: string;
    spec: PhotoEditSpec;
  };
  videoEdit?: {
    sourceDataUrl: string;
    spec: VideoEditSpec;
  };
  generatedLink?: GeneratedLinkInfo;
}

export interface ConversationItem {
  id: string;
  title: string;
  model: string;
  updatedAt: string;
}

export interface NumberingResult {
  valid: boolean;
  e164: string;
  country: string;
  countryCode: string;
  ddd: string;
  state: string;
  region: string;
  cities: string[];
  timezone: string;
  lineType: string;
  disclaimer: string;
}

export interface SelfNetworkInfo {
  observedIp: string;
  deviceSummary: string;
  region: string;
  acceptLanguage: string;
  timestamp: string;
}

export interface StoreProductItem {
  id: string;
  name: string;
  description: string;
  priceCents: number;
  category: string;
  badge?: string;
}

export interface SiteOrderRecord {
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

export interface GeneratedSiteLead {
  id: string;
  name: string;
  email: string;
  phone: string;
  extraField?: string;
  notes: string;
  createdAt: string;
}

export interface GeneratedSiteRecord {
  slug: string;
  subdomain: string;
  templateType: SiteTemplateType;
  ownerId: string;
  title: string;
  subtitle: string;
  accentColor: string;
  badgeLabel: string;
  heroCta: string;
  sections: Array<{ heading: string; body: string }>;
  products?: StoreProductItem[];
  documentMeta?: {
    issuerName: string;
    issuerDocument: string;
    referenceCode: string;
    defaultInstructions: string;
  };
  includeSignupForm: boolean;
  footerText: string;
  createdAt: string;
  leadsCount?: number;
  ordersCount?: number;
  recordsCount?: number;
  previewPath?: string;
  downloadBlocked?: boolean;
  defaultManagerEmail?: string;
  defaultManagerAccess?: ManagerAccessCredential;
}

export interface ClientApiRecord {
  tokenId: string;
  ownerId: string;
  clientName: string;
  siteSlug: string;
  apiPrefix: string;
  tokenPrefix: string;
  scopes: string;
  status: 'active' | 'revoked';
  usageCount: number;
  createdAt: string;
}

export interface ClientApiIssuedResponse {
  record: ClientApiRecord;
  clientApiKey: string;
  accessToken: string;
  endpointAiUrl: string;
  endpointDataUrl: string;
}

export interface BackupSnapshotMetadata {
  id: string;
  label: string;
  sitesCount: number;
  tokensCount: number;
  leadsCount: number;
  ordersCount: number;
  createdAt: string;
}

export interface PaymentRequestRecord {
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

export interface BillingStatusInfo {
  searchesUsed: number;
  freeSearchLimit: number;
  linksUsed: number;
  freeLimit: number;
  unlimited: boolean;
  basicUnlocked: boolean;
  advancedUnlocked: boolean;
  subscriptionStatus: 'free' | 'pending_payment' | 'active_basic' | 'active_advanced' | 'active_all';
  planExpiresAt: string | null;
  tastingActive?: boolean;
  tastingUsed?: boolean;
  tastingStartedAt?: string | null;
  tastingExpiresAt?: string | null;
  tastingRemainingSeconds?: number;
  linkDownloadBlocked?: boolean;
  monthlyPriceBrl: number;
  recipientName: string;
  pixCpf: string;
  adminWhatsApp: string;
  requests: PaymentRequestRecord[];
}
