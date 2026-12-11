import crypto from 'node:crypto';
import type {
  AccountRole,
  AgnesAuditLogRecord,
  AgnesCaseRecord,
  AgnesConversationMessageRecord,
  AgnesConversationRecord,
  AttendanceRecord,
  CashPaymentTransactionDto,
  ContractorProfile,
  DemoPersonaId,
  DisputeRecord,
  FeedbackCategory,
  FeedbackEntryRecord,
  MessageRecord,
  NotificationRecord,
  PaymentEvent,
  PaymentRecord,
  ProjectRecord,
  SiteAssignment,
  VerificationRecord,
  WorkerCategory,
  WorkerProfile,
  WorkRecord,
} from '../../../src/types/index.ts';

export interface DemoPendingWorkOtp {
  otpId: string;
  workEventId: string;
  workerId: string;
  workerName: string;
  assignmentId: string;
  projectId: string;
  projectName: string;
  dateKey: string;
  shiftType: AttendanceRecord['shiftType'];
  dailyWageInr: number;
  maskedDestination: string;
  codeHash: string;
  sandboxCodePreview: string;
  expiresAt: string;
  createdAt: string;
}

export interface DemoActiveCashOtp {
  otpId: string;
  workerId: string;
  workerName: string;
  code: string;
  createdAt: string;
  expiresAt: string;
}

export interface DemoWorkspaceState {
  ownerUid: string;
  ownerEmail: string;
  activeRole: AccountRole;
  activeWorkerPersona: 'skilled_worker' | 'dihadi_worker';
  builderUid: string;
  builderName: string;
  builderOrg: string;
  contractorUid: string;
  contractorName: string;
  contractorOrg: string;
  projects: ProjectRecord[];
  contractors: ContractorProfile[];
  workers: WorkerProfile[];
  assignments: SiteAssignment[];
  attendance: AttendanceRecord[];
  workRecords: WorkRecord[];
  payments: PaymentRecord[];
  paymentEvents: PaymentEvent[];
  disputes: DisputeRecord[];
  verifications: VerificationRecord[];
  messages: MessageRecord[];
  notifications: NotificationRecord[];
  agnesCases: AgnesCaseRecord[];
  agnesLogs: AgnesAuditLogRecord[];
  feedbackEntries: FeedbackEntryRecord[];
  pendingWorkOtps: Record<string, DemoPendingWorkOtp>;
  activeCashOtps: Record<string, DemoActiveCashOtp>;
  cashTransactions: CashPaymentTransactionDto[];
  agnesConversations: AgnesConversationRecord[];
  agnesConversationMessages: Record<string, AgnesConversationMessageRecord[]>;
  updatedAt: string;
}

export interface DemoWorkspaceActionResult {
  ok: true;
  state: DemoWorkspaceState;
  result?: Record<string, unknown>;
}

const demoWorkspaces = new Map<string, DemoWorkspaceState>();

function todayDateKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function offsetDateKey(daysDelta: number): string {
  const dt = new Date(Date.now() + daysDelta * 24 * 60 * 60 * 1000);
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function makeId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${crypto.randomBytes(3).toString('hex')}`;
}

function hashOtp(otpId: string, code: string): string {
  return crypto.createHash('sha256').update(`${otpId}:${code}`).digest('hex');
}

function clampText(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

function createSeedWorkspace(ownerUid: string, ownerEmail: string): DemoWorkspaceState {
  const today = todayDateKey();
  const yesterday = offsetDateKey(-1);
  const twoDaysAgo = offsetDateKey(-2);
  const nowIso = new Date().toISOString();

  const builderUid = `${ownerUid}::demo_builder`;
  const contractorUid = `${ownerUid}::demo_contractor`;
  const contractor2Uid = `${ownerUid}::demo_contractor_2`;
  const skilledWorkerUid = `${ownerUid}::skilled`;
  const skilledWorker2Uid = `${ownerUid}::skilled_2`;
  const dihadiWorkerUid = `${ownerUid}::dihadi`;

  const proj1Id = 'demo_proj_horizon';
  const proj2Id = 'demo_proj_greenfield';

  const asgn1Id = 'demo_asgn_ramesh';
  const asgn2Id = 'demo_asgn_sunil';
  const asgn3Id = 'demo_asgn_imran';

  const builderName = 'Rajeshwar Singhania';
  const builderOrg = 'Apex Infra & Urban Projects';
  const contractorName = 'Vikram Deshmukh';
  const contractorOrg = 'Deshmukh Civil & Structural Works';

  const projects: ProjectRecord[] = [
    {
      id: proj1Id,
      builderId: builderUid,
      builderName,
      name: 'Horizon Heights Tower B',
      siteLocation: 'Bandra-Kurla Annex, Mumbai',
      siteCode: 'CR-HTB-26',
      budgetInr: 45000000,
      progressPercent: 64,
      status: 'Active',
      contractorIds: [contractorUid],
      workerIds: [skilledWorkerUid, dihadiWorkerUid],
    },
    {
      id: proj2Id,
      builderId: builderUid,
      builderName,
      name: 'Greenfield Tech Park Block A',
      siteLocation: 'Whitefield Phase II, Bengaluru',
      siteCode: 'CR-GTP-14',
      budgetInr: 32000000,
      progressPercent: 41,
      status: 'Active',
      contractorIds: [contractorUid, contractor2Uid],
      workerIds: [skilledWorker2Uid],
    },
  ];

  const contractors: ContractorProfile[] = [
    {
      id: 'demo_ctr_1',
      userId: contractorUid,
      createdByUid: builderUid,
      builderId: builderUid,
      displayName: contractorName,
      firmName: contractorOrg,
      specialization: 'RCC Framing, Masonry & Finishing',
      isOpenForAssignment: true,
    },
    {
      id: 'demo_ctr_2',
      userId: contractor2Uid,
      createdByUid: builderUid,
      builderId: builderUid,
      displayName: 'Sandeep Patel',
      firmName: 'Patel MEP & Conduit Systems',
      specialization: 'Electrical, HVAC & Industrial Conduits',
      isOpenForAssignment: true,
    },
  ];

  const workers: WorkerProfile[] = [
    {
      id: 'demo_wrk_ramesh',
      userId: skilledWorkerUid,
      createdByUid: contractorUid,
      contractorId: contractorUid,
      builderId: builderUid,
      displayName: 'Ramesh Kumar Yadav',
      trade: 'Master Mason & Structural Tile Layer',
      workerCategory: 'skilled',
      skills: ['RCC Masonry', 'Level Plastering', 'Waterproofing', 'Granite Cladding'],
      experienceYears: 7,
      workProfileSummary:
        'Senior structural mason with 7+ years leading tower block core masonry & level finishing teams.',
      dailyWageInr: 950,
      verificationStatus: 'Verified',
      isOpenForAssignment: true,
    },
    {
      id: 'demo_wrk_sunil',
      userId: dihadiWorkerUid,
      createdByUid: contractorUid,
      contractorId: contractorUid,
      builderId: builderUid,
      displayName: 'Babu Lal (Dihadi Helper)',
      trade: 'Daily-Wage Dihadi Helper (Zero-Profile)',
      workerCategory: 'profileless_dihadi',
      skills: [],
      experienceYears: 0,
      workProfileSummary: '',
      dailyWageInr: 650,
      verificationStatus: 'Pending',
      isOpenForAssignment: true,
    },
    {
      id: 'demo_wrk_imran',
      userId: skilledWorker2Uid,
      createdByUid: contractorUid,
      contractorId: contractorUid,
      builderId: builderUid,
      displayName: 'Imran Ansari',
      trade: 'Senior Bar Bender & Steel Fixer',
      workerCategory: 'skilled',
      skills: ['Rebar Cage Fabrication', 'BBS Layout', 'Post-Tension Ducts'],
      experienceYears: 6,
      workProfileSummary: 'Certified bar bender handling slab reinforcement at Greenfield Tech Park.',
      dailyWageInr: 920,
      verificationStatus: 'Verified',
      isOpenForAssignment: true,
    },
  ];

  const assignments: SiteAssignment[] = [
    {
      id: asgn1Id,
      projectId: proj1Id,
      projectName: 'Horizon Heights Tower B',
      builderId: builderUid,
      contractorId: contractorUid,
      contractorName: contractorOrg,
      workerId: skilledWorkerUid,
      workerName: 'Ramesh Kumar Yadav',
      trade: 'Master Mason & Structural Tile Layer',
      dailyWageInr: 950,
      workerAcknowledged: true,
      status: 'Active',
    },
    {
      id: asgn2Id,
      projectId: proj1Id,
      projectName: 'Horizon Heights Tower B',
      builderId: builderUid,
      contractorId: contractorUid,
      contractorName: contractorOrg,
      workerId: dihadiWorkerUid,
      workerName: 'Babu Lal (Dihadi Helper)',
      trade: 'Daily-Wage Dihadi Helper (Zero-Profile)',
      dailyWageInr: 650,
      workerAcknowledged: true,
      status: 'Active',
    },
    {
      id: asgn3Id,
      projectId: proj2Id,
      projectName: 'Greenfield Tech Park Block A',
      builderId: builderUid,
      contractorId: contractorUid,
      contractorName: contractorOrg,
      workerId: skilledWorker2Uid,
      workerName: 'Imran Ansari',
      trade: 'Senior Bar Bender & Steel Fixer',
      dailyWageInr: 920,
      workerAcknowledged: false,
      status: 'Assigned',
    },
  ];

  const attendance: AttendanceRecord[] = [
    {
      id: 'demo_att_1',
      projectId: proj1Id,
      projectName: 'Horizon Heights Tower B',
      assignmentId: asgn1Id,
      builderId: builderUid,
      contractorId: contractorUid,
      workerId: skilledWorkerUid,
      workerName: 'Ramesh Kumar Yadav',
      dateKey: today,
      shiftType: 'Full Day',
      wageEarnedInr: 950,
      status: 'Marked',
      workerAcknowledged: true,
      otpVerified: false,
      gpsCoords: '19.0652, 72.8684',
      evidenceSource: 'Contractor',
      locked: false,
      recordedByUid: contractorUid,
    },
    {
      id: 'demo_att_2',
      projectId: proj1Id,
      projectName: 'Horizon Heights Tower B',
      assignmentId: asgn2Id,
      builderId: builderUid,
      contractorId: contractorUid,
      workerId: dihadiWorkerUid,
      workerName: 'Babu Lal (Dihadi Helper)',
      dateKey: today,
      shiftType: 'Full Day',
      wageEarnedInr: 650,
      status: 'OTP Confirmed',
      workerAcknowledged: true,
      otpVerified: true,
      otpAttestationHash: 'demo_sha256_otp_babu_today',
      gpsCoords: '19.0652, 72.8684',
      evidenceSource: 'Worker',
      locked: false,
      recordedByUid: contractorUid,
    },
    {
      id: 'demo_att_3',
      projectId: proj1Id,
      projectName: 'Horizon Heights Tower B',
      assignmentId: asgn1Id,
      builderId: builderUid,
      contractorId: contractorUid,
      workerId: skilledWorkerUid,
      workerName: 'Ramesh Kumar Yadav',
      dateKey: yesterday,
      shiftType: 'Overtime',
      wageEarnedInr: 1425,
      status: 'Verified',
      workerAcknowledged: true,
      otpVerified: true,
      otpAttestationHash: 'demo_sha256_otp_ramesh_yday',
      gpsCoords: '19.0652, 72.8684',
      evidenceSource: 'Builder',
      locked: true,
      recordedByUid: contractorUid,
    },
    {
      id: 'demo_att_4',
      projectId: proj1Id,
      projectName: 'Horizon Heights Tower B',
      assignmentId: asgn2Id,
      builderId: builderUid,
      contractorId: contractorUid,
      workerId: dihadiWorkerUid,
      workerName: 'Babu Lal (Dihadi Helper)',
      dateKey: yesterday,
      shiftType: 'Full Day',
      wageEarnedInr: 650,
      status: 'Verified',
      workerAcknowledged: true,
      otpVerified: true,
      otpAttestationHash: 'demo_sha256_otp_babu_yday',
      evidenceSource: 'Builder',
      locked: true,
      recordedByUid: contractorUid,
    },
    {
      id: 'demo_att_5',
      projectId: proj2Id,
      projectName: 'Greenfield Tech Park Block A',
      assignmentId: asgn3Id,
      builderId: builderUid,
      contractorId: contractorUid,
      workerId: skilledWorker2Uid,
      workerName: 'Imran Ansari',
      dateKey: twoDaysAgo,
      shiftType: 'Full Day',
      wageEarnedInr: 920,
      status: 'Verified',
      workerAcknowledged: true,
      otpVerified: true,
      evidenceSource: 'Builder',
      locked: true,
      recordedByUid: contractorUid,
    },
  ];

  const workRecords: WorkRecord[] = [
    {
      id: 'demo_wrkrec_1',
      projectId: proj1Id,
      projectName: 'Horizon Heights Tower B',
      assignmentId: asgn1Id,
      builderId: builderUid,
      contractorId: contractorUid,
      workerId: skilledWorkerUid,
      workerName: 'Ramesh Kumar Yadav',
      taskTitle: '14th Floor Shear Wall & Core Masonry Finishing',
      workSummary:
        'Completed AAC block masonry along Grid C–E with laser plumb check and curing mortar joints.',
      dateKey: today,
      agreedWageInr: 950,
      builderReviewStatus: 'Pending',
      workerAcknowledged: true,
      otpVerified: false,
    },
    {
      id: 'demo_wrkrec_2',
      projectId: proj1Id,
      projectName: 'Horizon Heights Tower B',
      assignmentId: asgn2Id,
      builderId: builderUid,
      contractorId: contractorUid,
      workerId: dihadiWorkerUid,
      workerName: 'Babu Lal (Dihadi Helper)',
      taskTitle: 'Cement & AAC Block Material Hoist Staging',
      workSummary: 'Completed vertical material staging and curing water line support on level 14.',
      dateKey: yesterday,
      agreedWageInr: 650,
      builderReviewStatus: 'Approved',
      workerAcknowledged: true,
      otpVerified: true,
    },
  ];

  const payments: PaymentRecord[] = [
    {
      id: 'demo_pay_1',
      internalPaymentId: 'BBPAY-DEMO-1001',
      razorpayOrderId: 'order_demo_rzp_1001',
      razorpayPaymentId: 'pay_demo_rzp_1001',
      workerId: skilledWorkerUid,
      workerName: 'Ramesh Kumar Yadav',
      contractorId: contractorUid,
      contractorName,
      builderId: builderUid,
      projectId: proj1Id,
      projectName: 'Horizon Heights Tower B',
      workRecordId: 'demo_wrkrec_1',
      amountInr: 1425,
      currency: 'INR',
      status: 'Successful',
      transactionReference: 'DEMO_SETTLED_1001',
      verificationHash: 'demo_hmac_verified_1001',
      routeMode: 'demo_simulated_settlement',
    },
    {
      id: 'demo_pay_2',
      internalPaymentId: 'BBPAY-DEMO-1002',
      razorpayOrderId: 'order_demo_rzp_1002',
      workerId: dihadiWorkerUid,
      workerName: 'Babu Lal (Dihadi Helper)',
      contractorId: contractorUid,
      contractorName,
      builderId: builderUid,
      projectId: proj1Id,
      projectName: 'Horizon Heights Tower B',
      workRecordId: 'demo_wrkrec_2',
      amountInr: 650,
      currency: 'INR',
      status: 'Processing',
      transactionReference: 'DEMO_PROCESSING_1002',
      routeMode: 'demo_simulated_settlement',
    },
  ];

  const paymentEvents: PaymentEvent[] = [
    {
      id: 'demo_pevt_1',
      paymentId: 'demo_pay_1',
      workerId: skilledWorkerUid,
      contractorId: contractorUid,
      builderId: builderUid,
      actorUid: contractorUid,
      eventType: 'DEMO_SETTLEMENT_RECONCILED',
      statusAfter: 'Successful',
      details: 'Isolated demo payout reconciled for Ramesh Kumar Yadav (Overtime shift ₹1,425).',
    },
    {
      id: 'demo_pevt_2',
      paymentId: 'demo_pay_2',
      workerId: dihadiWorkerUid,
      contractorId: contractorUid,
      builderId: builderUid,
      actorUid: contractorUid,
      eventType: 'DEMO_PAYOUT_QUEUED',
      statusAfter: 'Processing',
      details: 'Isolated demo settlement queued for Babu Lal (Daily-Wage Dihadi ₹650).',
    },
  ];

  const disputes: DisputeRecord[] = [
    {
      id: 'demo_disp_1',
      projectId: proj1Id,
      projectName: 'Horizon Heights Tower B',
      builderId: builderUid,
      contractorId: contractorUid,
      workerId: skilledWorkerUid,
      raisedByUid: skilledWorkerUid,
      raisedByName: 'Ramesh Kumar Yadav',
      category: 'Attendance Mismatch',
      title: '14th Floor Evening Pouring Shift Pending OTP Lock',
      description:
        'Logged 8-hour masonry finishing shift today; awaiting contractor 6-digit OTP verification and builder lock before weekly payout.',
      disputedAmountInr: 950,
      status: 'Open',
      requiresHumanReview: false,
    },
  ];

  const verifications: VerificationRecord[] = [
    {
      id: 'demo_ver_1',
      workerId: skilledWorkerUid,
      workerName: 'Ramesh Kumar Yadav',
      contractorId: contractorUid,
      documentType: 'e-Shram Card',
      maskedLast4: '4821',
      verificationMode: 'authorized_provider',
      status: 'Verified',
      agnesVisionNote: 'e-Shram skill card verified cleanly against construction trade registry.',
    },
  ];

  const messages: MessageRecord[] = [
    {
      id: 'demo_msg_1',
      projectId: proj1Id,
      senderId: builderUid,
      senderName: builderName,
      senderRole: 'builder',
      recipientId: contractorUid,
      recipientName: contractorName,
      body: 'Please verify Ramesh Yadav and Babu Lal today shifts via OTP before 6:30 PM so Tower B wage batch can be locked.',
    },
    {
      id: 'demo_msg_2',
      projectId: proj1Id,
      senderId: contractorUid,
      senderName: contractorName,
      senderRole: 'contractor',
      recipientId: builderUid,
      recipientName: builderName,
      body: 'Babu Lal OTP shift is confirmed. Ramesh Task Log for 14th Floor Core Masonry is submitted for your Builder review.',
    },
  ];

  const notifications: NotificationRecord[] = [
    {
      id: 'demo_notif_1',
      recipientId: builderUid,
      senderId: contractorUid,
      title: 'Pending Shift Verification · Horizon Heights',
      body: '2 shift & work records on CR-HTB-26 are awaiting Builder verification & wage lock.',
      category: 'Attendance',
      read: false,
    },
    {
      id: 'demo_notif_2',
      recipientId: contractorUid,
      senderId: skilledWorkerUid,
      title: 'Attendance Issue Raised · Ramesh Kumar Yadav',
      body: 'Today shift (₹950) needs Contractor OTP dispatch or Builder approval.',
      category: 'Dispute',
      read: false,
    },
    {
      id: 'demo_notif_3',
      recipientId: skilledWorkerUid,
      senderId: contractorUid,
      title: 'Wage Paid · ₹1,425 Reconciled',
      body: 'Overtime shift settlement (Ref: DEMO_SETTLED_1001) has been recorded in your ledger.',
      category: 'Payment',
      read: false,
    },
  ];

  const agnesCases: AgnesCaseRecord[] = [
    {
      id: 'demo_case_1',
      projectId: proj1Id,
      builderId: builderUid,
      contractorId: contractorUid,
      workerId: skilledWorkerUid,
      createdByUid: builderUid,
      caseType: 'Moderation',
      riskLevel: 'Low',
      category: 'Shift & Wage Compliance Scan',
      summary: 'Horizon Heights Tower B wage ledger reconciles cleanly; 1 pending shift awaits OTP.',
      recommendedAction: 'Dispatch 6-digit Work OTP or verify shift in Builder Approvals.',
      requiresHumanReview: false,
      status: 'Open',
    },
  ];

  const agnesLogs: AgnesAuditLogRecord[] = [
    {
      id: 'demo_alog_1',
      actorUid: builderUid,
      builderId: builderUid,
      contractorId: contractorUid,
      actionType: 'DEMO_WORKSPACE_BASELINE_AUDIT',
      summary: 'Initialized isolated shared demo ecosystem for Horizon Heights & Greenfield Tech Park.',
      requiresHumanReview: false,
    },
  ];

  const feedbackEntries: FeedbackEntryRecord[] = [
    {
      id: 'demo_fbk_1',
      authorUid: skilledWorkerUid,
      authorName: 'Ramesh Kumar Yadav',
      authorRole: 'worker',
      authorPersona: 'skilled_worker',
      projectId: proj1Id,
      projectName: 'Horizon Heights Tower B',
      category: 'Wage Fairness',
      rating: 5,
      comment: 'Overtime masonry wage was locked by Builder cleanly and paid without deductions.',
    },
  ];

  const cashTransactions: CashPaymentTransactionDto[] = [
    {
      id: 'demo_cash_tx_1',
      transactionReference: 'CASH-DEMO-8841',
      builderId: builderUid,
      builderName,
      workerId: dihadiWorkerUid,
      workerName: 'Babu Lal (Dihadi Helper)',
      maskedWorkerPhone: '+91******5747',
      siteId: proj1Id,
      siteName: 'Horizon Heights Tower B',
      amountInr: 650,
      paymentMethod: 'CASH',
      status: 'AWAITING_WORKER_CONFIRMATION',
      initiatedAt: nowIso,
      scheduledConfirmationAt: nowIso,
      responseDeadlineAt: new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString(),
      workerConfirmedAt: null,
      workerResponse: null,
      disputeReason: null,
      disputeId: null,
      disputeStatus: null,
      createdAt: nowIso,
      updatedAt: nowIso,
      notification: {
        id: 'demo_cash_notif_1',
        notificationType: 'DEMO_SANDBOX_REMINDER',
        scheduledAt: nowIso,
        sentAt: nowIso,
        deliveryStatus: 'SENT',
        twilioMessageSid: null,
        retryCount: 0,
        maxRetries: 0,
        nextRetryAt: null,
        lastError: null,
      },
    },
  ];

  return {
    ownerUid,
    ownerEmail,
    activeRole: 'builder',
    activeWorkerPersona: 'skilled_worker',
    builderUid,
    builderName,
    builderOrg,
    contractorUid,
    contractorName,
    contractorOrg,
    projects,
    contractors,
    workers,
    assignments,
    attendance,
    workRecords,
    payments,
    paymentEvents,
    disputes,
    verifications,
    messages,
    notifications,
    agnesCases,
    agnesLogs,
    feedbackEntries,
    pendingWorkOtps: {},
    activeCashOtps: {},
    cashTransactions,
    agnesConversations: [],
    agnesConversationMessages: {},
    updatedAt: nowIso,
  };
}

export function getOrCreateDemoWorkspace(ownerUid: string, ownerEmail: string): DemoWorkspaceState {
  const existing = demoWorkspaces.get(ownerUid);
  if (existing) {
    return existing;
  }
  const seeded = createSeedWorkspace(ownerUid, ownerEmail);
  demoWorkspaces.set(ownerUid, seeded);
  return seeded;
}

export function resetDemoWorkspace(ownerUid: string, ownerEmail: string): DemoWorkspaceState {
  const seeded = createSeedWorkspace(ownerUid, ownerEmail);
  demoWorkspaces.set(ownerUid, seeded);
  return seeded;
}

export function switchDemoWorkspaceRole(
  ownerUid: string,
  ownerEmail: string,
  role: AccountRole,
): DemoWorkspaceState {
  const ws = getOrCreateDemoWorkspace(ownerUid, ownerEmail);
  ws.activeRole = role;
  ws.updatedAt = new Date().toISOString();
  return ws;
}

export function clearAllDemoWorkspacesForTests(): void {
  demoWorkspaces.clear();
}

function getActiveWorkerUid(ws: DemoWorkspaceState): string {
  return ws.activeWorkerPersona === 'dihadi_worker'
    ? `${ws.ownerUid}::dihadi`
    : `${ws.ownerUid}::skilled`;
}

function getActiveWorkerName(ws: DemoWorkspaceState): string {
  const uid = getActiveWorkerUid(ws);
  return ws.workers.find((w) => w.userId === uid)?.displayName || 'Ramesh Kumar Yadav';
}

export function executeDemoWorkspaceAction(params: {
  ownerUid: string;
  ownerEmail: string;
  action: string;
  payload: Record<string, unknown>;
}): DemoWorkspaceActionResult {
  const { ownerUid, ownerEmail, action, payload } = params;
  const ws = getOrCreateDemoWorkspace(ownerUid, ownerEmail);
  const nowIso = new Date().toISOString();
  let result: Record<string, unknown> | undefined;

  switch (action) {
    case 'setWorkerPersona': {
      const persona = payload.persona === 'dihadi_worker' ? 'dihadi_worker' : 'skilled_worker';
      ws.activeWorkerPersona = persona;
      result = { persona };
      break;
    }

    case 'createProject': {
      const name = clampText(payload.name, 140);
      const siteLocation = clampText(payload.siteLocation, 200);
      const siteCode = clampText(payload.siteCode, 32).toUpperCase() || `SITE-${Date.now().toString().slice(-4)}`;
      const budgetInr = Math.max(1000, Math.round(Number(payload.budgetInr) || 10000000));
      if (!name || !siteLocation) {
        throw new Error('Project name and site location are required.');
      }
      const created: ProjectRecord = {
        id: makeId('demo_proj'),
        builderId: ws.builderUid,
        builderName: ws.builderName,
        name,
        siteLocation,
        siteCode,
        budgetInr,
        progressPercent: 5,
        status: 'Active',
        contractorIds: [ws.contractorUid],
        workerIds: [],
      };
      ws.projects.unshift(created);
      ws.notifications.unshift({
        id: makeId('demo_notif'),
        recipientId: ws.contractorUid,
        senderId: ws.builderUid,
        title: `New Site Assigned · ${created.name}`,
        body: `${created.siteCode} at ${created.siteLocation} is now visible in your Contractor operations.`,
        category: 'Attendance',
        read: false,
      });
      result = { project: created };
      break;
    }

    case 'updateProjectMeta': {
      const projectId = clampText(payload.projectId, 128);
      const project = ws.projects.find((p) => p.id === projectId);
      if (!project) throw new Error('Project not found in shared demo ecosystem.');
      if (typeof payload.progressPercent === 'number') {
        project.progressPercent = Math.max(0, Math.min(100, Math.round(payload.progressPercent)));
      }
      if (
        payload.status === 'Active' ||
        payload.status === 'On Hold' ||
        payload.status === 'Completed'
      ) {
        project.status = payload.status;
      }
      if (Array.isArray(payload.contractorIds)) {
        project.contractorIds = payload.contractorIds
          .filter((id): id is string => typeof id === 'string')
          .slice(0, 25);
      }
      result = { project };
      break;
    }

    case 'createManagedContractor': {
      const displayName = clampText(payload.displayName, 120);
      const firmName = clampText(payload.firmName, 160);
      const specialization = clampText(payload.specialization, 160) || 'Civil & RCC Structure';
      const linkProjectId = clampText(payload.linkProjectId, 128);
      if (!displayName || !firmName) {
        throw new Error('Contractor lead name and firm name are required.');
      }
      const contractorUserId = makeId('demo_ctr_uid');
      const created: ContractorProfile = {
        id: makeId('demo_ctr'),
        userId: contractorUserId,
        createdByUid: ws.builderUid,
        builderId: ws.builderUid,
        displayName,
        firmName,
        specialization,
        isOpenForAssignment: true,
      };
      ws.contractors.unshift(created);
      if (linkProjectId) {
        const proj = ws.projects.find((p) => p.id === linkProjectId);
        if (proj && !proj.contractorIds.includes(contractorUserId)) {
          proj.contractorIds.push(contractorUserId);
        }
      }
      result = { contractor: created };
      break;
    }

    case 'batchVerifyAndLockAttendance': {
      const ids = Array.isArray(payload.attendanceIds)
        ? payload.attendanceIds.filter((id): id is string => typeof id === 'string')
        : [];
      let count = 0;
      for (const att of ws.attendance) {
        if (ids.includes(att.id) && !att.locked) {
          att.status = 'Verified';
          att.locked = true;
          count += 1;
        }
      }
      result = { count };
      break;
    }

    case 'builderReviewAttendance': {
      const attId = clampText(payload.attendanceId, 128);
      const decision = payload.decision === 'Flagged' ? 'Flagged' : 'Verified';
      const rec = ws.attendance.find((a) => a.id === attId);
      if (!rec) throw new Error('Attendance record not found.');
      if (rec.locked) throw new Error('Shift is already wage-locked.');
      rec.status = decision;
      rec.locked = decision === 'Verified';
      ws.notifications.unshift({
        id: makeId('demo_notif'),
        recipientId: rec.workerId,
        senderId: ws.builderUid,
        title: `Shift ${decision} · ${rec.projectName}`,
        body:
          decision === 'Verified'
            ? `Builder verified & permanently locked ₹${rec.wageEarnedInr} for ${rec.dateKey}.`
            : `Builder flagged shift on ${rec.dateKey} for review.`,
        category: 'Attendance',
        read: false,
      });
      result = { attendance: rec };
      break;
    }

    case 'builderReviewWorkRecord': {
      const workId = clampText(payload.workRecordId, 128);
      const decision = payload.decision === 'Flagged' ? 'Flagged' : 'Approved';
      const discrepancyNote = clampText(payload.discrepancyNote, 400);
      const rec = ws.workRecords.find((w) => w.id === workId);
      if (!rec) throw new Error('Work record not found.');
      rec.builderReviewStatus = decision;
      if (discrepancyNote) rec.discrepancyNote = discrepancyNote;
      result = { workRecord: rec };
      break;
    }

    case 'builderFlagPaymentUnderReview': {
      const paymentId = clampText(payload.paymentId, 128);
      const pay = ws.payments.find((p) => p.id === paymentId);
      if (!pay) throw new Error('Payment record not found.');
      if (pay.status === 'Successful' || pay.status === 'Refunded') {
        throw new Error('Finalized payment cannot be modified.');
      }
      pay.status = 'Under Review';
      ws.paymentEvents.unshift({
        id: makeId('demo_pevt'),
        paymentId: pay.id,
        workerId: pay.workerId,
        contractorId: pay.contractorId,
        builderId: pay.builderId,
        actorUid: ws.builderUid,
        eventType: 'BUILDER_FLAGGED_UNDER_REVIEW',
        statusAfter: 'Under Review',
        details: `Builder flagged ${pay.internalPaymentId} for compliance verification.`,
      });
      result = { payment: pay };
      break;
    }

    case 'updateDisputeMediation': {
      const disputeId = clampText(payload.disputeId, 128);
      const dispute = ws.disputes.find((d) => d.id === disputeId);
      if (!dispute) throw new Error('Dispute record not found.');
      if (typeof payload.contractorResponse === 'string') {
        dispute.contractorResponse = clampText(payload.contractorResponse, 1500);
      }
      if (typeof payload.agnesSummary === 'string') {
        dispute.agnesSummary = clampText(payload.agnesSummary, 1500);
      }
      if (typeof payload.agnesRecommendation === 'string') {
        dispute.agnesRecommendation = clampText(payload.agnesRecommendation, 1500);
      }
      if (
        payload.status === 'Open' ||
        payload.status === 'Agnes Mediating' ||
        payload.status === 'Human Review Required' ||
        payload.status === 'Resolved'
      ) {
        dispute.status = payload.status;
      }
      if (typeof payload.requiresHumanReview === 'boolean') {
        dispute.requiresHumanReview = payload.requiresHumanReview;
      }
      result = { dispute };
      break;
    }

    case 'sendMessageRecord': {
      const projectId = clampText(payload.projectId, 128);
      const senderRole: AccountRole =
        payload.senderRole === 'builder' || payload.senderRole === 'contractor'
          ? payload.senderRole
          : ws.activeRole;
      const recipientId = clampText(payload.recipientId, 128);
      const recipientName = clampText(payload.recipientName, 120);
      const body = clampText(payload.body, 1500);
      if (!projectId || !body) throw new Error('Project and message text are required.');
      const msg: MessageRecord = {
        id: makeId('demo_msg'),
        projectId,
        senderId: senderRole === 'builder' ? ws.builderUid : ws.contractorUid,
        senderName: senderRole === 'builder' ? ws.builderName : ws.contractorName,
        senderRole,
        recipientId: recipientId || (senderRole === 'builder' ? ws.contractorUid : ws.builderUid),
        recipientName: recipientName || (senderRole === 'builder' ? ws.contractorName : ws.builderName),
        body,
      };
      ws.messages.push(msg);
      result = { message: msg };
      break;
    }

    case 'createManagedWorker': {
      const displayName = clampText(payload.displayName, 120);
      const workerCategory: WorkerCategory =
        payload.workerCategory === 'profileless_dihadi' ? 'profileless_dihadi' : 'skilled';
      const trade =
        workerCategory === 'profileless_dihadi'
          ? 'Daily-Wage Dihadi Helper (Zero-Profile)'
          : clampText(payload.trade, 120) || 'Masonry & Plastering';
      const dailyWageInr = Math.max(200, Math.min(25000, Math.round(Number(payload.dailyWageInr) || 850)));
      const skills = Array.isArray(payload.skills)
        ? payload.skills.filter((s): s is string => typeof s === 'string').slice(0, 15)
        : [];
      const experienceYears = workerCategory === 'profileless_dihadi' ? 0 : Math.max(0, Math.round(Number(payload.experienceYears) || 0));
      if (!displayName) throw new Error('Worker name is required.');
      const workerUserId = makeId('demo_wrk_uid');
      const created: WorkerProfile = {
        id: makeId('demo_wrk'),
        userId: workerUserId,
        createdByUid: ws.contractorUid,
        contractorId: ws.contractorUid,
        builderId: ws.projects[0]?.builderId || ws.builderUid,
        displayName,
        trade,
        workerCategory,
        skills,
        experienceYears,
        dailyWageInr,
        verificationStatus: 'Pending',
        isOpenForAssignment: true,
      };
      ws.workers.unshift(created);
      result = { worker: created };
      break;
    }

    case 'createSiteAssignment': {
      const projectId = clampText(payload.projectId, 128);
      const workerIdOrDocId = clampText(payload.workerId, 128);
      const project = ws.projects.find((p) => p.id === projectId);
      const worker = ws.workers.find((w) => w.userId === workerIdOrDocId || w.id === workerIdOrDocId);
      if (!project || !worker) throw new Error('Valid project and worker are required.');
      worker.contractorId = ws.contractorUid;
      worker.builderId = project.builderId;
      const existing = ws.assignments.find(
        (a) => a.projectId === project.id && a.workerId === worker.userId && a.status !== 'Completed',
      );
      if (existing) {
        result = { assignment: existing };
        break;
      }
      const created: SiteAssignment = {
        id: makeId('demo_asgn'),
        projectId: project.id,
        projectName: project.name,
        builderId: project.builderId,
        contractorId: ws.contractorUid,
        contractorName: ws.contractorOrg,
        workerId: worker.userId,
        workerName: worker.displayName,
        trade: worker.trade,
        dailyWageInr: worker.dailyWageInr,
        workerAcknowledged: false,
        status: 'Assigned',
      };
      ws.assignments.unshift(created);
      if (!project.workerIds.includes(worker.userId)) {
        project.workerIds.push(worker.userId);
      }
      ws.notifications.unshift({
        id: makeId('demo_notif'),
        recipientId: worker.userId,
        senderId: ws.contractorUid,
        title: `Assigned to ${project.name}`,
        body: `Daily wage ₹${worker.dailyWageInr}. Open Worker Dashboard to acknowledge your assignment.`,
        category: 'Attendance',
        read: false,
      });
      result = { assignment: created };
      break;
    }

    case 'createAttendanceRecord': {
      const assignmentId = clampText(payload.assignmentId, 128);
      const assignment = ws.assignments.find((a) => a.id === assignmentId);
      if (!assignment) throw new Error('Assignment not found.');
      const shiftType: AttendanceRecord['shiftType'] =
        payload.shiftType === 'Half Day' || payload.shiftType === 'Overtime'
          ? payload.shiftType
          : 'Full Day';
      const dateKey = clampText(payload.dateKey, 20) || todayDateKey();
      const evidenceSource: AttendanceRecord['evidenceSource'] =
        payload.evidenceSource === 'Worker' ? 'Worker' : 'Contractor';
      const multiplier = shiftType === 'Half Day' ? 0.5 : shiftType === 'Overtime' ? 1.5 : 1;
      const wageEarnedInr = Math.round((assignment.dailyWageInr || 0) * multiplier);
      const existingToday = ws.attendance.find(
        (a) => a.assignmentId === assignment.id && a.dateKey === dateKey,
      );
      if (existingToday) {
        if (existingToday.locked) {
          throw new Error('Attendance for this shift is already permanently wage-locked by the Builder.');
        }
        existingToday.shiftType = shiftType;
        existingToday.wageEarnedInr = wageEarnedInr;
        existingToday.evidenceSource = evidenceSource;
        result = { attendance: existingToday };
        break;
      }
      const created: AttendanceRecord = {
        id: makeId('demo_att'),
        projectId: assignment.projectId,
        projectName: assignment.projectName,
        assignmentId: assignment.id,
        builderId: assignment.builderId,
        contractorId: assignment.contractorId,
        workerId: assignment.workerId,
        workerName: assignment.workerName,
        dateKey,
        shiftType,
        wageEarnedInr,
        status: 'Marked',
        workerAcknowledged: evidenceSource === 'Worker',
        otpVerified: false,
        gpsCoords: clampText(payload.gpsCoords, 80) || '19.0652, 72.8684',
        evidenceSource,
        locked: false,
        recordedByUid: evidenceSource === 'Worker' ? assignment.workerId : ws.contractorUid,
      };
      ws.attendance.unshift(created);
      result = { attendance: created };
      break;
    }

    case 'generateWorkOtp': {
      const workEventId = clampText(payload.workEventId, 128);
      const rec = ws.attendance.find((a) => a.id === workEventId);
      if (!rec) throw new Error('Shift record not found for OTP generation.');
      if (rec.locked) throw new Error('Verified shift does not require a new OTP.');
      const otpId = makeId('demo_wotp');
      const code = String(crypto.randomInt(100000, 1000000));
      const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();
      const maskedDestination = '+91******5747 (Demo Sandbox)';
      ws.pendingWorkOtps[otpId] = {
        otpId,
        workEventId: rec.id,
        workerId: rec.workerId,
        workerName: rec.workerName,
        assignmentId: rec.assignmentId,
        projectId: rec.projectId,
        projectName: rec.projectName,
        dateKey: rec.dateKey,
        shiftType: rec.shiftType,
        dailyWageInr: rec.wageEarnedInr,
        maskedDestination,
        codeHash: hashOtp(otpId, code),
        sandboxCodePreview: code,
        expiresAt,
        createdAt: nowIso,
      };
      ws.notifications.unshift({
        id: makeId('demo_notif'),
        recipientId: rec.workerId,
        senderId: ws.contractorUid,
        title: `Sandbox Work OTP Issued · ${rec.projectName}`,
        body: `Demo Sandbox OTP ${code} (Ref: ${otpId}) — enter inside Worker Dashboard (no real SMS sent).`,
        category: 'Attendance',
        read: false,
      });
      result = {
        otpId,
        maskedDestination,
        expiresAt,
        provider: 'demo_sandbox_isolated',
        demoSandboxCode: code,
      };
      break;
    }

    case 'verifyWorkOtp': {
      const workEventId = clampText(payload.workEventId, 128);
      const otpId = clampText(payload.otpId, 128);
      const code = clampText(payload.code, 16);
      if (!/^\d{6}$/.test(code)) {
        throw new Error('Enter the complete 6-digit sandbox OTP code.');
      }
      const otpRecord =
        (otpId && ws.pendingWorkOtps[otpId]) ||
        Object.values(ws.pendingWorkOtps).find((p) => p.workEventId === workEventId);
      if (!otpRecord) {
        throw new Error('No pending sandbox OTP found for this shift. Generate a fresh OTP first.');
      }
      if (new Date(otpRecord.expiresAt).getTime() <= Date.now()) {
        delete ws.pendingWorkOtps[otpRecord.otpId];
        throw new Error('Sandbox OTP expired. Request a new code.');
      }
      if (hashOtp(otpRecord.otpId, code) !== otpRecord.codeHash) {
        throw new Error('Incorrect 6-digit sandbox OTP code.');
      }
      const rec = ws.attendance.find((a) => a.id === otpRecord.workEventId);
      if (!rec) throw new Error('Attendance record not found.');
      const attestationHash = crypto
        .createHash('sha256')
        .update(`demo:${otpRecord.otpId}:${rec.id}:${nowIso}`)
        .digest('hex');
      rec.otpVerified = true;
      rec.workerAcknowledged = true;
      rec.status = rec.locked ? 'Verified' : 'OTP Confirmed';
      rec.otpAttestationHash = attestationHash;
      if (typeof payload.gpsCoords === 'string' && payload.gpsCoords.trim()) {
        rec.gpsCoords = payload.gpsCoords.trim();
      }
      delete ws.pendingWorkOtps[otpRecord.otpId];
      result = { attestationHash, attendance: rec };
      break;
    }

    case 'createWorkRecord': {
      const assignmentId = clampText(payload.assignmentId, 128);
      const assignment = ws.assignments.find((a) => a.id === assignmentId);
      if (!assignment) throw new Error('Assignment not found.');
      const taskTitle = clampText(payload.taskTitle, 160);
      const workSummary = clampText(payload.workSummary, 1000);
      const agreedWageInr = Math.max(100, Math.round(Number(payload.agreedWageInr) || assignment.dailyWageInr));
      if (!taskTitle || !workSummary) {
        throw new Error('Task title and work summary are required.');
      }
      const created: WorkRecord = {
        id: makeId('demo_wrkrec'),
        projectId: assignment.projectId,
        projectName: assignment.projectName,
        assignmentId: assignment.id,
        builderId: assignment.builderId,
        contractorId: assignment.contractorId,
        workerId: assignment.workerId,
        workerName: assignment.workerName,
        taskTitle,
        workSummary,
        dateKey: clampText(payload.dateKey, 20) || todayDateKey(),
        agreedWageInr,
        builderReviewStatus: 'Pending',
        workerAcknowledged: false,
        otpVerified: false,
      };
      ws.workRecords.unshift(created);
      result = { workRecord: created };
      break;
    }

    case 'initiateDemoWagePayment': {
      const assignmentId = clampText(payload.assignmentId, 128);
      const assignment = ws.assignments.find((a) => a.id === assignmentId);
      const amountInr = Math.round(Number(payload.amountInr));
      if (!assignment || !Number.isFinite(amountInr) || amountInr < 1) {
        throw new Error('Select a valid assignment and positive INR amount.');
      }
      const paymentId = makeId('demo_pay');
      const suffix = Date.now().toString().slice(-6);
      const internalPaymentId = `BBPAY-DEMO-${suffix}`;
      const txRef = `DEMO_SIMULATED_${suffix}`;
      const created: PaymentRecord = {
        id: paymentId,
        internalPaymentId,
        razorpayOrderId: `demo_order_${suffix}`,
        razorpayPaymentId: `demo_pay_${suffix}`,
        workerId: assignment.workerId,
        workerName: assignment.workerName,
        contractorId: ws.contractorUid,
        contractorName: ws.contractorName,
        builderId: assignment.builderId,
        projectId: assignment.projectId,
        projectName: assignment.projectName,
        amountInr,
        currency: 'INR',
        status: 'Successful',
        transactionReference: txRef,
        verificationHash: `demo_hash_${suffix}`,
        routeMode: 'demo_simulated_settlement',
      };
      ws.payments.unshift(created);
      ws.paymentEvents.unshift({
        id: makeId('demo_pevt'),
        paymentId,
        workerId: assignment.workerId,
        contractorId: ws.contractorUid,
        builderId: assignment.builderId,
        actorUid: ws.contractorUid,
        eventType: 'DEMO_SIMULATED_SETTLEMENT',
        statusAfter: 'Successful',
        details: `Simulated demo wage settlement ₹${amountInr} to ${assignment.workerName} (No live Razorpay transaction triggered).`,
      });
      ws.notifications.unshift({
        id: makeId('demo_notif'),
        recipientId: assignment.workerId,
        senderId: ws.contractorUid,
        title: `Demo Wage Recorded · ₹${amountInr}`,
        body: `Simulated demo payout (${txRef}) recorded cleanly for ${assignment.projectName}.`,
        category: 'Payment',
        read: false,
      });
      result = { payment: created };
      break;
    }

    case 'updateSkilledWorkerProfile': {
      const targetWorkerUid = getActiveWorkerUid(ws);
      const worker = ws.workers.find((w) => w.userId === targetWorkerUid);
      if (!worker) throw new Error('Worker profile not found in shared demo workspace.');
      worker.trade = clampText(payload.trade, 120) || worker.trade;
      worker.skills = Array.isArray(payload.skills)
        ? payload.skills.filter((s): s is string => typeof s === 'string').slice(0, 15)
        : worker.skills;
      if (typeof payload.experienceYears === 'number') {
        worker.experienceYears = Math.max(0, Math.round(payload.experienceYears));
      }
      worker.workProfileSummary = clampText(payload.workProfileSummary, 600);
      if (typeof payload.dailyWageInr === 'number' && payload.dailyWageInr >= 200) {
        worker.dailyWageInr = Math.round(payload.dailyWageInr);
      }
      for (const a of ws.assignments) {
        if (a.workerId === targetWorkerUid) {
          a.trade = worker.trade;
          a.dailyWageInr = worker.dailyWageInr;
        }
      }
      result = { worker };
      break;
    }

    case 'acknowledgeAssignment': {
      const assignmentId = clampText(payload.assignmentId, 128);
      const assignment = ws.assignments.find((a) => a.id === assignmentId);
      if (!assignment) throw new Error('Assignment not found.');
      assignment.workerAcknowledged = true;
      assignment.status = 'Active';
      result = { assignment };
      break;
    }

    case 'workerAcknowledgeAttendance': {
      const attId = clampText(payload.attendanceId, 128);
      const rec = ws.attendance.find((a) => a.id === attId);
      if (!rec) throw new Error('Attendance record not found.');
      rec.workerAcknowledged = true;
      if (typeof payload.gpsCoords === 'string' && payload.gpsCoords.trim()) {
        rec.gpsCoords = payload.gpsCoords.trim();
      }
      result = { attendance: rec };
      break;
    }

    case 'submitDemoVerification': {
      const targetWorkerUid = getActiveWorkerUid(ws);
      const worker = ws.workers.find((w) => w.userId === targetWorkerUid);
      const documentType: VerificationRecord['documentType'] =
        payload.documentType === 'Voter ID' ||
        payload.documentType === 'e-Shram Card' ||
        payload.documentType === 'PAN'
          ? payload.documentType
          : 'Aadhaar (eKYC Ref)';
      const maskedLast4 = clampText(payload.maskedLast4, 4);
      if (!/^\d{4}$/.test(maskedLast4)) {
        throw new Error('Provide the last 4 digits only.');
      }
      const ver: VerificationRecord = {
        id: makeId('demo_ver'),
        workerId: targetWorkerUid,
        workerName: worker?.displayName || getActiveWorkerName(ws),
        contractorId: ws.contractorUid,
        documentType,
        maskedLast4,
        verificationMode: 'dev_mock_otp',
        status: 'Under Review',
        agnesVisionNote: 'Isolated demo verification submitted cleanly without external KYC/SMS.',
      };
      ws.verifications.unshift(ver);
      if (worker) worker.verificationStatus = 'Under Review';
      result = { verification: ver };
      break;
    }

    case 'createDisputeRecord': {
      const assignmentId = clampText(payload.assignmentId, 128);
      const assignment =
        ws.assignments.find((a) => a.id === assignmentId) ||
        ws.assignments.find((a) => a.workerId === getActiveWorkerUid(ws));
      if (!assignment) throw new Error('Active assignment not found for filing dispute.');
      const title = clampText(payload.title, 160);
      const description = clampText(payload.description, 1500);
      const category: DisputeRecord['category'] =
        payload.category === 'Attendance Mismatch' ||
        payload.category === 'Work Proof Conflict' ||
        payload.category === 'Other'
          ? payload.category
          : 'Unpaid Wages';
      const disputedAmountInr = Math.max(0, Math.round(Number(payload.disputedAmountInr) || 0));
      if (!title || !description) throw new Error('Dispute title and description are required.');
      const created: DisputeRecord = {
        id: makeId('demo_disp'),
        projectId: assignment.projectId,
        projectName: assignment.projectName,
        builderId: assignment.builderId,
        contractorId: assignment.contractorId,
        workerId: assignment.workerId,
        raisedByUid: assignment.workerId,
        raisedByName: assignment.workerName,
        category,
        title,
        description,
        disputedAmountInr,
        status: 'Open',
        requiresHumanReview: false,
      };
      ws.disputes.unshift(created);
      ws.notifications.unshift({
        id: makeId('demo_notif'),
        recipientId: assignment.contractorId,
        senderId: assignment.workerId,
        title: `New Dispute · ${assignment.workerName}`,
        body: `${created.title} (₹${created.disputedAmountInr}) — reviewable in Contractor & Builder dashboards.`,
        category: 'Dispute',
        read: false,
      });
      result = { dispute: created };
      break;
    }

    case 'markNotificationRead': {
      const notificationId = clampText(payload.notificationId, 128);
      const notif = ws.notifications.find((n) => n.id === notificationId);
      if (notif) notif.read = true;
      result = { ok: true };
      break;
    }

    case 'createFeedbackEntry': {
      const authorRole: AccountRole =
        payload.authorRole === 'builder' || payload.authorRole === 'contractor'
          ? payload.authorRole
          : 'worker';
      const authorPersona: DemoPersonaId =
        payload.authorPersona === 'builder' ||
        payload.authorPersona === 'contractor' ||
        payload.authorPersona === 'dihadi_worker'
          ? payload.authorPersona
          : 'skilled_worker';
      const category = (clampText(payload.category, 60) || 'Wage Fairness') as FeedbackCategory;
      const rating = Math.max(1, Math.min(5, Math.round(Number(payload.rating) || 5)));
      const comment = clampText(payload.comment, 600);
      if (comment.length < 5) throw new Error('Enter at least 5 characters of feedback.');
      const created: FeedbackEntryRecord = {
        id: makeId('demo_fbk'),
        authorUid:
          authorRole === 'builder'
            ? ws.builderUid
            : authorRole === 'contractor'
              ? ws.contractorUid
              : getActiveWorkerUid(ws),
        authorName: clampText(payload.authorName, 120) || 'Demo User',
        authorRole,
        authorPersona,
        projectId: clampText(payload.projectId, 128),
        projectName: clampText(payload.projectName, 140),
        category,
        rating,
        comment,
      };
      ws.feedbackEntries.unshift(created);
      result = { entry: created };
      break;
    }

    case 'saveAgnesCaseAndAudit': {
      const role: AccountRole =
        payload.role === 'builder' || payload.role === 'contractor' ? payload.role : 'worker';
      const caseType: AgnesCaseRecord['caseType'] =
        payload.caseType === 'Vision' || payload.caseType === 'Mediation'
          ? payload.caseType
          : 'Moderation';
      const riskLevel: AgnesCaseRecord['riskLevel'] =
        payload.riskLevel === 'Critical' ||
        payload.riskLevel === 'High' ||
        payload.riskLevel === 'Medium'
          ? payload.riskLevel
          : 'Low';
      const summary = clampText(payload.summary, 1500);
      const recommendedAction = clampText(payload.recommendedAction, 1000);
      const category = clampText(payload.category, 120) || 'Compliance Scan';
      const requiresHumanReview = Boolean(payload.requiresHumanReview);
      const createdCase: AgnesCaseRecord = {
        id: makeId('demo_case'),
        createdByUid: ownerUid,
        builderId: role === 'builder' ? ws.builderUid : '',
        contractorId: role === 'contractor' ? ws.contractorUid : '',
        workerId: role === 'worker' ? getActiveWorkerUid(ws) : '',
        caseType,
        riskLevel,
        category,
        summary,
        recommendedAction,
        requiresHumanReview,
        status: requiresHumanReview ? 'Under Human Review' : 'Open',
      };
      ws.agnesCases.unshift(createdCase);
      ws.agnesLogs.unshift({
        id: makeId('demo_alog'),
        actorUid: ownerUid,
        actionType: `DEMO_${caseType.toUpperCase()}_LOG`,
        summary,
        requiresHumanReview,
      });
      result = { agnesCase: createdCase };
      break;
    }

    case 'createAgnesConversation': {
      const role: AccountRole =
        payload.role === 'builder' || payload.role === 'contractor' ? payload.role : 'worker';
      const title = clampText(payload.title, 120) || 'New Agnes Conversation';
      const conv: AgnesConversationRecord = {
        id: makeId('demo_aconv'),
        ownerUid,
        role,
        title,
        lastMessagePreview: '',
        messageCount: 0,
        archived: false,
      };
      ws.agnesConversations.unshift(conv);
      ws.agnesConversationMessages[conv.id] = [];
      result = { conversation: conv };
      break;
    }

    case 'appendAgnesConversationMessage': {
      const conversationId = clampText(payload.conversationId, 128);
      const conv = ws.agnesConversations.find((c) => c.id === conversationId);
      if (!conv) throw new Error('Agnes conversation not found.');
      const sender = payload.sender === 'agnes' ? 'agnes' : 'user';
      const text = clampText(payload.text, 4000);
      const msg: AgnesConversationMessageRecord = {
        id: makeId('demo_amsg'),
        conversationId,
        ownerUid,
        sender,
        text,
        model: clampText(payload.model, 80) || undefined,
        provider: 'agnes',
        toolsUsed: Array.isArray(payload.toolsUsed)
          ? payload.toolsUsed.filter((t): t is string => typeof t === 'string')
          : undefined,
      };
      if (!ws.agnesConversationMessages[conversationId]) {
        ws.agnesConversationMessages[conversationId] = [];
      }
      ws.agnesConversationMessages[conversationId].push(msg);
      conv.messageCount = ws.agnesConversationMessages[conversationId].length;
      conv.lastMessagePreview = text.replace(/\s+/g, ' ').slice(0, 240);
      if (typeof payload.nextTitle === 'string' && payload.nextTitle.trim()) {
        conv.title = clampText(payload.nextTitle, 120);
      }
      result = { message: msg, conversation: conv };
      break;
    }

    case 'archiveAgnesConversation': {
      const conversationId = clampText(payload.conversationId, 128);
      const conv = ws.agnesConversations.find((c) => c.id === conversationId);
      if (conv) conv.archived = true;
      result = { archived: true };
      break;
    }

    case 'generateWorkerCashOtp': {
      const workerId = clampText(payload.workerId, 128) || getActiveWorkerUid(ws);
      const workerName = clampText(payload.workerName, 120) || getActiveWorkerName(ws);
      const otpId = makeId('demo_cotp');
      const code = String(crypto.randomInt(100000, 1000000));
      const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();
      const otp: DemoActiveCashOtp = {
        otpId,
        workerId,
        workerName,
        code,
        createdAt: nowIso,
        expiresAt,
      };
      ws.activeCashOtps[workerId] = otp;
      result = {
        otp: {
          ok: true,
          otpId,
          workerId,
          workerName,
          code,
          status: 'ACTIVE',
          createdAt: nowIso,
          expiresAt,
          ttlSeconds: 600,
        },
      };
      break;
    }

    case 'initiateCashPayment': {
      const workerId = clampText(payload.workerId, 128);
      const workerName = clampText(payload.workerName, 120);
      const siteId = clampText(payload.siteId, 128);
      const siteName = clampText(payload.siteName, 140) || 'Horizon Heights Tower B';
      const amountInr = Math.round(Number(payload.amountInr));
      const otpCode = clampText(payload.otpCode, 10);
      if (!workerId || !Number.isFinite(amountInr) || amountInr <= 0) {
        throw new Error('Valid worker and cash amount greater than zero are required.');
      }
      const activeOtp = ws.activeCashOtps[workerId];
      if (!activeOtp || new Date(activeOtp.expiresAt).getTime() <= Date.now()) {
        throw new Error('No active Cash OTP found for this worker. Ask the worker to generate one in Worker Dashboard.');
      }
      if (activeOtp.code !== otpCode) {
        throw new Error('Cash OTP does not match the live worker code.');
      }
      delete ws.activeCashOtps[workerId];
      const txId = makeId('demo_cash_tx');
      const txRef = `CASH-DEMO-${Date.now().toString().slice(-4)}`;
      const tx: CashPaymentTransactionDto = {
        id: txId,
        transactionReference: txRef,
        builderId: ws.builderUid,
        builderName: ws.builderName,
        workerId,
        workerName: workerName || activeOtp.workerName,
        maskedWorkerPhone: '+91******5747 (Demo)',
        siteId: siteId || ws.projects[0]?.id || 'demo_proj_horizon',
        siteName,
        amountInr,
        paymentMethod: 'CASH',
        status: 'AWAITING_WORKER_CONFIRMATION',
        initiatedAt: nowIso,
        scheduledConfirmationAt: nowIso,
        responseDeadlineAt: new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString(),
        workerConfirmedAt: null,
        workerResponse: null,
        disputeReason: null,
        disputeId: null,
        disputeStatus: null,
        createdAt: nowIso,
        updatedAt: nowIso,
        notification: {
          id: makeId('demo_cash_notif'),
          notificationType: 'DEMO_SANDBOX_CONFIRMATION',
          scheduledAt: nowIso,
          sentAt: nowIso,
          deliveryStatus: 'SENT',
          twilioMessageSid: null,
          retryCount: 0,
          maxRetries: 0,
          nextRetryAt: null,
          lastError: null,
        },
      };
      ws.cashTransactions.unshift(tx);
      result = {
        message: 'Cash OTP verified in isolated demo workspace (no SMS or real funds triggered).',
        transaction: tx,
      };
      break;
    }

    case 'confirmCashPayment': {
      const txId = clampText(payload.transactionId, 128);
      const tx = ws.cashTransactions.find((t) => t.id === txId);
      if (!tx) throw new Error('Cash transaction not found.');
      tx.status = 'CONFIRMED';
      tx.workerResponse = 'RECEIVED';
      tx.workerConfirmedAt = nowIso;
      tx.updatedAt = nowIso;
      result = { message: 'Demo cash payment marked CONFIRMED.', transaction: tx };
      break;
    }

    case 'disputeCashPayment': {
      const txId = clampText(payload.transactionId, 128);
      const reason = clampText(payload.reason, 500) || 'Worker reported cash payment was not received.';
      const tx = ws.cashTransactions.find((t) => t.id === txId);
      if (!tx) throw new Error('Cash transaction not found.');
      tx.status = 'DISPUTED';
      tx.workerResponse = 'NOT_RECEIVED';
      tx.disputeReason = reason;
      tx.disputeId = makeId('demo_cash_disp');
      tx.disputeStatus = 'OPEN';
      tx.workerConfirmedAt = nowIso;
      tx.updatedAt = nowIso;
      result = { message: 'Demo cash payment flagged DISPUTED for Builder review.', transaction: tx };
      break;
    }

    default:
      throw new Error(`Unsupported demo workspace action: ${action}`);
  }

  ws.updatedAt = nowIso;
  return { ok: true, state: ws, result };
}
