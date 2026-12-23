import axios from 'axios';

/**
 * Strategic lessons from MLBB M-Series World Championships (M1 - M6)
 */
export const M_SERIES_PLAYBOOK = [
  {
    era: 'M1 (2019)',
    champion: 'EVOS Legends',
    theme: 'Hyper-Carry 1-3-1 & Respect Bans',
    keyPicks: ['Harith', 'Lunox', 'Gusion', 'X.Borg', 'Fanny'],
    lesson: 'Jangan biarkan signature comfort pick musuh lolos; paksa core musuh keluar dari zona nyamannya dan tutup ruang snowball early.'
  },
  {
    era: 'M2 (2021)',
    champion: 'Bren Esports',
    theme: 'Objective Discipline & Safe Flex',
    keyPicks: ['Lancelot', 'Claude', 'Lapu-Lapu', 'Chou', 'Brody'],
    lesson: 'Prioritaskan EXP/Gold laner yang kuat bertahan mandiri (Lapu-Lapu/Claude) agar Jungler aman mengamankan Turtle & Lord.'
  },
  {
    era: 'M3 (2021)',
    champion: 'Blacklist International',
    theme: 'UBE 5-Man Heal & Utility System',
    keyPicks: ['Estes', 'Mathilda', 'Beatrix', 'Yve', 'Pharsa'],
    lesson: 'Komposisi sinergi 5-man sustain mengalahkan pick acak. Counter-nya wajib kombinasi Anti-Heal (Lifebane) + AoE displacement/burst.'
  },
  {
    era: 'M4 (2023)',
    champion: 'ECHO Philippines',
    theme: 'Flex Picks, Tempo & Buff Invade',
    keyPicks: ['Fredrinn', 'Valentina', 'Chou', 'Karrie', 'Lapu-Lapu'],
    lesson: 'Gunakan hero multi-role (Valentina/Chou/Fredrinn) untuk mengecoh fase draft dan kuasai tempo invasi buff sejak menit ke-1.'
  },
  {
    era: 'M5 (2023)',
    champion: 'AP.Bren',
    theme: 'Phase-2 Counter & Hard CC vs Mobility',
    keyPicks: ['Joy', 'Arlott', 'Lancelot', 'Bruno', 'Terizla'],
    lesson: 'Saat meta dipenuhi assassin/fighter lincah (Joy, Fanny, Ling), kunci kemenangan ada di hard CC / suppress (Kaja, Franco, Khufra, Minsitthar).'
  },
  {
    era: 'M6 (2024)',
    champion: 'Fnatic ONIC PH',
    theme: 'Macro Contract & Win-Condition Clarity',
    keyPicks: ['Fanny', 'Suyou', 'Zhuxin', 'Granger', 'Hylos'],
    lesson: 'Setiap draft harus punya kontrak makro yang jelas: split-push pressure atau teamfight choke-point di sekitar Lord.'
  }
];

/**
 * Curated MLBB Hero Meta & Counter Matrix
 */
