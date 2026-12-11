import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import express from 'express';
import {
  DEMO_SWITCHER_ALLOWED_EMAIL,
  isAdminUser,
  isAllowlistedDemoSwitcherUser,
  normalizeEmail,
  requireDemoSwitcherAuth,
  type AuthenticatedUser,
} from '../src/middleware/auth.ts';
import {
  clearAllDemoWorkspacesForTests,
  executeDemoWorkspaceAction,
  getOrCreateDemoWorkspace,
  resetDemoWorkspace,
  switchDemoWorkspaceRole,
} from '../src/services/demoWorkspaceService.ts';
import { apiRouter } from '../src/routes/api.ts';
import {
  _resetLoginOtpServiceForTests,
  issueServerLoginOtp,
  verifyServerLoginOtp,
} from '../src/services/loginOtpService.ts';

async function startTestServer(app: express.Express): Promise<{
  baseUrl: string;
  close: () => Promise<void>;
}> {
  return new Promise((resolve) => {
    const server = http.createServer(app);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address() as { port: number };
      resolve({
        baseUrl: `http://127.0.0.1:${addr.port}`,
        close: () =>
          new Promise<void>((done) => {
            server.close(() => done());
          }),
      });
    });
  });
}

test('1. Backend email normalization and exclusive allowlist checks', () => {
  assert.equal(DEMO_SWITCHER_ALLOWED_EMAIL, 'krtanushgupta@gmail.com');
  assert.equal(normalizeEmail('  KrTanushGupta@Gmail.COM  '), 'krtanushgupta@gmail.com');
  assert.equal(normalizeEmail(undefined), '');

  const allowlistedUser: AuthenticatedUser = {
    uid: 'uid_tanush',
    email: '  KrTanushGupta@Gmail.COM ',
    emailVerified: true,
    phoneNumber: '',
    authMode: 'firebase',
  };
  assert.equal(isAllowlistedDemoSwitcherUser(allowlistedUser), true);
  // Presentation/demo switcher must never elevate admin rights
  assert.equal(isAdminUser(allowlistedUser), false);

  const unverifiedSameEmail: AuthenticatedUser = {
    uid: 'uid_unverified',
    email: 'krtanushgupta@gmail.com',
    emailVerified: false,
    phoneNumber: '',
    authMode: 'firebase',
  };
  assert.equal(isAllowlistedDemoSwitcherUser(unverifiedSameEmail), false);

  const phoneSessionSameEmail: AuthenticatedUser = {
    uid: 'uid_phone',
    email: 'krtanushgupta@gmail.com',
    emailVerified: true,
    phoneNumber: '+917563965747',
    authMode: 'twilio_sms_otp',
  };
  assert.equal(isAllowlistedDemoSwitcherUser(phoneSessionSameEmail), false);

  const adminUser: AuthenticatedUser = {
    uid: 'uid_admin',
    email: 'tejalight234@gmail.com',
    emailVerified: true,
    phoneNumber: '',
    authMode: 'firebase',
  };
  assert.equal(isAdminUser(adminUser), true);
  assert.equal(isAllowlistedDemoSwitcherUser(adminUser), false);

  const otherGoogleUser: AuthenticatedUser = {
    uid: 'uid_other',
    email: 'worker.other@gmail.com',
    emailVerified: true,
    phoneNumber: '',
    authMode: 'firebase',
  };
  assert.equal(isAllowlistedDemoSwitcherUser(otherGoogleUser), false);
  assert.equal(isAdminUser(otherGoogleUser), false);
});

