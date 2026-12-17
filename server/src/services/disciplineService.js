import DisciplineScore from '../models/DisciplineScore.js';
import DisciplineEvent from '../models/DisciplineEvent.js';
import Notification from '../models/Notification.js';
import { startOfWeek, endOfWeek, calcOverallScore, statusForScore, clampScore } from '../utils/scoring.js';

const CATEGORY_FIELD = {
  risk: 'riskScore',
  execution: 'executionScore',
  journal: 'journalScore',
  consistency: 'consistencyScore',
  emotional: 'emotionalScore'
};

export async function getOrCreateCurrentScore({ traderId, accountId, date = new Date() }) {
  const ws = startOfWeek(date);
  const we = endOfWeek(ws);
  let score = await DisciplineScore.findOne({ accountId, weekStartDate: ws });
  if (!score) {
    score = await DisciplineScore.create({
      traderId, accountId, weekStartDate: ws, weekEndDate: we,
      overallScore: 100, riskScore: 100, executionScore: 100, journalScore: 100, consistencyScore: 100, emotionalScore: 100,
      status: 'Elite'
    });
  }
  return score;
}

export async function applyDisciplineEvent({ traderId, accountId, eventType, category, pointsAdded = 0, pointsDeducted = 0, description, metadata = {} }) {
  const score = await getOrCreateCurrentScore({ traderId, accountId, date: metadata.eventDate ? new Date(metadata.eventDate) : new Date() });
  const field = CATEGORY_FIELD[category];
  if (!field) throw new Error(`Unknown discipline category: ${category}`);

  const before = score[field];
  score[field] = clampScore(score[field] + (pointsAdded || 0) - (pointsDeducted || 0));
  score.overallScore = calcOverallScore(score);
  score.status = statusForScore(score.overallScore);
  await score.save();

  const event = await DisciplineEvent.create({
    traderId, accountId, eventType, category, pointsAdded, pointsDeducted,
    description,
    metadata: { ...metadata, before, after: score[field], overallScore: score.overallScore }
  });

  // Score threshold notifications
  if (score.overallScore < 60) {
    await Notification.create({
      recipientId: traderId, accountId, notificationType: 'DISCIPLINE_SCORE_BELOW_60',
      category: 'Discipline',
      title: 'Critical discipline status',
      message: `Your discipline score dropped to ${score.overallScore} (Critical). Pause and review your plan before taking another trade.`,
      priority: 'CRITICAL', deliveryChannel: ['in_app'], status: 'sent', sentAt: new Date()
    });
  } else if (score.overallScore < 70) {
    await Notification.create({
      recipientId: traderId, accountId, notificationType: 'DISCIPLINE_SCORE_BELOW_70',
      category: 'Discipline',
      title: 'Discipline warning',
      message: `Your discipline score is ${score.overallScore}. You are in the Warning zone—tighten execution now.`,
      priority: 'HIGH', deliveryChannel: ['in_app'], status: 'sent', sentAt: new Date()
    });
  }

  return { score, event };
}

export async function getDisciplineHistory({ accountId, limit = 12 }) {
  return DisciplineScore.find({ accountId }).sort({ weekStartDate: -1 }).limit(limit);
}
