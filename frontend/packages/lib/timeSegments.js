const EMPTY_SEGMENT_VALUES = { hour: null, minute: null, period: null };

export function getSegments(is12Hour) {
  return is12Hour ? ["hour", "minute", "period"] : ["hour", "minute"];
}

function getRange(segment, is12Hour) {
  if (segment === "hour") return is12Hour ? [1, 12] : [0, 23];
  return [0, 59];
}

function pad(number) {
  return String(number).padStart(2, "0");
}

export function toSegmentValues(value, is12Hour) {
  const match = /^(\d{1,2}):(\d{2})(:\d{2})?$/.exec(value ?? "");
  if (!match) return EMPTY_SEGMENT_VALUES;

  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (hour > 23 || minute > 59) return EMPTY_SEGMENT_VALUES;

  if (!is12Hour) return { hour, minute, period: null };

  return { hour: hour % 12 || 12, minute, period: hour >= 12 ? "PM" : "AM" };
}

export function toValue({ hour, minute, period }, is12Hour) {
  if (hour === null || minute === null) return "";
  if (!is12Hour) return `${pad(hour)}:${pad(minute)}`;

  if (period === null) return "";
  return `${pad((hour % 12) + (period === "PM" ? 12 : 0))}:${pad(minute)}`;
}

export function typeDigit(segment, pendingDigit, newDigit, is12Hour) {
  const [min, max] = getRange(segment, is12Hour);
  const combined = Number(pendingDigit + newDigit);

  if (pendingDigit !== "" && combined >= min && combined <= max) {
    return { number: combined, advance: true };
  }

  const number = Number(newDigit);
  if (number * 10 > max) {
    return { number, advance: true };
  }

  // 0 can't be a 12-hour hour, but it can start 01-09
  return { number: number < min ? null : number, advance: false };
}

export function stepSegment(segment, current, delta, is12Hour) {
  if (segment === "period") return current === "AM" ? "PM" : "AM";

  const [min, max] = getRange(segment, is12Hour);
  if (current === null) return delta > 0 ? min : max;

  const next = current + delta;
  if (next > max) return min;
  if (next < min) return max;
  return next;
}
