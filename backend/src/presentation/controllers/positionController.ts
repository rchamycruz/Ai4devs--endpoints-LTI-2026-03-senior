import { Request, Response } from 'express';
import { getCandidatesByPositionId } from '../../application/services/positionService';

export const getCandidatesByPosition = async (req: Request, res: Response): Promise<void> => {
    const id = parseInt(req.params.id);

    if (isNaN(id) || id <= 0) {
        res.status(400).json({ error: 'Invalid position ID' });
        return;
    }

    try {
        const candidates = await getCandidatesByPositionId(id);
        res.status(200).json(candidates);
    } catch (error) {
        if (error instanceof Error && error.message === 'Position not found') {
            res.status(404).json({ error: 'Position not found' });
            return;
        }
        res.status(500).json({ error: 'Internal Server Error' });
    }
};
