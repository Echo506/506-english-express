// Configuración central de 506 English Express.
// Las reglas de recompensa deben coincidir con supabase/schema.sql.

export const SUPABASE_URL = "https://zfpokbqwewmvvhhfanwi.supabase.co";
export const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_aTCbV_2R4lCnlJeZuJ555w_z3-yAJI3";
export const SUPABASE_CDN = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";

export const XP = {
  perActivity: 10,
  perfectBonus: 5,      // actividad corregida acertada al primer intento
  perLesson: 50,
  perUnit: 200,
};

// Umbrales de XP por nivel (10 niveles a lo largo del curso).
export const LEVELS = [
  { min: 0, title: "Starter" },
  { min: 150, title: "Explorer" },
  { min: 400, title: "Builder" },
  { min: 750, title: "Communicator" },
  { min: 1150, title: "Connector" },
  { min: 1650, title: "Speaker" },
  { min: 2200, title: "Navigator" },
  { min: 2850, title: "Performer" },
  { min: 3550, title: "Advanced Learner" },
  { min: 4300, title: "Master Finisher" },
];

export const TOTAL_AVATARS = 30;
