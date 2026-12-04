const results = await Promise.all([
  tools.search_candidates({skill: "Elixir"}),
  tools.search_candidates({skill: "PostgreSQL"})
]);
text(JSON.stringify(results));
