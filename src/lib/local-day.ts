/** Календарный день в зоне профиля, независимо от TZ процесса/сервера. */
export function localDay(date: Date, timeZone: string): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);

  const value = (type: Intl.DateTimeFormatPartTypes): string => {
    const part = parts.find((item) => item.type === type);
    if (!part) throw new Error(`Не удалось получить ${type} календарной даты`);
    return part.value;
  };

  return `${value("year")}-${value("month")}-${value("day")}`;
}
