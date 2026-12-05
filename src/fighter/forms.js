// Kits de forma: o que cada fruta muda no corpo base. Só troca ou soma peças (nada de modelo novo
// inteiro). Fruta nova = uma linha aqui + as peças dela em parts/fruits.js.
//   parts: { encaixe: peça | null }  troca (null tira)
//   extras: [peças]                   soma (chifres, cauda, aura…)
//   look: { cor: valor }              muda cores (ex.: olhos da fruta)

export const FORM_KITS = {
  'besta:hibrida': { extras: ['chifres_besta', 'cauda_besta'], look: { eyes: '#e02a36' } },
  'fenix:hibrida': { parts: { bracos: 'asas_fenix' }, look: { eyes: '#ffb21e' } },
};

export const formKey = (fruit, form) => `${fruit}:${form}`;

// receita nova (a original não muda)
export function applyForm(recipe, fruit, form) {
  const kit = FORM_KITS[formKey(fruit, form)];
  const out = { ...recipe, look: { ...recipe.look }, parts: { ...recipe.parts }, extras: [...(recipe.extras ?? [])] };
  if (!kit) return out;
  Object.assign(out.parts, kit.parts ?? {});
  for (const e of kit.extras ?? []) if (!out.extras.includes(e)) out.extras.push(e);
  Object.assign(out.look, kit.look ?? {});
  out.form = formKey(fruit, form);
  return out;
}
