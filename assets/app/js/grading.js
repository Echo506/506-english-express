// Corrección de respuestas: tolera mayúsculas, acentos, puntuación y contracciones.

export function normalize(value) {
  return String(value ?? "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[’‘`´]/g, "'")
    .replace(/[“”«»"]/g, "")
    .replace(/[.,!?;:¡¿()\[\]—–…→]/g, " ")
    .replace(/\s+-\s+|\s+-|-\s+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const CONTRACTIONS = [
  [/\bi'm\b/g, "i am"],
  [/\b(you|we|they)'re\b/g, "$1 are"],
  [/\b(he|she|it|that|there|what|where|who|how|here|everything|everybody|everyone)'s\b/g, "$1 is"],
  [/\bcan't\b/g, "cannot"],
  [/\bcan not\b/g, "cannot"],
  [/\bwon't\b/g, "will not"],
  [/\b(is|are|was|were|do|does|did|would|should|could|have|has|had)n't\b/g, "$1 not"],
  [/\b(i|you|he|she|we|they|it)'d\b/g, "$1 would"],
  [/\b(i|you|we|they)'ve\b/g, "$1 have"],
  [/\b(i|you|he|she|we|they|it)'ll\b/g, "$1 will"],
  [/\blet's\b/g, "let us"],
  [/\bo'clock\b/g, "oclock"],
  [/\bok\b|\bo k\b|\bokay\b/g, "ok"],
];

export function canonical(value) {
  let text = normalize(value);
  for (const [pattern, replacement] of CONTRACTIONS) text = text.replace(pattern, replacement);
  return text.replace(/'/g, "").replace(/\s+/g, " ").trim();
}

export function lettersOnly(value) {
  return String(value ?? "").toLowerCase().replace(/[^a-z]/g, "");
}

export function isCorrect(answer, accepted, mode = "text") {
  if (!String(answer ?? "").trim()) return false;
  if (mode === "letters") return accepted.some((option) => lettersOnly(option) === lettersOnly(answer));
  const given = canonical(answer);
  return accepted.some((option) => canonical(option) === given);
}
