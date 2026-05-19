import request from 'supertest';
import { PrismaClient } from '@prisma/client';
import { app } from '../index';

const prisma = new PrismaClient();

// ─── Test-data IDs (populated in beforeAll, used in tests and cleanup) ────────
let positionWithCandidatesId: number;
let positionEmptyId: number;
let candidateAlbertId: number;
let candidateMariaId: number;
let candidateNoScoresId: number;

// ─── Setup ─────────────────────────────────────────────────────────────────────
beforeAll(async () => {
    // Company
    const company = await prisma.company.create({
        data: { name: 'TEST_COMPANY_INTEGRATION' },
    });

    // InterviewType
    const interviewType = await prisma.interviewType.create({
        data: { name: 'TEST_Technical', description: 'Integration test type' },
    });

    // InterviewFlow
    const flow = await prisma.interviewFlow.create({
        data: { description: 'TEST_Integration flow' },
    });

    // InterviewSteps
    const stepTechnical = await prisma.interviewStep.create({
        data: {
            interviewFlowId: flow.id,
            interviewTypeId: interviewType.id,
            name: 'Technical Interview',
            orderIndex: 1,
        },
    });
    const stepHR = await prisma.interviewStep.create({
        data: {
            interviewFlowId: flow.id,
            interviewTypeId: interviewType.id,
            name: 'HR Interview',
            orderIndex: 2,
        },
    });

    // Employee (needed for Interview records)
    const employee = await prisma.employee.create({
        data: {
            companyId: company.id,
            name: 'TEST_Interviewer',
            email: 'test.interviewer@integration.test',
            role: 'Interviewer',
        },
    });

    // Positions
    const positionWithCandidates = await prisma.position.create({
        data: {
            companyId: company.id,
            interviewFlowId: flow.id,
            title: 'TEST_Software Engineer',
            description: 'Integration test position',
            status: 'Open',
            isVisible: true,
            location: 'Remote',
            jobDescription: 'Integration test job description',
        },
    });
    positionWithCandidatesId = positionWithCandidates.id;

    const positionEmpty = await prisma.position.create({
        data: {
            companyId: company.id,
            interviewFlowId: flow.id,
            title: 'TEST_Empty Position',
            description: 'Integration test empty position',
            status: 'Open',
            isVisible: true,
            location: 'Remote',
            jobDescription: 'No candidates applied',
        },
    });
    positionEmptyId = positionEmpty.id;

    // Candidates
    const candidateAlbert = await prisma.candidate.create({
        data: {
            firstName: 'Albert',
            lastName: 'Integration',
            email: 'albert.integration@test.com',
        },
    });
    candidateAlbertId = candidateAlbert.id;

    const candidateMaria = await prisma.candidate.create({
        data: {
            firstName: 'Maria',
            lastName: 'Integration',
            email: 'maria.integration@test.com',
        },
    });
    candidateMariaId = candidateMaria.id;

    const candidateNoScores = await prisma.candidate.create({
        data: {
            firstName: 'NoScores',
            lastName: 'Integration',
            email: 'noscores.integration@test.com',
        },
    });
    candidateNoScoresId = candidateNoScores.id;

    // Applications
    const appAlbert = await prisma.application.create({
        data: {
            positionId: positionWithCandidatesId,
            candidateId: candidateAlbertId,
            applicationDate: new Date(),
            currentInterviewStep: stepTechnical.id,
        },
    });

    const appMaria = await prisma.application.create({
        data: {
            positionId: positionWithCandidatesId,
            candidateId: candidateMariaId,
            applicationDate: new Date(),
            currentInterviewStep: stepHR.id,
        },
    });

    await prisma.application.create({
        data: {
            positionId: positionWithCandidatesId,
            candidateId: candidateNoScoresId,
            applicationDate: new Date(),
            currentInterviewStep: stepTechnical.id,
        },
    });

    // Interviews — Albert: scores 8 y 7 → avg 7.5
    await prisma.interview.createMany({
        data: [
            {
                applicationId: appAlbert.id,
                interviewStepId: stepTechnical.id,
                employeeId: employee.id,
                interviewDate: new Date(),
                score: 8,
            },
            {
                applicationId: appAlbert.id,
                interviewStepId: stepTechnical.id,
                employeeId: employee.id,
                interviewDate: new Date(),
                score: 7,
            },
        ],
    });

    // Interviews — Maria: scores 9, 6, 8 → avg 7.67
    await prisma.interview.createMany({
        data: [
            {
                applicationId: appMaria.id,
                interviewStepId: stepHR.id,
                employeeId: employee.id,
                interviewDate: new Date(),
                score: 9,
            },
            {
                applicationId: appMaria.id,
                interviewStepId: stepHR.id,
                employeeId: employee.id,
                interviewDate: new Date(),
                score: 6,
            },
            {
                applicationId: appMaria.id,
                interviewStepId: stepHR.id,
                employeeId: employee.id,
                interviewDate: new Date(),
                score: 8,
            },
        ],
    });

    // NoScores — no Interview records (averageScore = null)
});

