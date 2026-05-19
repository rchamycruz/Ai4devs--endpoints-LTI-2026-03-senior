import { updateCandidateStage } from '../application/services/candidateService';
import { Candidate } from '../domain/models/Candidate';
import { Application } from '../domain/models/Application';
import { InterviewStep } from '../domain/models/InterviewStep';

jest.mock('../domain/models/Candidate', () => ({
    Candidate: {
        findOne: jest.fn(),
    },
}));

jest.mock('../domain/models/Application', () => ({
    Application: {
        findOne: jest.fn(),
    },
}));

jest.mock('../domain/models/InterviewStep', () => ({
    InterviewStep: {
        findOne: jest.fn(),
    },
}));

describe('updateCandidateStage', () => {
    let mockSave: jest.Mock;

    beforeEach(() => {
        jest.clearAllMocks();
        mockSave = jest.fn().mockResolvedValue({
            id: 10,
            positionId: 1,
            candidateId: 1,
            applicationDate: new Date(),
            currentInterviewStep: 2,
            notes: null,
        });
        (Candidate.findOne as jest.Mock).mockResolvedValue({ id: 1, firstName: 'John', lastName: 'Doe' });
        (Application.findOne as jest.Mock).mockResolvedValue({
            id: 10,
            candidateId: 1,
            currentInterviewStep: 1,
            save: mockSave,
        });
        (InterviewStep.findOne as jest.Mock).mockResolvedValue({ id: 2, name: 'Technical Interview' });
    });

    it('should update currentInterviewStep successfully', async () => {
        const result = await updateCandidateStage(1, 10, 2);

        expect(Candidate.findOne).toHaveBeenCalledWith(1);
        expect(Application.findOne).toHaveBeenCalledWith(10);
        expect(InterviewStep.findOne).toHaveBeenCalledWith(2);
        expect(mockSave).toHaveBeenCalled();
        expect(result.currentInterviewStep).toBe(2);
    });

    it('should throw 404 when candidate does not exist', async () => {
        (Candidate.findOne as jest.Mock).mockResolvedValue(null);

        const error = await updateCandidateStage(999, 10, 2).catch((e) => e);
        expect(error.message).toBe('Candidate not found');
        expect(error.status).toBe(404);
    });

    it('should throw 404 when application does not belong to candidate', async () => {
        (Application.findOne as jest.Mock).mockResolvedValue({
            id: 10,
            candidateId: 999, // belongs to a different candidate
            currentInterviewStep: 1,
            save: mockSave,
        });

        const error = await updateCandidateStage(1, 10, 2).catch((e) => e);
        expect(error.message).toBe('Application not found or does not belong to candidate');
        expect(error.status).toBe(404);
    });

    it('should throw 404 when application does not exist', async () => {
        (Application.findOne as jest.Mock).mockResolvedValue(null);

        const error = await updateCandidateStage(1, 999, 2).catch((e) => e);
        expect(error.message).toBe('Application not found or does not belong to candidate');
        expect(error.status).toBe(404);
    });

    it('should throw 404 when interviewStep does not exist', async () => {
        (InterviewStep.findOne as jest.Mock).mockResolvedValue(null);

        const error = await updateCandidateStage(1, 10, 999).catch((e) => e);
        expect(error.message).toBe('Interview step not found');
        expect(error.status).toBe(404);
    });
});
