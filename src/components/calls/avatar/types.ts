export type EyeStyle = "round" | "almond" | "happy" | "sharp" | "sleepy";

export type HairStyle =
  | "short"
  | "fade"
  | "bob"
  | "long"
  | "curly"
  | "bun"
  | "spiky"
  | "bald"
  | "ponytail"
  | "wavy";

export type TopStyle = "tshirt" | "shirt" | "hoodie" | "polo" | "sweater" | "tank";

export type OuterStyle = "none" | "jacket" | "blazer" | "vest" | "cardigan";

export type AccessoryStyle =
  | "none"
  | "glasses"
  | "sunglasses"
  | "headphones"
  | "cap"
  | "beanie"
  | "earrings"
  | "necklace";

export interface AvatarConfig {
  skinColor: string;
  eyeColor: string;
  eyeStyle: EyeStyle;
  hairStyle: HairStyle;
  hairColor: string;
  topStyle: TopStyle;
  topColor: string;
  outerStyle: OuterStyle;
  outerColor: string;
  accessoryStyle: AccessoryStyle;
  accessoryColor: string;
  bgColor: string;
}

export interface StyleOption<T extends string> {
  value: T;
  label: string;
}

export interface ColorSwatch {
  hex: string;
  label: string;
}

export const EYE_STYLE_OPTIONS: StyleOption<EyeStyle>[] = [
  { value: "round", label: "Redondos" },
  { value: "almond", label: "Amendoados" },
  { value: "happy", label: "Sorridentes" },
  { value: "sharp", label: "Marcantes" },
  { value: "sleepy", label: "Relaxados" },
];

export const HAIR_STYLE_OPTIONS: StyleOption<HairStyle>[] = [
  { value: "short", label: "Curto clássico" },
  { value: "fade", label: "Degradê" },
  { value: "bob", label: "Chanel / Bob" },
  { value: "long", label: "Longo liso" },
  { value: "curly", label: "Cacheado" },
  { value: "bun", label: "Coque alto" },
  { value: "spiky", label: "Arrepiado" },
  { value: "bald", label: "Careca" },
  { value: "ponytail", label: "Rabo de cavalo" },
  { value: "wavy", label: "Ondulado" },
];

export const TOP_STYLE_OPTIONS: StyleOption<TopStyle>[] = [
  { value: "tshirt", label: "Camiseta" },
  { value: "shirt", label: "Camisa social" },
  { value: "hoodie", label: "Moletom" },
  { value: "polo", label: "Polo" },
  { value: "sweater", label: "Suéter" },
  { value: "tank", label: "Regata" },
];

export const OUTER_STYLE_OPTIONS: StyleOption<OuterStyle>[] = [
  { value: "none", label: "Nenhum" },
  { value: "jacket", label: "Jaqueta" },
  { value: "blazer", label: "Blazer" },
  { value: "vest", label: "Colete" },
  { value: "cardigan", label: "Cardigã" },
];

export const ACCESSORY_STYLE_OPTIONS: StyleOption<AccessoryStyle>[] = [
  { value: "none", label: "Nenhum" },
  { value: "glasses", label: "Óculos" },
  { value: "sunglasses", label: "Óculos de sol" },
  { value: "headphones", label: "Headphone" },
  { value: "cap", label: "Boné" },
  { value: "beanie", label: "Gorro" },
  { value: "earrings", label: "Brincos" },
  { value: "necklace", label: "Colar" },
];

export const SKIN_PALETTE: ColorSwatch[] = [
  { hex: "#FCE1D0", label: "Porcelana" },
  { hex: "#F5CFAF", label: "Clara rosada" },
  { hex: "#E8BA92", label: "Clara dourada" },
  { hex: "#D69E72", label: "Média oliva" },
  { hex: "#B97D52", label: "Parda" },
  { hex: "#965E39", label: "Bronzeada" },
  { hex: "#714428", label: "Retinta" },
  { hex: "#4E2E1A", label: "Ébano" },
];

export const EYE_PALETTE: ColorSwatch[] = [
  { hex: "#3B2820", label: "Castanho escuro" },
  { hex: "#6B4423", label: "Castanho mel" },
  { hex: "#2563EB", label: "Azul" },
  { hex: "#0EA5E9", label: "Azul claro" },
  { hex: "#059669", label: "Verde" },
  { hex: "#475569", label: "Cinza" },
  { hex: "#7C3AED", label: "Violeta" },
  { hex: "#D97706", label: "Âmbar" },
];

