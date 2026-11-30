export type Item = {
  id: string;
  name: string;
};

export async function fetchItems(): Promise<Item[]> {
  const response = await fetch("/api/items");
  if (!response.ok) throw new Error(`GET /api/items failed: ${response.status}`);
  return response.json();
}

export async function addItem(name: string): Promise<Item> {
  const response = await fetch("/api/items", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name }),
  });
  if (!response.ok) throw new Error(`POST /api/items failed: ${response.status}`);
  return response.json();
}
