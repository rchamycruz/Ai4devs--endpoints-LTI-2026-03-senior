import request from 'supertest';
import { PrismaClient } from '@prisma/client';
import { app } from '../index';

const prisma = new PrismaClient();

// ─── Test-data IDs (populated in beforeAll, used in tests and cleanup) ────────
let candidateId: number;
let otherCandidateId: number;
let applicationId: number;
let otherApplicationId: number;
let stepOneId: number;
let stepTwoId: number;

// ─── Setup ─────────────────────────────────────────────────────────────────────
beforeAll(async () => {
    // Company
    const company = await prisma.company.create({
        data: { name: 'TEST_STAGE_COMPANY' },
    });

    // InterviewType
    const interviewType = await prisma.interviewType.create({
        data: { name: 'TEST_STAGE_Type', description: 'Stage integration test type' },
    });

    // InterviewFlow
    const flow = await prisma.interviewFlow.create({
        data: { description: 'TEST_STAGE_Flow' },
    });

    // InterviewSteps
    const stepOne = await prisma.interviewStep.create({
        data: {
            interviewFlowId: flow.id,
            interviewTypeId: interviewType.id,
            name: 'Initial Screen',
            orderIndex: 1,
        },
    });
    stepOneId = stepOne.id;

    const stepTwo = await prisma.interviewStep.create({
        data: {
            interviewFlowId: flow.id,
            interviewTypeId: interviewType.id,
            name: 'Technical Interview',
            orderIndex: 2,
        },
    });
    stepTwoId = stepTwo.id;

    // Position
    const position = await prisma.position.create({
        data: {
            companyId: company.id,
            interviewFlowId: flow.id,
            title: 'TEST_STAGE_Position',
            description: 'Stage integration test position',
            status: 'Open',
            isVisible: true,
            location: 'Remote',
            jobDescription: 'Stage integration test job description',
        },
    });

    // Candidates
    const candidate = await prisma.candidate.create({
        data: {
            firstName: 'Stage',
            lastName: 'Test',
            email: 'stage.test@stage.integration.test',
        },
    });
    candidateId = candidate.id;

    const otherCandidate = await prisma.candidate.create({
        data: {
            firstName: 'Other',
            lastName: 'Candidate',
            email: 'other.stage@stage.integration.test',
        },
    });
    otherCandidateId = otherCandidate.id;

    // Applications
    const application = await prisma.application.create({
        data: {
            positionId: position.id,
            candidateId: candidate.id,
            applicationDate: new Date(),
            currentInterviewStep: stepOne.id,
        },
    });
    applicationId = application.id;

    const otherApplication = await prisma.application.create({
        data: {
            positionId: position.id,
            candidateId: otherCandidate.id,
            applicationDate: new Date(),
            currentInterviewStep: stepOne.id,
        },
    });
    otherApplicationId = otherApplication.id;
});

// ─── Teardown ──────────────────────────────────────────────────────────────────
afterAll(async () => {
    const candidates = [candidateId, otherCandidateId];

    const apps = await prisma.application.findMany({
        where: { candidateId: { in: candidates } },
        select: { id: true },
    });
    const appIds = apps.map((a) => a.id);

    await prisma.interview.deleteMany({ where: { applicationId: { in: appIds } } });
    await prisma.application.deleteMany({ where: { id: { in: appIds } } });
    await prisma.candidate.deleteMany({ where: { id: { in: candidates } } });

    const positions = await prisma.position.findMany({
        where: { title: 'TEST_STAGE_Position' },
        select: { id: true },
    });
    await prisma.position.deleteMany({ where: { id: { in: positions.map((p) => p.id) } } });

    const steps = await prisma.interviewStep.findMany({
        where: { interviewFlow: { description: 'TEST_STAGE_Flow' } },
        select: { id: true },
    });
    await prisma.interviewStep.deleteMany({ where: { id: { in: steps.map((s) => s.id) } } });
    await prisma.interviewFlow.deleteMany({ where: { description: 'TEST_STAGE_Flow' } });
    await prisma.interviewType.deleteMany({ where: { name: 'TEST_STAGE_Type' } });
    await prisma.company.deleteMany({ where: { name: 'TEST_STAGE_COMPANY' } });

    await prisma.$disconnect();
});

// ─── Tests ─────────────────────────────────────────────────────────────────────
describe('PUT /candidates/:id/stage — integration', () => {
    it('should update currentInterviewStep successfully', async () => {
        // Reset to stepOne before this test
        await prisma.application.update({
            where: { id: applicationId },
            data: { currentInterviewStep: stepOneId },
        });

        const res = await request(app)
            .put(`/candidates/${candidateId}/stage`)
            .send({ applicationId, currentInterviewStep: stepTwoId })
            .expect(200);

        expect(res.body.currentInterviewStep).toBe(stepTwoId);
    });

    it('should return 400 when candidateId is not a number', async () => {
        await request(app)
            .put('/candidates/abc/stage')
            .send({ applicationId: 1, currentInterviewStep: 1 })
            .expect(400);
    });

    it('should return 400 when body is missing required fields', async () => {
        await request(app)
            .put(`/candidates/${candidateId}/stage`)
            .send({})
            .expect(400);
    });

    it('should return 400 when body fields are not integers', async () => {
        await request(app)
            .put(`/candidates/${candidateId}/stage`)
            .send({ applicationId: 'abc', currentInterviewStep: 'xyz' })
            .expect(400);
    });

    it('should return 404 when candidate does not exist', async () => {
        await request(app)
            .put('/candidates/999999/stage')
            .send({ applicationId, currentInterviewStep: stepOneId })
            .expect(404);
    });

    it('should return 404 when application does not belong to candidate', async () => {
        await request(app)
            .put(`/candidates/${candidateId}/stage`)
            .send({ applicationId: otherApplicationId, currentInterviewStep: stepOneId })
            .expect(404);
    });

    it('should return 404 when interviewStep does not exist', async () => {
        await request(app)
            .put(`/candidates/${candidateId}/stage`)
            .send({ applicationId, currentInterviewStep: 999999 })
            .expect(404);
    });

    it('should persist the change in the database', async () => {
        // Reset to stepOne
        await prisma.application.update({
            where: { id: applicationId },
            data: { currentInterviewStep: stepOneId },
        });

        await request(app)
            .put(`/candidates/${candidateId}/stage`)
            .send({ applicationId, currentInterviewStep: stepTwoId })
            .expect(200);

        const updated = await prisma.application.findUnique({ where: { id: applicationId } });
        expect(updated?.currentInterviewStep).toBe(stepTwoId);
    });
});