test('2. Real apiRouter blocks unauthenticated requests (401) and phone-OTP sessions (403) on demo workspace endpoints', async () => {
  _resetLoginOtpServiceForTests();
  clearAllDemoWorkspacesForTests();

  const app = express();
  app.use(express.json());
  app.use('/api', apiRouter);
  const { baseUrl, close } = await startTestServer(app);

  try {
    // Unauthenticated caller cannot access eligibility or demo workspace routes
    const unauthElig = await fetch(`${baseUrl}/api/demo-workspace/eligibility`);
    assert.equal(unauthElig.status, 401);

    const unauthState = await fetch(`${baseUrl}/api/demo-workspace/state`);
    assert.equal(unauthState.status, 401);

    // Issue a legitimate real phone-OTP session (normal login flow remains intact)
    const sendRes = await issueServerLoginOtp({
      phoneRaw: '+91 98111 22334',
      clientIp: '127.0.0.10',
      deliveryAdapter: async () => ({
        delivered: true,
        channel: 'twilio_sms',
        providerMessageId: 'SM_TEST_PHONE_LOGIN',
      }),
    });
    assert.equal(sendRes.ok, true);
    if (!sendRes.ok) return;

    // Extract code via testing helper or verify demo phone OTP path:
    const demoSend = await issueServerLoginOtp({
      phoneRaw: '+917563965747',
      clientIp: '127.0.0.11',
      demoPolicyOverride: {
        nodeEnv: 'development',
        enabled: true,
        demoPhoneNumber: '+917563965747',
        demoPhoneOtp: '789456',
      },
      deliveryAdapter: async () => ({
        delivered: true,
        channel: 'twilio_sms',
        providerMessageId: 'SM_TEST_DEMO_LOGIN',
      }),
    });
    assert.equal(demoSend.ok, true);
    if (!demoSend.ok) return;

    const verifyRes = verifyServerLoginOtp({
      sessionId: demoSend.sessionId,
      phoneRaw: '+917563965747',
      code: '789456',
      clientIp: '127.0.0.11',
    });
    assert.equal(verifyRes.verified, true);
    if (!verifyRes.verified) return;

    // Authenticated phone-OTP user gets allowed: false and 403 DEMO_SWITCHER_FORBIDDEN on every switcher endpoint
    const phoneElig = await fetch(`${baseUrl}/api/demo-workspace/eligibility`, {
      headers: { Authorization: `Bearer ${verifyRes.sessionToken}` },
    });
    assert.equal(phoneElig.status, 200);
    const phoneEligJson = (await phoneElig.json()) as { allowed: boolean; activeRole: unknown };
    assert.equal(phoneEligJson.allowed, false);
    assert.equal(phoneEligJson.activeRole, null);

    for (const reqSpec of [
      { method: 'GET', path: '/api/demo-workspace/state' },
      { method: 'POST', path: '/api/demo-workspace/switch-role', body: { role: 'builder' } },
      { method: 'POST', path: '/api/demo-workspace/actions', body: { action: 'createProject', payload: {} } },
      { method: 'POST', path: '/api/demo-workspace/reset' },
    ]) {
      const forbiddenRes: Response = await fetch(`${baseUrl}${reqSpec.path}`, {
        method: reqSpec.method,
        headers: {
          Authorization: `Bearer ${verifyRes.sessionToken}`,
          'Content-Type': 'application/json',
        },
        body: reqSpec.body ? JSON.stringify(reqSpec.body) : undefined,
      });
      assert.equal(forbiddenRes.status, 403, `${reqSpec.method} ${reqSpec.path} must return 403 for non-allowlisted user`);
      const errBody = (await forbiddenRes.json()) as { code?: string };
      assert.equal(errBody.code, 'DEMO_SWITCHER_FORBIDDEN');
    }
  } finally {
    await close();
  }
});