// ─── Teardown ──────────────────────────────────────────────────────────────────
afterAll(async () => {
    // Delete in FK-safe order: Interview → Application → Candidate / Position
    // → InterviewStep → InterviewFlow → InterviewType → Employee → Company

    const candidates = [candidateAlbertId, candidateMariaId, candidateNoScoresId];
    const positions = [positionWithCandidatesId, positionEmptyId];

    // Interviews linked to our applications
    const apps = await prisma.application.findMany({
        where: { candidateId: { in: candidates } },
        select: { id: true },
    });
    const appIds = apps.map((a) => a.id);

    await prisma.interview.deleteMany({ where: { applicationId: { in: appIds } } });
    await prisma.application.deleteMany({ where: { id: { in: appIds } } });
    await prisma.candidate.deleteMany({ where: { id: { in: candidates } } });
    await prisma.position.deleteMany({ where: { id: { in: positions } } });

    // InterviewSteps linked to our flow
    const steps = await prisma.interviewStep.findMany({
        where: { interviewFlow: { description: 'TEST_Integration flow' } },
        select: { id: true },
    });
    await prisma.employee.deleteMany({ where: { email: 'test.interviewer@integration.test' } });
    await prisma.interviewStep.deleteMany({ where: { id: { in: steps.map((s) => s.id) } } });
    await prisma.interviewFlow.deleteMany({ where: { description: 'TEST_Integration flow' } });
    await prisma.interviewType.deleteMany({ where: { name: 'TEST_Technical' } });
    await prisma.company.deleteMany({ where: { name: 'TEST_COMPANY_INTEGRATION' } });

    await prisma.$disconnect();
});

// ─── Tests ─────────────────────────────────────────────────────────────────────
describe('GET /positions/:id/candidates — integration', () => {
    it('should return candidates with fullName, current_interview_step and averageScore', async () => {
        const res = await request(app)
            .get(`/positions/${positionWithCandidatesId}/candidates`)
            .expect(200);

        expect(Array.isArray(res.body)).toBe(true);

        const albert = res.body.find((c: any) => c.fullName === 'Albert Integration');
        expect(albert).toBeDefined();
        expect(albert.current_interview_step).toBe('Technical Interview');
        expect(albert.averageScore).toBe(7.5);

        const maria = res.body.find((c: any) => c.fullName === 'Maria Integration');
        expect(maria).toBeDefined();
        expect(maria.current_interview_step).toBe('HR Interview');
        expect(maria.averageScore).toBe(7.67);
    });

    it('should return averageScore null when candidate has no interviews', async () => {
        const res = await request(app)
            .get(`/positions/${positionWithCandidatesId}/candidates`)
            .expect(200);

        const noScores = res.body.find((c: any) => c.fullName === 'NoScores Integration');
        expect(noScores).toBeDefined();
        expect(noScores.averageScore).toBeNull();
    });

    it('should return empty array when position has no applications', async () => {
        const res = await request(app)
            .get(`/positions/${positionEmptyId}/candidates`)
            .expect(200);

        expect(res.body).toEqual([]);
    });

    it('should return 400 when id is not a number', async () => {
        await request(app)
            .get('/positions/abc/candidates')
            .expect(400);
    });

    it('should return 404 when position does not exist', async () => {
        await request(app)
            .get('/positions/999999/candidates')
            .expect(404);
    });
});
