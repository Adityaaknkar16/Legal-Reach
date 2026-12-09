const SLOT_HOURS = {
  '10:00 AM': { hour: 10, minute: 0 },
  '02:00 PM': { hour: 14, minute: 0 },
  '05:00 PM': { hour: 17, minute: 0 }
};

const pad = (n) => String(n).padStart(2, '0');

const toIcsStamp = (dateObj) => {
  return (
    dateObj.getUTCFullYear() +
    pad(dateObj.getUTCMonth() + 1) +
    pad(dateObj.getUTCDate()) +
    'T' +
    pad(dateObj.getUTCHours()) +
    pad(dateObj.getUTCMinutes()) +
    pad(dateObj.getUTCSeconds()) +
    'Z'
  );
};

/**
 * Downloads an RFC 5545 `.ics` calendar file for a booked LegalReach consultation.
 */
export function downloadConsultationIcs({ lawyerName, dateIso, slotValue, mode = 'video', officeAddress = '' }) {
  if (!dateIso) return;
  const parts = String(dateIso).split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return;

  const slot = SLOT_HOURS[slotValue] || { hour: 10, minute: 0 };
  const start = new Date(parts[0], parts[1] - 1, parts[2], slot.hour, slot.minute, 0);
  const end = new Date(start.getTime() + 60 * 60 * 1000);

  const modeLabel = mode === 'audio' ? 'Voice Call' : mode === 'in-person' ? 'In-Person Meeting' : 'Video Consultation';
  const location = mode === 'in-person' && officeAddress ? officeAddress : 'LegalReach Browser Room';

  const icsLines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//LegalReach//Consultation Booking//EN',
    'BEGIN:VEVENT',
    `UID:lr-${Date.now()}@legalreach.app`,
    `DTSTAMP:${toIcsStamp(new Date())}`,
    `DTSTART:${toIcsStamp(start)}`,
    `DTEND:${toIcsStamp(end)}`,
    `SUMMARY:LegalReach ${modeLabel} with ${lawyerName || 'Advocate'}`,
    `DESCRIPTION:1-on-1 confidential ${modeLabel.toLowerCase()} scheduled via LegalReach.`,
    `LOCATION:${location.replace(/[\r\n,;]/g, ' ')}`,
    'END:VEVENT',
    'END:VCALENDAR'
  ].join('\r\n');

  const blob = new Blob([icsLines], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `legalreach-consultation-${dateIso}.ics`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
