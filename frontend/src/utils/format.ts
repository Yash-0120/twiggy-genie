export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(amount);
}

export function formatDate(value: string | Date): string {
  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Kolkata",
  }).format(new Date(value));
}

export function formatEta(minutes: number | null | undefined): string {
  if (minutes == null) {
    return "ETA unavailable";
  }

  return `${Math.max(0, Math.ceil(minutes))} min`;
}

export function formatDiet(diet: string): string {
  const labels: Record<string, string> = {
    veg: "Vegetarian",
    jain: "Jain",
    eggetarian: "Eggetarian",
    nonveg: "Non-vegetarian",
  };

  return labels[diet] ?? diet;
}
