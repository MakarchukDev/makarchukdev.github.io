const API = "https://giscus.app/api/discussions/categories?repo=";

/**
 * Номери для giscus (коментарі на GitHub Discussions) беремо з налаштувань, а якщо там true, питаємо під час збірки.
 * Повертає null, якщо коментарі вимкнено або giscus ще не встановлено.
 */
export async function findComments({ comments, repo }, load = fetch) {
  if (!comments) return null;
  if (comments.repoId) return { repo, "repo-id": comments.repoId, category: comments.category, "category-id": comments.categoryId };
  const source = typeof comments === "string" ? comments : repo;
  let problem;
  for (let i = 0; i < 3; i++) {
    try {
      const data = await (await load(API + encodeURIComponent(source), { signal: AbortSignal.timeout(8000) })).json();
      if (data.error) { problem = data.error; break; }
      const category = data.categories.find((c) => c.name === "Announcements") ?? data.categories.find((c) => c.name === "General") ?? data.categories[0];
      if (!category) { problem = "немає жодної категорії Discussions"; break; }
      return { repo: source, "repo-id": data.repositoryId, category: category.name, "category-id": category.id };
    } catch (e) { problem = e.message; }
  }
  console.log(`Коментарі поки вимкнено (${problem}). Як увімкнути, написано в GUIDE.md`);
  return null;
}