export const HERO_DB = {
  // JUNGLE / ASSASSINS
  fanny: {
    name: 'Fanny', role: 'Jungle', tags: ['high-mobility', 'burst-phys', 'early-invade'],
    counters: ['Khufra', 'Franco', 'Kaja', 'Saber', 'Minsitthar', 'Eudora'],
    items: ['Antique Cuirass', 'Winter Crown', 'Wind of Nature'],
    spell: 'Purify / Flicker',
    tip: 'Jaga Purple Buff musuh sejak menit 0; tahan CC instan untuk memutus kabelnya.'
  },
  ling: {
    name: 'Ling', role: 'Jungle', tags: ['high-mobility', 'burst-phys', 'split-push'],
    counters: ['Khufra', 'Minsitthar', 'Franco', 'Kaja', 'Phoveus', 'Tigreal'],
    items: ['Antique Cuirass', 'Wind of Nature', 'Dominance Ice'],
    spell: 'Flicker / Vengeance',
    tip: 'Kontes Purple Buff dan simpan hard CC sampai ia turun dari tembok / selesai Tempest of Blades.'
  },
  hayabusa: {
    name: 'Hayabusa', role: 'Jungle', tags: ['high-mobility', 'burst-phys', 'split-push'],
    counters: ['Saber', 'Kaja', 'Franco', 'Minsitthar', 'Chou', 'Sun'],
    items: ['Winter Crown', 'Wind of Nature', 'Antique Cuirass'],
    spell: 'Purify / Flicker',
    tip: 'Berkumpul di dekat minion saat ia cast Ougi: Shadow Kill agar damage terbagi.'
  },
  nolan: {
    name: 'Nolan', role: 'Jungle', tags: ['high-mobility', 'burst-phys', 'early-invade'],
    counters: ['Phoveus', 'Khufra', 'Minsitthar', 'Franco', 'Kaja'],
    items: ['Antique Cuirass', 'Athena\'s Shield', 'Winter Crown'],
    spell: 'Flicker / Purify',
    tip: 'Jangan berdiri bergerombol di satu garis rift; paksa ia pakai dash lalu lock.'
  },
  suyou: {
    name: 'Suyou', role: 'Jungle', tags: ['high-mobility', 'burst-phys', 'early-invade'],
    counters: ['Khufra', 'Phoveus', 'Minsitthar', 'Fredrinn', 'Tigreal'],
    items: ['Antique Cuirass', 'Dominance Ice', 'Twilight Armor'],
    spell: 'Vengeance / Flicker',
    tip: 'Hati-hati invasi level 2; pakai CC saat ia menahan skill tap-hold.'
  },
  lancelot: {
    name: 'Lancelot', role: 'Jungle', tags: ['high-mobility', 'burst-phys'],
    counters: ['Khufra', 'Phoveus', 'Minsitthar', 'Chou', 'Ruby'],
    items: ['Antique Cuirass', 'Wind of Nature', 'Winter Crown'],
    spell: 'Flicker',
    tip: 'Hindari berdiri sejajar dengan wave minion agar dash Reset Puncture-nya putus.'
  },
  joy: {
    name: 'Joy', role: 'Jungle', tags: ['high-mobility', 'burst-magic'],
    counters: ['Phoveus', 'Minsitthar', 'Kaja', 'Franco', 'Esmeralda'],
    items: ['Radiant Armor', 'Athena\'s Shield', 'Winter Crown'],
    spell: 'Purify / Flicker',
    tip: 'Kunci dengan suppress atau root sebelum beat dash-nya selesai; Radiant Armor meredam ulti-nya.'
  },
  fredrinn: {
    name: 'Fredrinn', role: 'Jungle', tags: ['tank-cc', 'heal-sustain'],
    counters: ['Karrie', 'X.Borg', 'Valir', 'Lunox', 'Diggie'],
    items: ['Sea Halberd', 'Dominance Ice', 'Divine Glaive', 'Malefic Roar'],
    spell: 'Purify / Sprint',
    tip: 'Jangan biarkan ia menumpuk Combo Energy gratis; wajib Anti-Heal + HP% damage (Karrie/Lunox).'
  },
  alpha: {
    name: 'Alpha', role: 'Jungle', tags: ['heal-sustain', 'true-damage'],
    counters: ['Valir', 'Baxia', 'Karrie', 'X.Borg', 'Moskov'],
    items: ['Dominance Ice', 'Sea Halberd', 'Glowing Wand', 'Antique Cuirass'],
    spell: 'Purify / Sprint',
    tip: 'Rushing Dominance Ice/Sea Halberd memotong sustain skill 2-nya; kite dari jarak jauh.'
  },
  lukas: {
    name: 'Lukas', role: 'Jungle', tags: ['heal-sustain', 'tank-cc', 'burst-phys'],
    counters: ['Karrie', 'Valir', 'Cici', 'X.Borg', 'Baxia'],
    items: ['Dominance Ice', 'Sea Halberd', 'Antique Cuirass'],
    spell: 'Flicker / Purify',
    tip: 'Jaga jarak saat ia masuk mode Sacred Beast; wajib Anti-Heal sebelum teamfight Lord.'
  },

  // ROAM / SUPPORT / TANK
  estes: {
    name: 'Estes', role: 'Roam', tags: ['heal-sustain', 'ube-system'],
    counters: ['Luo Yi', 'Atlas', 'Tigreal', 'Baxia', 'Carmilla', 'Kaja'],
    items: ['Glowing Wand', 'Dominance Ice', 'Sea Halberd'],
    spell: 'Flicker / Flameshot',
    tip: 'Terapkan anti-UBE ala M3/M4: wajib Anti-Heal + AoE pull/stun (Luo Yi / Atlas / Tigreal) saat mereka berkerumun.'
  },
  floryn: {
    name: 'Floryn', role: 'Roam', tags: ['heal-sustain', 'ube-system'],
    counters: ['Baxia', 'Luo Yi', 'Helcurt', 'Hayabusa', 'Yin'],
    items: ['Glowing Wand', 'Dominance Ice', 'Sea Halberd'],
    spell: 'Execute / Flicker',
    tip: 'Ulti-nya global dan kebal anti-heal sesaat; incar Floryn atau burst target sebelum heal penuh.'
  },
  angela: {
    name: 'Angela', role: 'Roam', tags: ['heal-sustain', 'shield-sustain'],
    counters: ['Esmeralda', 'Baxia', 'Kaja', 'Franco', 'Luo Yi'],
    items: ['Sea Halberd', 'Glowing Wand', 'Dominance Ice'],
    spell: 'Purify / Flicker',
    tip: 'Esmeralda mencuri shield Heartguard-nya; atau paksa teamfight di dua sisi map saat ulti Angela cooldown.'
  },
  mathilda: {
    name: 'Mathilda', role: 'Roam', tags: ['high-mobility', 'shield-sustain'],
    counters: ['Minsitthar', 'Khufra', 'Esmeralda', 'Kaja', 'Phoveus'],
    items: ['Athena\'s Shield', 'Dominance Ice', 'Sea Halberd'],
    spell: 'Flicker / Purify',
    tip: 'Minsitthar menghentikan dash Guiding Wind seluruh tim musuh.'
  },
  tigreal: {
    name: 'Tigreal', role: 'Roam', tags: ['tank-cc'],
    counters: ['Diggie', 'Valir', 'Akai', 'Wanwan', 'Valentina'],
    items: ['Tough Boots', 'Athena\'s Shield', 'Winter Crown'],
    spell: 'Purify',
    tip: 'Diggie Time Journey menghapus kombo Flicker + Implosion Tigreal secara total.'
  },
  khufra: {
    name: 'Khufra', role: 'Roam', tags: ['tank-cc'],
    counters: ['Diggie', 'Valir', 'Karrie', 'Franco', 'Akai'],
    items: ['Tough Boots', 'Malefic Roar', 'Divine Glaive'],
    spell: 'Purify / Flicker',
    tip: 'Tunggu Bouncing Ball selesai sebelum dash, atau gunakan Valir/Diggie untuk cancel inisiasi.'
  },
  franco: {
    name: 'Franco', role: 'Roam', tags: ['tank-cc'],
    counters: ['Diggie', 'Atlas', 'Lolita', 'Wanwan', 'Kagura'],
    items: ['Tough Boots', 'Winter Crown', 'Immortality'],
    spell: 'Purify (tidak tembus suppress) / Flicker',
    tip: 'Bloody Hunt adalah suppress (Purify tidak mempan); posisi di belakang frontline dan jaga jarak hook.'
  },
  hylos: {
    name: 'Hylos', role: 'Roam', tags: ['tank-cc', 'heal-sustain'],
    counters: ['Karrie', 'Valir', 'Lunox', 'Claude', 'X.Borg'],
    items: ['Demon Hunter Sword', 'Glowing Wand', 'Sea Halberd'],
    spell: 'Sprint / Purify',
    tip: 'Hylos lemah terhadap HP%-based damage (DHS, Karrie, Lunox) dan slow Valir.'
  },

  // MID LANE
  zhuxin: {
    name: 'Zhuxin', role: 'Mid', tags: ['tank-cc', 'sustained-magic'],
    counters: ['Fanny', 'Ling', 'Hayabusa', 'Kagura', 'Helcurt'],
    items: ['Radiant Armor', 'Tough Boots', 'Athena\'s Shield'],
    spell: 'Purify / Flicker',
    tip: 'Radiant Armor meredam damage lantern-nya; gunakan assassin backline dive agar ia tidak bebas zoning.'
  },
  valentina: {
    name: 'Valentina', role: 'Mid', tags: ['burst-magic', 'high-mobility'],
    counters: ['Fanny', 'Helcurt', 'Phoveus', 'Lylia', 'Kadita'],
    items: ['Athena\'s Shield', 'Radiant Armor', 'Tough Boots'],
    spell: 'Purify / Flicker',
    tip: 'Hindari memberi ulti teamfight gratis (Atlas/Tigreal) saat draft melawan Valentina.'
  },
  kagura: {
    name: 'Kagura', role: 'Mid', tags: ['burst-magic', 'high-mobility'],
    counters: ['Hayabusa', 'Lancelot', 'Chou', 'Radiant/Athena Tank', 'Helcurt'],
    items: ['Athena\'s Shield', 'Winter Crown', 'Rose Gold Meteor'],
    spell: 'Purify / Flicker',
    tip: 'Athena\'s Shield meredam burst payungnya; serang saat payung belum kembali ke tangannya.'
  },
  pharsa: {
    name: 'Pharsa', role: 'Mid', tags: ['burst-magic', 'high-ground'],
    counters: ['Fanny', 'Ling', 'Hayabusa', 'Kadita', 'Franco'],
    items: ['Athena\'s Shield', 'Winter Crown'],
    spell: 'Flicker',
    tip: 'Gunakan CC/knockup untuk menghentikan Feathered Air Strike atau dive dari flank saat ia berubah jadi burung.'
  },
  yve: {
    name: 'Yve', role: 'Mid', tags: ['sustained-magic', 'high-ground'],
    counters: ['Fanny', 'Ling', 'Yu Zhong', 'Kadita', 'Helcurt'],
    items: ['Radiant Armor', 'Tough Boots'],
    spell: 'Sprint / Flicker',
    tip: 'Dive langsung ke kotak Real World Manipulation dengan Yu Zhong/Fanny.'
  },
  luoyi: {
    name: 'Luo Yi', role: 'Mid', tags: ['burst-magic', 'tank-cc'],
    counters: ['Kagura', 'Lancelot', 'Ling', 'Diggie', 'Wanwan'],
    items: ['Athena\'s Shield', 'Tough Boots'],
    spell: 'Purify',
    tip: 'Jaga jarak antar rekan tim agar pasif Yin-Yang tidak memicu stun berantai.'
  },

  // EXP LANE
  yuzhong: {
    name: 'Yu Zhong', role: 'EXP', tags: ['heal-sustain', 'dive-backline'],
    counters: ['Dyroth', 'Cici', 'X.Borg', 'Baxia', 'Esmeralda'],
    items: ['Dominance Ice', 'Sea Halberd', 'Glowing Wand', 'Antique Cuirass'],
    spell: 'Flicker / Purify',
    tip: 'Hindari terkena 5 stack Sha Residue; beli Anti-Heal lebih awal di lane jika kalah trade.'
  },
  arlott: {
    name: 'Arlott', role: 'EXP', tags: ['high-mobility', 'heal-sustain', 'tank-cc'],
    counters: ['Phoveus', 'Minsitthar', 'Thamuz', 'Khufra', 'Diggie'],
    items: ['Dominance Ice', 'Antique Cuirass', 'Tough Boots'],
    spell: 'Purify / Flicker',
    tip: 'Phoveus dan Minsitthar menghukum dash Vengeance-nya; Purify menghapus mark CC-nya.'
  },
  terizla: {
    name: 'Terizla', role: 'EXP', tags: ['tank-cc', 'heal-sustain'],
    counters: ['Cici', 'X.Borg', 'Valir', 'Karrie', 'Dyroth'],
    items: ['Dominance Ice', 'Sea Halberd', 'Antique Cuirass'],
    spell: 'Purify / Flicker',
    tip: 'Kiting dengan hero mobilitas tinggi (Cici/X.Borg) dan hindari hit ke-3 skill 2-nya.'
  },
  esmeralda: {
    name: 'Esmeralda', role: 'EXP', tags: ['shield-sustain', 'high-mobility'],
    counters: ['Dyroth', 'Karrie', 'Thamuz', 'Baxia', 'Lunox'],
    items: ['Sea Halberd', 'Dominance Ice', 'Glowing Wand'],
    spell: 'Sprint / Flicker',
    tip: 'Jangan pick hero ber-shield tebal melawan Esmeralda; gunakan burst penetration atau Anti-Heal.'
  },
  ruby: {
    name: 'Ruby', role: 'EXP', tags: ['heal-sustain', 'tank-cc'],
    counters: ['Phoveus', 'Dyroth', 'X.Borg', 'Valir', 'Diggie'],
    items: ['Dominance Ice', 'Sea Halberd', 'Glowing Wand', 'Tough Boots'],
    spell: 'Purify',
    tip: 'Anti-Heal + Phoveus membatasi dash dan spell vamp-nya.'
  },
  cici: {
    name: 'Cici', role: 'EXP', tags: ['high-mobility', 'heal-sustain'],
    counters: ['Phoveus', 'Minsitthar', 'Khufra', 'Saber', 'Chou'],
    items: ['Dominance Ice', 'Antique Cuirass'],
    spell: 'Flicker / Vengeance',
    tip: 'Jangan adu sustain 1v1 dengan tank tebal; lock ia dengan hard CC atau burst.'
  },

  // GOLD LANE
  harith: {
    name: 'Harith', role: 'Gold', tags: ['high-mobility', 'shield-sustain', 'sustained-magic'],
    counters: ['Esmeralda', 'Phoveus', 'Minsitthar', 'Khufra', 'Kaja'],
    items: ['Radiant Armor', 'Dominance Ice', 'Tough Boots'],
    spell: 'Purify / Flicker',
    tip: 'Esmeralda mengisap shield Chrono Dash-nya; Minsitthar/Khufra/Phoveus mematikan mobilitasnya.'
  },
  granger: {
    name: 'Granger', role: 'Gold', tags: ['burst-phys', 'high-mobility'],
    counters: ['Lolita', 'Natalia', 'Hayabusa', 'Fanny', 'Chou'],
    items: ['Antique Cuirass', 'Blade Armor', 'Wind of Nature'],
    spell: 'Vengeance / Flicker',
    tip: 'Lolita bisa memantulkan Rhapsody & Death Sonata-nya; dive backline saat skill dash-nya cooldown.'
  },
  beatrix: {
    name: 'Beatrix', role: 'Gold', tags: ['burst-phys', 'dps-marksman', 'high-ground'],
    counters: ['Natalia', 'Hayabusa', 'Ling', 'Lolita', 'Chou'],
    items: ['Antique Cuirass', 'Wind of Nature', 'Blade Armor'],
    spell: 'Flicker / Vengeance',
    tip: 'Tutup ruang high-ground dan flank dari bush saat ia memakai Renner/Bennett.'
  },
  claude: {
    name: 'Claude', role: 'Gold', tags: ['dps-marksman', 'high-mobility'],
    counters: ['Lesley', 'Brody', 'Kaja', 'Franco', 'Khufra'],
    items: ['Dominance Ice', 'Blade Armor', 'Wind of Nature'],
    spell: 'Vengeance / Flicker',
    tip: 'Tekan laning early (Brody/Clint/Lesley); Dominance Ice menurunkan attack speed Blazing Duet.'
  },
  moskov: {
    name: 'Moskov', role: 'Gold', tags: ['dps-marksman', 'split-push'],
    counters: ['Lolita', 'Belerick', 'Natalia', 'Saber', 'Brody'],
    items: ['Dominance Ice', 'Blade Armor', 'Wind of Nature'],
    spell: 'Vengeance / Purify',
    tip: 'Jangan berdiri membelakangi tembok agar tidak terkena stun Spear of Misery; Belerick + Blade Armor efektif.'
  },
  miya: {
    name: 'Miya', role: 'Gold', tags: ['dps-marksman'],
    counters: ['Belerick', 'Saber', 'Eudora', 'Clint', 'Brody'],
    items: ['Dominance Ice', 'Blade Armor', 'Wind of Nature'],
    spell: 'Vengeance / Flicker',
    tip: 'Belerick + Blade Armor + Dominance Ice membuat Miya merugikan dirinya sendiri di late game.'
  },
  karrie: {
    name: 'Karrie', role: 'Gold', tags: ['dps-marksman', 'true-damage'],
    counters: ['Lesley', 'Brody', 'Pharsa', 'Xavier', 'Hayabusa'],
    items: ['Dominance Ice', 'Wind of Nature', 'Winter Crown'],
    spell: 'Flicker / Sprint',
    tip: 'Karrie menembus armor tank; counter-nya adalah jarak tembak lebih jauh (Pharsa/Xavier/Lesley) atau burst assassin.'
  },
  wanwan: {
    name: 'Wanwan', role: 'Gold', tags: ['dps-marksman', 'high-mobility'],
    counters: ['Phoveus', 'Minsitthar', 'Khufra', 'Franco', 'Kaja'],
    items: ['Winter Crown', 'Wind of Nature', 'Dominance Ice'],
    spell: 'Flicker',
    tip: 'Jangan beri stack weakness; Phoveus dan Minsitthar sangat efektif menghukum lompatan pasifnya.'
  },
  bruno: {
    name: 'Bruno', role: 'Gold', tags: ['dps-marksman', 'burst-phys'],
    counters: ['Lolita', 'Belerick', 'Brody', 'Hayabusa', 'Tigreal'],
    items: ['Blade Armor', 'Dominance Ice', 'Wind of Nature'],
    spell: 'Vengeance / Flicker',
    tip: 'Lolita memblokir bola Volley Shot-nya; gank saat bola crit-nya belum terkumpul.'
  },
  brody: {
    name: 'Brody', role: 'Gold', tags: ['burst-phys', 'dps-marksman'],
    counters: ['Claude', 'Hayabusa', 'Ling', 'Lolita', 'Chou'],
    items: ['Antique Cuirass', 'Wind of Nature'],
    spell: 'Purify / Flicker',
    tip: 'Jangan biarkan 4 stack Abyss Mark menumpuk; Wind of Nature dipakai tepat sebelum ulti meledak.'
  }
};

