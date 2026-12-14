export type AppointmentStatus =
  | "requested"
  | "pending_confirmation"
  | "confirmed"
  | "in_progress"
  | "completed"
  | "cancelled"
  | "no_show";

export type DaySchedule =
  | { closed: true }
  | { closed: false; open: string; close: string };

export type WeeklyHours = [
  DaySchedule,
  DaySchedule,
  DaySchedule,
  DaySchedule,
  DaySchedule,
  DaySchedule,
  DaySchedule,
];

export type Channel = "whatsapp" | "test" | "owner" | "manual";

export type Business = {
  id: string;
  name: string;
  category: string;
  description: string;
  address: string;
  area: string;
  phone: string;
  website: string;
  timezone: "Europe/London";
  hours: WeeklyHours;
  closedDates: string[];
  bufferMinutes: number;
  minNoticeMinutes: number;
  horizonDays: number;
  cancellationHours: number;
  reviewLink: string;
};

export type Staff = {
  id: string;
  name: string;
  role: "owner" | "staff";
  active: boolean;
  hours: WeeklyHours | null;
  breaks: { weekday: number; start: string; end: string }[];
};

export type Service = {
  id: string;
  name: string;
  description: string;
  pricePence: number;
  durationMinutes: number;
  staffIds: string[];
  active: boolean;
};

export type Consent = {
  reminders: boolean;
  reviews: boolean;
  promotional: boolean;
};

export type Customer = {
  id: string;
  name: string;
  phone: string;
  createdAt: string;
  notes: string;
  preferredStaffId: string;
  consent: Consent;
  deleted: boolean;
};

export type Identity = {
  id: string;
  customerId: string;
  channel: Channel;
  externalId: string;
};

export type Draft =
  | {
      kind: "book";
      serviceId?: string;
      options?: Slot[];
      awaitingName?: boolean;
      chosen?: Slot;
    }
  | {
      kind: "reschedule";
      appointmentId?: string;
      options?: Slot[];
    }
  | {
      kind: "cancel";
      appointmentId?: string;
    };

export type Conversation = {
  id: string;
  customerId: string;
  channel: Channel;
  ownership: "agent" | "team";
  status: "needs_attention" | "open" | "resolved";
  attentionReason: string;
  draft: Draft | null;
};

export type Message = {
  id: string;
  conversationId: string;
  role: "customer" | "agent" | "owner" | "system";
  body: string;
  createdAt: string;
  delivery: "sent" | "suppressed" | "failed";
  attachment?: { kind: "voice" | "image"; note: string };
};

export type Appointment = {
  id: string;
  customerId: string;
  serviceId: string;
  serviceName: string;
  staffId: string;
  start: string;
  end: string;
  pricePence: number;
  status: AppointmentStatus;
  source: "agent" | "owner" | "manual";
  notes: string;
  createdAt: string;
  cancelledAt?: string;
};

export type AppointmentEvent = {
  id: string;
  appointmentId: string;
  at: string;
  kind: string;
  detail: string;
};

export type TimeBlock = {
  id: string;
  staffId: string | null;
  start: string;
  end: string;
  reason: string;
};

export type Notification = {
  id: string;
  type: "reminder" | "review_invite" | "owner";
  appointmentId?: string;
  customerId?: string;
  conversationId?: string;
  dueAt: string;
  status: "pending" | "sent" | "cancelled" | "suppressed";
  body: string;
};

export type Review = {
  id: string;
  author: string;
  rating: number;
  body: string;
  createdAt: string;
  draft: string;
  response: string;
  respondedAt: string;
};

export type ReviewInvitation = {
  id: string;
  appointmentId: string;
  customerId: string;
  status: "scheduled" | "sent" | "suppressed";
  dueAt: string;
};

export type AgentAction = {
  id: string;
  at: string;
  request: string;
  summary: string;
  ok: boolean;
};

export type AuditEvent = {
  id: string;
  at: string;
  actor: string;
  action: string;
  result: string;
};

export type Policy = {
  activated: boolean;
  paused: boolean;
  disclose: boolean;
  canBook: boolean;
  canRemind: boolean;
  canInviteReviews: boolean;
  tone: string;
  greeting: string;
};

export type Subscription = {
  plan: "just_me" | "team";
  status: "trialing" | "active" | "cancelled";
  trialEndsAt: string;
  pricePence: number;
};

