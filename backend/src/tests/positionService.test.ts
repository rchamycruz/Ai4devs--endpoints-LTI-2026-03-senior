import { PrismaClient } from '@prisma/client';
import { getCandidatesByPositionId } from '../application/services/positionService';

// jest.mock is hoisted before variable declarations in ts-jest (es5 target).
// All mock fns must be defined inline inside the factory.
jest.mock('@prisma/client', () => ({
    PrismaClient: jest.fn().mockImplementation(() => ({
        position: {
            findUnique: jest.fn(),
        },
        application: {
            findMany: jest.fn(),
        },
    })),
}));

// Capture the prisma instance created when positionService loads (module-level singleton).
// Must be done at module level BEFORE jest.clearAllMocks() can clear mock.results.
const prismaInstance = (PrismaClient as jest.Mock).mock.results[0]?.value as {
    position: { findUnique: jest.Mock };
    application: { findMany: jest.Mock };
};

describe('getCandidatesByPositionId', () => {
    beforeEach(() => {
        // Only clear call history, not implementations.
        prismaInstance.position.findUnique.mockReset();
        prismaInstance.application.findMany.mockReset();
    });

    it('should return candidates with fullName, step and averageScore', async () => {
        prismaInstance.position.findUnique.mockResolvedValue({ id: 1, title: 'Software Engineer' });
        prismaInstance.application.findMany.mockResolvedValue([
            {
                candidate: { id: 1, firstName: 'Albert', lastName: 'Saelices' },
                interviewStep: { name: 'Technical Interview' },
                interviews: [{ score: 8 }, { score: 7 }],
            },
            {
                candidate: { id: 2, firstName: 'Maria', lastName: 'Lopez' },
                interviewStep: { name: 'HR Interview' },
                interviews: [{ score: 9 }, { score: 6 }, { score: 8 }],
            },
        ]);

        const result = await getCandidatesByPositionId(1);

        expect(result).toHaveLength(2);
        expect(result[0]).toEqual({
            candidateId: 1,
            fullName: 'Albert Saelices',
            current_interview_step: 'Technical Interview',
            averageScore: 7.5,
        });
        expect(result[1]).toEqual({
            candidateId: 2,
            fullName: 'Maria Lopez',
            current_interview_step: 'HR Interview',
            averageScore: 7.67,
        });
    });

    it('should return averageScore null when no interviews exist', async () => {
        prismaInstance.position.findUnique.mockResolvedValue({ id: 1, title: 'Software Engineer' });
        prismaInstance.application.findMany.mockResolvedValue([
            {
                candidate: { id: 3, firstName: 'Juan', lastName: 'Garcia' },
                interviewStep: { name: 'Initial Screening' },
                interviews: [],
            },
        ]);

        const result = await getCandidatesByPositionId(1);

        expect(result).toHaveLength(1);
        expect(result[0].averageScore).toBeNull();
        expect(result[0].fullName).toBe('Juan Garcia');
    });

    it('should return averageScore null when all interview scores are null', async () => {
        prismaInstance.position.findUnique.mockResolvedValue({ id: 1, title: 'Software Engineer' });
        prismaInstance.application.findMany.mockResolvedValue([
            {
                candidate: { id: 4, firstName: 'Ana', lastName: 'Perez' },
                interviewStep: { name: 'Technical Interview' },
                interviews: [{ score: null }, { score: null }],
            },
        ]);

        const result = await getCandidatesByPositionId(1);

        expect(result[0].averageScore).toBeNull();
    });

    it('should return empty array when position has no applications', async () => {
        prismaInstance.position.findUnique.mockResolvedValue({ id: 1, title: 'Software Engineer' });
        prismaInstance.application.findMany.mockResolvedValue([]);

        const result = await getCandidatesByPositionId(1);

        expect(result).toEqual([]);
    });

    it('should throw error when position does not exist', async () => {
        prismaInstance.position.findUnique.mockResolvedValue(null);

        await expect(getCandidatesByPositionId(999)).rejects.toThrow('Position not found');
    });
});

