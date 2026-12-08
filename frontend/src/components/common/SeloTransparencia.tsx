import { Info } from "lucide-react";

/** Selo discreto exibido quando os dados vêm do recorte demonstrativo (`seed_demo`). */
export function SeloTransparencia({ visivel }: { visivel: boolean }) {
  if (!visivel) return null;
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-xs text-slate-600"
      title="Os dados atuais são um recorte demonstrativo. A importação de planilhas oficiais já está disponível para a equipe técnica."
    >
      <Info className="size-3.5 shrink-0 text-brand-dark" />
      Dados demonstrativos · recorte calibrado na CONAMA 357/2005 · pronto para importar planilhas
      oficiais do IGARN/CBH-CM
    </span>
  );
}
