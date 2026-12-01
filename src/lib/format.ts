export function formatKg(value: number) {
  return value.toLocaleString("en-US", { maximumFractionDigits: 3 });
}

export function formatKgQty(value: number) {
  return `${formatKg(value)} KG`;
}

export function formatRs(value: number) {
  return `Rs. ${value.toLocaleString("en-US")}`;
}

export function greetingFor(date: Date) {
  const hour = Number(
    new Intl.DateTimeFormat("en-GB", {
      hour: "numeric",
      hourCycle: "h23",
      timeZone: "Asia/Karachi",
    }).format(date),
  );
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}