export type OnboardingStep =
  | "intro"
  | "business"
  | "place"
  | "phone"
  | "people"
  | "services"
  | "hours"
  | "rules"
  | "line"
  | "reviews"
  | "test"
  | "summary";

export type OnboardingService = {
  name: string;
  pricePence: number;
  durationMinutes: number;
};

export type Onboarding = {
  step: OnboardingStep;
  paused: boolean;
  messages: { id: string; role: "agent" | "owner"; body: string; createdAt: string }[];
  draft: {
    businessName: string;
    category: string;
    address: string;
    phone: string;
    ownerName: string;
    staffNames: string[];
    services: OnboardingService[];
    hours: WeeklyHours | null;
    rules: string;
    escalate: string;
    testLine: boolean;
    reviewLink: string;
    reviewsSkipped: boolean;
    tested: boolean;
  };
};

export type PendingOwner =
  | {
      kind: "block";
      staffId: string | null;
      start: string;
      end: string;
      reason: string;
      appointmentIds: string[];
      /** Albie has offered the affected customers other times and is waiting for them to move. */
      offered?: boolean;
    }
  | {
      kind: "book";
      customerId: string;
      serviceId: string;
      options: Slot[];
    }
  | {
      kind: "move";
      appointmentId: string;
      options: Slot[];
    }
  | null;

export type PriceChange = {
  id: string;
  serviceId: string;
  pricePence: number;
  effectiveAt: string;
  applied: boolean;
};

export type Slot = {
  start: string;
  end: string;
  staffId: string;
};

export type Store = {
  version: 1;
  business: Business;
  staff: Staff[];
  services: Service[];
  customers: Customer[];
  identities: Identity[];
  conversations: Conversation[];
  messages: Message[];
  appointments: Appointment[];
  events: AppointmentEvent[];
  blocks: TimeBlock[];
  notifications: Notification[];
  reviews: Review[];
  invitations: ReviewInvitation[];
  actions: AgentAction[];
  audit: AuditEvent[];
  policy: Policy;
  subscription: Subscription;
  onboarding: Onboarding;
  pending: PendingOwner;
  priceChanges: PriceChange[];
  idempotency: Record<string, { kind: string; id: string; reply?: string }>;
  /** Present when Albie is working for a wedding supplier (photographer, venue, MUA…). */
  vendor?: VendorData;
};

export type VendorPackage = {
  id: string;
  name: string;
  pricePence: number;
  includes: string;
  /** Price is per guest (caterers). */
  perHead?: boolean;
  /** Words in a couple's message that point to this package (a regex source). */
  match?: string;
  /** Weekdays this price applies to (venues price by day). */
  days?: number[];
  /** Most people included (make-up artists). */
  party?: number;
};

export type SupplierKind = "photographer" | "venue" | "caterer" | "mua" | "dj" | "planner";

export type VendorProfile = {
  kind: SupplierKind;
  label: string;
  owner: { name: string; pronoun: "she" | "he" };
  /** The meeting Albie books: a call, a viewing, a tasting, a trial. */
  meeting: { name: string; offer: string; minutes: number; pricePence: number; days: number[]; open: string; close: string };
  /** What Albie asks once the date is free, to work out which package fits. */
  ask: string;
  /** Weddings the supplier can take on one day. */
  perDay: number;
  capacity?: { seated: number; evening: number };
  travel?: string;
  faqs: { match: string; answer: string }[];
  portfolio: { match: string; answer: string };
  sample: { location: string; answer: string; review: string; question: string; opener: string };
};

export type EventDate = {
  date: string;
  status: "held" | "booked";
  customerId: string;
  /** Holds lapse on this day unless the owner confirms the booking. */
  holdUntil?: string;
  depositPence?: number;
  note: string;
};

export type Enquiry = {
  id: string;
  customerId: string;
  date?: string;
  location?: string;
  guests?: number;
  packageId?: string;
  /** People getting ready (make-up), when it matters. */
  party?: number;
  holdRequested?: boolean;
  stage: "new" | "quoted" | "call_booked" | "held" | "booked" | "lost";
  createdAt: string;
  updatedAt: string;
};

export type VendorData = {
  profile: VendorProfile;
  packages: VendorPackage[];
  dates: EventDate[];
  enquiries: Enquiry[];
};
