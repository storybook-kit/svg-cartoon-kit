// One unit system for the whole PUDDLE cast, so a scene places every animal
// with the same `s` and they come out at their true relative sizes.
//
// The unit: Juniper standing is 100 units from the ground to the top of her
// head (her tuft is extra). Every figure's ground point is between its feet.
export const UNIT = 'Juniper standing = 100';

export const SCALE = {
  // measured from the built figures in their resting pose
  juniper: { height: 100, tuft: 20, width: 74 },
  // Juniper is as tall as Bertram's snout is long: it is drawn about 100 units from where it leaves the
  // cheek to the nose disc, and the disc stands 55 units clear of the head's outline.
  bertram: { snout: 100, back: 282, headTop: 290, earTip: 367, length: 568, sitting: 445 },
  fennel: { sitting: 47, head: 30, length: 54 },      // half of Juniper's height when sitting
  sprig: { height: 81, length: 92 },                  // about Juniper's size
  clementine: { shell: 31, height: 42, length: 75, leaf: 138 },  // shell about the size of Fennel's head; her leaf about twice her length
};

export const PALETTE = {
  juniper: { fluff: '#f5d33c', chest: '#fbeaa0', bill: '#f08a24', eye: '#1e1a1c' },
  bertram: { skin: '#f2a7a7', snout: '#e48a8a', mud: '#7a5232', eye: '#1e1a1c' },
  fennel: { skin: '#8cc63f', spot: '#4e7d2a', belly: '#d8e8a0', eye: '#e8c23a', pupil: '#1e1a1c', duckweed: '#4fa868' },
  sprig: { back: '#8a5a35', streak: '#4a2f1c', belly: '#d9d2c3', grey: '#a9a39c', crown: '#85807b', bib: '#2b2523', beak: '#4a3f3a', leg: '#e3a596', bar: '#f6f2ea', eye: '#1e1a1c' },
  clementine: { body: '#c9bfae', shell: '#fbe3c2', band: '#f0a35e', daisy: '#ffffff', daisyEye: '#f4c430', eye: '#1e1a1c', leaf: '#6aaf4a' },
};
