import React from 'react';
import { useI18n } from '../i18n';

// Donut chart sans dépendance (SVG) pour afficher la répartition des dépenses par catégories
// Props:
// - data: Array<{ label: string, value: number, color?: string }>
// - size: number (px)
// - thickness: number (px)
// - centerLabel: string | ReactNode
// - questionnaireBudgets: Object avec les montants initiaux du questionnaire par catégorie
export default function CategoryDonut({ data, size = 30, thickness = 50, centerLabel, questionnaireBudgets = {} }) {
  const { t, lang } = useI18n();
  
  // Détecter le mode sombre
  const isDarkMode = document.documentElement.classList.contains('dark');
  
  // Fonction pour traduire les noms des catégories
  const getCategoryName = (categoryKey) => {
    const categoryMap = {
      'Loyer': 'category.loyer',
      'Électricité': 'category.electricite',
      'Electricité': 'category.electricite',
      'Electricite': 'category.electricite',
      'Eau': 'category.eau',
      'Internet': 'category.internet',
      'Nourriture': 'category.nourriture',
      'Transport': 'category.transport',
      'Loisirs': 'category.loisirs',
      'Santé': 'category.sante',
      // Variants courants
      'Logement': 'category.loyer',
      'Vêtement': 'category.vetement',
      'Vetement': 'category.vetement',
      // Noms composés
      'Nourriture / Courses': 'questionnaire.foodLabel',
      'Loyer / Crédit logement': 'questionnaire.rentLabel'
    };
    
    const translationKey = categoryMap[categoryKey] || categoryKey;
    return t(translationKey, categoryKey);
  };

  // Fonction pour obtenir le montant du questionnaire pour une catégorie
  const getQuestionnaireBudget = (categoryKey) => {
    const categoryKeyLower = String(categoryKey || '').toLowerCase().trim();
    
    // Mapping des clés de catégories vers les clés du questionnaire
    const categoryMapping = {
      'loyer': 'loyer',
      'logement': 'loyer',
      'électricité': 'electricite',
      'electricité': 'electricite',
      'electricite': 'electricite',
      'eau': 'eau',
      'internet': 'internet',
      'nourriture': 'nourriture',
      'transport': 'transport',
      'loisirs': 'loisirs',
      'santé': 'sante',
      'sante': 'sante',
      'vêtement': 'vetement',
      'vetement': 'vetement'
    };
    
    const questionnaireKey = categoryMapping[categoryKeyLower] || categoryKeyLower;
    return Number(questionnaireBudgets[questionnaireKey] || 0);
  };
  
  // Afficher toutes les catégories, même avec des valeurs de 0
  const allCategories = (data || []).map(d => ({
    ...d,
    value: Number(d.value || 0)
  }));
  
  // Déterminer la valeur à afficher et à utiliser pour la longueur des segments
  // Priorité: budgets du questionnaire (modifications des dépenses) > dépenses réelles du mois
  const categoriesWithDisplay = allCategories.map(d => ({
    ...d,
    questionnaireBudget: d.questionnaireBudget || getQuestionnaireBudget(d.label || d.name),
    displayValue: (Number(d.questionnaireBudget || getQuestionnaireBudget(d.label || d.name)) > 0)
      ? Number(d.questionnaireBudget || getQuestionnaireBudget(d.label || d.name))
      : Number(d.value || 0)
  }));
  // Total affiché au centre = somme des valeurs affichées (incluant modifications du questionnaire)
  const centerTotal = categoriesWithDisplay.reduce((s, d) => s + (Number(d.displayValue || 0)), 0);

  // Les segments du donut utilisent la valeur d'affichage (displayValue)
  const allQuestionnaireCategories = categoriesWithDisplay.filter(cat => cat.displayValue > 0);
  // Rayon du donut (plus grand par défaut). L'épaisseur plus fine laisse une zone centrale large pour le total
  const radius = (size - thickness) / 2;
  const circumference = 2 * Math.PI * radius;

  // Tailles de police
  const labelFontSize = Math.max(12, Math.round(size * 0.04));
  const valueFontSize = Math.max(20, Math.round(size * 0.085));
  const labelYOffset = -Math.round(size * 0.035);
  const valueYOffset = Math.round(size * 0.055);
  // Police uniforme pour les labels de segments
  const segmentLabelFontSize = Math.max(11, Math.round(size * 0.038));
  // Rayon pour positionner le label encore plus vers le bord extérieur (marqueur jaune)
  const segmentLabelRadius = radius - (thickness / 8);
  // Angle minimum pour afficher un label (évite chevauchement)
  const minAngleForLabel = 8;
  // Padding pour le texte à l'intérieur du segment
  const innerTextPadding = 6;
  // Espace extérieur pour labels hors donut
  const outerPad = Math.max(28, Math.round(size * 0.18));
  const outsideLabelRadius = radius + (thickness / 2) + 0.1;
  const outsideFontSize = Math.max(11, Math.round(size * 0.034));
  const outsideLineGap = Math.round(outsideFontSize * 1.2);

  // Estimation simple de largeur de texte en pixels
  const estimateTextWidth = (str, fs) => {
    const s = String(str || '');
    const avg = 0.58; // moyenne empirique pour chiffres/virgules/espaces
    return s.length * fs * avg;
  };

  // Calcule une taille de police adaptée au segment pour 2 lignes (montant + MAD)
  const computeFontSizeForSegment = (amountStr, segmentAngle) => {
    const arcLen = (segmentAngle / 360) * (2 * Math.PI * segmentLabelRadius);
    // Contraintes: largeur (arc), hauteur (épaisseur anneau pour 2 lignes)
    const maxFsByWidth = Math.max(9, Math.floor((arcLen - innerTextPadding * 2) / Math.max(1, estimateTextWidth(amountStr, 1))));
    const maxFsByHeight = Math.max(9, Math.floor((thickness - innerTextPadding * 2) / 2));
    const fs = Math.min(segmentLabelFontSize, maxFsByWidth, maxFsByHeight);
    return fs;
  };

  // Hash util for stable ordering per label
  const hashString = (str) => {
    let h = 0;
    for (let i = 0; i < String(str || '').length; i++) {
      h = ((h << 5) - h) + String(str)[i].charCodeAt(0);
      h |= 0;
    }
    return Math.abs(h);
  };

  // Generate a distinct color for any index using HSL with golden angle to avoid duplicates
  const hslToHex = (h, s, l) => {
    h = h % 360; s /= 100; l /= 100;
    const c = (1 - Math.abs(2 * l - 1)) * s;
    const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
    const m = l - c / 2;
    let r = 0, g = 0, b = 0;
    if (0 <= h && h < 60) { r = c; g = x; b = 0; }
    else if (60 <= h && h < 120) { r = x; g = c; b = 0; }
    else if (120 <= h && h < 180) { r = 0; g = c; b = x; }
    else if (180 <= h && h < 240) { r = 0; g = x; b = c; }
    else if (240 <= h && h < 300) { r = x; g = 0; b = c; }
    else { r = c; g = 0; b = x; }
    const to255 = (v) => Math.round((v + m) * 255);
    const toHex = (n) => n.toString(16).padStart(2, '0');
    return `#${toHex(to255(r))}${toHex(to255(g))}${toHex(to255(b))}`;
  };
  const colorFromIndex = (i) => {
    const goldenAngle = 137.508; // for even hue distribution
    const h = (i * goldenAngle) % 360;
    const s = 70; // saturation
    const l = 50; // lightness
    return hslToHex(h, s, l);
  };

  // Build a stable, unique color map for all labels in this dataset
  const labelsInData = (data || []).map(d => String(d.label || d.name || ''));
  const uniqueLabels = Array.from(new Set(labelsInData));
  // Sort by hash to keep stable assignment across renders independent of input order
  uniqueLabels.sort((a, b) => hashString(a) - hashString(b));
  const labelToColor = new Map(uniqueLabels.map((lab, idx) => [lab, colorFromIndex(idx)]));

  // Calcul des arcs: utiliser toutes les catégories du questionnaire
  const raw = allQuestionnaireCategories.map((d) => ({
    key: d.label || d.name,
    label: getCategoryName(d.label || d.name),
    value: Number(d.value || 0),
    questionnaireBudget: Number(d.questionnaireBudget || getQuestionnaireBudget(d.label || d.name) || 0),
    displayValue: Number(d.displayValue || 0),
    color: d.color || labelToColor.get(String(d.label || d.name)) || colorFromIndex(0),
    // Plus utilisé après, laissé pour compatibilité
    rawDash: 0
  }));

  // Espace entre segments
  const gapPx = Math.min(2, Math.max(0.5, circumference * 0.002));
  const count = raw.length;
  const gapTotal = gapPx * Math.max(0, count);
  const usableCirc = Math.max(1, circumference - gapTotal);

  // Répartition strictement proportionnelle aux montants (aucun biais de taille minimale)
  let cumulative = 0;
  const sumDisplay = raw.reduce((s, r) => s + (Number(r.displayValue || 0)), 0);
  const segments = raw.map((r) => {
    const dash = sumDisplay ? (r.displayValue / sumDisplay) * usableCirc : 0;
    const seg = {
      label: r.label,
      value: r.value,
      questionnaireBudget: r.questionnaireBudget,
      displayValue: r.displayValue,
      percent: sumDisplay ? Math.round(((Number(r.displayValue || 0) / sumDisplay) * 100)) : 0,
      color: r.color,
      dash,
      offset: cumulative
    };
    cumulative += dash + gapPx;
    return seg;
  });

  // Préparer les labels externes (sans flèches) + anti-chevauchement simple par côté
  const labelCandidates = segments
    .map((s, i) => {
      if (!s.displayValue || s.displayValue <= 0) return null;
      const segmentAngle = (s.dash / circumference) * 360;
      const midAngle = (s.offset / circumference) * 360 + (segmentAngle / 2);
      const rad = (midAngle - 90) * Math.PI / 180;
      const right = Math.cos(rad) >= 0;
      const x = Math.cos(rad) * outsideLabelRadius;
      const y = Math.sin(rad) * outsideLabelRadius;
      return { i, right, x, y, amountStr: formatNumberOnly(s.displayValue), color: s.color };
    })
    .filter(Boolean);

  const adjustSide = (items) => {
    const sorted = items.slice().sort((a, b) => a.y - b.y);
    // Forward pass (push down)
    for (let k = 1; k < sorted.length; k++) {
      if (sorted[k].y - sorted[k - 1].y < outsideLineGap) {
        sorted[k].y = sorted[k - 1].y + outsideLineGap;
      }
    }
    // Backward pass (pull up to reduce drift)
    for (let k = sorted.length - 2; k >= 0; k--) {
      if (sorted[k + 1].y - sorted[k].y < outsideLineGap) {
        sorted[k].y = sorted[k + 1].y - outsideLineGap;
      }
    }
    return sorted;
  };

  const rightSide = adjustSide(labelCandidates.filter(l => l.right));
  const leftSide = adjustSide(labelCandidates.filter(l => !l.right));
  const adjustedMap = new Map();
  rightSide.forEach(l => adjustedMap.set(l.i, l));
  leftSide.forEach(l => adjustedMap.set(l.i, l));

  return (
    <div className="w-full h-full flex items-center justify-center">
      {/* Zone graphique agrandie avec positionnement relatif pour centrer le libellé */}
      <div className="relative flex-shrink-0 flex items-center justify-center" style={{ width: size, height: size }}>
        <svg 
          width={size} 
          height={size} 
          viewBox={`${-outerPad} ${-outerPad} ${size + outerPad * 2} ${size + outerPad * 2}`}
          style={{ maxWidth: '100%', maxHeight: '100%' }}
          preserveAspectRatio="xMidYMid meet"
        >
          <g transform={`translate(${size / 2}, ${size / 2})`}>
            {/* Fond */}
            <circle r={radius} cx={0} cy={0} fill="transparent" stroke={isDarkMode ? '#374151' : '#eef2ff'} strokeWidth={thickness} />
            {/* Segments */}
            {segments.map((s, i) => {
              const segmentAngle = (s.dash / circumference) * 360;
              const midAngle = (s.offset / circumference) * 360 + (segmentAngle / 2);
              // Position au centre du segment, au milieu de l'épaisseur de l'anneau
              const labelX = Math.cos((midAngle - 90) * Math.PI / 180) * segmentLabelRadius;
              const labelY = Math.sin((midAngle - 90) * Math.PI / 180) * segmentLabelRadius;
              const anchor = 'middle';

              return (
                <g key={i}>
                  <circle
                    r={radius}
                    cx={0}
                    cy={0}
                    fill="transparent"
                    stroke={s.color}
                    strokeWidth={thickness}
                    strokeDasharray={`${s.dash} ${circumference - s.dash}`}
                    strokeDashoffset={-s.offset}
                    strokeLinecap="round"
                    transform="rotate(-90)" // démarre en haut
                  />
                </g>
              );
            })}

            {/* Labels externes (2 lignes: montant puis MAD) avec anti-chevauchement */}
            <g>
              {segments.map((s, i) => {
                const adj = adjustedMap.get(i);
                if (!adj) return null;
                const right = adj.right;
                const xOut = adj.x;
                const yOut = adj.y;
                return (
                  <text
                    key={`lbl-${i}`}
                    x={xOut}
                    y={yOut}
                    textAnchor={right ? 'start' : 'end'}
                    dominantBaseline="middle"
                    style={{ 
                      fill: isDarkMode ? '#ffffff' : '#111827',
                      fontSize: outsideFontSize,
                      fontWeight: 800,
                      pointerEvents: 'none',
                      paintOrder: 'stroke',
                      stroke: isDarkMode ? 'rgba(0,0,0,0.65)' : 'rgba(255,255,255,0.85)',
                      strokeWidth: 2
                    }}
                  >
                    <tspan x={xOut} dy={-outsideFontSize * 0.25}>{adj.amountStr}</tspan>
                    <tspan x={xOut} dy={outsideFontSize * 1.1} style={{ fontWeight: 700, opacity: 0.9 }}>MAD</tspan>
                  </text>
                );
              })}
            </g>

            {/* Libellé centré en SVG pour un centrage pixel-perfect */}
            {(!centerLabel) ? (
              <g style={{ pointerEvents: 'none' }}>
                <text
                  x="0"
                  y={labelYOffset}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  style={{ fill: isDarkMode ? '#9ca3af' : '#6b7280', fontSize: labelFontSize, fontWeight: 600 }}
                >
                  {lang === 'ar' ? 'إجمالي المصروفات' : 'Total dépenses'}
                </text>
                <text
                  x="0"
                  y={valueYOffset}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  style={{ fill: isDarkMode ? '#f9fafb' : '#111827', fontSize: valueFontSize, fontWeight: 800 }}
                >
                  {formatMAD(centerTotal)}
                </text>
              </g>
            ) : (
              <foreignObject x={-size/2} y={-size/2} width={size} height={size} style={{ pointerEvents: 'none' }}>
                <div xmlns="http://www.w3.org/1999/xhtml" className="w-full h-full flex items-center justify-center text-center">
                  {centerLabel}
                </div>
              </foreignObject>
            )}
          </g>
        </svg>
      </div>
    </div>
  );
}

const defaultColors = [
  '#22c55e', '#06b6d4', '#f59e0b', '#ef4444', '#6366f1', '#a855f7', '#14b8a6', '#84cc16',
  '#0ea5e9', '#eab308', '#10b981', '#3b82f6', '#f97316', '#8b5cf6', '#d946ef', '#06d6a0',
  '#ffd166', '#ef476f', '#118ab2', '#073b4c', '#2dd4bf', '#4ade80', '#fb7185', '#60a5fa'
];

function formatMAD(value) {
  try {
    return new Intl.NumberFormat('fr-MA', { style: 'currency', currency: 'MAD' }).format(Number(value) || 0);
  } catch {
    return `${Number(value) || 0} MAD`;
  }
}

function formatNumberOnly(value) {
  try {
    return new Intl.NumberFormat('fr-MA', { 
      minimumFractionDigits: 2, 
      maximumFractionDigits: 2 
    }).format(Number(value) || 0);
  } catch {
    return `${Number(value) || 0}`;
  }
}