export const HAIR_PALETTE: ColorSwatch[] = [
  { hex: "#1C1917", label: "Preto" },
  { hex: "#3F2A1D", label: "Castanho escuro" },
  { hex: "#6D4327", label: "Castanho" },
  { hex: "#A16207", label: "Castanho claro" },
  { hex: "#D4A359", label: "Loiro" },
  { hex: "#B45309", label: "Ruivo" },
  { hex: "#64748B", label: "Grisalho" },
  { hex: "#E2E8F0", label: "Platinado" },
  { hex: "#BE123C", label: "Cereja" },
  { hex: "#4F46E5", label: "Índigo" },
];

export const CLOTHING_PALETTE: ColorSwatch[] = [
  { hex: "#1E293B", label: "Grafite" },
  { hex: "#F8FAFC", label: "Branco" },
  { hex: "#2563EB", label: "Azul cobalto" },
  { hex: "#0891B2", label: "Ciano" },
  { hex: "#059669", label: "Esmeralda" },
  { hex: "#E11D48", label: "Carmim" },
  { hex: "#D97706", label: "Âmbar" },
  { hex: "#7C3AED", label: "Roxo" },
  { hex: "#475569", label: "Cinza ardósia" },
  { hex: "#0F172A", label: "Preto ônix" },
];

export const BG_PALETTE: ColorSwatch[] = [
  { hex: "#DBEAFE", label: "Azul névoa" },
  { hex: "#E0E7FF", label: "Lavanda" },
  { hex: "#FCE7F3", label: "Rosa suave" },
  { hex: "#D1FAE5", label: "Menta" },
  { hex: "#FEF3C7", label: "Creme solar" },
  { hex: "#CFFAFE", label: "Gelo ciano" },
  { hex: "#F1F5F9", label: "Cinza claro" },
  { hex: "#1E293B", label: "Noite" },
  { hex: "#312E81", label: "Índigo escuro" },
  { hex: "#134E4A", label: "Petróleo" },
];

export const DEFAULT_AVATAR_CONFIG: AvatarConfig = {
  skinColor: "#E8BA92",
  eyeColor: "#3B2820",
  eyeStyle: "round",
  hairStyle: "short",
  hairColor: "#2C201B",
  topStyle: "hoodie",
  topColor: "#2563EB",
  outerStyle: "none",
  outerColor: "#1E293B",
  accessoryStyle: "none",
  accessoryColor: "#0F172A",
  bgColor: "#DBEAFE",
};

function pickRandom<T>(items: readonly T[]): T {
  return items[Math.floor(Math.random() * items.length)];
}

export function generateRandomAvatar(): AvatarConfig {
  const skin = pickRandom(SKIN_PALETTE).hex;
  const eyeColor = pickRandom(EYE_PALETTE).hex;
  const eyeStyle = pickRandom(EYE_STYLE_OPTIONS).value;
  const hairStyle = pickRandom(HAIR_STYLE_OPTIONS).value;
  const hairColor = pickRandom(HAIR_PALETTE).hex;
  const topStyle = pickRandom(TOP_STYLE_OPTIONS).value;
  const topColor = pickRandom(CLOTHING_PALETTE).hex;
  const outerStyle = pickRandom(OUTER_STYLE_OPTIONS).value;
  let outerColor = pickRandom(CLOTHING_PALETTE).hex;
  if (outerColor === topColor) {
    outerColor = CLOTHING_PALETTE.find((c) => c.hex !== topColor)?.hex ?? "#1E293B";
  }
  const accessoryStyle = pickRandom(ACCESSORY_STYLE_OPTIONS).value;
  const accessoryColor = pickRandom(CLOTHING_PALETTE).hex;
  const bgColor = pickRandom(BG_PALETTE).hex;

  return {
    skinColor: skin,
    eyeColor,
    eyeStyle,
    hairStyle,
    hairColor,
    topStyle,
    topColor,
    outerStyle,
    outerColor,
    accessoryStyle,
    accessoryColor,
    bgColor,
  };
}
