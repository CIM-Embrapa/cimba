// Camada de acesso aos JSON. Caminhos RELATIVOS a docs/ (no GitHub Pages o site mora em /nome-do-repo/).
const cache = new Map();

export function getJSON(caminho) {
  if (!cache.has(caminho)) {
    const p = fetch(`data/${caminho}`, { cache: 'no-cache' }).then((r) => {
      if (!r.ok) throw new Error(`Não foi possível carregar ${caminho} (${r.status})`);
      return r.json();
    });
    p.catch(() => cache.delete(caminho));   // não guarda falhas
    cache.set(caminho, p);
  }
  return cache.get(caminho);
}
