import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export interface CandidateStageDTO {
    candidateId: number;
    fullName: string;
    current_interview_step: string;
    averageScore: number | null;
}

export const getCandidatesByPositionId = async (positionId: number): Promise<CandidateStageDTO[]> => {
    const position = await prisma.position.findUnique({
        where: { id: positionId },
    });

    if (!position) {
        throw new Error('Position not found');
    }

    const applications = await prisma.application.findMany({
        where: { positionId },
        include: {
            candidate: {
                select: {
                    id: true,
                    firstName: true,
                    lastName: true,
                },
            },
            interviewStep: {
                select: {
                    name: true,
                },
            },
            interviews: {
                select: {
                    score: true,
                },
            },
        },
    });

    return applications.map((application) => {
        const scores = application.interviews
            .map((interview) => interview.score)
            .filter((score): score is number => score !== null);

        const averageScore =
            scores.length > 0
                ? Math.round((scores.reduce((sum, score) => sum + score, 0) / scores.length) * 100) / 100
                : null;

        return {
            candidateId: application.candidate.id,
            fullName: `${application.candidate.firstName} ${application.candidate.lastName}`,
            current_interview_step: application.interviewStep.name,
            averageScore,
        };
    });
};
