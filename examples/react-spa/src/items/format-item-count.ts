export function formatItemCount(count: number): string {
  if (count === 0) return "No items";
  return count === 1 ? "1 item" : `${count} items`;
}
