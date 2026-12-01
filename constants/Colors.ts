const light = {
  text: '#17201c',
  muted: '#5c6863',
  background: '#f6f4ee',
  card: '#ffffff',
  border: '#e2ded3',
  tint: '#0f6b4f',
  tintSoft: '#e3f1ea',
  onTint: '#ffffff',
  accent: '#b7791f',
  danger: '#c0392b',
  tabIconDefault: '#8a948f',
  tabIconSelected: '#0f6b4f',
};

const dark: typeof light = {
  text: '#eef2ef',
  muted: '#9aa6a0',
  background: '#0d1311',
  card: '#161f1b',
  border: '#26332d',
  tint: '#43c08f',
  tintSoft: '#16362a',
  onTint: '#06150f',
  accent: '#e0a84a',
  danger: '#ef6b5b',
  tabIconDefault: '#6c7873',
  tabIconSelected: '#43c08f',
};

export type Palette = typeof light;
export default { light, dark };