export function listSupportedHeroes() {
  return Object.values(HERO_DB).map(h => ({ name: h.name, role: h.role, tags: h.tags }));
}

function findHeroEntry(inputName) {
  const norm = String(inputName || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  if (!norm) return null;
  if (HERO_DB[norm]) return HERO_DB[norm];
  return Object.values(HERO_DB).find(h => h.name.toLowerCase().replace(/[^a-z0-9]/g, '') === norm) || null;
}

/**
 * Rule-based Draft Counter & Itemization Engine grounded in M1-M6 meta lessons
 */
export function analyzeDraftRuleBased({ enemyHeroes = [], allyHeroes = [], targetRole = 'all' }) {
  const matchedEnemies = enemyHeroes.map(findHeroEntry).filter(Boolean);
  const unmatched = enemyHeroes.filter(n => !findHeroEntry(n));

  if (matchedEnemies.length === 0) {
    throw new Error('Pilih atau masukkan minimal 1 hero musuh yang valid untuk dianalisis.');
  }

  // Score counter heroes across all matched enemies
  const counterScores = new Map();
  const itemCounts = new Map();
  const tagCounts = new Map();

  for (const enemy of matchedEnemies) {
    for (const tag of enemy.tags) {
      tagCounts.set(tag, (tagCounts.get(tag) || 0) + 1);
    }
    enemy.counters.forEach((cName, idx) => {
      const weight = enemy.counters.length - idx;
      const prev = counterScores.get(cName) || { name: cName, score: 0, against: [] };
      prev.score += weight;
      if (!prev.against.includes(enemy.name)) prev.against.push(enemy.name);
      counterScores.set(cName, prev);
    });
    enemy.items.forEach((it, idx) => {
      const prev = itemCounts.get(it) || { name: it, score: 0, reasons: [] };
      prev.score += (enemy.items.length - idx);
      if (!prev.reasons.includes(enemy.name)) prev.reasons.push(enemy.name);
      itemCounts.set(it, prev);
    });
  }

  // Filter counter picks by role if targetRole is specified (and hero exists in HERO_DB)
  const sortedCounters = [...counterScores.values()]
    .map(c => {
      const info = findHeroEntry(c.name);
      return { ...c, role: info?.role || 'Flex' };
    })
    .filter(c => targetRole === 'all' || c.role === 'Flex' || c.role.toLowerCase() === targetRole.toLowerCase())
    .sort((a, b) => b.score - a.score)
    .slice(0, 6);

  const priorityItems = [...itemCounts.values()]
    .sort((a, b) => b.score - a.score)
    .slice(0, 5);

  // Determine macro threats & M-Series strategy
  const hasHeal = (tagCounts.get('heal-sustain') || 0) > 0 || (tagCounts.get('ube-system') || 0) > 0;
  const hasMobility = (tagCounts.get('high-mobility') || 0) >= 2 || matchedEnemies.some(e => ['Fanny', 'Ling', 'Joy', 'Nolan', 'Harith'].includes(e.name));
  const hasMagic = (tagCounts.get('burst-magic') || 0) + (tagCounts.get('sustained-magic') || 0) >= 2;
  const hasDps = (tagCounts.get('dps-marksman') || 0) > 0;
  const hasHeavyCC = (tagCounts.get('tank-cc') || 0) >= 2;

  const threats = [];
  if (hasHeal) threats.push('Heavy Sustain / UBE Heal (Wajib 1 Lifebane Anti-Heal: Dominance Ice / Sea Halberd / Glowing Wand)');
  if (hasMobility) threats.push('High-Mobility Dive (M5 Lesson: Wajib Hard CC / Suppress seperti Khufra, Minsitthar, Kaja, Franco)');
  if (hasMagic) threats.push('Magic Burst / Poke Tinggi (Prioritaskan Athena\'s Shield untuk burst atau Radiant Armor untuk sustained DPS)');
  if (hasDps) threats.push('Late-Game Marksman DPS (Dominance Ice + Blade Armor / Wind of Nature pada timing teamfight)');
  if (hasHeavyCC) threats.push('Heavy CC Chain (Pertimbangkan Diggie Roam atau Purify pada Core/Gold Laner)');

  const gameplan = [
    hasMobility
      ? 'Early (0-4m): Kawal atau invasi buff musuh ala ECHO M4; jangan beri assassin ruang snowball gratis.'
      : 'Early (0-4m): Amankan prioritas wave clear di Mid & EXP agar Roam bebas buka vision Turtle pertama.',
    hasHeal
      ? 'Mid (5-10m): Pastikan Roam/Mage sudah punya 1 item Anti-Heal (jangan menumpuk karena pasif Lifebane tidak stack!). Pancing teamfight terpisah agar musuh tidak bisa berkumpul.'
      : 'Mid (5-10m): Mainkan kontrak makro ala M6 — tukar objektif (Turret/Turtle) dan jaga posisi backline dari flank.',
    'Late (12m+): Simpan Hard CC/Wind of Nature/Winter Crown khusus untuk ancaman utama musuh saat perebutan Lord.'
  ];

  return {
    mode: 'rule-engine',
    enemies: matchedEnemies.map(e => ({ name: e.name, role: e.role, tip: e.tip, spell: e.spell })),
    unmatched,
    allyHeroes,
    targetRole,
    threats,
    counterPicks: sortedCounters,
    priorityItems,
    gameplan,
    mSeriesRef: hasHeal ? M_SERIES_PLAYBOOK[2] : (hasMobility ? M_SERIES_PLAYBOOK[4] : M_SERIES_PLAYBOOK[5])
  };
}

/**
 * Vision AI analysis for uploaded MLBB Draft / Scoreboard screenshots using Gemini API
 * Falls back cleanly if GEMINI_API_KEY is not configured.
 */
export async function analyzeScreenshotWithVision({ imageBase64, mimeType = 'image/jpeg', notes = '' }) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return {
      mode: 'needs_vision_key',
      needsVisionKey: true,
      message: 'GEMINI_API_KEY belum diset di server (.env / Vercel). Tambahkan GEMINI_API_KEY untuk analisis screenshot otomatis, atau gunakan Draft Picker di bawah untuk analisis counter instan tanpa API key!'
    };
  }

  const cleanBase64 = String(imageBase64 || '').replace(/^data:image\/\w+;base64,/, '');
  if (!cleanBase64) {
    throw new Error('Gambar screenshot kosong atau tidak valid.');
  }

  const systemPrompt = `Kamu adalah Analis Pro Mobile Legends: Bang Bang (MLBB) setingkat analis MPL & M-Series World Championship (M1-M6).
Tugasmu menganalisis screenshot Draft Pick, Loading Screen, atau In-Game Scoreboard MLBB yang diupload user.
Gunakan prinsip strategi pro:
- M1/M2: Respect bans & objective control
- M3/M4: Anti-UBE sustain (Lifebane tidak stack: pilih Dominance Ice/Sea Halberd/Glowing Wand sesuai role), Flex picks, buff invade
- M5/M6: Hard CC vs High Mobility, Win-condition macro contract, timing Wind of Nature/Winter Crown/Athena/Radiant.

Jawab dalam Bahasa Indonesia yang terstruktur, singkat, tajam, dan praktis:
1. **Deteksi Komposisi** (Hero Tim Kita vs Hero Musuh / Item yang terlihat)
2. **Ancaman Utama & Win Condition Musuh**
3. **Rekomendasi Counter Pick** (per lane yang masih kosong atau matchup terbaik)
4. **Rekomendasi Counter Item & Battle Spell** (spesifik per role)
5. **Gameplan Makro (Early / Mid / Late & Setup Lord)**`;

  const resp = await axios.post(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`,
    {
      contents: [
        {
          parts: [
            { text: `${systemPrompt}\n\nCatatan tambahan user: ${notes || 'Analisis screenshot ini dan berikan counter terbaik.'}` },
            { inline_data: { mime_type: mimeType, data: cleanBase64 } }
          ]
        }
      ]
    },
    { timeout: 30000 }
  );

  const analysisText = resp.data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!analysisText) {
    throw new Error('Model Vision tidak mengembalikan hasil analisis.');
  }

  return {
    mode: 'vision-ai',
    needsVisionKey: false,
    analysisText
  };
}
