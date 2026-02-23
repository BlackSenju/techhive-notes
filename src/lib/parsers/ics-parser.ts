/**
 * Lightweight iCal (.ics) parser — zero npm dependencies.
 * Reused pattern from ACC V7.0.
 */

export interface IcsEvent {
  summary: string;
  dtstart: string;   // ISO date string
  dtend?: string;
  description?: string;
  location?: string;
}

/**
 * Parse an ICS string and extract VEVENT entries.
 */
export function parseIcs(icsContent: string): IcsEvent[] {
  const events: IcsEvent[] = [];
  const lines = unfoldLines(icsContent);

  let inEvent = false;
  let current: Partial<IcsEvent> = {};

  for (const line of lines) {
    if (line === 'BEGIN:VEVENT') {
      inEvent = true;
      current = {};
      continue;
    }

    if (line === 'END:VEVENT') {
      inEvent = false;
      if (current.summary && current.dtstart) {
        events.push({
          summary: current.summary,
          dtstart: current.dtstart,
          dtend: current.dtend,
          description: current.description,
          location: current.location,
        });
      }
      continue;
    }

    if (!inEvent) continue;

    const colonIdx = line.indexOf(':');
    if (colonIdx === -1) continue;

    const key = line.slice(0, colonIdx).split(';')[0].toUpperCase();
    const value = line.slice(colonIdx + 1).trim();

    switch (key) {
      case 'SUMMARY':
        current.summary = unescapeIcs(value);
        break;
      case 'DTSTART':
        current.dtstart = parseIcsDate(value);
        break;
      case 'DTEND':
        current.dtend = parseIcsDate(value);
        break;
      case 'DESCRIPTION':
        current.description = unescapeIcs(value);
        break;
      case 'LOCATION':
        current.location = unescapeIcs(value);
        break;
    }
  }

  return events;
}

/**
 * iCal spec requires long lines to be "folded" with a CRLF followed by a
 * whitespace character. Unfold them.
 */
function unfoldLines(text: string): string[] {
  const unfolded = text.replace(/\r\n[ \t]/g, '').replace(/\r/g, '');
  return unfolded.split('\n').map((l) => l.trim());
}

/**
 * Parse iCal date formats: 20250915T120000Z or 20250915
 */
function parseIcsDate(value: string): string {
  // Remove any TZID parameter value prefix
  const cleaned = value.replace(/^.*:/g, '').trim();

  if (cleaned.length >= 8) {
    const year = cleaned.slice(0, 4);
    const month = cleaned.slice(4, 6);
    const day = cleaned.slice(6, 8);

    if (cleaned.length >= 15) {
      const hour = cleaned.slice(9, 11);
      const min = cleaned.slice(11, 13);
      const sec = cleaned.slice(13, 15);
      return `${year}-${month}-${day}T${hour}:${min}:${sec}`;
    }

    return `${year}-${month}-${day}`;
  }

  return value;
}

/**
 * Unescape iCal text values.
 */
function unescapeIcs(text: string): string {
  return text
    .replace(/\\n/g, '\n')
    .replace(/\\,/g, ',')
    .replace(/\\;/g, ';')
    .replace(/\\\\/g, '\\');
}
