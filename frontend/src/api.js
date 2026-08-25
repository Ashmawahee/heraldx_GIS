export async function fetchCatalog() {
  const response = await fetch("/api/catalog");
  if (!response.ok) {
    throw new Error(`Catalog request failed (${response.status})`);
  }
  return response.json();
}
