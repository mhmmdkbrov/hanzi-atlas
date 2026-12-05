import type { ConfusablePair } from './types'

/**
 * Hand-curated look-alike pairs with factual notes about their *shapes*.
 * Notes describe glyph structure only; meanings come from the dictionary.
 * Contributions welcome — keep notes verifiable by looking at the characters.
 */
export const CONFUSABLES: ConfusablePair[] = [
  { a: '土', b: '士', note: '土: the lower horizontal is the longer one. 士: the upper horizontal is the longer one.' },
  { a: '未', b: '末', note: '未: the upper horizontal is shorter than the lower one. 末: the upper horizontal is the longer one.' },
  { a: '日', b: '目', note: '日 has one inner horizontal (two compartments); 目 has two inner horizontals (three compartments) and is taller.' },
  { a: '人', b: '入', note: '人: the long left-falling stroke reaches the top and the right-falling stroke starts from its middle. 入: the right-falling stroke reaches the top and the left-falling stroke is the shorter one.' },
  { a: '大', b: '太', note: '太 is 大 with an extra dot placed under the crossing.' },
  { a: '大', b: '犬', note: '犬 is 大 with a dot at the upper right.' },
  { a: '太', b: '犬', note: 'Both add a dot to 大: 太 below the crossing, 犬 at the upper right.' },
  { a: '己', b: '已', note: '己: the final vertical-hook does not close the top-left gap. 已: the stroke rises halfway up the left side.' },
  { a: '王', b: '玉', note: '玉 is 王 with a dot at the lower right.' },
  { a: '王', b: '主', note: '主 is 王 with a dot on top.' },
  { a: '天', b: '夫', note: '天: the vertical/left-falling stroke starts below the top horizontal. 夫: it pierces through the top horizontal.' },
  { a: '千', b: '干', note: '千 starts with a short left-falling stroke on top; 干 starts with a horizontal.' },
  { a: '干', b: '于', note: '干 ends with a straight vertical; 于 ends with a vertical hook.' },
  { a: '午', b: '牛', note: '牛: the vertical pierces through the top. 午: the vertical starts below the top horizontal.' },
  { a: '白', b: '百', note: '百 is 白 with a horizontal stroke on top.' },
  { a: '木', b: '本', note: '本 adds a short horizontal across the lower part of the vertical of 木.' },
  { a: '木', b: '术', note: '术 is 木 with a dot at the upper right.' },
  { a: '刀', b: '力', note: '力: the left-falling stroke crosses through the top of the hook. 刀: it does not cross.' },
  { a: '儿', b: '几', note: '几 has a horizontal joining the tops of the two strokes; 儿 has no top stroke.' },
  { a: '买', b: '卖', note: '卖 is 买 with 十 on top.' },
  { a: '问', b: '间', note: '问 has 口 inside 门; 间 has 日 inside 门.' },
  { a: '休', b: '体', note: '休 = 亻+ 木. 体 = 亻+ 本 (木 with an extra short horizontal).' },
  { a: '找', b: '我', note: '我 begins with a left-falling stroke and its left part is 手-like; 找 is 扌 + 戈 with no initial stroke on top.' },
  { a: '左', b: '右', note: '左 has 工 under the frame; 右 has 口. Stroke order also differs: 左 starts with the horizontal, 右 with the left-falling stroke.' },
  { a: '晚', b: '晓', note: 'Left side 日 in both; 晚 has 免 on the right, 晓 has 尧.' },
  { a: '狗', b: '够', note: '狗 = 犭+ 句; 够 = 句 + 多.' },
  { a: '已', b: '巳', note: '巳: the final stroke rises all the way and closes the top. 已: it stops halfway.' },
  { a: '贝', b: '见', note: '见 ends with a vertical-bend-hook; 贝 ends with a dot.' },
  { a: '今', b: '令', note: '令 is written like 今 plus one more stroke: a final dot under the フ-shaped stroke (5 strokes vs 4).' },
  { a: '准', b: '谁', note: '准 = 冫+ 隹; 谁 = 讠+ 隹.' },
]
