import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { addItem, fetchItems } from "./items-api";
import { formatItemCount } from "./format-item-count";

export function Items() {
  const queryClient = useQueryClient();
  const items = useQuery({ queryKey: ["items"], queryFn: fetchItems });
  const add = useMutation({
    mutationFn: addItem,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["items"] }),
  });
  const [name, setName] = useState("");

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    add.mutate(name, { onSuccess: () => setName("") });
  }

  return (
    <main>
      <h1>Shopping list</h1>

      <section aria-labelledby="items-heading">
        <h2 id="items-heading">Items</h2>
        {items.isPending && <p role="status">Loading items…</p>}
        {items.isError && <p role="alert">Couldn't load your items.</p>}
        {items.isSuccess && (
          <>
            <p>{formatItemCount(items.data.length)}</p>
            <ul>
              {items.data.map((item) => (
                <li key={item.id}>{item.name}</li>
              ))}
            </ul>
          </>
        )}
      </section>

      <form aria-label="Add item" onSubmit={handleSubmit}>
        <label>
          Item name
          <input value={name} onChange={(event) => setName(event.target.value)} required />
        </label>
        <button type="submit" disabled={add.isPending}>
          Add
        </button>
        {add.isError && <p role="alert">Couldn't add that item.</p>}
      </form>
    </main>
  );
}
