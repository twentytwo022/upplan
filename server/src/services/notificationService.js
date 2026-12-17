import Notification from '../models/Notification.js';
import NotificationRule from '../models/NotificationRule.js';

function renderTemplate(str, vars = {}) {
  return String(str || '').replace(/\{\{(\w+)\}\}/g, (_, k) => (vars[k] ?? ''));
}

export async function emitNotification({
  recipientId,
  accountId = null,
  triggerEvent,
  category = 'System',
  title,
  message,
  priority = 'LOW',
  metadata = {}
}) {
  // Look up rule/template override if exists
  const rule = await NotificationRule.findOne({ triggerEvent, isActive: true }).populate('notificationTemplateId');
  let finalTitle = title;
  let finalMessage = message;
  let finalPriority = priority;
  let channels = ['in_app'];
  let scheduledFor = null;
  let finalCategory = category;

  if (rule) {
    finalPriority = rule.priority || priority;
    channels = rule.channel?.length ? rule.channel : channels;
    if (rule.delayMinutes > 0) {
      scheduledFor = new Date(Date.now() + rule.delayMinutes * 60000);
    }
    if (rule.notificationTemplateId) {
      finalTitle = renderTemplate(rule.notificationTemplateId.title, metadata) || title;
      finalMessage = renderTemplate(rule.notificationTemplateId.body, metadata) || message;
      if (rule.notificationTemplateId.category) finalCategory = rule.notificationTemplateId.category;
    }
  }

  const notif = await Notification.create({
    recipientId,
    accountId,
    notificationType: triggerEvent,
    category: finalCategory,
    title: finalTitle,
    message: finalMessage,
    priority: finalPriority,
    deliveryChannel: channels,
    status: scheduledFor ? 'pending' : 'sent',
    scheduledFor,
    sentAt: scheduledFor ? null : new Date(),
    metadata
  });
  return notif;
}

export async function listNotifications(userId, { unreadOnly = false, limit = 50 } = {}) {
  const q = { recipientId: userId };
  if (unreadOnly) q.status = { $ne: 'read' };
  return Notification.find(q).sort({ createdAt: -1 }).limit(limit);
}

export async function markRead(notificationId, userId) {
  return Notification.findOneAndUpdate(
    { _id: notificationId, recipientId: userId },
    { status: 'read', readAt: new Date() },
    { new: true }
  );
}

export async function markAllRead(userId) {
  return Notification.updateMany(
    { recipientId: userId, status: { $ne: 'read' } },
    { status: 'read', readAt: new Date() }
  );
}
