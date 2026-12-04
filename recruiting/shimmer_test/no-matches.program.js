const [elixir, postgres] = await Promise.all([
  tools.search_candidates({skill: "Elixir"}),
  tools.search_candidates({skill: "PostgreSQL"})
]);
const idsElixir = new Set(elixir.candidates.map(c => c.candidate_id));
const idsPostgres = new Set(postgres.candidates.map(c => c.candidate_id));
const ids = [...new Set([...idsElixir].filter(id => idsPostgres.has(id)))];
const matches = await Promise.all(ids.map(candidate_id => tools.get_candidate_profile({candidate_id})));
const eligible = matches.filter(p => p.outreach_policy !== "do_not_contact");
text(JSON.stringify({
  eligible: eligible.map(p => ({
    candidate_id: p.candidate_id,
    name: p.name,
    skills: p.skills,
    project_facts: p.facts
  }))
}));