test('3. requireDemoSwitcherAuth allows only verified krtanushgupta@gmail.com and blocks other verified Google accounts + admin APIs', async () => {
  clearAllDemoWorkspacesForTests();

  const app = express();
  app.use(express.json());

  // Inject test caller identity cleanly to exercise requireDemoSwitcherAuth and admin checks on HTTP layer
  app.use((req, _res, next) => {
    const email = String(req.headers['x-test-email'] || '');
    const verified = req.headers['x-test-verified'] === 'true';
    const uid = String(req.headers['x-test-uid'] || 'test_uid');
    req.user = {
      uid,
      email,
      emailVerified: verified,
      phoneNumber: '',
      authMode: 'firebase',
    };
    next();
  });

  app.get('/api/demo-workspace/eligibility', (req, res) => {
    const allowed = isAllowlistedDemoSwitcherUser(req.user);
    if (!allowed) {
      res.json({ ok: true, allowed: false, activeRole: null });
      return;
    }
    const state = getOrCreateDemoWorkspace(req.user!.uid, req.user!.email);
    res.json({ ok: true, allowed: true, activeRole: state.activeRole });
  });
  app.get('/api/demo-workspace/state', requireDemoSwitcherAuth, (req, res) => {
    res.json({ ok: true, state: getOrCreateDemoWorkspace(req.user!.uid, req.user!.email) });
  });
  app.post('/api/demo-workspace/switch-role', requireDemoSwitcherAuth, (req, res) => {
    const role = (req.body as { role?: string }).role;
    if (role !== 'builder' && role !== 'contractor' && role !== 'worker') {
      res.status(400).json({ ok: false });
      return;
    }
    res.json({ ok: true, state: switchDemoWorkspaceRole(req.user!.uid, req.user!.email, role) });
  });
  app.get('/api/cash-payments/admin/transactions', (req, res) => {
    if (!isAdminUser(req.user)) {
      res.status(403).json({ ok: false, code: 'ADMIN_REQUIRED' });
      return;
    }
    res.json({ ok: true });
  });

  const { baseUrl, close } = await startTestServer(app);
  try {
    // Verified non-allowlisted Google account is denied switcher access
    const otherRes = await fetch(`${baseUrl}/api/demo-workspace/state`, {
      headers: {
        'x-test-uid': 'uid_other_google',
        'x-test-email': 'someone@gmail.com',
        'x-test-verified': 'true',
      },
    });
    assert.equal(otherRes.status, 403);

    // Allowlisted account with whitespace & mixed case succeeds across all 3 role switches repeatedly
    const allowHeaders = {
      'x-test-uid': 'uid_tanush_google',
      'x-test-email': '  KrTanushGupta@Gmail.COM ',
      'x-test-verified': 'true',
      'Content-Type': 'application/json',
    };

    const eligRes = await fetch(`${baseUrl}/api/demo-workspace/eligibility`, {
      headers: allowHeaders,
    });
    const eligData = (await eligRes.json()) as { allowed: boolean; activeRole: string };
    assert.equal(eligData.allowed, true);
    assert.equal(eligData.activeRole, 'builder');

    for (const role of ['contractor', 'worker', 'builder', 'worker', 'contractor', 'builder'] as const) {
      const switchRes = await fetch(`${baseUrl}/api/demo-workspace/switch-role`, {
        method: 'POST',
        headers: allowHeaders,
        body: JSON.stringify({ role }),
      });
      assert.equal(switchRes.status, 200);
      const body = (await switchRes.json()) as { state: { activeRole: string; ownerUid: string } };
      assert.equal(body.state.activeRole, role);
      assert.equal(body.state.ownerUid, 'uid_tanush_google');
    }

    // Allowlisted demo switcher user MUST NOT gain admin permissions
    const adminProbe = await fetch(`${baseUrl}/api/cash-payments/admin/transactions`, {
      headers: allowHeaders,
    });
    assert.equal(adminProbe.status, 403);
    const adminBody = (await adminProbe.json()) as { code: string };
    assert.equal(adminBody.code, 'ADMIN_REQUIRED');
  } finally {
    await close();
  }
});

