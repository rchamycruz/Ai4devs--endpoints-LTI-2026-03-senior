import { Request, Response } from 'express';
import { addCandidate, findCandidateById, updateCandidateStage } from '../../application/services/candidateService';

export const addCandidateController = async (req: Request, res: Response) => {
    try {
        const candidateData = req.body;
        const candidate = await addCandidate(candidateData);
        res.status(201).json({ message: 'Candidate added successfully', data: candidate });
    } catch (error: unknown) {
        if (error instanceof Error) {
            res.status(400).json({ message: 'Error adding candidate', error: error.message });
        } else {
            res.status(400).json({ message: 'Error adding candidate', error: 'Unknown error' });
        }
    }
};

export const getCandidateById = async (req: Request, res: Response) => {
    try {
        const id = parseInt(req.params.id);
        if (isNaN(id)) {
            return res.status(400).json({ error: 'Invalid ID format' });
        }
        const candidate = await findCandidateById(id);
        if (!candidate) {
            return res.status(404).json({ error: 'Candidate not found' });
        }
        res.json(candidate);
    } catch (error) {
        res.status(500).json({ error: 'Internal Server Error' });
    }
};

export const updateCandidateStageController = async (req: Request, res: Response) => {
    try {
        const candidateId = parseInt(req.params.id);
        if (isNaN(candidateId) || candidateId <= 0) {
            return res.status(400).json({ error: 'Invalid candidate ID' });
        }

        const { applicationId, currentInterviewStep } = req.body;

        if (
            applicationId === undefined ||
            currentInterviewStep === undefined ||
            !Number.isInteger(applicationId) ||
            !Number.isInteger(currentInterviewStep) ||
            applicationId <= 0 ||
            currentInterviewStep <= 0
        ) {
            return res.status(400).json({ error: 'Invalid body parameters: applicationId and currentInterviewStep must be positive integers' });
        }

        const updatedApplication = await updateCandidateStage(candidateId, applicationId, currentInterviewStep);
        res.status(200).json(updatedApplication);
    } catch (error: any) {
        if (error.status === 404) {
            return res.status(404).json({ error: error.message });
        }
        res.status(500).json({ error: 'Internal Server Error' });
    }
};

export { addCandidate };