// The farmyard's default colours: buttercup yellow, barn red, hollyhock pink, mud brown, sky blue
// and puddle silver, and the tones built around them. Scenery in src/scenery takes a palette of
// this shape and defaults to this one; pass another of the same shape as `pal`.

// A sky mood: gradient stops from the top of the sky to the horizon, and the three tones
// of its clouds (body, underside, edge light).
const mood = (stops, cloud, extra = {}) => ({ stops, cloud, ...extra });

export const skyMoods = {
  // grey morning just after the rain, breaking into pale silver
  greyMorning: mood(['#a7b6c6', '#bfcbd5', '#dfe3e1', '#f3ead8'], { fill: '#f4f5f5', under: '#c2cad7', edge: '#ffffff' }),
  // mid-morning: the grey thinning to white, a brighter glow where the sun hides
  whiteGlow: mood(['#b5c3cf', '#d3dde3', '#eef0ec', '#f8f1e0'], { fill: '#f3f4f3', under: '#c0c8d3', edge: '#ffffff' }, { glow: '#fffdf2' }),
  // late morning: the first patch of blue, a cloud with a bright silver edge
  firstBlue: mood(['#7fb2dc', '#a9cfe9', '#d9e9ee', '#f4efdf'], { fill: '#dfe5ea', under: '#a9b5c6', edge: '#ffffff' }, { glow: '#fffbe6' }),
  // nearly midday: more blue than grey, the sun behind one last thin cloud
  nearlyMidday: mood(['#5aa9e2', '#8fc8ee', '#cde8f5', '#f3f1dc'], { fill: '#f7f8f6', under: '#c5d4e2', edge: '#ffffff' }, { glow: '#fff6c9' }),
  // midday: hot clear blue, full sun
  midday: mood(['#3d9be0', '#6fb9ec', '#b5ddf5', '#eaf3e4'], { fill: '#ffffff', under: '#cfe0ee', edge: '#ffffff' }, { glow: '#ffe98a', sun: '#ffd84a' }),
  // late afternoon: soft grey-white clouds rolling back in over the blue
  gathering: mood(['#7d93ad', '#a3b6c8', '#cfd8dc', '#ece5d3'], { fill: '#e6e9ec', under: '#93a0b4', edge: '#f8f9f9' }),
  // evening rain: warm and silvery, clouds lit from beneath by a low golden glow
  eveningRain: mood(['#6e7393', '#8f879f', '#cf9f8b', '#f5cd86'], { fill: '#7f819f', under: '#f2bd8c', edge: '#a8a5bb' }, { glow: '#fbe3a4', rain: '#f6f1e6' }),
  // the last drops: a sunset glow of pink and gold breaking under the clouds
  sunset: mood(['#7c7ba8', '#c68ba6', '#f4a98e', '#fbd98b'], { fill: '#8f86ad', under: '#f8a99c', edge: '#fbd0a8' }, { glow: '#fde9a8', sun: '#fff0b8', rain: '#fbeee2' }),
  // another rainy day: soft silver light and gentle rain
  silverRain: mood(['#98a8ba', '#b9c6d2', '#dbe1e3', '#eeebe0'], { fill: '#dfe4e8', under: '#a5b0c0', edge: '#f5f6f6' }, { rain: '#f4f6f8' }),
};

export const palette = {
  ink: '#2a1c22',
  paper: '#fbf7ee',
  buttercup: '#f5d33c',
  barn: { red: '#b8412f', redLight: '#c9543c', redDark: '#93301f', trim: '#f4efe4', trimShade: '#d8cfc0', roof: '#6b7186', roofLight: '#878da0', roofDark: '#4f5468', dark: '#4a2a26' },
  mud: { far: '#b99d84', mid: '#967253', near: '#6d4c36', wet: '#5a3e2d', dark: '#46301f', dry: '#c7ab8b', pale: '#dcc7a9', crack: '#5e4532' },
  stone: { light: '#bdb6aa', mid: '#a09a92', dark: '#7f7b78', moss: '#8a9a6a' },
  grass: { light: '#a8c765', mid: '#77a34c', dark: '#4b7a3d', far: '#a7c3a0', hill: '#bfd1b4', hedge: '#8fae8c' },
  hollyhock: { pink: '#ee86a6', deep: '#d9517f', blush: '#f9c9d5', white: '#fdf6ef', eye: '#a8335b', pollen: '#f5d33c', stalk: '#6f9a4a', leaf: '#5f9148', leafDark: '#44713b', bud: '#8fb35a' },
  wood: { light: '#cfae84', mid: '#ae8a64', dark: '#7f5f45', grey: '#a79886' },
  hay: { light: '#f3da92', mid: '#e2be62', dark: '#bd9342', twine: '#9a5a34' },
  tin: { light: '#dbe5e8', mid: '#aebdc4', dark: '#788b94', water: '#9dc0cf' },
  water: { silver: '#d6e0e7', deep: '#93abbb', shine: '#ffffff', pond: '#86aeb0', pondDeep: '#5f8f96' },
  tree: { bark: '#8a6a50', barkDark: '#62483a', barkLight: '#a98a6c', leaf: '#6f9f4d', leafLight: '#96bd5c', leafDark: '#4a7a41', apple: '#d8412f', appleLight: '#f08a6a', rope: '#d8c090' },
  reed: { light: '#a3bf6a', mid: '#7ba052', dark: '#4f7a45', head: '#6b4630', headLight: '#8e6444', pad: '#6fa35a' },
  sky: skyMoods,
};

export default palette;