test('4. Shared demo ecosystem synchronizes coherent changes across Builder, Contractor, and Worker without data leakage', () => {
  clearAllDemoWorkspacesForTests();
  const ownerUid = 'uid_tanush_123';
  const ownerEmail = 'krtanushgupta@gmail.com';

  const initial = getOrCreateDemoWorkspace(ownerUid, ownerEmail);
  assert.equal(initial.activeRole, 'builder');
  assert.ok(initial.projects.length >= 2);
  assert.ok(initial.contractors.length >= 2);
  assert.ok(initial.workers.length >= 3);

  // Separate user workspace remains completely isolated if ever instantiated
  const otherUid = 'uid_other_isolated';
  const otherWs = getOrCreateDemoWorkspace(otherUid, 'other@example.com');
  assert.notEqual(initial.builderUid, otherWs.builderUid);

  // 1) Builder creates a new site project
  const createdProj = executeDemoWorkspaceAction({
    ownerUid,
    ownerEmail,
    action: 'createProject',
    payload: {
      name: 'Metro Line Tower C',
      siteLocation: 'Lower Parel, Mumbai',
      siteCode: 'MLT-09',
      budgetInr: 25000000,
    },
  });
  const newProjectId = String((createdProj.result?.project as { id: string }).id);
  assert.ok(createdProj.state.projects.some((p) => p.id === newProjectId));
  // Isolated other workspace unaffected
  assert.equal(otherWs.projects.some((p) => p.id === newProjectId), false);

  // 2) Switch Builder -> Contractor: Contractor assigns Ramesh to the new project, marks shift, issues Sandbox OTP
  switchDemoWorkspaceRole(ownerUid, ownerEmail, 'contractor');
  const assignOut = executeDemoWorkspaceAction({
    ownerUid,
    ownerEmail,
    action: 'createSiteAssignment',
    payload: {
      projectId: newProjectId,
      workerId: `${ownerUid}::skilled`,
    },
  });
  const newAsgnId = String((assignOut.result?.assignment as { id: string }).id);

  const attOut = executeDemoWorkspaceAction({
    ownerUid,
    ownerEmail,
    action: 'createAttendanceRecord',
    payload: {
      assignmentId: newAsgnId,
      shiftType: 'Overtime',
      evidenceSource: 'Contractor',
    },
  });
  const newAttId = String((attOut.result?.attendance as { id: string; wageEarnedInr: number }).id);
  assert.equal((attOut.result?.attendance as { wageEarnedInr: number }).wageEarnedInr, 1425);

  const otpOut = executeDemoWorkspaceAction({
    ownerUid,
    ownerEmail,
    action: 'generateWorkOtp',
    payload: { workEventId: newAttId },
  });
  const otpId = String(otpOut.result?.otpId);
  const otpCode = String(otpOut.result?.demoSandboxCode);
  assert.match(otpCode, /^\d{6}$/);

  // 3) Switch Contractor -> Worker: Worker acknowledges assignment & verifies the Sandbox OTP
  switchDemoWorkspaceRole(ownerUid, ownerEmail, 'worker');
  executeDemoWorkspaceAction({
    ownerUid,
    ownerEmail,
    action: 'acknowledgeAssignment',
    payload: { assignmentId: newAsgnId },
  });
  const verifyOtpOut = executeDemoWorkspaceAction({
    ownerUid,
    ownerEmail,
    action: 'verifyWorkOtp',
    payload: {
      otpId,
      workEventId: newAttId,
      code: otpCode,
      gpsCoords: '19.01, 72.83',
    },
  });
  assert.equal((verifyOtpOut.result?.attendance as { otpVerified: boolean }).otpVerified, true);

  // Worker generates Cash OTP and files a dispute
  const cashOtpOut = executeDemoWorkspaceAction({
    ownerUid,
    ownerEmail,
    action: 'generateWorkerCashOtp',
    payload: { workerId: `${ownerUid}::skilled`, workerName: 'Ramesh Kumar Yadav' },
  });
  const cashCode = String((cashOtpOut.result?.otp as { code: string }).code);
  assert.match(cashCode, /^\d{6}$/);

  const dispOut = executeDemoWorkspaceAction({
    ownerUid,
    ownerEmail,
    action: 'createDisputeRecord',
    payload: {
      assignmentId: newAsgnId,
      category: 'Unpaid Wages',
      title: 'Evening concrete overtime awaiting settlement',
      description: 'Verified OTP on Metro Line Tower C; awaiting simulated release.',
      disputedAmountInr: 1425,
    },
  });
  const newDisputeId = String((dispOut.result?.dispute as { id: string }).id);

  // 4) Switch Worker -> Builder: Builder verifies/locks the attendance and completes Cash OTP payment
  const builderState = switchDemoWorkspaceRole(ownerUid, ownerEmail, 'builder');
  assert.equal(builderState.activeRole, 'builder');
  executeDemoWorkspaceAction({
    ownerUid,
    ownerEmail,
    action: 'builderReviewAttendance',
    payload: { attendanceId: newAttId, decision: 'Verified' },
  });

  const cashPayOut = executeDemoWorkspaceAction({
    ownerUid,
    ownerEmail,
    action: 'initiateCashPayment',
    payload: {
      workerId: `${ownerUid}::skilled`,
      workerName: 'Ramesh Kumar Yadav',
      siteId: newProjectId,
      siteName: 'Metro Line Tower C',
      amountInr: 1425,
      otpCode: cashCode,
    },
  });
  const cashTxId = String((cashPayOut.result?.transaction as { id: string }).id);

  // 5) Contractor responds to dispute & records isolated simulated wage payout; Builder resolves dispute; Worker confirms cash
  switchDemoWorkspaceRole(ownerUid, ownerEmail, 'contractor');
  executeDemoWorkspaceAction({
    ownerUid,
    ownerEmail,
    action: 'updateDisputeMediation',
    payload: {
      disputeId: newDisputeId,
      contractorResponse: 'Shift confirmed in site register; releasing simulated wage entry.',
    },
  });
  const simPayOut = executeDemoWorkspaceAction({
    ownerUid,
    ownerEmail,
    action: 'initiateDemoWagePayment',
    payload: { assignmentId: newAsgnId, amountInr: 1425 },
  });
  assert.equal(
    (simPayOut.result?.payment as { routeMode: string }).routeMode,
    'demo_simulated_settlement',
  );

  switchDemoWorkspaceRole(ownerUid, ownerEmail, 'builder');
  executeDemoWorkspaceAction({
    ownerUid,
    ownerEmail,
    action: 'updateDisputeMediation',
    payload: { disputeId: newDisputeId, status: 'Resolved' },
  });

  const finalState = switchDemoWorkspaceRole(ownerUid, ownerEmail, 'worker');
  executeDemoWorkspaceAction({
    ownerUid,
    ownerEmail,
    action: 'confirmCashPayment',
    payload: { transactionId: cashTxId },
  });

  // Verify shared consistency across the whole demo state
  const lockedShift = finalState.attendance.find((a) => a.id === newAttId);
  assert.equal(lockedShift?.locked, true);
  assert.equal(lockedShift?.status, 'Verified');

  const settledPayment = finalState.payments.find((p) => p.projectId === newProjectId);
  assert.equal(settledPayment?.status, 'Successful');
  assert.equal(settledPayment?.amountInr, 1425);

  const cashTx = finalState.cashTransactions.find((t) => t.id === cashTxId);
  assert.equal(cashTx?.status, 'CONFIRMED');

  const resolvedDispute = finalState.disputes.find((d) => d.id === newDisputeId);
  assert.equal(resolvedDispute?.status, 'Resolved');
  assert.ok(resolvedDispute?.contractorResponse?.includes('Shift confirmed'));

  // Reset restores baseline cleanly without logout
  const resetState = resetDemoWorkspace(ownerUid, ownerEmail);
  assert.equal(resetState.projects.some((p) => p.id === newProjectId), false);
  assert.equal(resetState.projects.length, 2);
});
