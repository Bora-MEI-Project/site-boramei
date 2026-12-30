// Classes comuns das seções da home, no visual da proposta Hagile (30/12/2026).
export const SECAO = "scroll-mt-20 py-16 md:py-20 px-6";
export const SECAO_TINT = `${SECAO} bg-[#f8f6fc]`;
export const SECAO_BRANCA = `${SECAO} bg-white`;
export const CONTEUDO = "max-w-6xl mx-auto";
export const INTRO = "max-w-2xl mb-10";
export const EYEBROW = "block mb-3 text-[11px] font-extrabold uppercase tracking-[0.12em] text-brand-purple";
export const H2 = "text-3xl md:text-[42px] font-bold leading-tight tracking-tight text-[#201333]";
export const TEXTO = "text-[#675d76] leading-relaxed";
export const TILE = "rounded-2xl border border-[#e6dfee] bg-white p-6";
export const NUM = "inline-flex h-9 min-w-9 px-2 items-center justify-center rounded-[10px] bg-brand-purple/10 text-sm font-black text-brand-purple";
export const NUM_VERDE = "inline-flex h-9 min-w-9 px-2 items-center justify-center rounded-[10px] bg-[#c7f9e8] text-sm font-black text-[#006447]";
export const BTN = "inline-flex items-center justify-center rounded-full bg-brand-purple px-8 py-4 font-bold text-white transition-all hover:bg-opacity-90 active:scale-95 cursor-pointer";
export const BTN_GHOST = "inline-flex items-center justify-center rounded-full border border-[#d7cbe6] px-8 py-4 font-bold text-[#201333] transition-all hover:bg-brand-purple/5 active:scale-95 cursor-pointer";
export const num = (i: number) => String(i + 1).padStart(2, "0");
