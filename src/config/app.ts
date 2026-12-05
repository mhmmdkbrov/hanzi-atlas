/** Change these to rebrand a fork. */
export const APP = {
  name: 'Hanzi Atlas',
  nameZh: '汉字图谱',
  repoUrl: 'https://github.com/mhmmdkbrov/hanzi-atlas',
  version: '0.1.0',
} as const

/** Base URL for static datasets (respects Vite's `base`). */
export const DATA_BASE = `${import.meta.env.BASE_URL}data/`
